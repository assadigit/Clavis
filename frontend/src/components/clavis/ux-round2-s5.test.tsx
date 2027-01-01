/**
 * CLAVIS — UX Round 2 S5 pins (U21, spec §3.16): the curated lucide icon
 * pack — the generated constant's shape, the EntryTile render order
 * (iconName → emoji → type glyph, unknown names falling back), the picker
 * (categories + search + the editors' set/clear), the save payloads, and
 * the row sites in both windows. Fake data only (FAKE-* values); the
 * Wails runtime mocked (the icon-thread.test.tsx pattern).
 */
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { EntryTile, resolveIconGlyph } from "./icons";
import { EntryListRow } from "./entry-list/entry-list-row";
import { EntryList } from "./entry-list";
import { ItemEditor } from "./item-editor";
import { GroupEditor } from "./group-editor";
import { GroupMemberRow } from "./group-editor/group-member-row";
import { PopupRows } from "./popup/rows";
import { IconPicker } from "./editors/icon-picker";
import { ICON_CATEGORIES, ICON_LOOKUP, ICON_NAME_SET } from "./editors/icon-pack";
import { buildTopRows } from "./popup/rows";
import { buildSearchEntries } from "@/lib/clavis/search";
import { en } from "@/lib/clavis/locales/en";
import { fa } from "@/lib/clavis/locales/fa";
import type { ClavisState, Group, Item } from "@/lib/clavis/types";
import type { CallFn } from "@/lib/clavis/client";

vi.mock("@wailsio/runtime", () => ({
  Call: { ByName: vi.fn(async () => ({})) },
  Events: { On: vi.fn(() => () => {}) },
}));

/* ---- fake data (FAKE-* only) ---- */

function fakeItem(over: Partial<Item> = {}): Item {
  return {
    id: "fake-item-1",
    name: "FAKE GitHub token",
    key: "",
    value: "",
    note: "",
    categoryId: "c1",
    tags: [],
    isSecret: true,
    pinned: false,
    useCount: 0,
    lastUsedAt: null,
    createdAt: "2025-01-01T00:00:00.000Z",
    updatedAt: "2025-01-01T00:00:00.000Z",
    deletedAt: null,
    ...over,
  };
}

function fakeGroup(over: Partial<Group> = {}): Group {
  return {
    id: "fake-group-1",
    name: "FAKE Deploy set",
    categoryId: "c1",
    tags: [],
    itemIds: [],
    pinned: false,
    useCount: 0,
    lastUsedAt: null,
    createdAt: "2025-01-01T00:00:00.000Z",
    updatedAt: "2025-01-01T00:00:00.000Z",
    deletedAt: null,
    ...over,
  };
}

function state(items: Item[] = [fakeItem()], groups: Group[] = []): ClavisState {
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
      items,
      groups,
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

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

/* ---- (a) the generated pack: shape, size, uniqueness, resolvability ---- */

describe("U21 the curated pack (icon-pack.ts, generated)", () => {
  it("carries 10 categories and a total inside the spec's 120–150 window", () => {
    expect(ICON_CATEGORIES.length).toBe(10);
    const total = ICON_CATEGORIES.reduce((n, c) => n + c.icons.length, 0);
    expect(total).toBeGreaterThanOrEqual(120);
    expect(total).toBeLessThanOrEqual(150);
  });

  it("resolves EVERY name to a lucide component, with no duplicates", () => {
    const all = ICON_CATEGORIES.flatMap((c) => c.icons);
    expect(ICON_NAME_SET.size).toBe(all.length); // no duplicate names anywhere
    for (const name of all) {
      const glyph = ICON_LOOKUP.get(name);
      expect(glyph, `${name} must resolve`).toBeTruthy();
    }
  });

  it("every category labelKey exists in BOTH dictionaries (en + fa)", () => {
    for (const c of ICON_CATEGORIES) {
      expect((en.iconPicker as Record<string, unknown>)[c.labelKey]).toBeTruthy();
      expect((fa.iconPicker as Record<string, unknown>)[c.labelKey]).toBeTruthy();
    }
  });
});

/* ---- (b) the render order: iconName → emoji → type glyph ---- */

describe("U21 EntryTile render order + the fallback", () => {
  it("renders the lucide glyph when iconName is set (ahead of the emoji)", () => {
    const { container } = render(<EntryTile kind="item" isSecret={true} iconName="Utensils" icon="🔑" />);
    const tile = container.querySelector(".clavis-icon-tile");
    expect(tile?.querySelector("svg.lucide-utensils")).toBeTruthy();
    expect(tile?.querySelector(".clavis-icon-emoji")).toBeNull(); // the emoji lost
  });

  it("keeps the emoji when only the emoji is set (W5 byte-for-byte)", () => {
    const { container } = render(<EntryTile kind="item" isSecret={true} icon="🔑" />);
    expect(container.querySelector(".clavis-icon-tile .clavis-icon-emoji")?.textContent).toBe("🔑");
    expect(container.querySelector("svg.lucide-utensils")).toBeNull();
  });

  it("falls back to the EMOJI when the stored name is not in the pack", () => {
    const { container } = render(<EntryTile kind="item" isSecret={true} iconName="NotALucideName" icon="🔑" />);
    expect(container.querySelector(".clavis-icon-tile .clavis-icon-emoji")?.textContent).toBe("🔑");
    expect(container.querySelector("svg")).toBeNull(); // no stray svg crash-glyph
  });

  it("falls back to the TYPE GLYPH when an unknown name is the only content", () => {
    const { container } = render(<EntryTile kind="item" isSecret={true} iconName="NotALucideName" />);
    /* The secret item's type glyph is lucide Key — and never the emoji span. */
    expect(container.querySelector("svg.lucide-key")).toBeTruthy();
    expect(container.querySelector(".clavis-icon-emoji")).toBeNull();
  });

  it("resolveIconGlyph answers known / unknown / absent exactly", () => {
    expect(resolveIconGlyph("Carrot")).toBeTruthy();
    expect(resolveIconGlyph("NotALucideName")).toBeUndefined();
    expect(resolveIconGlyph(undefined)).toBeUndefined();
    expect(resolveIconGlyph("")).toBeUndefined();
  });
});

/* ---- (c) the picker: categories, search, the no-match state ---- */

describe("U21 the IconPicker panel", () => {
  it("renders the category tabs from the dictionary and the icons of the active tab", () => {
    render(<IconPicker onPick={vi.fn()} />);
    /* The first category's label (Food & drink) is a tab, and one of its
       icons (Utensils) is an option titled by the lucide name. */
    expect(screen.getByRole("tab", { name: "Food & drink" })).toBeTruthy();
    expect(screen.getByRole("tab", { name: "Symbols" })).toBeTruthy();
    expect(screen.getByRole("option", { name: "Utensils icon" })).toBeTruthy();
  });

  it("searches across the whole pack and shows the no-match line", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const onPick = vi.fn();
    render(<IconPicker onPick={onPick} />);
    await user.type(screen.getByLabelText("Search icons by name"), "Carr");
    expect(screen.getByRole("option", { name: "Carrot icon" })).toBeTruthy();
    expect(screen.queryByRole("option", { name: "Utensils icon" })).toBeNull();

    await user.clear(screen.getByLabelText("Search icons by name"));
    await user.type(screen.getByLabelText("Search icons by name"), "zzzz");
    expect(screen.getByText("No icon matches “zzzz”.").tagName).toBe("P");
  });

  it("fires onPick with the lucide NAME (the vault's stored spelling)", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const onPick = vi.fn();
    render(<IconPicker onPick={onPick} />);
    await user.click(screen.getByRole("option", { name: "Carrot icon" }));
    expect(onPick).toHaveBeenCalledWith("Carrot");
  });
});

/* ---- (d, e) the editors: set / clear / save ---- */

describe("U21 the editors' icon pack pickers", () => {
  it("the item editor's picker sets the draft iconName (shown in the header tile)", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const it = fakeItem();
    const call = vi.fn(async (action: string) => {
      if (action === "getValue") return { ok: true, status: 200, value: "FAKE-VALUE-1234567890" };
      return { ok: true, status: 200 };
    }) as unknown as CallFn;
    const { container } = render(
      <ItemEditor
        mode="edit"
        state={state([it])}
        call={call}
        readOnly={false}
        item={it}
        onDone={vi.fn()}
        onSelectEntry={vi.fn()}
        deleteEntry={vi.fn()}
        onCancelCreate={vi.fn()}
      />,
    );
    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "FAKE GitHub token" })).toBeTruthy();
    });

    /* UX Round 5 (U53): the ONE trigger ("Icon") opens the unified panel;
       the Emoji|Icon choice rides its top — switch to the icon kind, then
       the pack's own tabs appear. */
    await user.click(screen.getByRole("button", { name: "Icon" }));
    await waitFor(() => expect(screen.getByRole("tab", { name: "Smileys" })).toBeTruthy());
    await user.click(screen.getByRole("radio", { name: "Icon" }));
    await waitFor(() => expect(screen.getByRole("tab", { name: "Food & drink" })).toBeTruthy());
    await user.click(screen.getByRole("option", { name: "Carrot icon" }));

    /* The pick lands in the draft — the header tile swaps to the lucide
       glyph (the tile chain renders svg, not the emoji span). A pick
       CLOSES the unified panel (the emoji beat, now the icon's too — one
       consistent behavior), so the clear reopens first. */
    await waitFor(() => {
      expect(container.querySelector(".clavis-icon-tile[data-xl='true'] svg.lucide-carrot")).toBeTruthy();
    });
    expect(screen.queryByRole("tab", { name: "Food & drink" })).toBeNull();

    await user.click(screen.getByRole("button", { name: "Icon" }));
    await user.click(screen.getByRole("button", { name: "Remove icon" }));
    await waitFor(() => {
      expect(container.querySelector(".clavis-icon-tile[data-xl='true'] .clavis-icon-emoji")).toBeNull();
      expect(container.querySelector(".clavis-icon-tile[data-xl='true'] svg.lucide-key")).toBeTruthy();
    });
  });

  it("the group editor's picker sets the draft iconName too", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const g = fakeGroup();
    const call = vi.fn(async () => ({ ok: true, status: 200 })) as unknown as CallFn;
    const { container } = render(
      <GroupEditor
        mode="edit"
        state={state([fakeItem()], [g])}
        call={call}
        readOnly={false}
        group={g}
        onDone={vi.fn()}
        onSelectEntry={vi.fn()}
        deleteEntry={vi.fn()}
        onCancelCreate={vi.fn()}
      />,
    );
    /* UX Round 5 (U53): the unified panel — trigger, then the icon kind. */
    await user.click(screen.getByRole("button", { name: "Icon" }));
    await user.click(screen.getByRole("radio", { name: "Icon" }));
    await user.type(screen.getByLabelText("Search icons by name"), "Rocket");
    await user.click(screen.getByRole("option", { name: "Rocket icon" }));
    await waitFor(() => {
      expect(container.querySelector(".clavis-icon-tile[data-xl='true'] svg.lucide-rocket")).toBeTruthy();
    });
  });

  it("updateItem's patch carries the picked iconName (mocked dispatch capture)", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const it = fakeItem();
    const callMock = vi.fn(async (action: string, _payload?: unknown) => {
      if (action === "getValue") return { ok: true, status: 200, value: "FAKE-VALUE-1234567890" };
      return { ok: true, status: 200 };
    });
    const call = callMock as unknown as CallFn;
    render(
      <ItemEditor
        mode="edit"
        state={state([it])}
        call={call}
        readOnly={false}
        item={it}
        onDone={vi.fn()}
        onSelectEntry={vi.fn()}
        deleteEntry={vi.fn()}
        onCancelCreate={vi.fn()}
      />,
    );
    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "FAKE GitHub token" })).toBeTruthy();
    });
    await user.click(screen.getByRole("button", { name: "Icon" }));
    await user.click(screen.getByRole("radio", { name: "Icon" }));
    await user.click(screen.getByRole("option", { name: "Carrot icon" }));
    /* U23 (UX Round 3 S1): the icon pick is a DISCRETE control — the
       compact save-confirm fires; its Save runs the same save() path. */
    const confirm = await screen.findByRole("dialog", { name: "Save changes?" });
    await user.click(within(confirm).getByRole("button", { name: "Save" }));

    await waitFor(() => {
      const update = callMock.mock.calls.find((c) => c[0] === "updateItem");
      expect(update).toBeTruthy();
      expect((update![1] as { patch: { iconName?: string } }).patch.iconName).toBe("Carrot");
    });
  });
});

/* ---- (f) the row sites (Manager + member + popup) ---- */

describe("U21 the row sites render the pack glyph", () => {
  it("the tree/flat row (EntryListRow) renders the lucide lead", () => {
    const { container } = render(
      <EntryListRow
        row={{ kind: "item", id: "i1", name: "FAKE Recipe box", meta: "", isSecret: false, pinned: false, shared: 0, iconName: "Utensils" }}
        index={0}
        selected={false}
        readOnly={true}
        registerRef={vi.fn()}
        onSelect={vi.fn()}
        copyEntry={vi.fn(async () => true)}
        togglePin={vi.fn()}
      />,
    );
    expect(container.querySelector(".clavis-icon-tile svg.lucide-utensils")).toBeTruthy();
  });

  it("the whole flat list carries iconName from the state snapshot", async () => {
    const it = fakeItem({ id: "fake-item-2", name: "FAKE Recipe box", isSecret: false, iconName: "Utensils" });
    const call = vi.fn(async () => ({ ok: true, status: 200 })) as unknown as CallFn;
    const { container } = render(
      <EntryList
        state={state([it])}
        call={call}
        readOnly={false}
        selection={null}
        onSelect={() => {}}
        onCreate={() => {}}
        onOpenSettings={() => {}}
        copyEntry={vi.fn(async () => true)}
        togglePin={() => {}}
        setQuery={() => {}}
        filter={{ view: "all" }}
        query="FAKE"
      />,
    );
    await waitFor(() => {
      expect(container.querySelector(".clavis-icon-tile svg.lucide-utensils")).toBeTruthy();
    });
  });

  it("the group member row renders the lucide lead (its own md-sized tile)", () => {
    const it = fakeItem({ name: "FAKE Member", isSecret: false, iconName: "Fish" });
    const { container } = render(
      <GroupMemberRow
        item={it}
        valueKey="FAKE_KEY"
        sharedCount={0}
        call={vi.fn(async () => ({ ok: true, status: 200 })) as unknown as CallFn}
        readOnly={true}
        onSelect={vi.fn()}
        onDelete={vi.fn()}
      />,
    );
    expect(container.querySelector("svg.lucide-fish")).toBeTruthy();
  });

  it("the popup's row model carries iconName and its rows render the glyph", () => {
    const it = fakeItem({ name: "FAKE Recipe box", isSecret: false, iconName: "Utensils", lastUsedAt: "2025-01-02T00:00:00.000Z" });
    const st = state([it]);
    const itemMap = new Map(st.data.items.map((x) => [x.id, x]));
    const groupMap = new Map<string, Group>();
    /* UX Round 4 S5 (U42): buildTopRows answers {rows, more} — the cap's
       own report; this fixture fits under the limit, more = 0. */
    const { rows } = buildTopRows("FAKE", buildSearchEntries(st.data), itemMap, groupMap, new Map());
    const row = rows.find((r) => r.id === it.id);
    expect(row?.iconName).toBe("Utensils");

    const { container } = render(
      <PopupRows
        rows={rows}
        headers={new Map()}
        selIdx={0}
        copied={null}
        noData={false}
        drilling={false}
        query="FAKE"
        onHover={vi.fn()}
        onActivate={vi.fn()}
        onCreateItem={vi.fn()}
      />,
    );
    expect(container.querySelector("svg.lucide-utensils")).toBeTruthy();
  });
});

/* ---- (g) source pins (§138 CRLF-proof reads) ---- */

describe("U21 source pins", () => {
  const read = (rel: string) => {
    const fs = require("node:fs") as typeof import("node:fs");
    return fs.readFileSync(new URL(rel, import.meta.url), "utf8").replace(/\r\n/g, "\n");
  };

  it("icon-pack.ts stays generated (the header) and carries the Map alias guard", () => {
    const src = read("./editors/icon-pack.ts");
    expect(src).toContain("GENERATED by scripts/generate-icon-pack.mjs");
    /* lucide exports an icon literally named Map — the alias keeps the
       global Map constructor visible inside the file (the tsc trap). */
    expect(src).toContain("Map as MapIcon");
  });

  it("the TREE's row builders carry iconName too (the path the live capture caught)", () => {
    /* The live harness capture found the flat rows rendering the pack but
       the tree silent — tree.ts has its OWN two row builders; this pin
       keeps them threaded. */
    const src = read("./entry-list/tree.ts");
    expect(src).toContain("iconName: it.iconName");
    expect(src).toContain("iconName: g.iconName");
  });

  it("the entry-level panels render IN FLOW (data-embed) — the v1.29 invisibility heal", () => {
    /* The live capture found both editors' panels anchoring BELOW the
       window (position:absolute with no positioned ancestor → top:100% of
       the initial containing block) — invisible since v1.29.0's W5. The
       embed variant renders in flow; this pins the wiring. */
    const { container } = render(<IconPicker onPick={vi.fn()} embed />);
    expect(container.querySelector(".clavis-emoji-panel[data-embed='true']")).toBeTruthy();
    const bare = render(<IconPicker onPick={vi.fn()} />);
    expect(bare.container.querySelector(".clavis-emoji-panel[data-embed]")).toBeNull();

    const css = read("../../../src/globals.css");
    expect(css).toContain('.clavis-emoji-panel[data-embed="true"]');
    /* UX Round 5 (U53): the embed wiring lives in ONE place now — the
       unified panel renders BOTH pickers with embed (the heal's contract,
       kept), and both editors render the unified panel in flow (the item
       editor twice: inline + modal). */
    const pickerSrc = read("./editors/entry-icon-picker.tsx");
    expect(pickerSrc).toContain("<EmojiPanel onInsert={onPickEmoji} onClose={() => undefined} embed />");
    /* The brand icon pack round (2026-12-24): the IconPicker call grew the
       seedBrands tab-seed (the login editor's Brands-first default; the
       item/group editors never pass it, so their seeding is byte-stable).
       The embed contract itself is unchanged. */
    expect(pickerSrc).toContain("<IconPicker onPick={onPickIcon} embed initialTab={seedBrands ? 10 : undefined} />");
    const itemSrc = read("./item-editor.tsx");
    /* The custom-fields round added the per-field emoji picker — a third
     * mount (emoji-kind only, one row at a time), the entry tile picker's
     * own one-at-a-time rule. The inline + modal pair stays at two. */
    expect(itemSrc.match(/<EntryIconPicker\n/g)?.length).toBe(3);
    const groupSrc = read("./group-editor.tsx");
    expect(groupSrc.match(/<EntryIconPicker\n/g)?.length).toBe(1);
    /* U23 (UX Round 3 S1): the onPick wiring routes through the discrete
       gate now (applyDiscrete); the in-flow embed contract is unchanged. */
    expect(itemSrc).toContain("onPickIcon={(name) => {");
    expect(groupSrc).toContain("onPickIcon={(name) => {");
  });

  it("the generators' curation table matches the spec's categories", () => {
    const gen = read("../../../scripts/generate-icon-pack.mjs");
    for (const id of ["food", "tech", "work", "home", "travel", "money", "people", "nature", "health", "symbols"]) {
      expect(gen).toContain(`id: "${id}"`);
    }
    /* The pack never validates server-side: the stray-name guarantee is
       the frontend's ICON_NAME_SET gate, pinned above in (b). */
  });
});
