/**
 * CLAVIS — D2 pins (the design-system program's desktop spacing round,
 * 2026-12-27): the entry-list spacing family.
 *
 * Source pins follow the §138 convention (CRLF-proof reads of the repo
 * files — jsdom cannot compute layout, so the geometry wiring is pinned
 * where it lives). The harness probe (scripts/d2-capture.mjs) owns the
 * measured truth (the 46/44/36 A/B densities at the default and minimum
 * windows); these pins own the SHAPE of the system: the token family,
 * the deterministic-height construction, the two-tier rows, the toolbar,
 * the section separation, and the flat-surface boundary (the flat/search
 * rows and the modal stay byte-identical).
 */
import { describe, expect, it } from "vitest";

/** Read a repo file from the vitest root (frontend/). */
async function read(rel: string): Promise<string> {
  const fs = await import("fs");
  return fs.readFileSync(rel, "utf8");
}

/** §138's CRLF self-proof: the pin must match a Windows-shaped copy too. */
function crlfProof(source: string): string {
  return source.replace(/\r?\n/g, "\r\n");
}

async function tokens(): Promise<{ src: string; root: string }> {
  const src = await read("src/design-tokens.css");
  const root = src.split(":root {")[1]?.split("\n}")[0] ?? "";
  return { src, root };
}

describe("D2 — the token family (the tree/list heights land as tokens)", () => {
  /* UX Round 17 D1 re-aimed these four BY NAME (never deleted): the rows
     grew modestly — 46 → 50, the header floor 42 → 46, the entry tile
     34 → 40 — the toolbar stays 42. */
  it("the four spacing tokens: --tree-row-min-h 50 (UX Round 17), the header floor 46, the toolbar 42, the entry tile 40", async () => {
    const { root } = await tokens();
    for (const t of [root, crlfProof(root)] as const) {
      expect(t).toMatch(/--tree-row-min-h: 50px;/);
      expect(t).toMatch(/--tree-header-min-h: 46px;/);
      expect(t).toMatch(/--toolbar-min-h: 42px;/);
      expect(t).toMatch(/--tree-tile: 40px;/);
    }
  });

  it("--btn-min-h stays 36 — the D0 audit's interplay warning honored (the toolbar carries its own height, the app's buttons untouched)", async () => {
    const { root } = await tokens();
    for (const t of [root, crlfProof(root)] as const) {
      expect(t).toMatch(/--btn-min-h: 36px;/);
    }
  });

  it("the 4px scale is untouched (the pack's 'no duplicate spacing system' rule — D2 reuses it, never extends it)", async () => {
    const { root } = await tokens();
    for (const t of [root, crlfProof(root)] as const) {
      expect(t).toMatch(/--space-1: 4px; --space-2: 8px; --space-3: 12px; --space-4: 16px; --space-5: 24px; --space-6: 32px;/);
    }
  });
});

describe("D2 — the deterministic-height construction (the squeeze quirk dies)", () => {
  it("the tree rows' vertical padding halves so the content stack sits under the floors — long lists AND short lists render the token height", async () => {
    const src = await read("src/components/clavis/entry-list/entry-list-row.tsx");
    for (const t of [src, crlfProof(src)] as const) {
      expect(t).toMatch(/padding: tree \? "var\(--space-1\) var\(--space-3\)" : "var\(--space-2\) var\(--space-3\)"/);
    }
    const folder = await read("src/components/clavis/entry-list/tree-row.tsx");
    for (const t of [folder, crlfProof(folder)] as const) {
      expect(t).toMatch(/padding: "var\(--space-1\) var\(--space-3\)"/);
    }
  });

  it("the two-tier floors — group header rows ride --tree-header-min-h, item rows ride --tree-row-min-h, the flat rows keep their own floor", async () => {
    const src = await read("src/components/clavis/entry-list/entry-list-row.tsx");
    for (const t of [src, crlfProof(src)] as const) {
      expect(t).toMatch(/minHeight: tree\r?\n      \? row\.kind === "group"\r?\n        \? "var\(--tree-header-min-h\)"\r?\n        : "var\(--tree-row-min-h\)"\r?\n      : "calc\(var\(--space-4\) \+ var\(--space-4\)\)",/);
    }
    const folder = await read("src/components/clavis/entry-list/tree-row.tsx");
    for (const t of [folder, crlfProof(folder)] as const) {
      expect(t).toMatch(/minHeight: "var\(--tree-header-min-h\)"/);
    }
  });

  it("the tile is a per-seat style pass (--tree-tile on tree ITEM rows only — never a global .clavis-icon-tile change)", async () => {
    const src = await read("src/components/clavis/entry-list/entry-list-row.tsx");
    for (const t of [src, crlfProof(src)] as const) {
      expect(t).toMatch(/style=\{tree && row\.kind === "item" \? \{ width: "var\(--tree-tile\)", height: "var\(--tree-tile\)" \} : undefined\}/);
    }
    /* The shared tile recipe in globals.css keeps the family box on ONE
       token — UX Round 17 D1 re-aimed it by name: the 32px calc became
       --tile-base (36px); the per-seat rule itself is untouched. */
    const css = await read("src/globals.css");
    for (const t of [css, crlfProof(css)] as const) {
      expect(t).toMatch(/\.clavis-icon-tile \{[^}]*width: var\(--tile-base\);/s);
      expect(t).not.toMatch(/--tree-tile/);
    }
  });
});

describe("D2 — the section separation and the toolbar", () => {
  it("the 12px group separation rides the section-start rows' block start (--space-3, logical)", async () => {
    const src = await read("src/components/clavis/entry-list/entry-list-row.tsx");
    for (const t of [src, crlfProof(src)] as const) {
      expect(t).toMatch(/\.\.\.\(tree\?\.sectionStart \? \{ marginBlockStart: "var\(--space-3\)" \} : \{\}\)/);
    }
    const folder = await read("src/components/clavis/entry-list/tree-row.tsx");
    for (const t of [folder, crlfProof(folder)] as const) {
      expect(t).toMatch(/\.\.\.\(props\.sectionStart \? \{ marginBlockStart: "var\(--space-3\)" \} : \{\}\)/);
    }
  });

  it("the sectionStart rule — folders, top-level group headers, and the row after a member run; members themselves never carry it", async () => {
    const src = await read("src/components/clavis/entry-list/tree-view.tsx");
    for (const t of [src, crlfProof(src)] as const) {
      /* Clauses 1-2: folders and top-level group headers. */
      expect(t).toMatch(/const sectionStart =\r?\n            i > 0 &&\r?\n            \(row\.rowKind === "folder" \|\|\r?\n              \(row\.rowKind === "group" && row\.memberOf === null\) \|\|/);
      /* Clause 3: the member run above ended AND this row is not a member
         (row.memberOf === null) — a member row never carries it. */
      expect(t).toMatch(/\(prev\.rowKind !== "folder" && prev\.memberOf !== null && row\.memberOf === null\)\);/);
    }
  });

  it("the toolbar rides --toolbar-min-h: the SearchField's inputStyle pass, the New trigger, and the Clear button (the icon squares untouched)", async () => {
    const list = await read("src/components/clavis/entry-list.tsx");
    for (const t of [list, crlfProof(list)] as const) {
      expect(t).toMatch(/inputStyle=\{\{ minHeight: "var\(--toolbar-min-h\)" \}\}/);
      expect(t).toMatch(/triggerStyle=\{\{ flexShrink: 0, minHeight: "var\(--toolbar-min-h\)" \}\}/);
      /* The Clear button may ellipsize at sub-fit widths (the floor's
         graceful degrade); the New trigger and the squares never do. */
      expect(t).toMatch(/style=\{\{ minHeight: "var\(--toolbar-min-h\)", minWidth: 0 \}\}/);
      expect(t).toMatch(/style=\{\{ flexShrink: 0, padding: "var\(--space-2\)" \}\}/);
    }
    const sf = await read("src/components/clavis/ui/search-field.tsx");
    for (const t of [sf, crlfProof(sf)] as const) {
      expect(t).toMatch(/inputStyle\?: CSSProperties;/);
      expect(t).toMatch(/\.\.\.inputStyle,/);
    }
  });

  it("the list column's padding goes 12px inline / 8px block", async () => {
    const list = await read("src/components/clavis/entry-list.tsx");
    for (const t of [list, crlfProof(list)] as const) {
      expect(t).toMatch(/padding: "var\(--space-2\) var\(--space-3\)"/);
    }
  });
});

describe("D2 — the boundaries hold (the other surfaces stay byte-identical)", () => {
  it("the flat/search rows keep their own floor and padding (a different surface, the D0 audit's own boundary)", async () => {
    const src = await read("src/components/clavis/entry-list/entry-list-row.tsx");
    for (const t of [src, crlfProof(src)] as const) {
      expect(t).toMatch(/"calc\(var\(--space-4\) \+ var\(--space-4\)\)"/);
    }
    /* The copy box rides the 32px control on BOTH surfaces (one row-action
       family, one component); the flat rows' tiles stay the shared 32. */
    expect(src).not.toMatch(/flat.*--tree-tile/);
  });

  it("the SearchField's optional pass renders byte-identically when absent (the manage-items modal's seat)", async () => {
    const modal = await read("src/components/clavis/manage-items-modal.tsx");
    for (const t of [modal, crlfProof(modal)] as const) {
      expect(t).not.toMatch(/inputStyle/);
      expect(t).not.toMatch(/--toolbar-min-h/);
    }
  });

  it("the popup's own row geometry is untouched by D2 (no mobile/popup work — the popup is a separate surface)", async () => {
    const { src } = await tokens();
    for (const t of [src, crlfProof(src)] as const) {
      expect(t).not.toMatch(/--tree-row-min-h.*44px/);
    }
    const popup = await read("src/components/clavis/popup.tsx");
    for (const t of [popup, crlfProof(popup)] as const) {
      expect(t).not.toMatch(/--toolbar-min-h/);
      expect(t).not.toMatch(/--tree-tile/);
      expect(t).not.toMatch(/--tree-header/);
    }
  });
});
