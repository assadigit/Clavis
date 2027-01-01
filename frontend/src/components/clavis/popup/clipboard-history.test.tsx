/**
 * CLAVIS — the mini window's clipboard history (docs/specs/clipboard-history.md,
 * S2 M2): the footer button, the list, the keyboard, the live update, and
 * the privacy rules that bind the webview half.
 *
 * The real <Popup> is mounted against a fake of the four verbs (the S1
 * contract's answers) — the Wails runtime mocked. Every pin is MOUNT-SCOPED
 * (the §228 lesson: this vitest runs without globals: true, so RTL's cleanup
 * never runs on its own) — each test queries inside its own container and
 * afterEach cleans up. Fake data only.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, within } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { Events } from "@wailsio/runtime";
import { toast } from "sonner";
import { Popup } from "../popup";
import { agoLabel, ClipHistoryFooterButton } from "./clipboard-history";
import type { CallFn } from "@/lib/clavis/client";
import type { ClipHistoryItem } from "@/lib/clavis/types";
import { en } from "@/lib/clavis/locales/en";
import { fa } from "@/lib/clavis/locales/fa";
import { expectNoViolations } from "@/test/a11y";
import type { ClavisState } from "@/lib/clavis/types";

vi.mock("@wailsio/runtime", () => ({
  Call: { ByName: vi.fn(async () => ({})) },
  Events: { On: vi.fn(() => () => {}) },
}));
vi.mock("sonner", () => ({
  Toaster: () => null,
  toast: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn(), dismiss: vi.fn() }),
}));

const MINUTE = 60_000;

/** FAKE copies — the harness's own convention: no real secret ever. */
function fakeItems(now: number, specs: [id: string, preview: string, minutesAgo: number, isPrivate?: boolean][]): ClipHistoryItem[] {
  return specs.map(([id, preview, minutesAgo, isPrivate]) => ({
    id,
    preview,
    private: isPrivate ?? false,
    at: new Date(now - minutesAgo * MINUTE).toISOString(),
  }));
}

const NOW = Date.now();
const THREE = () => fakeItems(NOW, [
  ["c1", "FAKE-api-key-9f3c7b21d84e", 0],
  ["c2", "سلام — یک متن نمونهٔ فارسی", 5],
  ["c3", "FAKE-ssh key marked private", 58, true],
]);

/** The four verbs' fake, answering the S1 contract. `failCopy` answers a
 *  stale id (404 + the fixed sentence) or a refused write. The ordinary
 *  palette verbs answer their usual shapes. */
function fakeBackend(start: { enabled: boolean; items?: ClipHistoryItem[]; failCopy?: "stale" | "write"; failGet?: boolean }) {
  const st = { enabled: start.enabled, items: start.items ?? [] };
  const fn = vi.fn(async (action: string, payload?: Record<string, unknown>) => {
    switch (action) {
      case "clipHistoryGet":
        return start.failGet
          ? { ok: false, status: 423, error: "Clavis is locked. Unlock it first." }
          : { ok: true, status: 200, enabled: st.enabled, items: st.enabled ? st.items : [] };
      case "clipHistoryCopy": {
        if (start.failCopy === "stale") return { ok: false, status: 404, error: "That copy is no longer in the list." };
        if (start.failCopy === "write") return { ok: true, status: 200, copied: false };
        const it = st.items.find((x) => x.id === payload?.id);
        if (!it) return { ok: false, status: 404, error: "That copy is no longer in the list." };
        /* Go's restore: the entry moves to the top. */
        st.items = [it, ...st.items.filter((x) => x.id !== it.id)];
        return { ok: true, status: 200, copied: true };
      }
      case "clipHistoryClear":
        st.items = [];
        return { ok: true, status: 200 };
      case "clipHistorySetEnabled":
        st.enabled = Boolean(payload?.on);
        if (!st.enabled) st.items = [];
        return { ok: true, status: 200, enabled: st.enabled };
      case "copy":
        return { ok: true, status: 200, copied: true, containsSecret: false };
      case "contentMatches":
        return { ok: true, status: 200, ids: [] };
      default:
        return { ok: true, status: 200 };
    }
  });
  return { call: fn as unknown as CallFn, fn, st };
}

/** The latest handler registered for one event name (popup-root.test's
 *  recipe) — Go's clavis:cliphistory-changed reaches the palette through it. */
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
      categories: [{ id: "c1", name: "Credentials", sortOrder: 0 }],
      items: [
        {
          id: "i1", name: "GitHub token", key: "GITHUB_TOKEN", value: "",
          valueLast4: "tOKn", note: "", categoryId: "c1", tags: ["github"],
          isSecret: true, pinned: false, useCount: 3,
          lastUsedAt: "2025-01-02T00:00:00.000Z",
          createdAt: "2025-01-01T00:00:00.000Z",
          updatedAt: "2025-01-01T00:00:00.000Z", deletedAt: null,
        },
      ],
      groups: [],
    },
    backups: [],
    readOnly: false,
    readOnlyReason: null,
    recoveredNotice: null,
    dataDir: "C:\\ somewhere",
    appVersion: "test",
    osTransparency: true,
    vault: { id: "test-vault", name: "Main" },
    vaults: [{ id: "test-vault", name: "Main" }],
  };
}

function mount(start: { enabled: boolean; items?: ClipHistoryItem[]; failCopy?: "stale" | "write"; failGet?: boolean } = { enabled: false }) {
  const backend = fakeBackend(start);
  const onHide = vi.fn();
  const onReportSelection = vi.fn();
  const ui = (open = true) => (
    <Popup
      open={open}
      onHide={onHide}
      state={state()}
      call={backend.call}
      onOpenManagerNewItem={vi.fn()}
      onOpenManager={vi.fn()}
      onOpenEntry={vi.fn()}
      onReportSelection={onReportSelection}
      fill
    />
  );
  const view = render(ui());
  return { ...backend, onHide, onReportSelection, view, ui: () => within(view.container) };
}

/** Let the mount-time read (and anything it triggered) land. */
const settle = () => act(async () => {});
/* The footer button — the visible label "Clipboard History" is its
   accessible name (the owner's v1.59.1 walk made it a labeled button). */
const button = (ui: ReturnType<typeof within>) => ui.queryByRole("button", { name: "Clipboard History" });
const list = (ui: ReturnType<typeof within>) => ui.queryByRole("listbox", { name: "Clipboard history" });
const selectedId = (ui: ReturnType<typeof within>) => list(ui)?.getAttribute("aria-activedescendant");

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  vi.mocked(toast.error).mockClear();
  vi.mocked(toast).mockClear();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("The mini window — setting off (S2 M2)", () => {
  it("nothing changes: no footer button, the search box as before, and Ctrl+H is left alone", async () => {
    const { call, fn, ui } = mount({ enabled: false });
    await settle();
    expect(fn).toHaveBeenCalledWith("clipHistoryGet");
    expect(button(ui())).toBeNull();
    expect(list(ui())).toBeNull();
    const input = ui().getByLabelText("Search Clavis");
    expect(ui().getByRole("button", { name: /Open Clavis/ })).toBeTruthy();
    const ev = new KeyboardEvent("keydown", { key: "h", ctrlKey: true, bubbles: true, cancelable: true });
    input.dispatchEvent(ev);
    await settle();
    expect(list(ui())).toBeNull();
    /* Off means off: the key is not swallowed either. */
    expect(ev.defaultPrevented).toBe(false);
    expect(call).not.toHaveBeenCalledWith("clipHistoryCopy", expect.anything());
  });
});

describe("The mini window — setting on (S2 M2)", () => {
  it("the footer shows the LABELED button (the owner's v1.59.1 walk: the same shape as its neighbours) — label, tooltip, shortcut; the results are untouched", async () => {
    const { ui } = mount({ enabled: true, items: THREE() });
    await settle();
    const b = button(ui());
    expect(b).toBeTruthy();
    /* The owner's words: the icon-only square became a labeled button —
       Edit · Clipboard History · Open Clavis, one family, the same size. */
    expect(within(b!).getByText("Clipboard History")).toBeTruthy();
    expect(b!.getAttribute("title")).toBe("Clipboard history");
    expect(b!.getAttribute("aria-keyshortcuts")).toBe("Control+H");
    expect(b!.closest("footer")).toBeTruthy();
    expect(within(b!.closest("footer")!).getByText("Edit")).toBeTruthy();
    expect(within(b!.closest("footer")!).getByText("Open Clavis")).toBeTruthy();
    expect(b!.className).toContain("clavis-btn-glass");
    expect(ui().getByLabelText("Search Clavis")).toBeTruthy();
    expect(list(ui())).toBeNull();
  });

  it("clicking the button opens the list: the search box is gone, the rows are newest first with age and Clear all in the header", async () => {
    const { ui } = mount({ enabled: true, items: THREE() });
    await settle();
    await act(async () => {
      button(ui())!.click();
    });
    expect(ui().queryByLabelText("Search Clavis")).toBeNull();
    const l = list(ui());
    expect(l).toBeTruthy();
    const options = within(l!).getAllByRole("option");
    /* The first minute now speaks SECONDS (the owner's v1.59.1 walk) —
       the top row's exact age (a regex: the module-load → render gap can
       tick one second on a slow runner; the point is the unit, "sec ago"). */
    expect(options.map((o) => o.textContent)).toEqual([
      expect.stringMatching(/^FAKE-api-key-9f3c7b21d84e\d+ sec ago$/),
      "سلام — یک متن نمونهٔ فارسی5 min ago",
      "FAKE-ssh key marked private58 min ago",
    ]);
    expect(ui().getByText("3 of 20")).toBeTruthy();
    expect(ui().getByRole("button", { name: "Clear all" })).toBeTruthy();
    /* The list owns the keyboard while it shows. */
    expect(document.activeElement).toBe(l);
  });

  it("Ctrl+H opens the list from the search box and closes it from the list; nothing else is swallowed", async () => {
    const { fn, ui } = mount({ enabled: true, items: THREE() });
    await settle();
    const input = ui().getByLabelText("Search Clavis");
    const ev = new KeyboardEvent("keydown", { key: "h", ctrlKey: true, bubbles: true, cancelable: true });
    input.dispatchEvent(ev);
    await settle();
    expect(ev.defaultPrevented).toBe(true);
    expect(list(ui())).toBeTruthy();
    expect(ui().queryByLabelText("Search Clavis")).toBeNull();
    const ev2 = new KeyboardEvent("keydown", { key: "h", ctrlKey: true, bubbles: true, cancelable: true });
    list(ui())!.dispatchEvent(ev2);
    await settle();
    expect(list(ui())).toBeNull();
    expect(ui().getByLabelText("Search Clavis")).toBeTruthy();
    /* Shift/Ctrl+Shift variants and plain h are not the shortcut. */
    ui().getByLabelText("Search Clavis").dispatchEvent(new KeyboardEvent("keydown", { key: "H", ctrlKey: true, shiftKey: true, bubbles: true, cancelable: true }));
    await settle();
    expect(list(ui())).toBeNull();
    /* Only the read ever crossed — no copy verb by itself. */
    expect(fn).not.toHaveBeenCalledWith("clipHistoryCopy", expect.anything());
  });

  it("arrows move the highlight; Enter copies the highlighted id, shows the Copied beat, then closes", async () => {
    const { fn, onHide, ui } = mount({ enabled: true, items: THREE() });
    await settle();
    await act(async () => {
      button(ui())!.click();
    });
    /* Opens on the newest copy. */
    expect(selectedId(ui())).toBe("clavis-clip-row-0");
    fireEvent.keyDown(list(ui())!, { key: "ArrowDown" });
    expect(selectedId(ui())).toBe("clavis-clip-row-1");
    fireEvent.keyDown(list(ui())!, { key: "ArrowDown" });
    expect(selectedId(ui())).toBe("clavis-clip-row-2");
    fireEvent.keyDown(list(ui())!, { key: "ArrowDown" }); /* wraps */
    expect(selectedId(ui())).toBe("clavis-clip-row-0");
    fireEvent.keyDown(list(ui())!, { key: "ArrowUp" });
    expect(selectedId(ui())).toBe("clavis-clip-row-2");
    await act(async () => {
      fireEvent.keyDown(list(ui())!, { key: "Enter" });
    });
    /* The payload is the id alone — never a preview, never the flag. */
    expect(fn).toHaveBeenCalledWith("clipHistoryCopy", { id: "c3" });
    const l = list(ui());
    expect(l).toBeTruthy();
    expect(within(l!).getByText("Copied")).toBeTruthy();
    expect(onHide).not.toHaveBeenCalled();
    await act(async () => {
      vi.advanceTimersByTime(500);
    });
    expect(onHide).toHaveBeenCalledTimes(1);
  });

  it("clicking a row copies that row", async () => {
    const { fn, ui } = mount({ enabled: true, items: THREE() });
    await settle();
    await act(async () => {
      button(ui())!.click();
    });
    const rows = within(list(ui())!).getAllByRole("option");
    fireEvent.mouseEnter(rows[1]);
    expect(selectedId(ui())).toBe("clavis-clip-row-1");
    await act(async () => {
      fireEvent.click(rows[1]);
    });
    expect(fn).toHaveBeenCalledWith("clipHistoryCopy", { id: "c2" });
    /* A mouse-down on a row never pulls focus off the list. */
    expect(document.activeElement).toBe(list(ui()));
  });

  it("Esc, Backspace and ← go back one level — they never hide from inside the list; Esc at the normal view hides", async () => {
    const { onHide, ui } = mount({ enabled: true, items: THREE() });
    await settle();
    const open = async () => {
      await act(async () => {
        button(ui())!.click();
      });
    };
    await open();
    fireEvent.keyDown(list(ui())!, { key: "Escape" });
    expect(list(ui())).toBeNull();
    expect(ui().getByLabelText("Search Clavis")).toBeTruthy();
    await open();
    fireEvent.keyDown(list(ui())!, { key: "Backspace" });
    expect(list(ui())).toBeNull();
    await open();
    fireEvent.keyDown(list(ui())!, { key: "ArrowLeft" });
    expect(list(ui())).toBeNull();
    expect(onHide).not.toHaveBeenCalled();
    ui().getByLabelText("Search Clavis").dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
    await settle();
    expect(onHide).toHaveBeenCalledTimes(1);
  });

  it("the keyboard serves the list wherever focus rests — after a click on the header, arrows and Esc still work; Enter on a focused button stays its own", async () => {
    const { fn, ui } = mount({ enabled: true, items: THREE() });
    await settle();
    await act(async () => {
      button(ui())!.click();
    });
    const clearBtn = ui().getByRole("button", { name: "Clear all" }) as HTMLButtonElement;
    clearBtn.focus();
    expect(document.activeElement).toBe(clearBtn);
    /* The arrow lands on the focused button and bubbles to the window. */
    fireEvent.keyDown(clearBtn, { key: "ArrowDown" });
    expect(selectedId(ui())).toBe("clavis-clip-row-1");
    /* Enter on a focused button is that button's own click — never a copy
       of the highlighted row behind it. */
    fireEvent.keyDown(clearBtn, { key: "Enter" });
    expect(fn).not.toHaveBeenCalledWith("clipHistoryCopy", expect.anything());
    fireEvent.keyDown(clearBtn, { key: "Escape" });
    expect(list(ui())).toBeNull();
    /* After Clear all emptied the list, the keys still go back from the
       body. */
    await act(async () => {
      button(ui())!.click();
    });
    await act(async () => {
      fireEvent.click(ui().getByRole("button", { name: "Clear all" }));
    });
    expect(ui().getByText("Nothing copied yet.")).toBeTruthy();
    fireEvent.keyDown(document.body, { key: "Backspace" });
    expect(ui().getByLabelText("Search Clavis")).toBeTruthy();
  });

  it("the back button in the header goes back too", async () => {
    const { ui } = mount({ enabled: true, items: THREE() });
    await settle();
    await act(async () => {
      button(ui())!.click();
    });
    await act(async () => {
      within(ui().getByText("Clipboard history").closest("div")!).getByRole("button", { name: "Back" }).click();
    });
    expect(list(ui())).toBeNull();
  });

  it("Clear all is one click without a confirmation: the list empties to its empty state and the verb leaves the Windows clipboard alone", async () => {
    const { fn, ui } = mount({ enabled: true, items: THREE() });
    await settle();
    await act(async () => {
      button(ui())!.click();
    });
    await act(async () => {
      within(list(ui())!.parentElement!).getByRole("button", { name: "Clear all" }).click();
    });
    expect(fn).toHaveBeenCalledWith("clipHistoryClear");
    /* No confirmation step: nothing but the verb was called. */
    expect(fn.mock.calls.map((c) => c[0])).not.toContain("copy");
    await settle();
    expect(list(ui())).toBeNull();
    expect(ui().getByText("Nothing copied yet.")).toBeTruthy();
    expect(ui().getByText("0 of 20")).toBeTruthy();
    /* With an empty list the verb rests. */
    expect((within(ui().getByText("Clear all").closest("div")!).getByRole("button", { name: "Clear all" }) as HTMLButtonElement).disabled).toBe(true);
    expect(ui().queryByLabelText("Search Clavis")).toBeNull();
  });

  it("updates live while open: a new copy lands on top and the highlight stays on the same row", async () => {
    const { st, ui } = mount({ enabled: true, items: THREE() });
    await settle();
    await act(async () => {
      button(ui())!.click();
    });
    fireEvent.keyDown(list(ui())!, { key: "ArrowDown" });
    expect(selectedId(ui())).toBe("clavis-clip-row-1");
    expect(list(ui())!.textContent).toContain("5 min ago");
    /* A copy lands while the list is open — the event says so; the list
       re-fetches. */
    st.items = [fakeItems(NOW, [["c0", "FAKE fresh copy", 0]])[0], ...st.items];
    await act(async () => {
      eventCallback("clavis:cliphistory-changed")({ data: { enabled: true } });
    });
    const options = within(list(ui())!).getAllByRole("option");
    expect(options).toHaveLength(4);
    expect(options[0].textContent).toMatch(/^FAKE fresh copy\d+ sec ago$/);
    expect(ui().getByText("4 of 20")).toBeTruthy();
    /* Same row by id — it moved down one slot, the highlight followed it. */
    expect(selectedId(ui())).toBe("clavis-clip-row-2");
    expect(within(list(ui())).getByRole("option", { selected: true }).textContent).toContain("سلام");
  });

  it("turning the setting off while the list is open closes the view, empties the list and removes the button", async () => {
    const { st, ui } = mount({ enabled: true, items: THREE() });
    await settle();
    await act(async () => {
      button(ui())!.click();
    });
    st.enabled = false;
    st.items = [];
    await act(async () => {
      eventCallback("clavis:cliphistory-changed")({ data: { enabled: false } });
    });
    expect(list(ui())).toBeNull();
    expect(button(ui())).toBeNull();
    expect(ui().getByLabelText("Search Clavis")).toBeTruthy();
    await act(async () => {
      button(ui());
    });
    expect(ui().queryByText(/FAKE/)).toBeNull();
  });

  it("every new window show starts on the normal view — a remount, and a hide/show of the same mount", async () => {
    const backend = fakeBackend({ enabled: true, items: THREE() });
    const onHide = vi.fn();
    const uiEl = (open: boolean) => (
      <Popup open={open} onHide={onHide} state={state()} call={backend.call} onOpenManagerNewItem={vi.fn()} onOpenManager={vi.fn()} onOpenEntry={vi.fn()} onReportSelection={vi.fn()} fill />
    );
    /* A hide/show cycle: the view was open when the window hid. */
    const view = render(uiEl(true));
    await settle();
    const w = () => within(view.container);
    await act(async () => {
      w().getByRole("button", { name: "Clipboard History" }).click();
    });
    expect(w().queryByRole("listbox", { name: "Clipboard history" })).toBeTruthy();
    view.rerender(uiEl(false));
    await settle();
    expect(w().queryByRole("listbox", { name: "Clipboard history" })).toBeNull();
    view.rerender(uiEl(true));
    await settle();
    expect(w().queryByRole("listbox", { name: "Clipboard history" })).toBeNull();
    expect(w().getByLabelText("Search Clavis")).toBeTruthy();
    /* A fresh mount (the app's own shape: the palette unmounts on hide). */
    view.unmount();
    const again = render(uiEl(true));
    await settle();
    const wa = within(again.container);
    expect(wa.queryByRole("listbox", { name: "Clipboard history" })).toBeNull();
    expect(wa.getByLabelText("Search Clavis")).toBeTruthy();
    /* The button came back (the switch is still on). */
    expect(wa.getByRole("button", { name: "Clipboard History" })).toBeTruthy();
  });

  it("a stale id: Go's fixed sentence is toasted and the list re-fetches — a preview never reaches a toast", async () => {
    const { fn, ui } = mount({ enabled: true, items: THREE(), failCopy: "stale" });
    await settle();
    await act(async () => {
      button(ui())!.click();
    });
    await act(async () => {
      fireEvent.keyDown(list(ui())!, { key: "Enter" });
    });
    await settle();
    const texts = JSON.stringify(vi.mocked(toast.error).mock.calls) + JSON.stringify(vi.mocked(toast).mock.calls);
    expect(texts).toContain("That copy is no longer in the list.");
    for (const it of THREE()) expect(texts).not.toContain(it.preview);
    expect(list(ui())).toBeTruthy();
    /* The list re-read after the refusal. */
    const gets = fn.mock.calls.filter((c) => c[0] === "clipHistoryGet").length;
    expect(gets).toBeGreaterThanOrEqual(2);
  });

  it("a refused clipboard write says so with the dictionary's own words; a private row rides the same verb and gets the secret note", async () => {
    const refused = mount({ enabled: true, items: THREE(), failCopy: "write" });
    await settle();
    await act(async () => {
      button(refused.ui())!.click();
    });
    await act(async () => {
      fireEvent.keyDown(list(refused.ui())!, { key: "Enter" });
    });
    expect(vi.mocked(toast.error)).toHaveBeenCalledWith(en.copy.failed);
    expect(refused.onHide).not.toHaveBeenCalled();
    cleanup();

    const priv = mount({ enabled: true, items: THREE() });
    await settle();
    await act(async () => {
      button(priv.ui())!.click();
    });
    fireEvent.keyDown(list(priv.ui())!, { key: "ArrowDown" });
    fireEvent.keyDown(list(priv.ui())!, { key: "ArrowDown" });
    await act(async () => {
      fireEvent.keyDown(list(priv.ui())!, { key: "Enter" });
    });
    /* The flag is display-only: the verb carries the id, nothing else. */
    expect(priv.fn).toHaveBeenCalledWith("clipHistoryCopy", { id: "c3" });
    expect(vi.mocked(toast)).toHaveBeenCalledWith(en.copy.copiedSecretNote, { duration: 1600 });
    expect(within(list(priv.ui())!).getByText("Copied")).toBeTruthy();
  });

  it("while the list is open the palette reports no selection (Ctrl+E stays an entry action); back restores it", async () => {
    const { onReportSelection, ui } = mount({ enabled: true, items: THREE() });
    await settle();
    expect(onReportSelection).toHaveBeenLastCalledWith({ kind: "item", id: "i1" });
    await act(async () => {
      button(ui())!.click();
    });
    expect(onReportSelection).toHaveBeenLastCalledWith(null);
    fireEvent.keyDown(list(ui())!, { key: "Escape" });
    expect(onReportSelection).toHaveBeenLastCalledWith({ kind: "item", id: "i1" });
  });

  it("an unreadable switch (the lock's 423) leaves the palette exactly as before — no button, no list", async () => {
    const { ui } = mount({ enabled: false, failGet: true });
    await settle();
    expect(button(ui())).toBeNull();
    expect(list(ui())).toBeNull();
    expect(ui().getByLabelText("Search Clavis")).toBeTruthy();
  });

  it("the preview rows carry dir=auto and never wear the preview as a tooltip; the module never logs", async () => {
    const { ui } = mount({ enabled: true, items: THREE() });
    await settle();
    await act(async () => {
      button(ui())!.click();
    });
    const l = list(ui())!;
    for (const o of within(l).getAllByRole("option")) {
      const preview = o.querySelector("span[dir]")!;
      expect(preview.getAttribute("dir")).toBe("auto");
      expect(o.getAttribute("title")).not.toContain("FAKE");
      expect(o.getAttribute("title")).not.toContain("سلام");
    }
    const source = readFileSync("src/components/clavis/popup/clipboard-history.tsx", "utf8");
    expect(source).not.toMatch(/console\./);
  });

  it("passes axe — the list, and the empty state", async () => {
    const view = mount({ enabled: true, items: THREE() });
    await settle();
    await act(async () => {
      button(view.ui())!.click();
    });
    await expectNoViolations(view.view.container);
    cleanup();
    const empty = mount({ enabled: true, items: [] });
    await settle();
    await act(async () => {
      button(empty.ui())!.click();
    });
    expect(empty.ui().getByText("Nothing copied yet.")).toBeTruthy();
    await expectNoViolations(empty.view.container);
  });

  it("the footer button alone: the visible label is the accessible name, the icon is decorative", () => {
    const view = render(<ClipHistoryFooterButton onClick={vi.fn()} />);
    const b = within(view.container).getByRole("button", { name: "Clipboard History" });
    expect(b.getAttribute("title")).toBe("Clipboard history");
    expect(b.querySelector("svg")!.getAttribute("aria-hidden")).toBe("true");
  });
});

describe("agoLabel — how long ago (pure)", () => {
  const s = en.clipHistory;
  const now = Date.UTC(2027, 0, 1, 12, 0, 0);
  const at = (minutesAgo: number) => new Date(now - minutesAgo * MINUTE).toISOString();
  it("reads SECONDS in the first minute (the owner's v1.59.1 walk — 20 seconds must read apart from 50), then minutes, hours and days", () => {
    expect(agoLabel(at(0), now, s)).toBe("0 sec ago");
    expect(agoLabel(at(0.5), now, s)).toBe("30 sec ago");
    /* the owner's own example, verbatim */
    expect(agoLabel(at(20 / 60), now, s)).toBe("20 sec ago");
    expect(agoLabel(at(50 / 60), now, s)).toBe("50 sec ago");
    expect(agoLabel(at(1 / 60), now, s)).toBe("1 sec ago");
    expect(agoLabel(at(1), now, s)).toBe("1 min ago");
    expect(agoLabel(at(59), now, s)).toBe("59 min ago");
    expect(agoLabel(at(60), now, s)).toBe("1 hour ago");
    expect(agoLabel(at(60 * 23), now, s)).toBe("23 hours ago");
    expect(agoLabel(at(60 * 24), now, s)).toBe("1 day ago");
    expect(agoLabel(at(60 * 24 * 6), now, s)).toBe("6 days ago");
  });
  it("an unreadable or future time shows nothing", () => {
    expect(agoLabel("not a date", now, s)).toBe("");
    expect(agoLabel(new Date(now + MINUTE).toISOString(), now, s)).toBe("");
  });
  it("Farsi speaks the same ages in Farsi digits", () => {
    const f = fa.clipHistory;
    expect(agoLabel(at(0), now, f)).toBe("۰ ثانیه پیش");
    /* the owner's own example, verbatim, in Farsi digits */
    expect(agoLabel(at(20 / 60), now, f)).toBe("۲۰ ثانیه پیش");
    expect(agoLabel(at(50 / 60), now, f)).toBe("۵۰ ثانیه پیش");
    expect(agoLabel(at(5), now, f)).toBe("۵ دقیقه پیش");
    expect(agoLabel(at(60 * 3), now, f)).toBe("۳ ساعت پیش");
    expect(agoLabel(at(60 * 24 * 2), now, f)).toBe("۲ روز پیش");
  });
});
