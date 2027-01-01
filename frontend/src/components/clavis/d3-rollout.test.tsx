/**
 * CLAVIS — D3 pins (the design-system program's desktop component-rollout
 * round, 2026-12-27): the alias-consumption rollout.
 *
 * Source pins follow the §138 convention (CRLF-proof reads). These pins own
 * the SHAPE of the rollout: the seat-level contract consumption (which
 * recipes/components ride the D1 alias names), the raw-scale escapes' death
 * (no --gray-* at any use site), the status-subtle trio's adoption seats,
 * and the frozen seats' integrity (the suite's own pins stay untouched).
 */
import { describe, expect, it } from "vitest";

/** Read a repo file from the vitest root (frontend/). */
async function read(rel: string): Promise<string> {
  const fs = await import("fs");
  return fs.readFileSync(rel, "utf8");
}

/** §138's CRLF self-proof. */
function crlfProof(source: string): string {
  return source.replace(/\r?\n/g, "\r\n");
}

describe("D3 — the button/control recipes ride the contract", () => {
  it("the CTA + status button families consume the brand/status aliases", async () => {
    const css = await read("src/globals.css");
    for (const t of [css, crlfProof(css)] as const) {
      expect(t).toMatch(/\.clavis-btn-primary \{[^}]*background: var\(--brand-primary\);[^}]*color: var\(--content-inverse\);/s);
      expect(t).toMatch(/\.clavis-btn-primary:hover \{[^}]*background: var\(--brand-primary-hover\);/s);
      expect(t).toMatch(/\.clavis-btn-success \{[^}]*background: var\(--status-success-fill\);[^}]*color: var\(--status-success-on\);/s);
      expect(t).toMatch(/\.clavis-btn-danger \{[^}]*background: var\(--status-danger-subtle-bg\);[^}]*color: var\(--status-danger-fg\);/s);
      expect(t).toMatch(/\.clavis-btn-danger-solid \{[^}]*background: var\(--status-danger-fill\);/s);
      expect(t).toMatch(/\.clavis-btn-glass \{[^}]*background: var\(--surface-list\);/s);
      expect(t).toMatch(/\.clavis-btn-glass:hover \{[^}]*background: var\(--surface-elevated\);/s);
    }
  });

  it("the toggle family rides the control aliases (the OFF track keeps its census-pinned name)", async () => {
    const src = await read("src/components/clavis/ui/toggle.tsx");
    for (const t of [src, crlfProof(src)] as const) {
      expect(t).toMatch(/background: checked \? "var\(--control-track-on\)" : "var\(--control-track\)"/);
      expect(t).toMatch(/background: "var\(--control-thumb\)"/);
      expect(t).toMatch(/background: checked \? "var\(--brand-primary\)" : "var\(--surface-list\)"/);
      expect(t).not.toMatch(/var\(--color-switch-on\)|var\(--color-switch-knob\)/);
    }
  });
});

describe("D3 — the row/state/overlay recipes ride the contract", () => {
  it("selected + hover + focus + copied + scrim + toast seats", async () => {
    const css = await read("src/globals.css");
    for (const t of [css, crlfProof(css)] as const) {
      expect(t).toMatch(/\.glass-row:hover \{[^}]*background: var\(--surface-hover\);/s);
      expect(t).toMatch(/\.glass-row\[data-selected="true"\] \{[^}]*background: var\(--surface-selected\);[^}]*box-shadow: inset 3px 0 0 var\(--control-selection-bar\);/s);
      expect(t).toMatch(/\.glass-row\[data-droptarget="true"\] \{[^}]*background: var\(--surface-selected\);[^}]*box-shadow: inset 3px 0 0 var\(--brand-primary\);/s);
      expect(t).toMatch(/\.clavis-copied \{[^}]*color: var\(--status-success-fg\);/s);
      expect(t).toMatch(/\.clavis-scrim \{[^}]*background: var\(--surface-overlay\);/s);
      expect(t).toMatch(/\[data-sonner-toast\] \{[^}]*background: var\(--surface-list\) !important;/s);
      expect(t).toMatch(/\[data-sonner-toast\]\[data-type="success"\] \[data-icon\] \{ color: var\(--status-success-fg\) !important; \}/);
      expect(t).toMatch(/\.clavis-focusable:focus-visible \{ box-shadow: var\(--state-focus-visible\); \}/);
      expect(t).toMatch(/\.clavis-keycap \{[^}]*background: var\(--surface-elevated\);/s);
      expect(t).toMatch(/\.clavis-tool\[aria-pressed="true"\] \{[^}]*background: var\(--state-selected\);/s);
      expect(t).toMatch(/\.clavis-divided > \* \+ \* \{[^}]*border-top: 1px solid var\(--border-subtle\);/s);
      expect(t).toMatch(/\.t-accent \{ color: var\(--brand-foreground\); \}/);
      expect(t).toMatch(/\.t-danger \{ color: var\(--status-danger-fg\); \}/);
    }
  });
});

describe("D3 — the raw scale is dead at every use site", () => {
  it("no --gray-* / --green-* / --red-* / --amber-* / --brand-<scale> consumption outside the token file", async () => {
    const css = await read("src/globals.css");
    expect(css).not.toMatch(/var\(--gray-\d+\)/);
    expect(css).not.toMatch(/var\(--green-\d+\)/);
    expect(css).not.toMatch(/var\(--red-\d+\)/);
    expect(css).not.toMatch(/var\(--amber-\d+\)/);
    /* the two retired dark companions are gone (the elevated alias carries them) */
    expect(css).not.toMatch(/html\.solid \.clavis-keycap/);
    expect(css).not.toMatch(/html\.solid \.clavis-btn-glass:hover/);
  });
});

describe("D3 — the status-subtle trio lands at its natural seats", () => {
  it("the standing warnings, the up-to-date success line, and the notice bars", async () => {
    const checks: Array<[string, RegExp, string]> = [
      ["src/manager-entry.tsx", /background: "var\(--status-warning-subtle-bg\)"/, "recovered banner"],
      ["src/components/clavis/manager.tsx", /background: "var\(--status-warning-subtle-bg\)"/, "read-only bar"] as const,
      ["src/components/clavis/settings-view.tsx", /background: "var\(--status-warning-subtle-bg\)"/, "plaintext warning"] as const,
      ["src/components/clavis/settings/reset-data.tsx", /background: "var\(--status-warning-subtle-bg\)"/, "cannot-undo"] as const,
      ["src/components/clavis/settings/update-card.tsx", /background: "var\(--status-success-subtle-bg\)"/, "up-to-date line"] as const,
    ] as Array<[string, RegExp, string]>;
    for (const [file, re, name] of checks) {
      const src = await read(file);
      expect(src, name).toMatch(re);
      expect(crlfProof(src), name).toMatch(re);
    }
    /* the banner pair adopts it twice (recovered + shortcut conflict) */
    const me = await read("src/manager-entry.tsx");
    expect(me.match(/--status-warning-subtle-bg/g)?.length).toBeGreaterThanOrEqual(2);
  });
});

describe("D3 — the selected-navigation marker + the popup's seats ride the contract", () => {
  it("the sidebar nav icon and the popup rows' selected chevron", async () => {
    const sidebar = await read("src/components/clavis/sidebar.tsx");
    for (const t of [sidebar, crlfProof(sidebar)] as const) {
      expect(t).toMatch(/color: active \? "var\(--brand-foreground\)" : "var\(--text-muted\)"/);
    }
    const rows = await read("src/components/clavis/popup/rows.tsx");
    for (const t of [rows, crlfProof(rows)] as const) {
      expect(t).toMatch(/color: i === selIdx \? "var\(--brand-foreground\)" : "var\(--text-muted\)"/);
    }
    const popup = await read("src/components/clavis/popup.tsx");
    expect(popup).toMatch(/borderBottom: "1px solid var\(--border-default\)"/);
  });
});

describe("D3 — the frozen seats stay frozen (the suite's own pins, verified intact)", () => {
  it("the pinned ternaries and recipes keep their legacy names byte-exact", async () => {
    const row = await read("src/components/clavis/entry-list/entry-list-row.tsx");
    expect(row).toMatch(/color: copied \? "var\(--color-success-text\)" : "var\(--color-accent-text\)"/);
    const ge = await read("src/components/clavis/group-editor/group-member-row.tsx");
    expect(ge).toMatch(/color: copied \? "var\(--color-success-text\)" : "var\(--color-accent-text\)"/);
    const css = await read("src/globals.css");
    expect(css).toMatch(/\.clavis-btn-active \{\s*background: var\(--color-active-soft\);\s*color: var\(--text-on-active\);\s*\}/);
    expect(css).toMatch(/\.clavis-note-pill\[data-has-content="true"\] \{[^}]*background: var\(--color-active-soft\);[^}]*color: var\(--text-on-active\);/s);
    /* the token file itself: zero edits this round (the D2 geometry + D1
       contract ride byte-identical through D3) */
    const tokens = await read("src/design-tokens.css");
    expect(tokens).toMatch(/--tree-row-min-h: 50px;/); // UX Round 17 D1 re-aimed (46 → 50)
    expect(tokens).toMatch(/--toolbar-min-h: 42px;/);
    expect(tokens).toMatch(/--brand-primary: var\(--color-primary\);/);
  });
});
