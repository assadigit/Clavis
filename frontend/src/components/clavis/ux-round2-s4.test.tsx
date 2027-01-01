/**
 * CLAVIS — UX Round 2 S4 pins (M1: the color system tokens).
 *
 * U6 (the success variant + the near-white surfaces), U12 (the green
 * update-available state), U10's variant plumbing (the dangerSolid class —
 * the trigger itself is pinned in M2's settings pins), and the §143
 * member-row copy sweep S1 deferred to this session.
 *
 * Source pins follow the §138 convention (CRLF-proof reads of the repo
 * files — jsdom cannot compute CSS, so the token wiring is pinned where it
 * lives); the UpdateCard pins render the real component against a mocked
 * platform seam.
 */
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { act, cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Btn, btnClasses } from "./ui-bits";
import { UpdateCard } from "./settings/update-card";

vi.mock("@wailsio/runtime", () => ({
  Call: { ByName: vi.fn(async () => ({})) },
  Events: { On: vi.fn(() => () => {}) },
}));

/* The update card's + the update modal's platform seam, mocked so the
 * states render without a backend (fake data only — the FAKE- convention).
 * vi.hoisted keeps the shared state alive before the hoisted vi.mock
 * factories run; the progress handlers let each test FIRE the
 * clavis:update-progress events the real Go side emits. */
const { fakeCheck, fakeInstall, progressHandlers } = vi.hoisted(() => ({
  fakeCheck: vi.fn(async (_force?: boolean) => ({
    ok: true,
    current: "1.31.0",
    latest: "9.9.9",
    available: true,
    notes: "FAKE release notes for the pin.",
    url: "https://github.com/assadigit/Clavis/releases/tag/v9.9.9",
    mode: "installed",
    installable: true,
    checkedAt: "2026-12-19T00:00:00.000Z",
  })),
  fakeInstall: vi.fn(async (): Promise<{ ok: boolean; error?: string }> => ({ ok: true })),
  progressHandlers: [] as Array<(p: { stage: string; pct: number; error?: string }) => void>,
}));
vi.mock("@/desktop/platform", () => ({
  platform: {
    checkUpdate: (force?: boolean) => fakeCheck(force),
    installUpdate: () => fakeInstall(),
    openReleasePage: vi.fn(async () => true),
    openUrl: vi.fn(),
    onUpdateProgress: (cb: (p: { stage: string; pct: number; error?: string }) => void) => {
      progressHandlers.push(cb);
      return () => {};
    },
    onUpdateAvailable: vi.fn(() => () => {}),
    /* S2: the Settings' Clipboard-history card listens to the event; the
       mock tracks the real module's surface SettingsView now touches. */
    onClipHistoryChanged: vi.fn(() => () => {}),
  },
}));

/** Read a repo file from the vitest root (frontend/). */
async function read(rel: string): Promise<string> {
  const fs = await vi.importActual<typeof import("fs")>("fs");
  return fs.readFileSync(rel, "utf8");
}

/** §138's CRLF self-proof: the pin must match a Windows-shaped copy too. */
function crlfProof(source: string): string {
  return source.replace(/\r?\n/g, "\r\n");
}

beforeEach(() => {
  vi.clearAllMocks();
  progressHandlers.length = 0;
});
afterEach(() => {
  cleanup();
});

describe("U6 — the success and dangerSolid Btn variants", () => {
  it("btnClasses maps the two new variants to their token classes", () => {
    expect(btnClasses("success")).toBe("clavis-btn-success");
    expect(btnClasses("dangerSolid")).toBe("clavis-btn-danger-solid");
    /* The pre-existing family is untouched. */
    expect(btnClasses("primary")).toBe("clavis-btn-primary");
    expect(btnClasses("danger")).toBe("clavis-btn-danger");
  });

  it("Btn renders the new classes on the button element", () => {
    const { container } = render(
      <>
        <Btn variant="success" label="Save" />
        <Btn variant="dangerSolid" label="Erase" />
      </>,
    );
    const buttons = container.querySelectorAll("button");
    expect(buttons[0].className).toContain("clavis-btn-success");
    expect(buttons[1].className).toContain("clavis-btn-danger-solid");
  });
});

describe("U6 — the token wiring (source-pinned, jsdom-safe the §138 way)", () => {
  it("the near-white card surface: #FCFCFD, and --glass-bg resolves to it (no pure-white surfaces)", async () => {
    const src = await read("src/design-tokens.css");
    for (const s of [src, crlfProof(src)]) {
      /* The sweep: the light card surface token is the near-white, and the
         surface token --glass-bg points at (cards, panels, inputs, chips)
         resolves to it — the hardcoded #FFFFFF surface is gone. */
      expect(s).toMatch(/--surface-card:\s*#FCFCFD;/);
      expect(s).toMatch(/--glass-bg:\s*var\(--surface-card\);/);
      expect(s).not.toMatch(/--glass-bg:\s*#FFFFFF;/);
      /* The canvas stays the pre-round value (the pair sits on it). */
      expect(s).toMatch(/--backdrop-base:\s*#F3F6F9;/);
      /* The dark theme's surface token — D1 (2026-12-27) re-pointed the
         dark panel to the layered-slate ramp's panel step (#1B232F on the
         #0F141C canvas; the BW #202733 pair retired). */
      expect(s).toMatch(/--surface-card:\s*#1B232F;/);
    }
  });

  it("the success fill family + the solid danger hover exist as tokens in BOTH themes", async () => {
    const src = await read("src/design-tokens.css");
    for (const s of [src, crlfProof(src)]) {
      for (const tok of [
        "--color-success-fill",
        "--color-success-fill-strong",
        "--text-on-success",
        "--color-danger-fill-strong",
      ]) {
        /* Each token is defined at least twice: :root + html.solid. */
        expect(s.match(new RegExp(`${tok}:`, "g"))?.length ?? 0).toBeGreaterThanOrEqual(2);
      }
    }
  });

  it("globals.css carries the success and danger-solid button rules", async () => {
    const src = await read("src/globals.css");
    for (const s of [src, crlfProof(src)]) {
      expect(s).toMatch(/\.clavis-btn-success\s*\{/);
      expect(s).toMatch(/\.clavis-btn-success:hover\s*\{/);
      expect(s).toMatch(/\.clavis-btn-danger-solid\s*\{/);
      expect(s).toMatch(/\.clavis-btn-danger-solid:hover\s*\{/);
    }
  });

  it("every new color pair lands in the contrast gate's pair list", async () => {
    const src = await read("scripts/check-contrast.mjs");
    for (const s of [src, crlfProof(src)]) {
      for (const label of [
        "success button text (light)",
        "success button text, hover (light)",
        "success button text (dark)",
        "success button text, hover (dark)",
        "text on near-white card (light)",
        "muted text on near-white card (light)",
        "accent text on near-white card (light)",
        "danger-solid button text (light)",
        "danger-solid button text, hover (light)",
        "danger-solid button text (dark)",
        "danger-solid button text, hover (dark)",
      ]) {
        expect(s).toContain(`label: "${label}"`);
      }
    }
  });
});

describe("U6 — the Save-family sweep (source-pinned)", () => {
  it("the five Save-family CTAs render the success variant; nothing else changed color", async () => {
    const files: Array<[string, RegExp]> = [
      ["src/components/clavis/item-editor.tsx", /variant="success" icon=\{Check\} label=\{saving \? t\.common\.saving : t\.common\.save\}/],
      ["src/components/clavis/group-editor.tsx", /variant="success"/],
      ["src/components/clavis/group-editor/document-full-editor.tsx", /variant="success"\s*\n\s*icon=\{Save\}\s*\n\s*label=\{saving \? t\.common\.saving : t\.docPanel\.saveDocument\}/],
      ["src/components/clavis/group-editor/document-panel.tsx", /variant="success"\s*\n\s*icon=\{Save\}\s*\n\s*label=\{saving \? t\.common\.saving : t\.docPanel\.saveDocument\}/],
      ["src/components/clavis/settings-view.tsx", /variant="success"\s*\n\s*icon=\{Check\}\s*\n\s*label=\{t\.settings\.save\}/],
    ];
    for (const [rel, re] of files) {
      const src = await read(rel);
      for (const s of [src, crlfProof(src)]) {
        expect(s, rel).toMatch(re);
      }
    }
    /* §161 (2026-12-22, the owner's ask): the item editor's icon-only Copy
       verb rides the OUTLINE treatment (glass, styled like "Full editor")
       so the inline bar's Save is its ONE filled button — U6/S6's
       primary-blue fill is superseded. */
    const editor = await read("src/components/clavis/item-editor.tsx");
    expect(editor).toMatch(/variant="glass" icon=\{Copy\}/);
    expect(editor).not.toMatch(/variant="primary" icon=\{Copy\}/);
  });
});

describe("U12 — the green update-available state", () => {
  it("the available line reads success green and the Update-to button is the success variant", async () => {
    render(<UpdateCard currentVersion="1.31.0" />);
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Check for updates" }));
    /* The status line: t-success (the pre-round class was t-accent). */
    const line = screen.getByText("Clavis 9.9.9 is available");
    expect(line.className).toContain("t-success");
    expect(line.className).not.toContain("t-accent");
    /* The Update-to button: the success fill. (Its accessible name is the
       installNow aria-label, which overrides the visible label.) */
    const btn = screen.getByRole("button", { name: "Install the update now" });
    expect(btn.textContent).toContain("Update to 9.9.9");
    expect(btn.className).toContain("clavis-btn-success");
  });

  it("the up-to-date state keeps its own (unchanged) success check", async () => {
    fakeCheck.mockResolvedValueOnce({
      ok: true, current: "1.31.0", latest: "1.31.0", available: false, notes: "",
      url: "", mode: "installed", installable: true, checkedAt: "2026-12-19T00:00:00.000Z",
    });
    render(<UpdateCard currentVersion="1.31.0" />);
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Check for updates" }));
    expect(screen.getByText("You're up to date — 1.31.0")).toBeTruthy();
  });
});

describe("§143's deferred sweep — the member-row copy color", () => {
  it("the group member-row's copy glyph rides accent blue at idle, success green on the copied beat", async () => {
    const src = await read("src/components/clavis/group-editor/group-member-row.tsx");
    for (const s of [src, crlfProof(src)]) {
      /* The exact U14 spelling the entry rows carry (the §143 note said
         S4 owns this sweep — done). */
      expect(s).toMatch(
        /color: copied \? "var\(--color-success-text\)" : "var\(--color-accent-text\)"/,
      );
    }
  });
});

/* ══ M2 — the tabbed Settings (U17), the solid erase (U10), the GitHub
      link (U11) ════════════════════════════════════════════════════════ */

import type { ClavisState } from "@/lib/clavis/types";
import type { CallFn } from "@/lib/clavis/client";
import { SettingsView } from "./settings-view";

vi.mock("@/lib/clavis/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/clavis/client")>()),
  /* downloadExport fires a window-level download; the Data tab test never
     clicks it, but the import must resolve. */
  downloadExport: vi.fn(),
}));

function s4State(): ClavisState {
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
    backups: [
      { name: "clavis-backup-20250101-0900.json", takenAt: "2025-01-01T09:00:00.000Z", sizeBytes: 1234 },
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

function renderSettings() {
  const call = vi.fn(async () => ({ ok: true, status: 200 })) as unknown as CallFn;
  render(<SettingsView state={s4State()} call={call} readOnly={false} />);
  return { call };
}

describe("U17 — the tabbed Settings (a11y + memory)", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("the tablist carries the APG wiring: roles, aria-selected, aria-controls ↔ panel id, roving tabindex", () => {
    renderSettings();
    const list = screen.getByRole("tablist", { name: "Settings sections" });
    expect(list.getAttribute("role")).toBe("tablist");
    const tabs = [screen.getByRole("tab", { name: "General" }), screen.getByRole("tab", { name: "Data" }), screen.getByRole("tab", { name: "Security" }), screen.getByRole("tab", { name: "About" })];
    /* Only the ACTIVE tab is tabbable (the roving tabindex); inactive are -1. */
    expect(tabs.map((tb) => tb.tabIndex)).toEqual([0, -1, -1, -1]);
    expect(tabs[0].getAttribute("aria-selected")).toBe("true");
    expect(tabs[1].getAttribute("aria-selected")).toBe("false");
    /* The panel exists once, wired to the active tab's id/controls. */
    const panel = screen.getByRole("tabpanel");
    expect(panel.id).toBe("clavis-settings-panel-general");
    expect(panel.getAttribute("aria-labelledby")).toBe("clavis-settings-tab-general");
    expect(tabs[0].getAttribute("aria-controls")).toBe(panel.id);
  });

  it("arrow keys walk the tabs with automatic activation and wrap; Home/End jump; focus follows", async () => {
    renderSettings();
    const user = userEvent.setup();
    await user.click(screen.getByRole("tab", { name: "General" }));
    expect(document.activeElement).toBe(screen.getByRole("tab", { name: "General" }));
    /* Right: General → Data → Security → About → wraps to General (the
       Security tab is the security protocol's 4th). */
    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("tab", { name: "Data" }).getAttribute("aria-selected")).toBe("true");
    expect(document.activeElement).toBe(screen.getByRole("tab", { name: "Data" }));
    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("tab", { name: "Security" }).getAttribute("aria-selected")).toBe("true");
    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("tab", { name: "About" }).getAttribute("aria-selected")).toBe("true");
    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("tab", { name: "General" }).getAttribute("aria-selected")).toBe("true");
    expect(document.activeElement).toBe(screen.getByRole("tab", { name: "General" }));
    /* Left walks back (General → About, wrapping). */
    await user.keyboard("{ArrowLeft}");
    expect(screen.getByRole("tab", { name: "About" }).getAttribute("aria-selected")).toBe("true");
    /* Home/End jump to the ends. */
    await user.keyboard("{End}");
    expect(screen.getByRole("tab", { name: "About" }).getAttribute("aria-selected")).toBe("true");
    await user.keyboard("{Home}");
    expect(screen.getByRole("tab", { name: "General" }).getAttribute("aria-selected")).toBe("true");
  });

  it("in the RTL mirror the arrow direction reverses (fa, §120)", async () => {
    document.documentElement.dir = "rtl";
    try {
      renderSettings();
      const user = userEvent.setup();
      await user.click(screen.getByRole("tab", { name: "General" }));
      /* RTL: ArrowRight walks BACKWARDS (General → About). */
      await user.keyboard("{ArrowRight}");
      expect(screen.getByRole("tab", { name: "About" }).getAttribute("aria-selected")).toBe("true");
      await user.keyboard("{ArrowLeft}");
      expect(screen.getByRole("tab", { name: "General" }).getAttribute("aria-selected")).toBe("true");
    } finally {
      document.documentElement.dir = "ltr";
    }
  });

  it("the last tab is remembered per device (localStorage, never the vault); unknown values fall back to General", async () => {
    const view = render(<SettingsView state={s4State()} call={vi.fn(async () => ({ ok: true, status: 200 })) as unknown as CallFn} readOnly={false} />);
    const user = userEvent.setup();
    await user.click(screen.getByRole("tab", { name: "About" }));
    expect(window.localStorage.getItem("clavis.settingsTab")).toBe("about");
    view.unmount();
    /* A fresh mount (the same device) reopens on About. */
    renderSettings();
    expect(screen.getByRole("tab", { name: "About" }).getAttribute("aria-selected")).toBe("true");
    expect(screen.getByRole("tabpanel").id).toBe("clavis-settings-panel-about");
    cleanup();
    /* A corrupt/legacy value reads as General — never a crash. */
    window.localStorage.setItem("clavis.settingsTab", "bogus");
    renderSettings();
    expect(screen.getByRole("tab", { name: "General" }).getAttribute("aria-selected")).toBe("true");
  });

  it("the sections ride the low-key outlined card recipe", async () => {
    renderSettings();
    /* General: Shortcut + Appearance + the Clipboard-history card (the
       clipboard-history S2 round — the tab's third section). */
    expect(screen.getByRole("tabpanel").querySelectorAll(".clavis-settings-card").length).toBe(3);
    const user = userEvent.setup();
    await user.click(screen.getByRole("tab", { name: "Data" }));
    expect(screen.getByRole("tabpanel").querySelectorAll(".clavis-settings-card").length).toBe(2);
    await user.click(screen.getByRole("tab", { name: "About" }));
    expect(screen.getByRole("tabpanel").querySelectorAll(".clavis-settings-card").length).toBe(1);
  });
});

describe("U10 — the solid-red erase trigger", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("the trigger and the modal's final confirm ride the SOLID danger class — no pastel anywhere on this control", async () => {
    renderSettings();
    const user = userEvent.setup();
    await user.click(screen.getByRole("tab", { name: "Data" }));
    const trigger = screen.getByRole("button", { name: "Erase all data…" });
    const classes = trigger.className.split(/\s+/);
    expect(classes).toContain("clavis-btn-danger-solid");
    expect(classes).not.toContain("clavis-btn-danger");
    /* The modal's final confirm matches. */
    await user.click(trigger);
    const confirm = await screen.findByRole("button", { name: "Erase everything" });
    const confirmClasses = confirm.className.split(/\s+/);
    expect(confirmClasses).toContain("clavis-btn-danger-solid");
    expect(confirmClasses).not.toContain("clavis-btn-danger");
  });
});

describe("U11 — the GitHub link in About", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("opens the Clavis repository through the §40 external-open seam", async () => {
    const { platform } = await import("@/desktop/platform");
    renderSettings();
    const user = userEvent.setup();
    await user.click(screen.getByRole("tab", { name: "About" }));
    const btn = screen.getByRole("button", { name: "Open the Clavis repository on GitHub" });
    expect(btn.textContent).toContain("GitHub repo");
    await user.click(btn);
    expect(platform.openUrl).toHaveBeenCalledWith("https://github.com/assadigit/Clavis");
  });
});

/* ══ M3 — Vazirmatn everywhere (U16) + the update progress modal (U13) ══ */

import { UpdateProgressModal } from "./settings/update-progress-modal";

/** Fire a clavis:update-progress event into every mounted listener
 *  (act-wrapped: the handler calls setState outside React's event loop —
 *  exactly the real Events.On dispatch shape). */
function emitProgress(p: { stage: string; pct: number; error?: string }) {
  act(() => {
    for (const h of progressHandlers) h(p);
  });
}

describe("U16 — Vazirmatn rides BOTH font chains, locale-independent (source-pinned)", () => {
  it("the ui chain: Vazirmatn after the Latin families, before the system fallbacks", async () => {
    const src = await read("src/design-tokens.css");
    for (const s of [src, crlfProof(src)]) {
      const ui = s.match(/--font-ui:\s*([^;]+);/g) ?? [];
      /* :root's chain (the first) carries Vazirmatn AFTER Inter and BEFORE
         Segoe UI — Latin unchanged, every Farsi rune Vazirmatn. */
      const root = ui[0];
      expect(root).toContain('"Inter Variable", "Inter", "Vazirmatn Variable", "Vazirmatn", "Segoe UI Variable"');
      /* The fa locale keeps its own Vazirmatn-FIRST chain (the html[lang=fa]
         override) — unchanged. */
      expect(s).toMatch(/html\[lang="fa"\]\s*\{[^}]*--font-ui:\s*"Vazirmatn Variable", "Vazirmatn"/);
    }
  });

  it("the mono chain: Vazirmatn after the mono families, before the generic", async () => {
    const src = await read("src/design-tokens.css");
    for (const s of [src, crlfProof(src)]) {
      expect(s).toMatch(
        /--font-mono:\s*"JetBrains Mono", "Cascadia Mono", Consolas, "Vazirmatn Variable", "Vazirmatn", monospace;/,
      );
    }
  });
});

describe("U13 — the app-level update progress modal", () => {
  beforeEach(() => {
    window.localStorage.clear();
    progressHandlers.length = 0;
  });

  it("renders NOTHING until a progress event arrives", () => {
    render(<UpdateProgressModal />);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("a downloading event opens the modal: title, stage line, determinate bar at the pct", () => {
    render(<UpdateProgressModal />);
    emitProgress({ stage: "downloading", pct: 42 });
    const dialog = screen.getByRole("dialog");
    expect(dialog.textContent).toContain("Updating Clavis");
    expect(dialog.textContent).toContain("Downloading — 42%");
    const bar = screen.getByRole("progressbar", { name: "Update progress" });
    expect(bar.getAttribute("aria-valuenow")).toBe("42");
    expect(bar.getAttribute("aria-valuemin")).toBe("0");
    expect(bar.getAttribute("aria-valuemax")).toBe("100");
  });

  it("the starting/downloaded stages read as Preparing (the card's own mapping)", () => {
    render(<UpdateProgressModal />);
    emitProgress({ stage: "starting", pct: 0 });
    expect(screen.getByRole("dialog").textContent).toContain("Preparing the update…");
  });

  it("the installing beat: the restart line shows and the modal refuses to close (the app exits)", async () => {
    render(<UpdateProgressModal />);
    emitProgress({ stage: "downloading", pct: 80 });
    emitProgress({ stage: "installing", pct: 100 });
    const dialog = screen.getByRole("dialog");
    expect(dialog.textContent).toContain("Installing — Clavis will restart…");
    expect(dialog.textContent).toContain("Clavis restarts automatically — this takes a moment.");
    /* Esc and the X button are both refused during the exit beat. */
    const user = userEvent.setup();
    await user.keyboard("{Escape}");
    expect(screen.getByRole("dialog")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Close dialog" }));
    expect(screen.getByRole("dialog")).toBeTruthy();
  });

  it("closable while downloading (the card keeps the inline status); a later failure RE-OPENS it", async () => {
    render(<UpdateProgressModal />);
    emitProgress({ stage: "downloading", pct: 10 });
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Close dialog" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    /* The download fails after the user closed the modal — the failure
       still gets its report. */
    emitProgress({ stage: "failed", pct: 0 });
    expect(screen.getByRole("dialog").textContent).toContain("The update did not finish. Nothing was changed.");
  });

  it("the failure panel: Retry calls installUpdate; the Release page opens through the open-URL seam", async () => {
    render(<UpdateProgressModal />);
    emitProgress({ stage: "failed", pct: 0 });
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(fakeInstall).toHaveBeenCalledTimes(1);
    /* The footer's release-page button's accessible name is its label
       (the title is a tooltip, not the name). */
    await user.click(screen.getByRole("button", { name: "Release page" }));
    const { platform } = await import("@/desktop/platform");
    expect(platform.openUrl).toHaveBeenCalledWith("https://github.com/assadigit/Clavis/releases");
  });

  it("an immediate retry refusal (no events) returns to the failure panel", async () => {
    fakeInstall.mockResolvedValueOnce({ ok: false, error: "An update is already in progress." });
    render(<UpdateProgressModal />);
    emitProgress({ stage: "failed", pct: 0 });
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(screen.getByRole("dialog").textContent).toContain("The update did not finish. Nothing was changed.");
  });

  it("a retry that succeeds rides the fresh event stream (starting → downloading)", async () => {
    render(<UpdateProgressModal />);
    emitProgress({ stage: "failed", pct: 0 });
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Try again" }));
    emitProgress({ stage: "starting", pct: 0 });
    emitProgress({ stage: "downloading", pct: 7 });
    expect(screen.getByRole("dialog").textContent).toContain("Downloading — 7%");
  });
});
