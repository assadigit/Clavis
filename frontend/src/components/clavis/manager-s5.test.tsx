/**
 * CLAVIS — S5 (2026-12-17) regression pins: the Manager hierarchy + item
 * rows (MASTER-SPEC "Manager hierarchy and item rows").
 *
 * Pins, one fact each:
 *  - the folder row's count renders INLINE beside the heading
 *    ("Credentials · 4 entries" — one line, the heading-to-count gap
 *    closed; MASTER-SPEC: "compact, close to folder heading");
 *  - the singular count pluralizes ("1 entry", the dictionary's own
 *    tree.folderCount — the popup's reuse is byte-identical, untouched);
 *  - the entry rows keep their two-line shape (name + meta line), the
 *    contrast that makes the single-line folders read as group headers;
 *  - the ACTION hierarchy: Copy and Expand stay always-visible (plain
 *    clavis-row-action), Move (the drag grip) and Favorite are RARE
 *    (clavis-row-rare — revealed on hover/focus, hidden at idle);
 *  - keyboard focus REACHES the rare actions (pointer-events never
 *    gates focus; the grip keeps dnd-kit's activator attributes, so
 *    the KeyboardSensor drag path is intact);
 *  - no layout shift at idle: the rare controls stay in the DOM always
 *    (space reserved — opacity hides them, never unmounting);
 *  - the pinned (favorited) star keeps its active state: rare hides the
 *    ACTION, never the STATE (aria-checked=true stays, the CSS keeps
 *    it at full strength);
 *  - the reveal mechanics are source-pinned (the §71 W3 precedent —
 *    jsdom cannot compute CSS): hover/focus-within/selected/focus-visible
 *    reveal, the hidden state keeps pointer-events OFF so invisible
 *    controls never swallow row clicks, and the PINNED star stays
 *    visible (an active state is information, not noise);
 *  - the flat SEARCH row carries the same rare treatment beside its S3
 *    match chrome (chip + highlight intact — the S3 rendering is not
 *    touched by the row's action hierarchy);
 *  - read-only: the grips vanish (the existing tree pin) and the
 *    rare Favorite stays present but disabled — rare never means removed.
 *
 * Count arithmetic for the FAKE fixtures (the "document the arithmetic"
 * lesson, DECISIONS §134): the c1 "Credentials" subtree holds i1 + i2 +
 * the Grafana item + the g1 group = 4 live entries → "4 entries" (the
 * MASTER-SPEC's own example shape); the c2 "Prompts" subtree holds one
 * item → "1 entry" (the singular). The "graf" query word (4 runes) is a
 * prefix of the "Grafana token" name's word "Grafana" (7 runes, 7 ≤ 4×4)
 * and a subsequence of the whole 13-rune name (13 ≤ 16) — it clears the
 * S2 guards DELIBERATELY, tier 2, so the flat row renders the S3 name
 * highlight and the "Name match" chip exactly as the S3 pins describe.
 */
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { act, cleanup, render, screen, within } from "@testing-library/react";
import { Manager } from "@/components/clavis/manager";
import type { ClavisState } from "@/lib/clavis/types";
import type { CallFn, ApiResult } from "@/lib/clavis/client";
import type { ListFilter } from "@/components/clavis/app-types";

vi.mock("@wailsio/runtime", () => ({
  Call: { ByName: vi.fn(async () => ({})) },
  Events: { On: vi.fn(() => () => {}) },
}));

function state(pinned = false): ClavisState {
  return {
    data: {
      schemaVersion: 1,
      appVersion: "test",
      encryption: { enabled: false },
      settings: {
        shortcut: "Ctrl+Shift+Space", startWithWindows: false, solidMode: false,
        glassIntensity: 100, showLast4: true, managerBounds: null,
      },
      categories: [
        { id: "c1", name: "Credentials", sortOrder: 0 },
        { id: "c2", name: "Prompts", sortOrder: 1 },
      ],
      items: [
        {
          id: "fake-item-1", name: "FAKE GitHub token", key: "", value: "",
          valueLast4: "ghub", note: "", categoryId: "c1", tags: [],
          isSecret: true, pinned, useCount: 3, lastUsedAt: null,
          createdAt: "2026-01-01T00:00:00.000Z",
          updatedAt: "2026-01-01T00:00:00.000Z", deletedAt: null,
        },
        {
          id: "fake-item-2", name: "FAKE Backup codes", key: "", value: "",
          valueLast4: "", note: "", categoryId: "c1", tags: [],
          isSecret: true, pinned: false, useCount: 0, lastUsedAt: null,
          createdAt: "2026-01-01T00:00:00.000Z",
          updatedAt: "2026-01-01T00:00:00.000Z", deletedAt: null,
        },
        {
          /* The name-match fixture — deliberately WITHOUT the FAKE prefix
             (the S3 fixture's own shape): "graf" clears the guards as
             documented in the header comment. */
          id: "fake-item-3", name: "Grafana token", key: "", value: "",
          valueLast4: "graf", note: "", categoryId: "c1", tags: [],
          isSecret: true, pinned: false, useCount: 1, lastUsedAt: null,
          createdAt: "2026-01-01T00:00:00.000Z",
          updatedAt: "2026-01-01T00:00:00.000Z", deletedAt: null,
        },
        {
          id: "fake-item-4", name: "FAKE Prompt", key: "", value: "",
          valueLast4: "", note: "", categoryId: "c2", tags: ["image"],
          isSecret: false, pinned: false, useCount: 0, lastUsedAt: null,
          createdAt: "2026-01-01T00:00:00.000Z",
          updatedAt: "2026-01-01T00:00:00.000Z", deletedAt: null,
        },
      ],
      groups: [
        {
          id: "fake-group-1", name: "FAKE Sedanama credentials", categoryId: "c1",
          tags: [], itemIds: ["fake-item-1"], pinned: false, useCount: 0,
          lastUsedAt: null,
          createdAt: "2026-01-01T00:00:00.000Z",
          updatedAt: "2026-01-01T00:00:00.000Z", deletedAt: null,
        },
      ],
    },
    backups: [], readOnly: false, readOnlyReason: null, recoveredNotice: null,
    dataDir: "C:\\test", appVersion: "test", osTransparency: true,
    vault: { id: "v", name: "Main" }, vaults: [{ id: "v", name: "Main" }],
  };
}

function call(): CallFn {
  return (async (): Promise<ApiResult> => ({ ok: true, status: 200 })) as unknown as CallFn;
}

function setup(opts: { query?: string; readOnly?: boolean; pinned?: boolean } = {}) {
  render(
    <Manager
      state={state(opts.pinned)}
      call={call()}
      readOnly={opts.readOnly ?? false}
      filter={{ view: "all" } as ListFilter}
      setFilter={vi.fn()}
      query={opts.query ?? ""}
      setQuery={vi.fn()}
      selection={null}
      setSelection={vi.fn()}
      creating={null}
      setCreating={vi.fn()}
      onHide={vi.fn()}
      deleteEntry={vi.fn()}
    />,
  );
}

beforeEach(() => vi.clearAllMocks());
afterEach(() => cleanup());

/** The entry treeitem row for a given item name (the tree renders an item
 *  once per context — under its folder and again as a group member — so
 *  this returns ALL of them). */
function entryRows(name: string) {
  return screen
    .getAllByRole("treeitem")
    .filter((el) => (el.textContent ?? "").includes(name));
}

describe("S5 folder rows: inline counts beside the heading", () => {
  it("the folder row renders name · count on ONE line (the heading-to-count gap closed)", () => {
    setup();
    /* The level-1 Credentials treeitem is the folder row; its subtree
       holds i1 + i2 + the Grafana item + the g1 group = 4 live entries
       (arithmetic in the file header) — "Credentials · 4 entries", the
       MASTER-SPEC's own example shape, count drawn from the same
       dictionary string the popup reuses. */
    const c1 = screen
      .getAllByRole("treeitem")
      .find(
        (el) =>
          (el.textContent ?? "").includes("Credentials") &&
          el.getAttribute("aria-level") === "1",
      )!;
    const text = c1.textContent ?? "";
    expect(text).toContain("Credentials");
    expect(text).toContain("·");
    expect(text).toContain("4 entries");
    /* The inline separator is aria-hidden — screen readers read the
       name then the count, never a floating dot. */
    expect(c1.querySelector("span[aria-hidden='true']")?.textContent).toBe("·");
  });

  it("the singular count pluralizes through the dictionary (1 entry)", () => {
    setup();
    const c2 = screen
      .getAllByRole("treeitem")
      .find(
        (el) =>
          (el.textContent ?? "").includes("Prompts") &&
          el.getAttribute("aria-level") === "1",
      )!;
    /* c2 holds exactly one live item (fake-item-4) → the dictionary's
       singular "1 entry" — tree.folderCount, byte-identical to the
       popup's own use of the same string (that reuse is why the string
       itself was never touched this session). */
    expect(c2.textContent ?? "").toContain("1 entry");
  });

  it("the entry rows keep their two-line shape when they carry meta (name + meta line)", () => {
    setup();
    /* §129 R5: under-folder rows deliberately do NOT repeat their
       parent's name in meta — which is exactly why the OLD two-line
       folder row was the inverted hierarchy (folders taller than their
       name-only entries) the single-line folder row now fixes. The
       entry's two-line shape still holds wherever meta EXISTS: the
       tagged FAKE Prompt rows render name + the tag line "image". */
    const rows = entryRows("FAKE Prompt");
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) {
      expect(row.textContent ?? "").toContain("FAKE Prompt");
      expect(row.textContent ?? "").toContain("image");
    }
  });
});

describe("S5 item rows: the action hierarchy (always-visible vs rare)", () => {
  it("Copy stays always-visible (no rare class, the SQUARE bordered shape); the full-screen launch is RETIRED; Move (grip) and Favorite are rare", () => {
    setup();
    const row = entryRows("FAKE GitHub token")[0]!;
    /* Hotfix 2 (the owner's icon-border round): Copy is the row's ONE
       bordered icon action — square now (clavis-btn-icon), the plain
       row-action treatment (§129 R5 quiet-at-idle) kept. */
    const copy = within(row).getByRole("button", { name: "Copy FAKE GitHub token" });
    expect(copy.className).toContain("clavis-row-action");
    expect(copy.className).toContain("clavis-btn-icon");
    expect(copy.className).not.toContain("clavis-row-rare");
    /* The Expand (full-editor) launch is RETIRED from the row — redundant
       beside the row's own open (the owner's ask); the affordance no
       longer renders anywhere in the row. */
    expect(within(row).queryByRole("button", { name: "Open FAKE GitHub token in the full editor" })).toBeNull();
    /* The rare pair — clavis-row-rare: hidden at idle, revealed on
       hover/focus/selection (globals.css), the Favorite star and the
       drag grip (the row's Move affordance). The Favorite also rides the
       BARE shape (Hotfix 2: no border on the icon-only affordances). */
    const favorite = within(row).getByRole("switch", { name: "Favorite FAKE GitHub token" });
    expect(favorite.className).toContain("clavis-row-rare");
    expect(favorite.className).toContain("clavis-btn-bare");
    const grip = within(row).getByRole("button", { name: "Drag FAKE GitHub token" });
    expect(grip.className).toContain("clavis-row-rare");
    expect(grip.className).not.toContain("clavis-row-action");
  });

  it("keyboard focus REACHES the rare actions (focus needs no pointer-events); the grip keeps dnd-kit's activator wiring", () => {
    setup();
    const row = entryRows("FAKE GitHub token")[0]!;
    /* The Favorite switch: hidden at idle via opacity + pointer-events
       (globals.css) — yet element.focus() lands, because pointer-events
       gates POINTER hits, never keyboard focus. This is the
       keyboard-reachable half of the MASTER-SPEC's "hover-only actions
       must also be keyboard-focus accessible". */
    const favorite = within(row).getByRole("switch", { name: "Favorite FAKE GitHub token" }) as HTMLButtonElement;
    act(() => favorite.focus());
    expect(document.activeElement).toBe(favorite);
    /* The grip: dnd-kit's own draggable attributes ride it unchanged —
       role button, tabIndex 0 (tab-reachable), the "draggable" role
       description — so the KeyboardSensor drag path (Tab to the grip,
       Enter to lift) is intact. */
    const grip = within(row).getByRole("button", { name: "Drag FAKE GitHub token" }) as HTMLButtonElement;
    expect(grip.getAttribute("tabindex")).toBe("0");
    expect(grip.getAttribute("aria-roledescription")).toBe("draggable");
    act(() => grip.focus());
    expect(document.activeElement).toBe(grip);
  });

  it("no layout shift at idle: the rare controls stay in the DOM (space reserved)", () => {
    setup();
    /* The no-shift mechanism is presence: the hidden controls keep
       their layout box always (opacity, never unmounting), so the
       reveal cannot reflow the row. Every entry row carries its
       Favorite and grip even when idle — nothing is conditionally
       mounted. (The CSS source pin below proves the hiding is
       opacity-based, the reserved-space choice recorded in DECISIONS.) */
    const rows = entryRows("FAKE GitHub token");
    for (const row of rows) {
      expect(within(row).queryByRole("switch", { name: "Favorite FAKE GitHub token" })).not.toBeNull();
      expect(within(row).queryByRole("button", { name: "Drag FAKE GitHub token" })).not.toBeNull();
    }
  });

  it("the pinned (favorited) star keeps its active state — rare hides the ACTION, never the STATE", () => {
    /* MASTER-SPEC hides the Favorite control, not the favorited state:
       a pinned row keeps its accent star visible at full strength
       (globals.css pins aria-checked=true at opacity 1 — the
       selected-row accent-pin precedent). The DOM half: every pinned
       row's switch carries aria-checked=true and the rare class. */
    setup({ pinned: true });
    const rows = entryRows("FAKE GitHub token");
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) {
      const star = within(row).getByRole("switch", { name: "Unfavorite FAKE GitHub token" });
      expect(star.getAttribute("aria-checked")).toBe("true");
      expect(star.className).toContain("clavis-row-rare");
    }
  });
});

describe("S5 the reveal mechanics (source-pinned, jsdom-safe — the §71 W3 precedent)", () => {
  it("globals.css: hidden-but-reserved at idle, revealed on hover/focus-within/selection/focus-visible, the pinned star stays visible", async () => {
    /* jsdom cannot compute CSS, so the reveal rules are pinned at the
       source (the tree's own GapStrip precedent in tree-view.test.tsx):
       the hidden state reserves the space (opacity, pointer-events off —
       never display/visibility), the four reveal paths turn both back on,
       and the pinned star's active state stays at full strength. */
    const fs = await vi.importActual<typeof import("fs")>("fs");
    const css = fs.readFileSync("src/globals.css", "utf8");
    /* Hidden at idle — opacity (space reserved) + pointer-events off
       (an invisible control never swallows a row click). */
    expect(css).toMatch(/\.clavis-row-rare \{\s*opacity: 0;\s*pointer-events: none;\s*\}/);
    /* Never display:none / visibility:hidden inside the rare rules —
       the reserved-space no-layout-shift guarantee. */
    expect(css).not.toMatch(/\.clavis-row-rare \{[^}]*display: none/);
    expect(css).not.toMatch(/\.clavis-row-rare \{[^}]*visibility: hidden/);
    /* The reveal paths: row hover, row focus-within (the tree's
       arrow-key focus lands on the row div — the row IS focus-within),
       the selected row, and the control's own keyboard focus. */
    expect(css).toMatch(/\.glass-row:hover \.clavis-row-rare,/);
    expect(css).toMatch(/\.glass-row:focus-within \.clavis-row-rare,/);
    expect(css).toMatch(/\.glass-row\[data-selected="true"\] \.clavis-row-rare,/);
    expect(css).toMatch(/\.clavis-row-rare:focus-visible \{/);
    expect(css).toMatch(/\.clavis-row-rare\[aria-checked="true"\] \{/);
  });
});

describe("S5 the search rows share the treatment (S3 rendering intact)", () => {
  it("a queried flat row keeps its S3 match chrome and carries the same rare Favorite", () => {
    /* "graf" clears the S2 guards deliberately (the header arithmetic):
       the flat row renders the S3 name highlight + the "Name match"
       chip, AND the same rare-class Favorite — the action hierarchy
       rides the shared row component without touching the S3
       search-results presentation. */
    setup({ query: "graf" });
    const list = screen.getByRole("list", { name: "Entries" });
    /* The name renders through the S3 highlight (mark elements split
       the text — the plain-text query finds it broken), so the row is
       located by its role and asserted piecewise. */
    const row = within(list).getByRole("listitem");
    expect(within(row).getByText("Name match")).toBeTruthy();
    expect(row.querySelector("mark")?.textContent).toContain("Graf");
    const favorite = within(row).getByRole("switch", { name: "Favorite Grafana token" });
    expect(favorite.className).toContain("clavis-row-rare");
    /* The results header still names the query and counts the rows —
       the S3 state the row treatment must not disturb. */
    expect(screen.getByText(/Results for/)).toBeTruthy();
    expect(screen.getByText("1 result")).toBeTruthy();
  });
});

describe("S5 read-only (rare never means removed)", () => {
  it("read-only: the grips vanish and the rare Favorite stays present but disabled", () => {
    /* The existing tree pin (tree-view.test.tsx) already proves the
       grips vanish in read-only; here the S5 half — the Favorite's
       rare visibility never removes the control: it renders, disabled,
       exactly as before the session. */
    setup({ readOnly: true });
    expect(screen.queryAllByRole("button", { name: /^Drag / }).length).toBe(0);
    /* The item renders as a member row AND a loose row — every switch
       must be present and disabled. */
    const favorites = screen.getAllByRole("switch", { name: "Favorite FAKE GitHub token" });
    expect(favorites.length).toBeGreaterThan(0);
    for (const favorite of favorites) {
      expect((favorite as HTMLButtonElement).disabled).toBe(true);
    }
  });
});
