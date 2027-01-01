/**
 * CLAVIS — the Settings "Clipboard history" card (docs/specs/clipboard-history.md,
 * S2 M1): one switch, off by default, the PER-PC switch through
 * clipHistorySetEnabled — never a vault verb, so it works on a read-only
 * vault (the spec's D5).
 *
 * Every pin is MOUNT-SCOPED (the §228 lesson): this vitest runs without
 * globals: true so RTL's cleanup never runs on its own — each test queries
 * inside its own container and afterEach cleans up. Fake data only.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { useEffect, useState } from "react";
import { act, cleanup, render, within } from "@testing-library/react";
import { Events } from "@wailsio/runtime";
import { ClipboardHistoryCard } from "./clipboard-history-card";
import { SettingsView } from "../settings-view";
import { LocaleProvider, useLocale } from "@/lib/clavis/i18n";
import { en } from "@/lib/clavis/locales/en";
import { fa } from "@/lib/clavis/locales/fa";
import { expectNoViolations } from "@/test/a11y";
import type { CallFn } from "@/lib/clavis/client";
import type { ClavisState } from "@/lib/clavis/types";

vi.mock("@wailsio/runtime", () => ({
  Call: { ByName: vi.fn(async () => ({})) },
  Events: { On: vi.fn(() => () => {}) },
}));

/** A fake of the two verbs the card speaks to, with the Go side's answers:
 *  the read returns the switch (and an empty list — the card ignores it);
 *  the write returns what really runs. `failSet` answers the 500 a watcher
 *  that cannot start would. */
function fakeBackend(start: { enabled: boolean; failSet?: boolean; failGet?: boolean }) {
  const state = { enabled: start.enabled };
  const fn = vi.fn(async (action: string, payload?: Record<string, unknown>) => {
    if (action === "clipHistoryGet") {
      return start.failGet
        ? { ok: false, status: 423, error: "Clavis is locked. Unlock it first." }
        : { ok: true, status: 200, enabled: state.enabled, items: [] };
    }
    if (action === "clipHistorySetEnabled") {
      if (start.failSet) return { ok: false, status: 500, error: "Clavis could not change the clipboard history setting." };
      state.enabled = Boolean(payload?.on);
      return { ok: true, status: 200, enabled: state.enabled };
    }
    return { ok: true, status: 200 };
  });
  /* The typed seam for the component, the mock itself for the pins. */
  return { call: fn as unknown as CallFn, fn, state };
}

/** The latest handler registered for one event name (the Events.On mock
 *  records every registration — popup-root.test.tsx's recipe). */
function eventCallback(name: string): (e: { data: unknown }) => void {
  const calls = vi.mocked(Events.On).mock.calls as unknown as [string, (e: { data: unknown }) => void][];
  const last = calls.filter(([n]) => n === name).pop();
  if (!last) throw new Error(`no ${name} listener registered`);
  return last[1];
}

function state(): ClavisState {
  return {
    data: {
      schemaVersion: 1,
      appVersion: "test",
      encryption: { enabled: false },
      settings: {
        shortcut: "Ctrl+Shift+Space",
        startWithWindows: false,
        solidMode: false,
        glassIntensity: 100,
        showLast4: true,
        managerBounds: null,
      },
      categories: [],
      items: [],
      groups: [],
    },
    backups: [],
    readOnly: false,
    readOnlyReason: null,
    recoveredNotice: null,
    dataDir: "C:\\fake\\data",
    appVersion: "test",
    osTransparency: true,
    vault: { id: "test-vault", name: "Main" },
    vaults: [{ id: "test-vault", name: "Main" }],
  };
}

const HELPER = "Remembers your last 20 copied texts, including passwords, until you quit Clavis.";

/* The shared Toggle names its switch by CONTENT — the label plus the
 * note read together (the app-wide Toggle recipe) — so the pins match the
 * name by its leading words. */
function mountCard(start: { enabled: boolean; failSet?: boolean; failGet?: boolean } = { enabled: false }) {
  const backend = fakeBackend(start);
  const view = render(<ClipboardHistoryCard call={backend.call} />);
  const card = within(view.container).getByRole("switch", { name: /^Clipboard history/ });
  return { ...backend, card, container: view.container };
}

afterEach(() => {
  cleanup();
});

describe("The Settings card — the switch (S2 M1)", () => {
  it("is off by default: the switch shows the Go side's own answer, with the pinned helper", async () => {
    const { call, card, container } = mountCard({ enabled: false });
    expect(card.getAttribute("aria-checked")).toBe("false");
    expect(within(container).getByText(HELPER)).toBeTruthy();
    /* Where the list is reached from rides under the helper. */
    expect(within(container).getByText(en.clipHistory.howTo)).toBeTruthy();
    await act(async () => {});
    expect(call).toHaveBeenCalledTimes(1);
    expect(call).toHaveBeenCalledWith("clipHistoryGet");
  });

  it("turning it on rides clipHistorySetEnabled alone — never a vault verb — and shows the answer", async () => {
    const { call, fn, state: fake } = fakeBackend({ enabled: false });
    const view = render(<ClipboardHistoryCard call={call} />);
    const card = within(view.container).getByRole("switch", { name: /^Clipboard history/ });
    await act(async () => {});
    expect((card as HTMLButtonElement).disabled).toBe(false);
    await act(async () => {
      card.click();
    });
    expect(call).toHaveBeenCalledWith("clipHistorySetEnabled", { on: true });
    expect(fake.enabled).toBe(true);
    expect(card.getAttribute("aria-checked")).toBe("true");
    await act(async () => {
      card.click();
    });
    expect(call).toHaveBeenCalledWith("clipHistorySetEnabled", { on: false });
    expect(card.getAttribute("aria-checked")).toBe("false");
    /* The card never writes the vault. */
    expect(call).not.toHaveBeenCalledWith("updateSettings", expect.anything());
    expect(fn.mock.calls.map((c) => c[0]).every((a) => a === "clipHistoryGet" || a === "clipHistorySetEnabled")).toBe(true);
  });

  it("works on a read-only vault: mounted inside SettingsView, readOnly neither dims nor blocks the switch", async () => {
    const backend = fakeBackend({ enabled: true });
    const view = render(<SettingsView state={state()} call={backend.call} readOnly />);
    /* Scoped to the General tab's panel (other cards carry switches too). */
    const card = within(view.container).getByRole("switch", { name: /^Clipboard history/ });
    await act(async () => {});
    expect(card.getAttribute("aria-checked")).toBe("true");
    expect((card as HTMLButtonElement).disabled).toBe(false);
    await act(async () => {
      card.click();
    });
    expect(backend.call).toHaveBeenCalledWith("clipHistorySetEnabled", { on: false });
    expect(backend.call).not.toHaveBeenCalledWith("updateSettings", expect.anything());
  });

  it("a failed change leaves the switch where it was (the Go side owns the state) and frees it again", async () => {
    const { call, card } = mountCard({ enabled: false, failSet: true });
    await act(async () => {});
    await act(async () => {
      card.click();
    });
    expect(call).toHaveBeenCalledWith("clipHistorySetEnabled", { on: true });
    expect(card.getAttribute("aria-checked")).toBe("false");
    expect((card as HTMLButtonElement).disabled).toBe(false);
  });

  it("the event's payload is the switch state: the switch follows it without a re-fetch", async () => {
    const { fn, card } = mountCard({ enabled: false });
    await act(async () => {});
    const before = fn.mock.calls.length;
    await act(async () => {
      eventCallback("clavis:cliphistory-changed")({ data: { enabled: true } });
    });
    expect(card.getAttribute("aria-checked")).toBe("true");
    /* A list change carries the same switch state — nothing to do. */
    await act(async () => {
      eventCallback("clavis:cliphistory-changed")({ data: { enabled: true } });
    });
    await act(async () => {
      eventCallback("clavis:cliphistory-changed")({ data: { enabled: false } });
    });
    expect(card.getAttribute("aria-checked")).toBe("false");
    /* No preview ever crosses into this window for a card that shows none. */
    expect(fn.mock.calls.length).toBe(before);
  });

  it("an unreadable switch (the lock's 423) rests OFF and inert — never a guess", async () => {
    const { card, container } = mountCard({ enabled: false, failGet: true });
    await act(async () => {});
    expect(card.getAttribute("aria-checked")).toBe("false");
    expect((card as HTMLButtonElement).disabled).toBe(true);
    expect(within(container).queryByRole("alert")).toBeNull();
  });

  it("Farsi speaks the same card in Farsi digits (the §120 chrome rule)", async () => {
    /* The flip rides the real seam: a probe inside the provider switches
       the locale the way the Language row does, then unmounts itself. */
    function FlipTo({ locale }: { locale: "en" | "fa" }) {
      const { setLocale } = useLocale();
      const [done, setDone] = useState(false);
      useEffect(() => {
        if (!done) {
          setLocale(locale);
          setDone(true);
        }
      }, [done, locale, setLocale]);
      return null;
    }
    const backend = fakeBackend({ enabled: false });
    const view = render(
      <LocaleProvider>
        <FlipTo locale="fa" />
        <ClipboardHistoryCard call={backend.call} />
      </LocaleProvider>,
    );
    await act(async () => {});
    const ui = within(view.container);
    expect(ui.getByText(fa.clipHistory.helper)).toBeTruthy();
    expect(ui.getByText(fa.clipHistory.howTo)).toBeTruthy();
    expect(ui.getByRole("switch", { name: /^تاریخچهٔ کلیپ‌بورد/ }).getAttribute("aria-checked")).toBe("false");
    expect(fa.clipHistory.count(3)).toBe("۳ از ۲۰");
    expect(fa.clipHistory.agoMinutes(5)).toBe("۵ دقیقه پیش");
    expect(en.clipHistory.count(3)).toBe("3 of 20");
  });

  it("passes axe", async () => {
    const backend = fakeBackend({ enabled: true });
    const view = render(<ClipboardHistoryCard call={backend.call} />);
    await act(async () => {});
    await expectNoViolations(view.container);
  });
});
