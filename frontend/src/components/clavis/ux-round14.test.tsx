/**
 * CLAVIS — UX Round 14 pins (2026-12-25, the owner's eleven asks;
 * docs/specs/ux-round-14.md is the contract).
 *
 * CHECKPOINT 1 — the shapes:
 *   A1 (1.png) the row copy affordance grows to the drawn size + the pale
 *      modern --shadow-action elevation (new tokens, never inline hex);
 *   A2 (2.png) the avatar family — the picker trigger joins the
 *      square-border icon tier while the heading's lg tile becomes the
 *      PROMINENT one (the stronger 1.5px line + the same pale shadow;
 *      the 48/34 ladder kills the "avatar twins" reading).
 *
 * jsdom cannot compute layout (§138) — the BOX truth (36px row copy, 34px
 * trigger, 48px tile, the painted shadows) rides this round's harness
 * probe (scripts/r14-capture.mjs, BEFORE/AFTER both themes). What pins
 * here: the source rules and the DOM class/prop truth. CRLF-proof (§138).
 */
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { EntryListRow } from "./entry-list/entry-list-row";
import { ItemEditor } from "./item-editor";
import type { ClavisState, Item } from "@/lib/clavis/types";
import type { CallFn } from "@/lib/clavis/client";

vi.mock("@wailsio/runtime", () => ({
  Call: { ByName: vi.fn(async () => ({})) },
  Events: { On: vi.fn(() => () => {}) },
}));

vi.mock("sonner", () => ({
  Toaster: () => null,
  toast: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn(), dismiss: vi.fn() }),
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

/* ---- fake data (FAKE-* only) ---- */

function item(): Item {
  return {
    id: "fake-item-1",
    name: "FAKE GitHub token",
    key: "GITHUB_TOKEN",
    value: "",
    valueLast4: "tOKn",
    note: "fake note",
    categoryId: "c1",
    tags: ["github"],
    isSecret: true,
    pinned: false,
    useCount: 3,
    lastUsedAt: "2025-01-02T00:00:00.000Z",
    createdAt: "2025-01-01T00:00:00.000Z",
    updatedAt: "2025-01-01T00:00:00.000Z",
    deletedAt: null,
    fields: [{ name: "City" }],
  };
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
      items: [item()],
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

function mountRow() {
  render(
    <EntryListRow
      row={{
        kind: "item",
        id: "fake-item-1",
        name: "FAKE GitHub token",
        meta: "",
        isSecret: true,
        pinned: false,
        shared: 0,
      }}
      index={0}
      selected={false}
      readOnly={false}
      registerRef={() => {}}
      onSelect={() => {}}
      copyEntry={vi.fn(async () => true)}
      togglePin={() => {}}
    />,
  );
}

function mountEditor(readOnly = false) {
  const call = vi.fn(async (action: string) => {
    if (action === "getValue") {
      return { ok: true, status: 200, value: "FAKE-VALUE-1234567890" };
    }
    return { ok: true, status: 200 };
  }) as unknown as CallFn;
  render(
    <ItemEditor
      mode="edit"
      state={state()}
      call={call}
      readOnly={readOnly}
      item={item()}
      onDone={vi.fn()}
      onSelectEntry={vi.fn()}
      deleteEntry={vi.fn()}
      onCancelCreate={vi.fn()}
    />,
  );
  return { call };
}

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.useRealTimers();
});

/* ── A1 — the pale action elevation: the tokens (source) ──────────────── */

describe("UX Round 14 A1 — the --shadow-action tokens (source)", () => {
  it("both tokens live in design-tokens.css — the light pair, the dark pair, and the solid theme re-points", async () => {
    const css = await read("src/design-tokens.css");
    for (const t of [css, crlfProof(css)] as const) {
      expect(t).toMatch(
        /--shadow-action: 0 1px 2px rgba\(0, 0, 0, 0\.06\), 0 4px 12px rgba\(0, 0, 0, 0\.08\);/,
      );
      expect(t).toMatch(
        /--shadow-action-dark: 0 1px 2px rgba\(0, 0, 0, 0\.28\), 0 4px 12px rgba\(0, 0, 0, 0\.35\);/,
      );
    }
    /* The dark theme re-points the action token at the dark pair (the
       --glass-shadow family's own recipe). */
    const solid = css.slice(css.indexOf("html.solid"));
    for (const t of [solid, crlfProof(solid)] as const) {
      expect(t).toMatch(/--shadow-action: var\(--shadow-action-dark\);/);
    }
  });

  it("the elevation is a SEAT class, never a family rule — .clavis-action-shadow in globals.css", async () => {
    const css = await read("src/globals.css");
    for (const t of [css, crlfProof(css)] as const) {
      expect(t).toMatch(/\.clavis-action-shadow \{\s*box-shadow: var\(--shadow-action\);\s*\}/);
    }
    /* The ghost/bare row actions (pin, chevron, favorite) stay flat: the
       rule count is exactly ONE — no other element-level shadow rule
       joined the family. */
    const matches = css.match(/\.clavis-action-shadow \{/g) ?? [];
    expect(matches.length).toBe(1);
  });
});

/* ── A1 — the row copy box grows (source + DOM) ───────────────────────── */

describe("UX Round 14 A1 — the row copy button's grown box", () => {
  it("the glyph steps to md, the padding to space-2, and the box caps at --btn-min-h (the row's own height)", async () => {
    const src = await read("src/components/clavis/entry-list/entry-list-row.tsx");
    for (const t of [src, crlfProof(src)] as const) {
      /* The 36px square = the tree row's own height: the biggest box
         that never grows the row (a 40-44px box would bleed into the
         neighbors — the spec's "never exceed the row height" wins). */
      expect(t).toMatch(/minWidth: "var\(--btn-min-h\)",/);
      expect(t).toMatch(/minHeight: "var\(--btn-min-h\)",/);
      expect(t).toMatch(/padding: "var\(--space-2\)",\s*minWidth: "var\(--btn-min-h\)"/);
      expect(t).toMatch(/icon=\{copied \? Check : Copy\} size="md"/);
    }
  });

  it("the DOM: the row copy carries the shadow seat class — the favorite stays flat", () => {
    mountRow();
    const row = document.querySelector('[role="listitem"]');
    expect(row).toBeTruthy();
    const copy = row?.querySelector("button.clavis-row-action.clavis-btn-icon") as HTMLElement;
    expect(copy).toBeTruthy();
    /* The elevation + the square family both ride the copy button. */
    expect(copy.className).toContain("clavis-action-shadow");
    expect(copy.className).toContain("clavis-btn-icon");
    /* The favorite (a bare row action) carries NEITHER — its whisper is
       the design (the spec's own exclusion list). */
    const favorite = row?.querySelector("button[role='switch']") as HTMLElement;
    expect(favorite).toBeTruthy();
    expect(favorite.className).not.toContain("clavis-action-shadow");
  });
});

/* ── A2 — the avatar family: the picker trigger joins the icon tier ───── */

describe("UX Round 14 A2 — the picker trigger's square border (the twins die)", () => {
  it("the trigger joins the clavis-btn-icon family at the space-2 tier (source)", async () => {
    const src = await read("src/components/clavis/editors/entry-icon-picker.tsx");
    for (const t of [src, crlfProof(src)] as const) {
      expect(t).toMatch(
        /className="clavis-btn clavis-btn-ghost clavis-focusable clavis-btn-icon"/,
      );
      expect(t).toMatch(/padding: "var\(--space-2\)"/);
    }
  });

  it("the Sticker glyph rides the md step at every trigger seat (the ~34px square: md 16 + space-2 16 + border 2)", async () => {
    const item = await read("src/components/clavis/item-editor.tsx");
    const group = await read("src/components/clavis/group-editor.tsx");
    for (const t of [item, group] as const) {
      const plain = t.replace(/\r?\n/g, "\n");
      const count = (plain.match(/icon=\{Sticker\} size="md"/g) ?? []).length;
      expect(count).toBeGreaterThan(0);
    }
    /* No sm-tier Sticker survives anywhere. */
    for (const t of [item, group, crlfProof(item), crlfProof(group)] as const) {
      expect(t).not.toMatch(/icon=\{Sticker\} size="sm"/);
    }
  });

  it("the DOM: the editor's trigger carries the square family; the lg tile carries the prominent border (source + DOM)", async () => {
    mountEditor();
    /* The editor gates on the value fetch — wait for the heading. */
    expect(await screen.findByRole("heading", { name: "FAKE GitHub token" })).toBeTruthy();
    /* The trigger (aria = t.editorFields.icon → "Icon", the title carries
       the pick hint). */
    const trigger = document.querySelector('button[aria-label="Icon"]') as HTMLElement;
    expect(trigger).toBeTruthy();
    expect(trigger.className).toContain("clavis-btn-icon");
    /* The lg tile: the stronger line + the elevation are CSS rules — the
       DOM truth is the data-lg seat itself (the rule is pinned below). */
    const tile = document.querySelector('.clavis-icon-tile[data-lg="true"]');
    expect(tile).toBeTruthy();
    /* The heading's name-copy button carries the shadow seat. */
    const heading = tile?.closest("header");
    const nameCopy = heading?.querySelector("button.clavis-action-shadow");
    expect(nameCopy).toBeTruthy();
    /* The custom-field row copies stay FLAT (a seat class, never a
       family rule). */
    const fieldCopy = document.querySelector(
      'button[aria-label^="Copy "]',
    ) as HTMLElement | null;
    if (fieldCopy && !heading?.contains(fieldCopy)) {
      expect(fieldCopy.className).not.toContain("clavis-action-shadow");
    }
    const css = await read("src/globals.css");
    for (const t of [css, crlfProof(css)] as const) {
      expect(t).toMatch(
        /\.clavis-icon-tile\[data-lg="true"\] \{[^}]*border-color: var\(--glass-border-strong\);[^}]*box-shadow: var\(--shadow-action\);/s,
      );
    }
    const tokens = await read("src/design-tokens.css");
    for (const t of [tokens, crlfProof(tokens)] as const) {
      /* The stronger line is a COLOR step, not a width: Chromium quantizes
         used border widths to whole pixels, so the spec's 1.5px lever
         renders 1px — the token carries the color pair both themes. */
      expect(t).toMatch(/--glass-border-strong: var\(--gray-300\);/);
      expect(t).toMatch(/--glass-border-strong: #4E5A6A;/);
      expect(t).not.toMatch(/--border-strong-w/);
    }
  });
});
