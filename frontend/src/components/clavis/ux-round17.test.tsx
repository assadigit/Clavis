/**
 * CLAVIS — UX Round 17, the desktop half (the owner's post-v1.57.0 asks;
 * docs/specs/ux-round-17.md is the contract): the pins for D1, D2, D4 and
 * D5's UI half — every acceptance row of the spec. (D3's pins live in
 * iran-trim.test.ts; D5's Go round-trip in the store/service suites; D6 is
 * the owner's walk.)
 *
 * Every mount is MOUNT-SCOPED (the §228 lesson — this vitest runs without
 * globals: true, RTL's cleanup never runs): each test queries its own
 * container, afterEach cleans up. Fake data only. jsdom applies no
 * stylesheet, so a CSS number is pinned where it lives (the token file /
 * globals.css, CRLF-proof) and the DOM carries the attribute the CSS keys
 * on — never a fake computed style.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { EntryTile, EntryGlyph } from "./icons";
import { IconPicker } from "./editors/icon-picker";
import { buildTreeRows, PIN_CAP, pinnedCountAt, pinRefused, pinWouldRefuse, resolveDrop } from "./entry-list/tree";
import type { SortMode } from "./entry-list/tree";
import { TreeRowView } from "./entry-list/tree-row";
import { FolderEditorBody } from "./folder-editor";
import { Sidebar } from "./sidebar";
import { Manager } from "./manager";
import { toast } from "sonner";
import type { ClavisState, Item, Category } from "@/lib/clavis/types";
import type { CallFn } from "@/lib/clavis/client";
import type { ListFilter, Selection } from "./app-types";

vi.mock("@wailsio/runtime", () => ({
  Call: { ByName: vi.fn(async () => ({})) },
  Events: { On: vi.fn(() => () => {}) },
}));
vi.mock("sonner", () => ({
  Toaster: () => null,
  toast: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn(), dismiss: vi.fn() }),
}));

const CAP = "Up to 5 favorites in one folder — unpin one first.";

function item(id: string, name: string, over: Partial<Item> = {}): Item {
  return {
    id, name, key: "", value: "", valueLast4: "", note: "", categoryId: "c1", tags: [],
    isSecret: true, pinned: false, useCount: 0, lastUsedAt: null,
    createdAt: "2025-01-01T00:00:00.000Z", updatedAt: "2025-01-01T00:00:00.000Z", deletedAt: null,
    ...over,
  };
}

function state(over: Partial<ClavisState["data"]> = {}): ClavisState {
  return {
    data: {
      schemaVersion: 1,
      appVersion: "test",
      encryption: { enabled: false },
      settings: {
        shortcut: "Ctrl+Shift+Space", startWithWindows: false, solidMode: false, glassIntensity: 100,
        showLast4: true, managerBounds: null,
      },
      categories: [{ id: "c1", name: "Credentials", sortOrder: 0 }],
      items: [item("i1", "Alpha"), item("i2", "Beta")],
      groups: [],
      ...over,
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

const read = (rel: string) => readFileSync(rel, "utf8").replace(/\r\n/g, "\n");

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

/* ── D1 — the 98×98 editor seat and the ladder below it ───────────────── */

describe("D1 — the xl editor-preview seat (the owner's 98×98) and the ladder", () => {
  it("the tokens: the xl seat 98, the shared tile 36, the tree tile 40, the rows 50/46, the picker 56/200, the glyph tier 80", () => {
    const tokens = read("src/design-tokens.css");
    expect(tokens).toMatch(/--tile-xl: 98px;/);
    expect(tokens).toMatch(/--tile-base: 36px;/);
    expect(tokens).toMatch(/--tree-tile: 40px;/);
    expect(tokens).toMatch(/--tree-row-min-h: 50px;/);
    expect(tokens).toMatch(/--tree-header-min-h: 46px;/);
    expect(tokens).toMatch(/--picker-cell-min: 56px;/);
    expect(tokens).toMatch(/--picker-grid-max-h: 200px;/);
    expect(tokens).toMatch(/--text-xxxl: 64px;/); // the owner's second re-aim (the v1.59.1 walk: "reduce by 20–30 %" from the 80px §240)
  });

  it("the CSS: data-xl rides --tile-xl, the emoji its --text-xxxl tier, the base tile --tile-base, the picker grid its two tokens", () => {
    const css = read("src/globals.css");
    expect(css).toMatch(/\.clavis-icon-tile\[data-xl="true"\] \{[^}]*width: var\(--tile-xl\);[^}]*height: var\(--tile-xl\);/s);
    expect(css).toMatch(/\.clavis-icon-emoji\[data-xl="true"\] \{[^}]*font-size: var\(--text-xxxl\);/s);
    expect(css).toMatch(/\.clavis-icon-tile \{[^}]*width: var\(--tile-base\);/s);
    expect(css).toMatch(/\.clavis-emoji-grid \{[^}]*minmax\(var\(--picker-cell-min\), 1fr\)\);[^}]*max-height: var\(--picker-grid-max-h\);/s);
  });

  it("EntryTile xl: data-xl on the tile, the glyph at the ladder's xxl step (the --text-xxxl token), the emoji at the matching tier", () => {
    const { container, rerender } = render(<EntryTile kind="item" isSecret={false} iconName="Key" xl />);
    const tile = container.querySelector(".clavis-icon-tile") as HTMLElement;
    expect(tile.getAttribute("data-xl")).toBe("true");
    expect(tile.getAttribute("data-lg")).toBeNull();
    expect((container.querySelector("svg") as SVGSVGElement).style.width).toBe("var(--text-xxxl)");
    rerender(<EntryTile kind="item" isSecret={false} icon="🏦" xl />);
    const emoji = container.querySelector(".clavis-icon-emoji") as HTMLElement;
    expect(emoji.getAttribute("data-xl")).toBe("true");
    expect(emoji.textContent).toBe("🏦");
    rerender(<EntryTile kind="item" isSecret={false} xl />);
    expect((container.querySelector("svg") as SVGSVGElement).style.width).toBe("var(--text-xxxl)");
  });

  it("the four editor seats ride the xl tier (source): the item editor's inline + modal tiles, the group editor's, the login editor's", () => {
    const item = read("src/components/clavis/item-editor.tsx");
    expect(item.match(/\n\s+xl\n/g)?.length).toBe(2);
    expect(item).not.toMatch(/<EntryTile[\s\S]{0,400}?\n\s+lg\n/);
    const group = read("src/components/clavis/group-editor.tsx");
    expect(group).toMatch(/<EntryTile[\s\S]{0,400}?\n\s+xl\n/);
    expect(group).not.toMatch(/<EntryTile[\s\S]{0,400}?\n\s+lg\n/);
    const login = read("src/components/clavis/editors/login-editor.tsx");
    expect(login).toMatch(/<EntryTile kind="item" isSecret xl icon=\{icon\} iconName=\{iconName\} \/>/);
  });
});

/* ── D2 — icon pictures as big as the emoji, at every seat ────────────── */

describe("D2 — the icon/emoji parity", () => {
  it("the picker's cells: every glyph box equals the emoji cell's font-size (var(--text-xl)) on the lucide, brand and Iran tabs", async () => {
    const user = userEvent.setup();
    const { container } = render(<IconPicker onPick={vi.fn()} />);
    const tabs = within(container).getAllByRole("tab");
    const walk = () => {
      const cells = Array.from(container.querySelectorAll(".clavis-emoji-cell")) as HTMLElement[];
      expect(cells.length).toBeGreaterThan(0);
      for (const cell of cells) {
        const glyph = cell.querySelector("svg, img") as SVGSVGElement | HTMLImageElement;
        expect(glyph, cell.getAttribute("title") ?? "").toBeTruthy();
        expect((glyph as HTMLElement).style.width).toBe("var(--text-xl)");
      }
    };
    walk(); // the first tab (lucide)
    await user.click(tabs[10]); // Brands
    walk();
    await user.click(tabs[11]); // Iran Icons
    walk();
    /* the emoji lane's size is the shared cell's own font-size (CSS) */
    expect(read("src/globals.css")).toMatch(/\.clavis-emoji-cell \{[^}]*font-size: var\(--text-xl\);/s);
  });

  it("the lg tile's glyph rides the emoji lane's 20px (it was 16px); the plain tile keeps sm for both kinds", () => {
    const { container, rerender } = render(<EntryTile kind="group" isSecret={false} iconName="Layers" lg />);
    expect((container.querySelector("svg") as SVGSVGElement).style.width).toBe("var(--text-xl)");
    rerender(<EntryTile kind="group" isSecret={false} icon="🔑" lg />);
    const emoji = container.querySelector(".clavis-icon-emoji") as HTMLElement;
    expect(emoji.getAttribute("data-lg")).toBe("true");
    rerender(<EntryTile kind="group" isSecret={false} iconName="Layers" />);
    expect((container.querySelector("svg") as SVGSVGElement).style.width).toBe("var(--text-md)");
  });
});

/* ── D4 — pin = always-on-top, the cap of five ────────────────────────── */

const MODES: SortMode[] = ["manual", "name-asc", "name-desc", "recent-used", "recent-added"];

describe("D4 — pinned rides the top of its level in EVERY sort mode", () => {
  it("with 3 manual-sorted siblings (sortOrder 1, 2, 3) and 1 pinned (sortOrder 0), the pinned renders first in all five modes", () => {
    const data = state({
      items: [
        item("a", "Aardvark", { sortOrder: 1 }),
        item("b", "Beta", { sortOrder: 2 }),
        item("c", "Cucumber", { sortOrder: 3 }),
        item("p", "Pinned one", { pinned: true }),
      ],
    }).data;
    for (const mode of MODES) {
      const rows = buildTreeRows(data, { view: "all" }, new Set(), mode);
      const items = rows.filter((r) => r.rowKind === "item").map((r) => r.id);
      expect(items[0], mode).toBe("p");
      expect(items.slice(1).sort(), mode).toEqual(["a", "b", "c"]);
    }
  });

  it("byRank orders the pinned among themselves (useCount → lastUsedAt → name)", () => {
    const data = state({
      items: [
        item("low", "Zed", { pinned: true, useCount: 1 }),
        item("high", "Amy", { pinned: true, useCount: 9 }),
        item("plain", "Mia"),
      ],
    }).data;
    const rows = buildTreeRows(data, { view: "all" }, new Set(), "manual");
    expect(rows.filter((r) => r.rowKind === "item").map((r) => r.id)).toEqual(["high", "low", "plain"]);
  });

  it("a pinned folder rides the top of its level; a pinned group leads the groups segment", () => {
    const data = state({
      categories: [
        { id: "c1", name: "Aaa", sortOrder: 0 },
        { id: "c2", name: "Bbb", sortOrder: 1, pinned: true },
      ],
      groups: [
        { id: "g1", name: "Plain group", categoryId: "c1", tags: [], itemIds: [], pinned: false, useCount: 0, lastUsedAt: null, createdAt: "2025-01-01T00:00:00.000Z", updatedAt: "2025-01-01T00:00:00.000Z", deletedAt: null },
        { id: "g2", name: "Pinned group", categoryId: "c1", tags: [], itemIds: [], pinned: true, useCount: 0, lastUsedAt: null, createdAt: "2025-01-01T00:00:00.000Z", updatedAt: "2025-01-01T00:00:00.000Z", deletedAt: null },
      ],
    }).data;
    for (const mode of MODES) {
      const rows = buildTreeRows(data, { view: "all" }, new Set(), mode);
      expect(rows[0].rowKind === "folder" && rows[0].id, mode).toBe("c2");
      const groups = rows.filter((r) => r.rowKind === "group").map((r) => r.id);
      expect(groups[0], mode).toBe("g2");
    }
  });

  it("a 7-favorite vault: the top five by byRank ride sticky, all 7 keep their pin (and so stay in Favorites)", () => {
    const seven = Array.from({ length: 7 }, (_, i) =>
      item(`f${i}`, `Fav ${i}`, { pinned: true, useCount: 7 - i, sortOrder: i + 1 }),
    );
    const data = state({ items: [...seven, item("plain", "Plain")] }).data;
    const rows = buildTreeRows(data, { view: "all" }, new Set(), "manual");
    const items = rows.filter((r) => r.rowKind === "item");
    expect(items.slice(0, 5).map((r) => r.id)).toEqual(["f0", "f1", "f2", "f3", "f4"]);
    expect(items.filter((r) => r.pinned).length).toBe(7);
    /* the Favorites view reads the flag, untouched by the cap */
    expect(data.items.filter((i) => i.pinned).length).toBe(7);
  });
});

describe("D4 — the cap of five, enforced at the toggle seats never at load", () => {
  const five = (level: string | null) =>
    Array.from({ length: 5 }, (_, i) => item(`p${i}`, `Pinned ${i}`, { pinned: true, categoryId: level }));

  it("pinRefused: TRUE for a sixth at a level holding five; FALSE when unpinning, at another level, with four, or for an unknown row", () => {
    const data = state({ items: [...five("c1"), item("six", "Sixth", { categoryId: "c1" })], categories: [{ id: "c1", name: "C1", sortOrder: 0 }, { id: "c2", name: "C2", sortOrder: 1 }] }).data;
    expect(PIN_CAP).toBe(5);
    expect(pinnedCountAt(data, "item", "c1")).toBe(5);
    expect(pinRefused(data, { kind: "item", id: "six" })).toBe(true);
    expect(pinRefused(data, { kind: "item", id: "p0" })).toBe(false); // already pinned → unpinning never refuses
    expect(pinRefused(data, { kind: "item", id: "nope" })).toBe(false);
    expect(pinRefused(data, { kind: "item", id: "six" })).toBe(true);
    const other = state({ items: [...five("c1"), item("six", "Sixth", { categoryId: "c2" })] }).data;
    expect(pinRefused(other, { kind: "item", id: "six" })).toBe(false); // another level
    const four = state({ items: [...five("c1").slice(0, 4), item("six", "Sixth")] }).data;
    expect(pinRefused(four, { kind: "item", id: "six" })).toBe(false); // only four
    expect(pinWouldRefuse(data, "item", "c1")).toBe(true); // the editor's probe (a not-yet-saved draft)
    expect(pinWouldRefuse(data, "item", "c2")).toBe(false);
  });

  it("kinds count separately at one level: five pinned items do not refuse a pinned GROUP or FOLDER there", () => {
    const data = state({
      items: five("c1"),
      groups: [{ id: "g", name: "G", categoryId: "c1", tags: [], itemIds: [], pinned: false, useCount: 0, lastUsedAt: null, createdAt: "2025-01-01T00:00:00.000Z", updatedAt: "2025-01-01T00:00:00.000Z", deletedAt: null }],
      categories: [{ id: "c1", name: "C1", sortOrder: 0 }, { id: "k", name: "K", sortOrder: 1 }],
    }).data;
    expect(pinRefused(data, { kind: "group", id: "g" })).toBe(false);
    expect(pinRefused(data, { kind: "category", id: "k" })).toBe(false);
    const cats = Array.from({ length: 5 }, (_, i): Category => ({ id: `c${i}`, name: `C${i}`, sortOrder: i, pinned: true }));
    expect(pinRefused(state({ categories: [...cats, { id: "six", name: "Six", sortOrder: 9 }] }).data, { kind: "category", id: "six" })).toBe(true);
  });

  it("the row star: the sixth toggle refuses with the house sentence and writes nothing; unpinning writes", async () => {
    const user = userEvent.setup();
    const call = vi.fn(async () => ({ ok: true, status: 200 })) as unknown as CallFn;
    const st = state({ items: [...five("c1"), item("six", "Sixth one", { categoryId: "c1" })] });
    render(
      <Manager state={st} call={call} readOnly={false} filter={{ view: "all" } as ListFilter} setFilter={vi.fn()} query="" setQuery={vi.fn()}
        selection={null} setSelection={vi.fn()} creating={null} setCreating={vi.fn()} onHide={vi.fn()} deleteEntry={vi.fn()} />,
    );
    await user.click(screen.getByRole("switch", { name: "Favorite Sixth one" }));
    expect(toast.error).toHaveBeenCalledWith(CAP);
    expect(call).not.toHaveBeenCalledWith("updateItem", expect.anything());
    await user.click(screen.getByRole("switch", { name: "Unfavorite Pinned 0" }));
    expect(call).toHaveBeenCalledWith("updateItem", { id: "p0", patch: { pinned: false } });
  });

  it("the editor star: a sixth pin at the draft's level refuses at the seat (the star stays unchecked)", async () => {
    const user = userEvent.setup();
    const call = vi.fn(async (action: string) => (action === "getValue" ? { ok: true, status: 200, value: "v" } : { ok: true, status: 200 })) as unknown as CallFn;
    const st = state({ items: [...five("c1"), item("six", "Sixth one", { categoryId: "c1" })] });
    render(
      <Manager state={st} call={call} readOnly={false} filter={{ view: "all" } as ListFilter} setFilter={vi.fn()} query="" setQuery={vi.fn()}
        selection={{ kind: "item", id: "six" } as Selection} setSelection={vi.fn()} creating={null} setCreating={vi.fn()} onHide={vi.fn()} deleteEntry={vi.fn()} />,
    );
    const star = await screen.findByRole("switch", { name: "Favorite Sixth one" });
    expect(star.getAttribute("aria-checked")).toBe("false");
    await user.click(star);
    expect(toast.error).toHaveBeenCalledWith(CAP);
    expect(star.getAttribute("aria-checked")).toBe("false");
  });

  it("the sidebar folder pin: a sixth pinned folder at one level refuses (the pure half + the seat's source)", () => {
    const cats = Array.from({ length: 5 }, (_, i): Category => ({ id: `c${i}`, name: `C${i}`, sortOrder: i, pinned: true }));
    const data = state({ categories: [...cats, { id: "six", name: "Six", sortOrder: 9 }] }).data;
    expect(pinRefused(data, { kind: "category", id: "six" })).toBe(true);
    const src = read("src/components/clavis/sidebar.tsx");
    expect(src).toMatch(/if \(!isPinned && pinRefused\(data, \{ kind: "category", id: c\.id \}\)\) \{\s+toast\.error\(t\.listRow\.pinCapToast\);\s+return;/);
  });

  it("a drop aimed above a PINNED anchor lands at the head of the un-pinned block (a sticky row is never displaced)", () => {
    const data = state({
      items: [
        item("p", "Pinned", { pinned: true, sortOrder: 2 }),
        item("x", "X", { sortOrder: 1 }),
        item("y", "Y", { sortOrder: 3 }),
        item("drag", "Drag me", { categoryId: null }),
      ],
    }).data;
    const action = resolveDrop(data, { kind: "item", id: "drag" }, { kind: "position", parentId: "c1", beforeId: "p" });
    expect(action.op).toBe("move");
    // the store order is x(1), p(2), y(3); the un-pinned block starts at p's neighbour x → index 0
    expect(action.op === "move" ? action.payload.index : null).toBe(0);
    const beforeY = resolveDrop(data, { kind: "item", id: "drag" }, { kind: "position", parentId: "c1", beforeId: "y" });
    expect(beforeY.op === "move" ? beforeY.payload.index : null).toBe(2);
  });
});

/* ── D5 — folders carry icons ─────────────────────────────────────────── */

describe("D5 — folders carry icons like every other kind", () => {
  it("EntryTile / EntryGlyph accept the folder kind: the chain falls through to the fixed Folder glyph", () => {
    const { container, rerender } = render(<EntryGlyph kind="category" isSecret={false} size="sm" />);
    expect(container.querySelector("svg.lucide-folder")).toBeTruthy();
    rerender(<EntryGlyph kind="category" isSecret={false} size="sm" icon="📁" />);
    expect(container.querySelector(".clavis-icon-emoji")?.textContent).toBe("📁");
    rerender(<EntryGlyph kind="category" isSecret={false} size="sm" iconName="iran:bank-melli" />);
    expect(container.querySelector("svg.clavis-iran-glyph")).toBeTruthy();
    rerender(<EntryTile kind="category" isSecret={false} iconName="brand:github" xl />);
    expect(container.querySelector(".clavis-icon-tile[data-xl='true'] svg.clavis-brand-glyph")).toBeTruthy();
  });

  it("the tree's folder row renders a picked Iran mark and a picked emoji; a folder without a pick keeps the Folder glyph", () => {
    const base = buildTreeRows(state({ categories: [{ id: "c1", name: "Picked", sortOrder: 0, iconName: "iran:bank-melli" }, { id: "c2", name: "Emoji", sortOrder: 1, icon: "📁" }, { id: "c3", name: "Plain", sortOrder: 2 }] }).data, { view: "all" }, new Set());
    const row = (id: string) => base.find((r) => r.rowKind === "folder" && r.id === id)!;
    expect(row("c1")).toMatchObject({ icon: undefined, iconName: "iran:bank-melli", pinned: false });
    expect(row("c2")).toMatchObject({ icon: "📁" });
    expect(row("c3")).toMatchObject({ icon: undefined, iconName: undefined });
    const { container, rerender } = render(<TreeRowView row={row("c1")} index={0} readOnly selected={false} onToggle={vi.fn()} onSelect={vi.fn()} copyEntry={vi.fn(async () => true)} togglePin={vi.fn()} registerRef={vi.fn()} activeDrag={null} overId={null} />);
    expect(container.querySelector("svg.clavis-iran-glyph")).toBeTruthy();
    rerender(<TreeRowView row={row("c2")} index={1} readOnly selected={false} onToggle={vi.fn()} onSelect={vi.fn()} copyEntry={vi.fn(async () => true)} togglePin={vi.fn()} registerRef={vi.fn()} activeDrag={null} overId={null} />);
    expect(container.querySelector(".clavis-icon-emoji")?.textContent).toBe("📁");
    rerender(<TreeRowView row={row("c3")} index={2} readOnly selected={false} onToggle={vi.fn()} onSelect={vi.fn()} copyEntry={vi.fn(async () => true)} togglePin={vi.fn()} registerRef={vi.fn()} activeDrag={null} overId={null} />);
    expect(container.querySelector("svg.lucide-folder")).toBeTruthy();
    expect(container.querySelector(".clavis-icon-emoji")).toBeNull();
  });

  it("the sidebar's folder row carries the picked mark", () => {
    const { container } = render(
      <Sidebar state={state({ categories: [{ id: "c1", name: "Picked", sortOrder: 0, icon: "🏦" }, { id: "c2", name: "Plain", sortOrder: 1 }] })} call={vi.fn(async () => ({ ok: true, status: 200 })) as unknown as CallFn} readOnly={false} filter={{ view: "all" }} setFilter={vi.fn()} />,
    );
    const picked = screenByName(container, "Picked");
    expect(picked.querySelector(".clavis-icon-emoji")?.textContent).toBe("🏦");
    const plain = screenByName(container, "Plain");
    expect(plain.querySelector("svg.lucide-folder")).toBeTruthy();
  });

  it("the folder editor: the 98px tile opens the picker; a pick lands on the tile and reports the pair (exclusive); the clear empties it", async () => {
    const user = userEvent.setup();
    const reported: Array<[string, string]> = [];
    const { container } = render(<FolderEditorBody name="Banks" onNameChange={vi.fn()} nameAria="Folder name" namePlaceholder="Folder name" onIconChange={(i, n) => reported.push([i, n])} onNameEnter={vi.fn()} />);
    const tile = container.querySelector("button.clavis-icon-tile") as HTMLElement;
    expect(tile.getAttribute("data-xl")).toBe("true");
    expect(container.querySelector(".clavis-iran-glyph, .clavis-icon-emoji")).toBeNull();
    expect(container.querySelector("svg.lucide-folder")).toBeTruthy();
    await user.click(tile);
    await within(container).findByRole("radio", { name: "Icon" });
    await user.click(within(container).getByRole("radio", { name: "Icon" }));
    await user.click(within(container).getByRole("tab", { name: "Iran Icons" }));
    const mellat = await within(container).findByRole("option", { name: "بانک ملت icon" });
    await user.click(mellat);
    expect(reported.at(-1)).toEqual(["", "iran:bank-mellat"]);
    expect(container.querySelector("svg.clavis-iran-glyph")).toBeTruthy();
    expect(container.querySelector(".clavis-emoji-panel")).toBeNull(); // every pick closes the panel
    await user.click(container.querySelector("button.clavis-icon-tile") as HTMLElement);
    await user.click(within(container).getByRole("radio", { name: "Emoji" }));
    const emoji = within(container).getAllByRole("option")[3];
    await user.click(emoji);
    expect(reported.at(-1)?.[0]).not.toBe("");
    expect(reported.at(-1)?.[1]).toBe(""); // the emoji pick clears the curated name
    expect(container.querySelector(".clavis-icon-emoji")).toBeTruthy();
  });

  it("the sidebar's create carries the picked pair; the rename writes setCategoryIcon only when the pair changed", async () => {
    const user = userEvent.setup();
    const calls: Array<[string, Record<string, unknown>]> = [];
    const call = vi.fn(async (action: string, payload: Record<string, unknown>) => {
      calls.push([action, payload]);
      return action === "createCategory" ? { ok: true, status: 200, id: "new" } : { ok: true, status: 200 };
    }) as unknown as CallFn;
    const st = state({ categories: [{ id: "c1", name: "Banks", sortOrder: 0 }] });
    const { container } = render(<Sidebar state={st} call={call} readOnly={false} filter={{ view: "all" }} setFilter={vi.fn()} />);
    await user.click(within(container).getByRole("button", { name: "Add folder" }));
    await user.type(container.querySelector("#clavis-folder-name") as HTMLElement, "Mellat");
    await user.click(container.querySelector("button.clavis-icon-tile") as HTMLElement);
    await user.click(within(container).getByRole("radio", { name: "Icon" }));
    await user.click(within(container).getByRole("tab", { name: "Iran Icons" }));
    await user.click(await within(container).findByRole("option", { name: "بانک ملت icon" }));
    await user.click(within(container).getByRole("button", { name: "Add" }));
    expect(calls.find(([a]) => a === "createCategory")?.[1]).toEqual({ name: "Mellat", parentId: null, icon: "", iconName: "iran:bank-mellat" });
    expect(calls.some(([a]) => a === "setCategoryIcon")).toBe(false);
  });

  it("the folder's rename writes setCategoryIcon only when the pair changed; a name-only rename asks nothing", async () => {
    const user = userEvent.setup();
    const calls: Array<[string, Record<string, unknown>]> = [];
    const call = vi.fn(async (action: string, payload: Record<string, unknown>) => {
      calls.push([action, payload]);
      return { ok: true, status: 200 };
    }) as unknown as CallFn;
    const st = state({ categories: [{ id: "c1", name: "Banks", sortOrder: 0 }] });
    const { container } = render(<Sidebar state={st} call={call} readOnly={false} filter={{ view: "all" }} setFilter={vi.fn()} />);
    /* the per-folder ⋯ menu → Rename opens the folder editor prefilled */
    await user.click(within(container).getByRole("button", { name: "Folder options for Banks" }));
    await user.click(await screen.findByRole("menuitem", { name: "Rename" }));
    await screen.findByRole("textbox", { name: "Folder name" });
    await user.click(container.querySelector("button.clavis-icon-tile") as HTMLElement);
    await user.click(screen.getByRole("radio", { name: "Emoji" }));
    const emoji = within(screen.getByRole("listbox")).getAllByRole("option")[5];
    await user.click(emoji);
    await user.click(screen.getByRole("button", { name: "Rename" }));
    const iconWrite = calls.find(([a]) => a === "setCategoryIcon");
    expect(iconWrite?.[1]).toMatchObject({ id: "c1", iconName: "" });
    expect(typeof iconWrite?.[1].icon).toBe("string");
    expect((iconWrite?.[1].icon as string).length).toBeGreaterThan(0);
    expect(calls.find(([a]) => a === "renameCategory")?.[1]).toEqual({ id: "c1", name: "Banks" });
    cleanup();
    /* a name-only rename: no icon write */
    calls.length = 0;
    const second = render(<Sidebar state={st} call={call} readOnly={false} filter={{ view: "all" }} setFilter={vi.fn()} />);
    await user.click(within(second.container).getByRole("button", { name: "Folder options for Banks" }));
    await user.click(await screen.findByRole("menuitem", { name: "Rename" }));
    const field = await screen.findByRole("textbox", { name: "Folder name" });
    await user.clear(field);
    await user.type(field, "Banks 2");
    await user.click(screen.getByRole("button", { name: "Rename" }));
    expect(calls.some(([a]) => a === "setCategoryIcon")).toBe(false);
    expect(calls.find(([a]) => a === "renameCategory")?.[1]).toEqual({ id: "c1", name: "Banks 2" });
  });
});

function screenByName(container: HTMLElement, name: string): HTMLElement {
  const row = Array.from(container.querySelectorAll("button")).find((b) => b.textContent?.includes(name));
  if (!row) throw new Error(`no sidebar row starting with ${name}`);
  return row;
}
