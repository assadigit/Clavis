/**
 * CLAVIS — settings view smoke test (UI-audit round 1, Phase 1 safety net;
 * F-028). Pins today's behavior: the tabbed layout (UX Round 2 S4, U17 —
 * General / Data / About) renders every pre-tab card (nothing deleted),
 * the five data buttons exist, and each backup row has a Restore button
 * (F-005 pins the identical names; Phase 5 makes them distinct). Fake
 * data only. Wails runtime mocked.
 */
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { SettingsView } from "./settings-view";
import type { ClavisState } from "@/lib/clavis/types";
import type { CallFn } from "@/lib/clavis/client";

vi.mock("@wailsio/runtime", () => ({
  Call: { ByName: vi.fn(async () => ({})) },
  Events: { On: vi.fn(() => () => {}) },
}));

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
          id: "fake-item-1", name: "FAKE GitHub token", key: "GITHUB_TOKEN", value: "",
          valueLast4: "tOKn", note: "", categoryId: "c1", tags: ["github"],
          isSecret: true, pinned: false, useCount: 3,
          lastUsedAt: "2025-01-02T00:00:00.000Z",
          createdAt: "2025-01-01T00:00:00.000Z",
          updatedAt: "2025-01-01T00:00:00.000Z", deletedAt: null,
        },
      ],
      groups: [],
    },
    backups: [
      { name: "clavis-backup-20250101-0900.json", takenAt: "2025-01-01T09:00:00.000Z", sizeBytes: 1234 },
      { name: "clavis-backup-20250102-0900.json", takenAt: "2025-01-02T09:00:00.000Z", sizeBytes: 2345 },
      { name: "clavis-backup-20250103-0900.json", takenAt: "2025-01-03T09:00:00.000Z", sizeBytes: 3456 },
    ],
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

function setup(callImpl?: (action: string) => Record<string, unknown> | Promise<Record<string, unknown>>) {
  const call = vi.fn(async (action: string) => {
    if (callImpl) return { ok: true, status: 200, ...(await callImpl(action)) };
    return { ok: true, status: 200 };
  }) as unknown as CallFn;
  render(<SettingsView state={state()} call={call} readOnly={false} />);
  return { call };
}

/** Upload JSON through the hidden Import-backup input (jsdom File). */
async function uploadBackup(user: ReturnType<typeof import("@testing-library/user-event")["default"]["setup"]>, json: string) {
  const input = document.querySelector('input[accept=".json,.cvx,application/json"]') as HTMLInputElement;
  const file = new File([json], "clavis-group-fake-20260128-1200.json", { type: "application/json" });
  await user.upload(input, file);
}

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  /* U17 (S4): the remembered tab is per-device state — clear it so every
     test starts on the General tab regardless of the previous one. */
  window.localStorage.clear();
});

/** Open a Settings tab by its accessible name (U17: the sections moved
 *  into tabs — General is the default). */
async function openTab(
  user: ReturnType<typeof import("@testing-library/user-event")["default"]["setup"]>,
  name: "General" | "Data" | "Security" | "About",
) {
  await user.click(screen.getByRole("tab", { name }));
}

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("SettingsView smoke", () => {
  it("renders the four tabs; General carries the Shortcut + Appearance sections (U17; the Security tab is the security protocol's 4th)", () => {
    setup();
    for (const name of ["General", "Data", "Security", "About"]) {
      expect(screen.getByRole("tab", { name })).toBeTruthy();
    }
    /* The default tab shows the General sections. */
    for (const title of ["Shortcut", "Appearance"]) {
      expect(screen.getByRole("heading", { level: 2, name: title })).toBeTruthy();
    }
  });

  it("the Data and About tabs carry their sections wholesale — nothing deleted (U17)", async () => {
    setup();
    const userEvent = (await import("@testing-library/user-event")).default;
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    await openTab(user, "Data");
    for (const title of ["Data", "Start from scratch"]) {
      expect(screen.getByRole("heading", { level: 2, name: title })).toBeTruthy();
    }
    await openTab(user, "About");
    expect(screen.getByRole("heading", { level: 2, name: "About" })).toBeTruthy();
  });

  it("renders the five data buttons", async () => {
    setup();
    const userEvent = (await import("@testing-library/user-event")).default;
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    await openTab(user, "Data");
    for (const name of [
      "Export everything",
      "Import backup",
      "Import Markdown / TXT",
      "Import folder",
      "Export all as Markdown",
    ]) {
      expect(screen.getByRole("button", { name })).toBeTruthy();
    }
  });

  it("lists every backup with a distinct Restore name and the plaintext warning", async () => {
    setup();
    const userEvent = (await import("@testing-library/user-event")).default;
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    await openTab(user, "Data");
    /* F-005 fixed (Phase 5): each Restore button says which backup it
        restores — three distinct accessible names, not three "Restore"s. */
    const restores = screen.getAllByRole("button", { name: /^Restore backup from clavis-backup-/ });
    expect(restores.length).toBe(3);
    expect(
      screen.getByRole("button", { name: "Restore backup from clavis-backup-20250102-0900.json" })
    ).toBeTruthy();
    expect(screen.queryAllByRole("button", { name: "Restore" }).length).toBe(0);
    expect(
      screen.getByText(/Exported files contain your real secrets in plain text/)
    ).toBeTruthy();
  });

  it("Restore on a backup calls restoreBackup with its name", async () => {
    const { call } = setup();
    const { userEvent } = await import("@testing-library/user-event");
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    await openTab(user, "Data");
    await user.click(screen.getByRole("button", { name: "Restore backup from clavis-backup-20250101-0900.json" }));
    expect(call).toHaveBeenCalledWith("restoreBackup", {
      name: "clavis-backup-20250101-0900.json",
    });
  });

  /* ── §71 W4 (v1.28.0) — the backups round: 3-recent + Show-all +
         Back-up-now ───────────────────────────────────────────────── */

  it("the Back up now row sits above the list and dispatches backupNow", async () => {
    const { call } = setup();
    const userEvent = (await import("@testing-library/user-event")).default;
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    await openTab(user, "Data");
    const btn = screen.getByRole("button", { name: "Back up now" });
    expect(btn).toBeTruthy();
    await user.click(btn);
    expect(call).toHaveBeenCalledWith("backupNow");
  });

  it("Back up now is disabled in read-only mode", async () => {
    const call = vi.fn(async () => ({ ok: true, status: 200 })) as unknown as CallFn;
    render(<SettingsView state={state()} call={call} readOnly={true} />);
    const userEvent = (await import("@testing-library/user-event")).default;
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    await openTab(user, "Data");
    const btn = screen.getByRole("button", { name: "Back up now" }) as HTMLButtonElement;
    expect(btn.disabled).toBe(true);
  });

  it("exactly 3 backups: all are shown, no Show-all disclosure", async () => {
    setup();
    const userEvent = (await import("@testing-library/user-event")).default;
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    await openTab(user, "Data");
    /* The default fixture carries exactly 3 backups — the owner's
       "3 most recent" IS the whole list, so the disclosure never
       appears and every Restore button stays visible. */
    expect(screen.getAllByRole("button", { name: /^Restore backup from clavis-backup-/ }).length).toBe(3);
    expect(screen.queryByRole("button", { name: /^Show all backups/ })).toBeNull();
  });

  it("more than 3 backups: only the 3 MOST RECENT render, Show-all carries the count", async () => {
    const manyBackups = state();
    manyBackups.backups = [
      { name: "clavis-backup-20241231-0900.json", takenAt: "2024-12-31T09:00:00.000Z", sizeBytes: 1111 },
      { name: "clavis-backup-20250101-0900.json", takenAt: "2025-01-01T09:00:00.000Z", sizeBytes: 1234 },
      { name: "clavis-backup-20250102-0900.json", takenAt: "2025-01-02T09:00:00.000Z", sizeBytes: 2345 },
      { name: "clavis-backup-20250103-0900.json", takenAt: "2025-01-03T09:00:00.000Z", sizeBytes: 3456 },
      { name: "clavis-data-20250104-100000-manual.json", takenAt: "2025-01-04T10:00:00.000Z", sizeBytes: 4567 },
    ];
    const call = vi.fn(async () => ({ ok: true, status: 200 })) as unknown as CallFn;
    render(<SettingsView state={manyBackups} call={call} readOnly={false} />);
    const userEvent = (await import("@testing-library/user-event")).default;
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    await openTab(user, "Data");
    /* The oldest (20241231) is hidden; the 3 most recent render — the
       manual-suffixed name lists exactly like the rest. */
    expect(screen.queryByRole("button", { name: "Restore backup from clavis-backup-20241231-0900.json" })).toBeNull();
    for (const name of [
      "clavis-backup-20250102-0900.json",
      "clavis-backup-20250103-0900.json",
      "clavis-data-20250104-100000-manual.json",
    ]) {
      expect(screen.getByRole("button", { name: `Restore backup from ${name}` })).toBeTruthy();
    }
    /* The disclosure says the full count (5) and is aria-collapsed. */
    const disclosure = screen.getByRole("button", { name: "Show all backups (5)" }) as HTMLButtonElement;
    expect(disclosure.getAttribute("aria-expanded")).toBe("false");
  });

  it("Show-all expands the full list inline; Show recent only collapses it", async () => {
    const manyBackups = state();
    /* (the Data tab opens below, before the queries) */
    manyBackups.backups = [
      { name: "clavis-backup-20241231-0900.json", takenAt: "2024-12-31T09:00:00.000Z", sizeBytes: 1111 },
      { name: "clavis-backup-20250101-0900.json", takenAt: "2025-01-01T09:00:00.000Z", sizeBytes: 1234 },
      { name: "clavis-backup-20250102-0900.json", takenAt: "2025-01-02T09:00:00.000Z", sizeBytes: 2345 },
      { name: "clavis-backup-20250103-0900.json", takenAt: "2025-01-03T09:00:00.000Z", sizeBytes: 3456 },
      { name: "clavis-data-20250104-100000-manual.json", takenAt: "2025-01-04T10:00:00.000Z", sizeBytes: 4567 },
    ];
    const call = vi.fn(async () => ({ ok: true, status: 200 })) as unknown as CallFn;
    render(<SettingsView state={manyBackups} call={call} readOnly={false} />);
    const userEvent = (await import("@testing-library/user-event")).default;
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    await openTab(user, "Data");
    await user.click(screen.getByRole("button", { name: "Show all backups (5)" }));
    /* All 5 rows render inline, including the oldest. */
    expect(screen.getByRole("button", { name: "Restore backup from clavis-backup-20241231-0900.json" })).toBeTruthy();
    const collapse = screen.getByRole("button", { name: "Show recent only" }) as HTMLButtonElement;
    expect(collapse.getAttribute("aria-expanded")).toBe("true");
    await user.click(collapse);
    expect(screen.queryByRole("button", { name: "Restore backup from clavis-backup-20241231-0900.json" })).toBeNull();
    expect(screen.getByRole("button", { name: "Show all backups (5)" })).toBeTruthy();
  });

  it("the update status line is an announced live region (F-002)", async () => {
    setup();
    const userEvent = (await import("@testing-library/user-event")).default;
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    await openTab(user, "About");
    const status = screen.getByRole("status");
    expect((status.textContent ?? "").startsWith("Version")).toBeTruthy();
  });

  it("a fragment preview shows the partial-export sentence and only Merge", async () => {
    const userEvent = (await import("@testing-library/user-event")).default;
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const fragmentJSON = JSON.stringify({
      kind: "clavis-fragment",
      fragmentVersion: 1,
      exportedAt: "2026-01-28T10:00:00.000Z",
      sourceAppVersion: "1.2.0",
      scope: { type: "group", id: "g9", name: "FAKE Deploy set" },
      categories: [],
      groups: [{ id: "g9", name: "FAKE Deploy set" }],
      items: [{ id: "a" }, { id: "b" }, { id: "c" }, { id: "d" }],
    });
    setup(async (action) => {
      if (action === "importBackupPreview") {
        return {
          preview: {
            valid: true,
            incoming: { items: 4, groups: 1, categories: 0 },
            fragment: { type: "group", id: "g9", name: "FAKE Deploy set" },
          },
        };
      }
      return {};
    });
    await openTab(user, "Data");
    await uploadBackup(user, fragmentJSON);
    const dialog = await screen.findByRole("dialog");
    const text = dialog.textContent ?? "";
    expect(text).toContain("This is a partial export of the group");
    expect(text).toContain("“FAKE Deploy set”");
    expect(text).toContain("(4 items, 1 group)");
    expect(text).toContain("Merging adds anything you don't already have.");
    expect(screen.queryByRole("button", { name: "Replace everything" })).toBeNull();
    expect(screen.getByRole("button", { name: "Merge" })).toBeTruthy();
  });

  it("a full-backup preview keeps all three buttons", async () => {
    const userEvent = (await import("@testing-library/user-event")).default;
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const fullJSON = JSON.stringify({
      schemaVersion: 1,
      appVersion: "1.2.0",
      items: [{ id: "a" }, { id: "b" }],
      groups: [{ id: "g9" }],
      categories: [{ id: "c1" }],
    });
    setup(async (action) => {
      if (action === "importBackupPreview") {
        return { preview: { valid: true, incoming: { items: 2, groups: 1, categories: 1 } } };
      }
      return {};
    });
    await openTab(user, "Data");
    await uploadBackup(user, fullJSON);
    expect(await screen.findByText(/The backup contains/)).toBeTruthy();
    for (const name of ["Cancel", "Merge", "Replace everything"]) {
      expect(screen.getByRole("button", { name })).toBeTruthy();
    }
  });
});

/* ────────────────────────────────────────────────────────────────
   ui-scale (docs/specs/ui-scale.md, S1): the "Interface size" row —
   a radiogroup in the Appearance section, a per-device localStorage
   choice (never the vault's Settings struct), instant apply + persist.
   ──────────────────────────────────────────────────────────────── */

describe("SettingsView interface size (ui-scale S1)", () => {
  it("renders the row beside Dark mode: the three radios with Normal checked, plus the helper line", () => {
    setup();
    const group = screen.getByRole("radiogroup", { name: "Interface size" });
    expect(group).toBeTruthy();
    for (const name of ["Small", "Normal", "Large"]) {
      expect(screen.getByRole("radio", { name })).toBeTruthy();
    }
    expect((screen.getByRole("radio", { name: "Normal" }) as HTMLButtonElement).getAttribute("aria-checked")).toBe("true");
    expect((screen.getByRole("radio", { name: "Small" }) as HTMLButtonElement).getAttribute("aria-checked")).toBe("false");
    expect(screen.getByText("Makes everything smaller or larger.")).toBeTruthy();
  });

  it("picking Small applies the zoom instantly and persists it per device — no vault verb is called", async () => {
    const { call } = setup();
    const userEvent = (await import("@testing-library/user-event")).default;
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    await user.click(screen.getByRole("radio", { name: "Small" }));
    expect(document.documentElement.style.zoom).toBe("0.9");
    expect(window.localStorage.getItem("clavis.uiScale")).toBe("small");
    expect((screen.getByRole("radio", { name: "Small" }) as HTMLButtonElement).getAttribute("aria-checked")).toBe("true");
    expect((screen.getByRole("radio", { name: "Normal" }) as HTMLButtonElement).getAttribute("aria-checked")).toBe("false");
    /* The display preference never enters the vault: no updateSettings
       patch carries it (the call seam stays untouched by the row). The
       assertion names the verb itself: the General tab's Clipboard-history
       card reads the per-PC switch through the same seam at mount (the
       clipboard-history S2 round), so "the seam was silent" is no longer
       the right proxy for "no vault write". */
    expect(call).not.toHaveBeenCalledWith("updateSettings", expect.anything());
    expect(call).not.toHaveBeenCalledWith("clipHistorySetEnabled", expect.anything());
  });

  it("keyboard: Enter on the Large radio picks it", async () => {
    setup();
    const userEvent = (await import("@testing-library/user-event")).default;
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const large = screen.getByRole("radio", { name: "Large" });
    large.focus();
    await user.keyboard("{Enter}");
    expect(document.documentElement.style.zoom).toBe("1.1");
    expect(window.localStorage.getItem("clavis.uiScale")).toBe("large");
  });

  it("a stored choice renders as the checked step; garbage storage renders Normal", () => {
    window.localStorage.setItem("clavis.uiScale", "large");
    setup();
    expect((screen.getByRole("radio", { name: "Large" }) as HTMLButtonElement).getAttribute("aria-checked")).toBe("true");
    window.localStorage.setItem("clavis.uiScale", "giant");
    cleanup();
    setup();
    expect((screen.getByRole("radio", { name: "Normal" }) as HTMLButtonElement).getAttribute("aria-checked")).toBe("true");
  });
});

describe("Start from scratch (v1.7.0 §47)", () => {
  it("renders the section; the button is disabled in read-only mode", async () => {
    setup();
    const userEvent = (await import("@testing-library/user-event")).default;
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    await openTab(user, "Data");
    expect(screen.getByRole("heading", { level: 2, name: "Start from scratch" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Erase all data…" })).toBeTruthy();
    cleanup();
    const call = vi.fn(async () => ({ ok: true, status: 200 })) as unknown as CallFn;
    render(<SettingsView state={state()} call={call} readOnly={true} />);
    await openTab(user, "Data");
    const btn = screen.getByRole("button", { name: "Erase all data…" }) as HTMLButtonElement;
    expect(btn.disabled).toBe(true);
  });

  it("opens the modal, lists what is erased, and Cancel closes it", async () => {
    setup();
    const userEvent = (await import("@testing-library/user-event")).default;
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    await openTab(user, "Data");
    await user.click(screen.getByRole("button", { name: "Erase all data…" }));
    const dialog = await screen.findByRole("dialog");
    const text = dialog.textContent ?? "";
    expect(text).toContain("This erases, permanently:");
    expect(text).toContain("Every credential, group and folder");
    expect(text).toContain("All 3 automatic backups");
    expect(text).toContain("Your app settings stay");
    expect(text).toContain("This cannot be undone.");
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("confirm (default) calls resetAllData with keepSettings: true", async () => {
    const { call } = setup();
    const userEvent = (await import("@testing-library/user-event")).default;
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    await openTab(user, "Data");
    await user.click(screen.getByRole("button", { name: "Erase all data…" }));
    await user.click(await screen.findByRole("button", { name: "Erase everything" }));
    expect(call).toHaveBeenCalledWith("resetAllData", { keepSettings: true });
  });

  it("checking the settings box sends keepSettings: false", async () => {
    const { call } = setup();
    const userEvent = (await import("@testing-library/user-event")).default;
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    await openTab(user, "Data");
    await user.click(screen.getByRole("button", { name: "Erase all data…" }));
    await user.click(await screen.findByRole("checkbox", { name: /Also reset app settings/ }));
    await user.click(screen.getByRole("button", { name: "Erase everything" }));
    expect(call).toHaveBeenCalledWith("resetAllData", { keepSettings: false });
  });
});

/* ── §71 W2 (v1.26.0) — "Redact content from search" (the ShowLast4
      row's neighbor, DEFAULT OFF = the full-content search) ─────────── */

describe("SettingsView search-scope toggle (§71 W2)", () => {
  it("renders the row beside Show last 4 characters, OFF by default (absent = OFF)", () => {
    setup();
    /* The default state fixture carries no searchRedact key — the Go
       field is omitempty, so OFF vaults never even carry it. */
    const redact = screen.getByRole("switch", { name: /Redact content from search/i });
    expect(redact.getAttribute("aria-checked")).toBe("false");
    expect(screen.getByText("When on, secret values are skipped when searching.")).toBeTruthy();
    expect(screen.getByRole("switch", { name: /Show last 4 characters/i })).toBeTruthy();
  });

  it("flipping the switch dispatches updateSettings with the searchRedact patch", async () => {
    const { call } = setup();
    const userEvent = (await import("@testing-library/user-event")).default;
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    await user.click(screen.getByRole("switch", { name: /Redact content from search/i }));
    expect(call).toHaveBeenCalledWith("updateSettings", {
      patch: { searchRedact: true },
    });
  });

  it("an ON vault renders the switch checked", () => {
    const onState = state();
    onState.data.settings.searchRedact = true;
    const call = vi.fn(async () => ({ ok: true, status: 200 })) as unknown as CallFn;
    render(<SettingsView state={onState} call={call} readOnly={false} />);
    expect(
      screen.getByRole("switch", { name: /Redact content from search/i }).getAttribute("aria-checked"),
    ).toBe("true");
  });
});

describe("SettingsView shortcut presets + shortcutOpens (UX Round 2 S3, U9/U20)", () => {
  it("renders the four preset chips with the CURRENT combo marked active", () => {
    setup();
    /* The default combo is the active (primary) chip; the other three are
       glass. Each chip's aria-label names its action. */
    const group = screen.getByRole("group", { name: "Shortcut presets" });
    const chips = [...group.querySelectorAll("button")];
    expect(chips.map((c) => c.textContent)).toEqual([
      "Ctrl+Shift+Space",
      "Ctrl+Alt+Space",
      "Ctrl+Alt+V",
      "Ctrl+Shift+K",
    ]);
    const active = chips.find((c) => c.getAttribute("aria-pressed") === "true");
    expect(active?.textContent).toBe("Ctrl+Shift+Space");
    expect(chips.filter((c) => c.getAttribute("aria-pressed") === "true").length).toBe(1);
  });

  it("clicking a preset applies it IMMEDIATELY through updateSettings (no Save needed)", async () => {
    const { userEvent } = await import("@testing-library/user-event");
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const { call } = setup();
    await user.click(screen.getByRole("button", { name: "Set the shortcut to Ctrl+Alt+V" }));
    expect(call).toHaveBeenCalledWith("updateSettings", {
      patch: { shortcut: "Ctrl+Alt+V" },
    });
  });

  it("a busy combination surfaces shortcutError — no silent failures (the RegisterShortcut error path)", async () => {
    const { userEvent } = await import("@testing-library/user-event");
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    /* The backend's rollback answer: ok=false with the busy message — the
       chip must NOT swallow it. */
    setup(async () => ({ ok: false, status: 400, error: "This shortcut is used by another app. Choose a different one." }));
    await user.click(screen.getByRole("button", { name: "Set the shortcut to Ctrl+Shift+K" }));
    expect(
      await screen.findByText("This shortcut is used by another app. Choose a different one.")
    ).toBeTruthy();
  });

  it("the shortcutOpens radio pair: popup is the default; clicking manager patches the setting", async () => {
    const { userEvent } = await import("@testing-library/user-event");
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const { call } = setup();
    const group = screen.getByRole("radiogroup", { name: "Shortcut opens" });
    const popup = [...group.querySelectorAll("button")].find(
      (b) => b.getAttribute("role") === "radio" && b.textContent === "Mini popup"
    )!;
    const manager = [...group.querySelectorAll("button")].find(
      (b) => b.getAttribute("role") === "radio" && b.textContent === "Full window"
    )!;
    /* Absent setting = the popup default, checked. */
    expect(popup.getAttribute("aria-checked")).toBe("true");
    expect(manager.getAttribute("aria-checked")).toBe("false");
    await user.click(manager);
    expect(call).toHaveBeenCalledWith("updateSettings", {
      patch: { shortcutOpens: "manager" },
    });
  });

  it("a manager-choice vault renders the manager radio checked", () => {
    const st = state();
    st.data.settings.shortcutOpens = "manager";
    const call = vi.fn(async () => ({ ok: true, status: 200 })) as unknown as CallFn;
    render(<SettingsView state={st} call={call} readOnly={false} />);
    const group = screen.getByRole("radiogroup", { name: "Shortcut opens" });
    const manager = [...group.querySelectorAll("button")].find(
      (b) => b.getAttribute("role") === "radio" && b.textContent === "Full window"
    )!;
    expect(manager.getAttribute("aria-checked")).toBe("true");
  });
});
