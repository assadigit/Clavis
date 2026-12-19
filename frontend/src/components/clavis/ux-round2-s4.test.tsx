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
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Btn, btnClasses } from "./ui-bits";
import { UpdateCard } from "./settings/update-card";

vi.mock("@wailsio/runtime", () => ({
  Call: { ByName: vi.fn(async () => ({})) },
  Events: { On: vi.fn(() => () => {}) },
}));

/* The update card's platform seam, mocked so the available state renders
 * without a backend (fake data only — the FAKE- convention). */
const fakeCheck = vi.fn(async (_force?: boolean) => ({
  ok: true,
  current: "1.31.0",
  latest: "9.9.9",
  available: true,
  notes: "FAKE release notes for the pin.",
  url: "https://github.com/assadigit/Clavis/releases/tag/v9.9.9",
  mode: "installed",
  installable: true,
  checkedAt: "2026-12-19T00:00:00.000Z",
}));
vi.mock("@/desktop/platform", () => ({
  platform: {
    checkUpdate: (force?: boolean) => fakeCheck(force),
    installUpdate: vi.fn(async () => ({ ok: true })),
    openReleasePage: vi.fn(async () => true),
    openUrl: vi.fn(),
    onUpdateProgress: vi.fn(() => () => {}),
    onUpdateAvailable: vi.fn(() => () => {}),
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
      /* The dark theme's surface token keeps the dark panel value. */
      expect(s).toMatch(/--surface-card:\s*#202733;/);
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
    /* The item editor's Copy verb stays primary blue (not a Save verb). */
    const editor = await read("src/components/clavis/item-editor.tsx");
    expect(editor).toMatch(/variant="primary" icon=\{Copy\}/);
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
