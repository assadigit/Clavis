/**
 * CLAVIS — UX Round 3 S3 pins (M1, U26 — the active-state pastel blue;
 * later blocks in this file carry U24 the star fill and U25 the
 * resizable columns).
 *
 * The MODES (the settings tabs, the shortcut preset chips, the
 * shortcutOpens + language selectors, the category select's chosen
 * option, the document mode toggle's pressed half) wear the new
 * --color-active-* family — tinted, desaturated, lighter than
 * brand-600 — while high-impact CTAs, accent text, the selected-row bar
 * and focus rings KEEP the main blue (a mode is not an action, and
 * selection is not a mode).
 *
 * Source pins follow the §138 convention (CRLF-proof reads of the repo
 * files — jsdom cannot compute CSS, so the color wiring is pinned where
 * it lives); DOM pins render the real components (FAKE data only).
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { SettingsView } from "./settings-view";
import { CategorySelect } from "./ui/category-select";
import { EntryListRow } from "./entry-list/entry-list-row";
import type { ClavisState } from "@/lib/clavis/types";
import type { CallFn } from "@/lib/clavis/client";

vi.mock("@wailsio/runtime", () => ({
  Call: { ByName: vi.fn(async () => ({})) },
  Events: { On: vi.fn(() => () => {}) },
}));

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

/** Read a repo file from the vitest root (frontend/). */
async function read(rel: string): Promise<string> {
  const fs = await import("fs");
  return fs.readFileSync(rel, "utf8");
}

/** §138's CRLF self-proof: the pin must match a Windows-shaped copy too. */
function crlfProof(source: string): string {
  return source.replace(/\r?\n/g, "\r\n");
}

/* ── the token family + the gate ──────────────────────────────────────── */

describe("U26 — the pastel active token family (source-pinned, CRLF-proof)", () => {
  it("the light family defines soft / soft-strong / the on-active text pair / the icon fill", async () => {
    const tokens = await read("src/design-tokens.css");
    for (const t of [tokens, crlfProof(tokens)] as const) {
      expect(t).toMatch(/--color-active-soft: #D8E6FB;/);
      expect(t).toMatch(/--color-active-soft-strong: #C6D9F8;/);
      expect(t).toMatch(/--text-on-active: var\(--brand-700\);/);
      expect(t).toMatch(/--text-on-active-strong: var\(--brand-800\);/);
      expect(t).toMatch(/--color-active-icon: #5B8AE4;/);
    }
  });

  it("the dark family overrides all five tokens (the solid block resolves standalone)", async () => {
    const tokens = await read("src/design-tokens.css");
    /* "html.solid {" (with the brace) matches only the real selector —
       the file's comments mention html.solid without one. */
    const solid = tokens.split("html.solid {")[1] ?? "";
    for (const t of [solid, crlfProof(solid)] as const) {
      expect(t).toMatch(/--color-active-soft: #2E4266;/);
      expect(t).toMatch(/--color-active-soft-strong: #3A5180;/);
      expect(t).toMatch(/--text-on-active: #C9DDFB;/);
      expect(t).toMatch(/--text-on-active-strong: #D3E2FC;/);
      expect(t).toMatch(/--color-active-icon: #79A1E9;/);
    }
  });

  it("the variant + the two aria-state rules reference ONLY tokens (no hex at use sites)", async () => {
    const css = await read("src/globals.css");
    for (const t of [css, crlfProof(css)] as const) {
      expect(t).toMatch(
        /\.clavis-btn-active \{\s*background: var\(--color-active-soft\);\s*color: var\(--text-on-active\);\s*\}/,
      );
      expect(t).toMatch(
        /\.clavis-btn-active:hover \{\s*background: var\(--color-active-soft-strong\);\s*color: var\(--text-on-active-strong\);\s*\}/,
      );
      expect(t).toMatch(
        /\.clavis-mode\[aria-checked="true"\] \{\s*\/\* UX Round 3 S3 \(U26\)[^]*background: var\(--color-active-soft\);\s*color: var\(--text-on-active\);\s*\}/,
      );
      expect(t).toMatch(
        /\.clavis-menu-item\[aria-selected="true"\] \{\s*background: var\(--color-active-soft\);\s*color: var\(--text-on-active\);\s*\}/,
      );
      expect(t).toMatch(
        /\.clavis-menu-item\[aria-selected="true"\]:hover \{\s*background: var\(--color-active-soft-strong\);\s*color: var\(--text-on-active-strong\);\s*\}/,
      );
    }
  });

  it("the contrast gate carries the six new pairs (text 4.5:1, the star's non-text 3:1)", async () => {
    const gate = await read("scripts/check-contrast.mjs");
    for (const t of [gate, crlfProof(gate)] as const) {
      expect(t).toMatch(/fg: "--text-on-active",\s*bg: "--color-active-soft",\s*label: "active chip text \(light\)"/);
      expect(t).toMatch(
        /fg: "--text-on-active-strong",\s*bg: "--color-active-soft-strong",\s*label: "active chip text, hover \(light\)"/,
      );
      expect(t).toMatch(/fg: "--color-active-icon",\s*bg: "--glass-bg",\s*label: "pinned star fill on panel \(light\) — non-text",\s*large: true/);
      expect(t).toMatch(/fg: "--text-on-active",\s*bg: "--color-active-soft",\s*label: "active chip text \(dark\)"/);
      expect(t).toMatch(
        /fg: "--text-on-active-strong",\s*bg: "--color-active-soft-strong",\s*label: "active chip text, hover \(dark\)"/,
      );
      expect(t).toMatch(/fg: "--color-active-icon",\s*bg: "--glass-bg",\s*label: "pinned star fill on panel \(dark\) — non-text",\s*large: true/);
    }
  });

  it("settings-view has NO primary-blue active state left — the sweep is whole (CRLF-proof)", async () => {
    const view = await read("src/components/clavis/settings-view.tsx");
    expect(view).not.toContain("clavis-btn-primary");
    expect(view).not.toMatch(/background: active \? "var\(--color-primary\)"/);
  });
});

/* ── U24 — the favorited star's pastel fill ──────────────────────────── */

/** A minimal flat-row harness: the row renders standalone with no tree
 *  hooks (the same shape the U5 pins ride). */
function renderStarRow(pinned: boolean) {
  render(
    <EntryListRow
      row={{
        kind: "item",
        id: "fake-item-1",
        name: "FAKE GitHub token",
        meta: "",
        isSecret: true,
        pinned,
        shared: 0,
      }}
      index={0}
      selected={false}
      readOnly={false}
      registerRef={() => {}}
      onSelect={vi.fn()}
      copyEntry={vi.fn(async () => true)}
      togglePin={vi.fn()}
    />,
  );
}

describe("U24 — the favorited star fills with the pastel active blue", () => {
  it("the STAR call site rides --color-active-icon for fill AND stroke; the copy VERB keeps the CTA accent (source-pinned, CRLF-proof)", async () => {
    const row = await read("src/components/clavis/entry-list/entry-list-row.tsx");
    for (const t of [row, crlfProof(row)] as const) {
      expect(t).toMatch(/fill=\{row\.pinned \? "var\(--color-active-icon\)" : undefined\}/);
      expect(t).toMatch(/color: row\.pinned \? "var\(--color-active-icon\)" : "var\(--text-muted\)"/);
      /* The §143 mechanism survives: the fill prop only when set. */
      expect(t).not.toMatch(/fill=\{row\.pinned \? "var\(--color-accent-text\)"/);
    }
    /* The row's copy action stays the CTA accent blue (an action, not a
       mode) — U14's pin rides unchanged beside the new one. */
    for (const t of [row, crlfProof(row)] as const) {
      expect(t).toMatch(/color: copied \? "var\(--color-success-text\)" : "var\(--color-accent-text\)"/);
    }
  });

  it("the pinned star's <svg> carries fill=var(--color-active-icon); the unpinned star keeps lucide's outline default", () => {
    renderStarRow(true);
    const star = screen.getByRole("switch", { name: "Unfavorite FAKE GitHub token" });
    const svg = star.querySelector("svg");
    expect(svg!.getAttribute("fill")).toBe("var(--color-active-icon)");
    expect(star.style.color).toBe("var(--color-active-icon)");
    cleanup();
    renderStarRow(false);
    const idle = screen.getByRole("switch", { name: "Favorite FAKE GitHub token" });
    expect(idle.querySelector("svg")!.getAttribute("fill")).toBe("none");
    expect(idle.style.color).toBe("var(--text-muted)");
  });
});

/* ── the U26 DOM fixtures ─────────────────────────────────────────────── */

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

function setupSettings() {
  const call = vi.fn(async () => ({ ok: true, status: 200 })) as unknown as CallFn;
  render(<SettingsView state={state()} call={call} readOnly={false} />);
  return { call };
}

describe("U26 — the MODES wear the pastel active variant (DOM)", () => {
  it("the ACTIVE settings tab wears clavis-btn-active (never the CTA primary); inactive tabs stay glass", () => {
    setupSettings();
    const general = screen.getByRole("tab", { name: "General" }) as HTMLButtonElement;
    const data = screen.getByRole("tab", { name: "Data" }) as HTMLButtonElement;
    expect(general.className).toContain("clavis-btn-active");
    expect(general.className).not.toContain("clavis-btn-primary");
    expect(data.className).toContain("clavis-btn-glass");
    expect(data.className).not.toContain("clavis-btn-active");
  });

  it("the shortcutOpens POPUP default and the ENGLISH language wear the active variant", () => {
    setupSettings();
    const popup = screen.getByRole("radio", { name: "Mini popup" }) as HTMLButtonElement;
    const manager = screen.getByRole("radio", { name: "Full window" }) as HTMLButtonElement;
    expect(popup.className).toContain("clavis-btn-active");
    expect(manager.className).toContain("clavis-btn-glass");
    /* The language pair rides the same variant classes (the inline
       primary styles are gone — the class carries the state). */
    const english = screen.getByRole("button", { name: "English" }) as HTMLButtonElement;
    expect(english.getAttribute("aria-pressed")).toBe("true");
    expect(english.className).toContain("clavis-btn-active");
    expect(english.className).not.toContain("clavis-btn-primary");
    expect(english.style.background).toBe("");
  });

  it("the APPLIED shortcut preset chip wears the active variant; the others stay glass", () => {
    setupSettings();
    const group = screen.getByRole("group", { name: "Shortcut presets" });
    const chips = Array.from(group.querySelectorAll("button")) as HTMLButtonElement[];
    expect(chips.length).toBeGreaterThanOrEqual(4);
    const active = chips.filter((c) => c.getAttribute("aria-pressed") === "true");
    expect(active).toHaveLength(1);
    expect(active[0]!.className).toContain("clavis-btn-active");
    expect(active[0]!.className).not.toContain("clavis-btn-primary");
    for (const c of chips.filter((x) => x.getAttribute("aria-pressed") === "false")) {
      expect(c.className).toContain("clavis-btn-glass");
      expect(c.className).not.toContain("clavis-btn-active");
    }
  });
});

describe("U26 — the category select's chosen option", () => {
  it("the selected option is the aria-selected row and its check carries NO inline accent color", async () => {
    const user = await import("@testing-library/user-event").then((m) => m.default.setup());
    const call = vi.fn(async () => ({ ok: true })) as unknown as CallFn;
    render(
      <CategorySelect
        categoryId="c1"
        onChange={() => {}}
        categories={[
          { id: "c1", name: "FAKE Credentials", sortOrder: 0 },
          { id: "c2", name: "FAKE Servers", sortOrder: 1 },
        ]}
        call={call}
      />,
    );
    /* Open the picker (a real pointer event — useDismiss listens for
       outside pointerdown, and the trigger is inside). */
    await user.click(screen.getByRole("button", { name: /FAKE Credentials/ }));
    const listbox = screen.getByRole("listbox");
    const selected = listbox.querySelector('[aria-selected="true"]') as HTMLElement;
    expect(selected).toBeTruthy();
    expect(selected.getAttribute("aria-selected")).toBe("true");
    const check = selected.querySelector("svg");
    expect(check).toBeTruthy();
    /* The deep-blue check comes from the row's on-active text via
       currentColor — an inline color would beat the pastel chip. Ix's
       own style carries only the glyph's size (width/height/shrink). */
    const style = check!.getAttribute("style") ?? "";
    expect(style).not.toContain("color");
    expect(style).not.toContain("--color-accent-text");
  });
});
