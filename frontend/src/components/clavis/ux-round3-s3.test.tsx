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
import { useState } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { SettingsView } from "./settings-view";
import { CategorySelect } from "./ui/category-select";
import { EntryListRow } from "./entry-list/entry-list-row";
import { Manager } from "./manager";
import { ColumnResizer } from "./column-resizer";
import {
  DETAIL_WIDTH_MIN,
  LIST_WIDTH_DEFAULT,
  LIST_WIDTH_MAX,
  LIST_WIDTH_MIN,
  SIDEBAR_WIDTH_DEFAULT,
  SIDEBAR_WIDTH_MAX,
  SIDEBAR_WIDTH_MIN,
  normalizeListWidth,
  normalizeSidebarWidth,
} from "./column-sizes";
import type { ClavisState } from "@/lib/clavis/types";
import type { CallFn } from "@/lib/clavis/client";

vi.mock("@wailsio/runtime", () => ({
  Call: { ByName: vi.fn(async () => ({})) },
  Events: { On: vi.fn(() => () => {}) },
}));

vi.mock("sonner", () => ({
  Toaster: () => null,
  toast: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn(), dismiss: vi.fn() }),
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
      /* D1 (2026-12-27): the ON-chip family re-pointed to the DEEP
         brand-blue family — #24457C resting / #2C4F8C hover with the pale
         family-blue text pair (7.2:1 / 6.6:1); the desaturated-navy
         #2E4266/#3A5180 + #C9DDFB/#D3E2FC retired. */
      expect(t).toMatch(/--color-active-soft: #24457C;/);
      expect(t).toMatch(/--color-active-soft-strong: #2C4F8C;/);
      expect(t).toMatch(/--text-on-active: #D3E2FC;/);
      expect(t).toMatch(/--text-on-active-strong: #DDE9FF;/);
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
    /* Round 10: the ROW copy verb reverts to the accent pair (U14's
       own bytes); the header CTA carries the blue-fill treatment. */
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

/* ── U25 — the fluid, resizable columns ────────────────────────────────── */

describe("U25 — the clamp constants and the 800px contract", () => {
  it("the clamps hold the spec's list pair; Round 13 rebalances the sidebar's", () => {
    expect(SIDEBAR_WIDTH_MIN).toBe(140);
    /* UX Round 13 (the owner's e34.png report): the sidebar's max rises
       280 → 340 so the owner can drag the wider sidebar they asked for. */
    expect(SIDEBAR_WIDTH_MAX).toBe(340);
    expect(LIST_WIDTH_MIN).toBe(240);
    expect(LIST_WIDTH_MAX).toBe(560);
    /* UX Round 13 (the e34 rebalance): "sidebar has more width and
       central part less" — the sidebar's default grows 224 → 280, the
       list's yields 416 → 336, and the detail column gains the
       difference at the default 1000×680 window (360 → 384 — where the
       rich toolbar's honest-floor scrollbar lived; DECISIONS §172). */
    expect(SIDEBAR_WIDTH_DEFAULT).toBe(280);
    expect(LIST_WIDTH_DEFAULT).toBe(336);
  });

  it("the 800px window-min contract holds by the DYNAMIC formula (UX Round 15)", () => {
    /* The manager window is MinWidth 800 (main.go). UX Round 15 raised the
       detail floor 160 → 280 (565656.png — the crushed detail) and made the
       resizer maxes dynamic (manager.tsx): a drag stops when the detail
       would go below the floor. The static worst-case pair can now exceed
       the window (340+240+280=860) — the contract is the FORMULA: at any
       window ≥ 800, the dynamic sidebar max never drops below its own
       floor, and the default fit (sidebar 280 + the list at its floor +
       detail 280) lands exactly at the window min. */
    const at = (win: number) => Math.max(SIDEBAR_WIDTH_MIN, Math.min(SIDEBAR_WIDTH_MAX, win - LIST_WIDTH_MIN - DETAIL_WIDTH_MIN));
    expect(at(800)).toBeGreaterThanOrEqual(SIDEBAR_WIDTH_MIN);
    expect(at(1200)).toBe(SIDEBAR_WIDTH_MAX);
    expect(SIDEBAR_WIDTH_DEFAULT + LIST_WIDTH_MIN + DETAIL_WIDTH_MIN).toBe(800);
    /* The detail floor is the token's own value (the aside rides it). */
    expect(DETAIL_WIDTH_MIN).toBe(280);
  });

  it("the normalizers clamp + default (the settings fields are read never-raw)", () => {
    expect(normalizeSidebarWidth(undefined)).toBe(280);
    expect(normalizeSidebarWidth(0)).toBe(280);
    expect(normalizeSidebarWidth(-5)).toBe(280);
    expect(normalizeSidebarWidth(150)).toBe(150);
    expect(normalizeSidebarWidth(999)).toBe(340);
    expect(normalizeSidebarWidth(100)).toBe(140);
    expect(normalizeListWidth(undefined)).toBe(336);
    expect(normalizeListWidth(0)).toBe(336);
    expect(normalizeListWidth(999)).toBe(560);
    expect(normalizeListWidth(200)).toBe(240);
    expect(normalizeListWidth(430)).toBe(430);
  });

  it("the columns carry the constants' shape when no width passes (source, CRLF-proof)", async () => {
    const sidebar = await read("src/components/clavis/sidebar.tsx");
    const list = await read("src/components/clavis/entry-list.tsx");
    for (const t of [sidebar, crlfProof(sidebar)] as const) {
      /* UX Round 13: the fallback rides the constant (the one source of
         truth) instead of the retired token-math calc. */
      expect(t).toMatch(/width: width !== undefined \? `\$\{width\}px` : `\$\{SIDEBAR_WIDTH_DEFAULT\}px`/);
      expect(t).toMatch(/flexShrink: 0/);
    }
    for (const t of [list, crlfProof(list)] as const) {
      expect(t).toMatch(/`min\(100%, \$\{LIST_WIDTH_DEFAULT\}px\)`/);
      expect(t).toMatch(/\.\.\.\(width !== undefined \? \{ flexShrink: 1, minWidth: "var\(--col-list-min\)" \} : \{\}\)/);
    }
  });

  it("the manager mounts BOTH handles + the detail floor, and the locale carries the keys (source, CRLF-proof)", async () => {
    const manager = await read("src/components/clavis/manager.tsx");
    for (const t of [manager, crlfProof(manager)] as const) {
      expect(t).toMatch(/ariaLabel=\{t\.shell\.resizeSidebarAria\}/);
      expect(t).toMatch(/ariaLabel=\{t\.shell\.resizeListAria\}/);
      expect(t).toMatch(/hint=\{t\.shell\.resizeHint\}/);
      expect(t).toMatch(/onLive=\{setSidebarWidth\}/);
      expect(t).toMatch(/onLive=\{setListWidth\}/);
      expect(t).toMatch(/onCommit=\{persistWidths\}/);
      expect(t).toMatch(/onReset=\{resetColumnWidths\}/);
      expect(t).toMatch(/minWidth: "var\(--col-detail-min\)"/);
      /* The reset writes explicit 0s — the omitempty default, the keys
         drop from the vault. */
      expect(t).toMatch(/patch: \{ sidebarWidth: 0, listWidth: 0 \}/);
    }
    const en = await read("src/lib/clavis/locales/en.ts");
    const fa = await read("src/lib/clavis/locales/fa.ts");
    for (const t of [en, crlfProof(en)] as const) {
      expect(t).toMatch(/resizeHint: "Drag to resize · double-click to reset"/);
      expect(t).toMatch(/resizeSidebarAria: "Sidebar width"/);
      expect(t).toMatch(/resizeListAria: "Entry list width"/);
    }
    for (const t of [fa, crlfProof(fa)] as const) {
      expect(t).toMatch(/resizeHint: "برای تغییر اندازه بکشید · دوبار کلیک برای بازنشانی"/);
      expect(t).toMatch(/resizeSidebarAria: "عرض ستون کناری"/);
      expect(t).toMatch(/resizeListAria: "عرض فهرست ورودی‌ها"/);
    }
  });

  it("the handle source: role=separator + aria values + the logical RTL factor + the physical arrows (CRLF-proof)", async () => {
    const resizer = await read("src/components/clavis/column-resizer.tsx");
    for (const t of [resizer, crlfProof(resizer)] as const) {
      expect(t).toMatch(/role="separator"/);
      expect(t).toMatch(/aria-orientation="vertical"/);
      expect(t).toMatch(/aria-valuemin=\{min\}/);
      expect(t).toMatch(/aria-valuemax=\{max\}/);
      expect(t).toMatch(/aria-valuenow=\{width\}/);
      expect(t).toMatch(/title=\{hint\}/);
      /* The logical drag delta inverts in RTL. */
      expect(t).toMatch(/\* \(isRTL\(\) \? -1 : 1\)/);
      /* The keyboard arrows are PHYSICAL (RTL flips the logical
         direction), Home/End jump to the clamp min/max. */
      expect(t).toMatch(/e\.key === "ArrowRight"\) next = width \+ \(isRTL\(\) \? -COLUMN_KEY_STEP : COLUMN_KEY_STEP\)/);
      expect(t).toMatch(/e\.key === "Home"\) next = min/);
      expect(t).toMatch(/e\.key === "End"\) next = max/);
      expect(t).toMatch(/onDoubleClick=\{onReset\}/);
    }
    const css = await read("src/globals.css");
    for (const t of [css, crlfProof(css)] as const) {
      expect(t).toMatch(/\.clavis-col-resizer \{/);
      expect(t).toMatch(/cursor: col-resize;/);
      expect(t).toMatch(/touch-action: none;/);
      expect(t).toMatch(/inline-size: var\(--col-resize-hit\);/);
      expect(t).toMatch(/margin-inline: calc\(var\(--col-resize-hit\) \/ -2\);/);
      expect(t).toMatch(/z-index: 20;/);
      expect(t).toMatch(/\.clavis-col-resizer:hover \.clavis-col-grip,/);
    }
  });
});

/* ---- the U25 DOM pins ---- */

function resizerHarness(width = 224) {
  const onLive = vi.fn();
  const onCommit = vi.fn();
  const onReset = vi.fn();
  const view = render(
    <ColumnResizer
      ariaLabel="Sidebar width"
      hint="Drag to resize · double-click to reset"
      width={width}
      min={SIDEBAR_WIDTH_MIN}
      max={SIDEBAR_WIDTH_MAX}
      onLive={onLive}
      onCommit={onCommit}
      onReset={onReset}
    />,
  );
  return { onLive, onCommit, onReset, view };
}

describe("U25 — the handle's own semantics + gestures (DOM)", () => {
  afterEach(() => {
    document.documentElement.dir = "ltr";
  });

  it("renders the focusable separator with its clamp values + the §129 tooltip", () => {
    const { view } = resizerHarness(224);
    const sep = view.getByRole("separator", { name: "Sidebar width" }) as HTMLElement;
    expect(sep.getAttribute("aria-orientation")).toBe("vertical");
    expect(sep.getAttribute("aria-valuemin")).toBe("140");
    expect(sep.getAttribute("aria-valuemax")).toBe("340");
    expect(sep.getAttribute("aria-valuenow")).toBe("224");
    expect(sep.tabIndex).toBe(0);
    expect(sep.getAttribute("title")).toBe("Drag to resize · double-click to reset");
    /* The grip affordance exists inside the strip, hidden until
       hover/focus/drag (the CSS owns the reveal — pinned above). */
    expect(sep.querySelector(".clavis-col-grip")).toBeTruthy();
  });

  it("the POINTER drag: logical delta, clamped live, committed on release", () => {
    const { onLive, onCommit, view } = resizerHarness(224);
    const sep = view.getByRole("separator");
    fireEvent.pointerDown(sep, { pointerId: 1, clientX: 300, pointerType: "mouse", button: 0 });
    /* +50px toward inline-end → the width grows live (clamped). */
    fireEvent.pointerMove(sep, { pointerId: 1, clientX: 350 });
    expect(onLive).toHaveBeenLastCalledWith(274);
    /* Past the clamp: the width pins at 340 (Round 13's raised max),
       never beyond. */
    fireEvent.pointerMove(sep, { pointerId: 1, clientX: 500 });
    expect(onLive).toHaveBeenLastCalledWith(340);
    fireEvent.pointerUp(sep, { pointerId: 1, clientX: 500 });
    expect(onCommit).toHaveBeenCalledTimes(1);
  });

  it("RTL inverts the drag: the delta is logical, measured from the drag ORIGIN", () => {
    document.documentElement.dir = "rtl";
    const { onLive, view } = resizerHarness(224);
    const sep = view.getByRole("separator");
    fireEvent.pointerDown(sep, { pointerId: 1, clientX: 300, pointerType: "mouse", button: 0 });
    /* The same physical +50 move now reads as the logical −50 (the
       boundary's meaning mirrors), so the column SHRINKS. */
    fireEvent.pointerMove(sep, { pointerId: 1, clientX: 350 });
    expect(onLive).toHaveBeenLastCalledWith(174);
    /* Physical left 40px from the ORIGIN → logical +40 → grows (the
       delta is never incremental — a jittery pointer cannot drift). */
    fireEvent.pointerMove(sep, { pointerId: 1, clientX: 260 });
    expect(onLive).toHaveBeenLastCalledWith(264);
  });

  it("the KEYBOARD: ±8px arrows (physical, RTL-flipped), Home/End at the clamps", () => {
    /* The stateful shape the manager really uses — the width prop feeds
       back through the parent's state, so the steps compound. */
    const onCommit = vi.fn();
    function StatefulResizer() {
      const [width, setWidth] = useState(224);
      return (
        <ColumnResizer
          ariaLabel="Sidebar width"
          hint="Drag to resize · double-click to reset"
          width={width}
          min={SIDEBAR_WIDTH_MIN}
          max={SIDEBAR_WIDTH_MAX}
          onLive={setWidth}
          onCommit={onCommit}
          onReset={vi.fn()}
        />
      );
    }
    const view = render(<StatefulResizer />);
    const sep = view.getByRole("separator") as HTMLElement;
    expect(sep.getAttribute("aria-valuenow")).toBe("224");
    fireEvent.keyDown(sep, { key: "ArrowRight" });
    expect(sep.getAttribute("aria-valuenow")).toBe("232");
    fireEvent.keyDown(sep, { key: "ArrowLeft" });
    expect(sep.getAttribute("aria-valuenow")).toBe("224");
    fireEvent.keyDown(sep, { key: "End" });
    expect(sep.getAttribute("aria-valuenow")).toBe("340");
    fireEvent.keyDown(sep, { key: "Home" });
    expect(sep.getAttribute("aria-valuenow")).toBe("140");
    expect(onCommit).toHaveBeenCalledTimes(4);
    /* RTL: the physical arrows keep their meaning — ArrowLeft now GROWS
       the owned column (+8 off the min clamp), ArrowRight shrinks it
       back (the logical mapping flips). */
    document.documentElement.dir = "rtl";
    fireEvent.keyDown(sep, { key: "ArrowLeft" });
    expect(sep.getAttribute("aria-valuenow")).toBe("148");
    fireEvent.keyDown(sep, { key: "ArrowRight" });
    expect(sep.getAttribute("aria-valuenow")).toBe("140");
    /* And the min clamp holds under RTL arrows too. */
    fireEvent.keyDown(sep, { key: "ArrowRight" });
    expect(sep.getAttribute("aria-valuenow")).toBe("140");
  });

  it("double-click resets BOTH widths (the parent's onReset)", () => {
    const { onReset, view } = resizerHarness(250);
    fireEvent.doubleClick(view.getByRole("separator"));
    expect(onReset).toHaveBeenCalledTimes(1);
  });
});

/* ---- the manager wiring ---- */

function managerState(settingsExtra: Record<string, unknown> = {}): ClavisState {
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
        ...settingsExtra,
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

function setupManager(settingsExtra: Record<string, unknown> = {}) {
  const call = vi.fn(async () => ({ ok: true, status: 200 })) as unknown as CallFn;
  const view = render(
    <Manager
      state={managerState(settingsExtra)}
      call={call}
      readOnly={false}
      filter={{ view: "all" } as never}
      setFilter={vi.fn()}
      query=""
      setQuery={vi.fn()}
      selection={null}
      setSelection={vi.fn()}
      creating={null}
      setCreating={vi.fn()}
      onHide={vi.fn()}
      deleteEntry={vi.fn()}
    />,
  );
  return { call, view };
}

describe("U25 — the manager's columns (DOM)", () => {
  afterEach(() => {
    document.documentElement.dir = "ltr";
  });

  it("the two handles mount with the seeded widths; the columns wear them; absent settings = the Round 13 defaults", () => {
    const { view } = setupManager();
    const sidebarHandle = view.getByRole("separator", { name: "Sidebar width" }) as HTMLElement;
    const listHandle = view.getByRole("separator", { name: "Entry list width" }) as HTMLElement;
    expect(sidebarHandle.getAttribute("aria-valuenow")).toBe("280");
    expect(listHandle.getAttribute("aria-valuenow")).toBe("336");
    const sidebar = view.container.querySelector(".clavis-sidebar-col") as HTMLElement;
    expect(sidebar.style.width).toBe("280px");
    const list = view.container.querySelector('section[aria-label="Entry list"]') as HTMLElement;
    expect(list).toBeTruthy();
    expect(list.style.width).toBe("min(100%, 336px)");
    expect(list.style.minWidth).toBe("var(--col-list-min)");
    const detail = view.container.querySelector(".clavis-detail-col") as HTMLElement;
    expect(detail.style.minWidth).toBe("var(--col-detail-min)");
  });

  it("STORED widths seed the columns (the per-device settings fields, read through the normalizer)", () => {
    const { view } = setupManager({ sidebarWidth: 180, listWidth: 500 });
    const sidebar = view.container.querySelector(".clavis-sidebar-col") as HTMLElement;
    expect(sidebar.style.width).toBe("180px");
    const list = view.container.querySelector('section[aria-label="Entry list"]') as HTMLElement;
    expect(list.style.width).toBe("min(100%, 500px)");
    /* Out-of-range stored values clamp at read (the vault never
       smuggles a degenerate layout in). */
    const clamped = setupManager({ sidebarWidth: 999, listWidth: 100 });
    const sidebar2 = clamped.view.container.querySelector(".clavis-sidebar-col") as HTMLElement;
    expect(sidebar2.style.width).toBe("340px");
    const list2 = clamped.view.container.querySelector('section[aria-label="Entry list"]') as HTMLElement;
    expect(list2.style.width).toBe("min(100%, 240px)");
  });

  it("the LIVE drag re-layouts the real sidebar column (pointer events on the real handle)", () => {
    const { view } = setupManager();
    const sidebar = view.container.querySelector(".clavis-sidebar-col") as HTMLElement;
    const handle = view.getByRole("separator", { name: "Sidebar width" });
    fireEvent.pointerDown(handle, { pointerId: 3, clientX: 200, pointerType: "mouse", button: 0 });
    /* +48px from the Round 13 default (280) → 328. */
    fireEvent.pointerMove(handle, { pointerId: 3, clientX: 248 });
    expect(sidebar.style.width).toBe("328px");
    fireEvent.pointerUp(handle, { pointerId: 3, clientX: 248 });
    expect(sidebar.style.width).toBe("328px");
  });

  it("the keyboard steps the LIST column ±8px through the real handle", () => {
    const { view } = setupManager();
    const list = view.container.querySelector('section[aria-label="Entry list"]') as HTMLElement;
    const handle = view.getByRole("separator", { name: "Entry list width" });
    fireEvent.keyDown(handle, { key: "ArrowRight" });
    expect(list.style.width).toBe("min(100%, 344px)");
    fireEvent.keyDown(handle, { key: "Home" });
    expect(list.style.width).toBe("min(100%, 240px)");
    fireEvent.keyDown(handle, { key: "End" });
    /* UX Round 15: the resizer maxes are DYNAMIC (the detail's 280px
       floor): at jsdom's 1024px window the list maxes at
       1024 − sidebar 280 − detail 280 = 464. */
    expect(list.style.width).toBe("min(100%, 464px)");
  });

  it("double-click resets BOTH columns and persists the omitempty 0s; a drag commits the debounced patch", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      const { call, view } = setupManager();
      const sidebar = view.container.querySelector(".clavis-sidebar-col") as HTMLElement;
      const list = view.container.querySelector('section[aria-label="Entry list"]') as HTMLElement;
      /* Drag both off the defaults first. */
      const sHandle = view.getByRole("separator", { name: "Sidebar width" });
      fireEvent.pointerDown(sHandle, { pointerId: 1, clientX: 0, pointerType: "mouse", button: 0 });
      fireEvent.pointerMove(sHandle, { pointerId: 1, clientX: 60 });
      fireEvent.pointerUp(sHandle, { pointerId: 1, clientX: 60 });
      const lHandle = view.getByRole("separator", { name: "Entry list width" });
      fireEvent.keyDown(lHandle, { key: "End" });
      expect(sidebar.style.width).toBe("340px");
      /* UX Round 15: the resizer maxes are DYNAMIC (the detail's 280px
       floor): at jsdom's 1024px window the list maxes at
       1024 − sidebar 280 − detail 280 = 464. */
    expect(list.style.width).toBe("min(100%, 404px)");
      /* The debounced persistence beat lands 400ms after the change. */
      expect(call).not.toHaveBeenCalled();
      await vi.advanceTimersByTimeAsync(450);
      /* UX Round 15: the End-key drag lands at the DYNAMIC max (464 at
         jsdom's 1024px window), and that is what persists. */
      expect(call).toHaveBeenCalledWith("updateSettings", {
        patch: { sidebarWidth: 340, listWidth: 404 },
      });
      /* The reset: both columns return to the Round 13 widths and the
         patch sends the explicit 0s (the keys drop from the vault). */
      vi.mocked(call).mockClear();
      fireEvent.doubleClick(sHandle);
      expect(sidebar.style.width).toBe("280px");
      expect(list.style.width).toBe("min(100%, 336px)");
      expect(call).toHaveBeenCalledWith("updateSettings", {
        patch: { sidebarWidth: 0, listWidth: 0 },
      });
    } finally {
      vi.useRealTimers();
    }
  });

  it("a vault switch re-seeds the widths from the fresh settings (the effect's one job)", () => {
    const { view } = setupManager();
    const sidebar = view.container.querySelector(".clavis-sidebar-col") as HTMLElement;
    expect(sidebar.style.width).toBe("280px");
    view.rerender(
      <Manager
        state={managerState({ sidebarWidth: 260, listWidth: 300 })}
        call={vi.fn(async () => ({ ok: true, status: 200 })) as unknown as CallFn}
        readOnly={false}
        filter={{ view: "all" } as never}
        setFilter={vi.fn()}
        query=""
        setQuery={vi.fn()}
        selection={null}
        setSelection={vi.fn()}
        creating={null}
        setCreating={vi.fn()}
        onHide={vi.fn()}
        deleteEntry={vi.fn()}
      />,
    );
    expect(sidebar.style.width).toBe("260px");
    const list = view.container.querySelector('section[aria-label="Entry list"]') as HTMLElement;
    expect(list.style.width).toBe("min(100%, 300px)");
  });
});
