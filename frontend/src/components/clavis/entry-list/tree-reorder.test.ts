/**
 * CLAVIS — the insert-between reorder + sort-mode tests (the v1.20.0
 * tree pair): position drop targets resolve to moveCategory with the exact
 * sibling index, the guards (cycles, depth, self-slot) hold, and every
 * sort mode reorders folders and entries the documented way. Fake data
 * only (FAKE-* values). Pure module — no React, no jsdom.
 */
import { describe, expect, it } from "vitest";
import {
  acceptsDrop,
  buildTreeRows,
  resolveDrop,
  type SortMode,
  type TreeFolderRow,
} from "./tree";
import type { VaultData } from "@/lib/clavis/types";

function vault(): VaultData {
  return {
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
    categories: [
      { id: "a", name: "Alpha", sortOrder: 0 },
      { id: "b", name: "Bravo", sortOrder: 1 },
      { id: "c", name: "Charlie", sortOrder: 2 },
      { id: "d", name: "Delta", sortOrder: 0, parentId: "a" },
    ],
    items: [
      {
        id: "i1", name: "FAKE used key", key: "", value: "", note: "",
        categoryId: "a", tags: [], isSecret: true, pinned: false, useCount: 1,
        lastUsedAt: "2025-03-01T00:00:00.000Z",
        createdAt: "2025-01-01T00:00:00.000Z", updatedAt: "2025-01-01T00:00:00.000Z", deletedAt: null,
      },
      {
        id: "i2", name: "FAKE fresh key", key: "", value: "", note: "",
        categoryId: "b", tags: [], isSecret: true, pinned: false, useCount: 0,
        lastUsedAt: null,
        createdAt: "2025-06-01T00:00:00.000Z", updatedAt: "2025-01-01T00:00:00.000Z", deletedAt: null,
      },
    ],
    groups: [
      {
        id: "g1", name: "FAKE Group zulu", categoryId: "c", tags: [], itemIds: [],
        pinned: false, useCount: 0, lastUsedAt: null,
        createdAt: "2025-02-01T00:00:00.000Z", updatedAt: "2025-01-01T00:00:00.000Z", deletedAt: null,
      },
    ],
  };
}

const folderRows = (rows: ReturnType<typeof buildTreeRows>): TreeFolderRow[] =>
  rows.filter((r): r is TreeFolderRow => r.rowKind === "folder");

const namesOf = (rows: ReturnType<typeof buildTreeRows>): string[] =>
  rows.map((r) => r.name);

describe("position drop targets (the gap insertion line)", () => {
  it("accepts folder, item, and group drags (v1.21.0 entry reorder)", () => {
    const target = { kind: "position" as const, parentId: null, beforeId: "b" };
    expect(acceptsDrop({ kind: "folder", id: "c" }, target)).toBe(true);
    expect(acceptsDrop({ kind: "item", id: "i1" }, target)).toBe(true);
    expect(acceptsDrop({ kind: "group", id: "g1" }, target)).toBe(true);
  });

  it("resolves insert-before into moveCategory with the sibling index", () => {
    /* Drag Charlie (top-level slot 2) into the gap before Bravo (slot 1):
     * siblings without Charlie = [Alpha, Bravo]; insert at 1 → A, C, B. */
    const action = resolveDrop(vault(), { kind: "folder", id: "c" }, {
      kind: "position",
      parentId: null,
      beforeId: "b",
    });
    expect(action).toEqual({
      op: "move",
      verb: "moveCategory",
      payload: { id: "c", parentId: null, index: 1 },
      toast: `Moved “Charlie” to the top level.`,
    });
  });

  it("computes the index among siblings when the dragged folder precedes the anchor", () => {
    /* Drag Alpha (slot 0) before Charlie (slot 2): siblings without Alpha =
     * [Bravo, Charlie]; insert before Charlie → index 1 → B, A, C. */
    const action = resolveDrop(vault(), { kind: "folder", id: "a" }, {
      kind: "position",
      parentId: null,
      beforeId: "c",
    });
    expect(action.op).toBe("move");
    if (action.op === "move") expect(action.payload["index"]).toBe(1);
  });

  it("re-parents through a gap under a different parent", () => {
    /* A gap inside Alpha's children (before Delta) moving Bravo there. */
    const action = resolveDrop(vault(), { kind: "folder", id: "b" }, {
      kind: "position",
      parentId: "a",
      beforeId: "d",
    });
    expect(action.op).toBe("move");
    if (action.op === "move") {
      expect(action.verb).toBe("moveCategory");
      expect(action.payload["parentId"]).toBe("a");
      expect(action.payload["index"]).toBe(0);
      expect(action.toast).toBe(`Moved “Bravo” into “Alpha”.`);
    }
  });

  it("is a silent no-op when the drop lands on the folder's own slot", () => {
    const action = resolveDrop(vault(), { kind: "folder", id: "c" }, {
      kind: "position",
      parentId: null,
      beforeId: "c",
    });
    expect(action).toEqual({ op: "noop", toast: "" });
  });

  it("refuses cycles and over-deep nesting through a gap", () => {
    /* Alpha cannot be inserted into its own child's scope. */
    const cycle = resolveDrop(vault(), { kind: "folder", id: "a" }, {
      kind: "position",
      parentId: "d",
      beforeId: null,
    });
    expect(cycle.op).toBe("refuse");
    /* Delta (child of Alpha, depth 1) receiving Alpha (height 2): 1+2 ≤ 8 is
     * fine — so build a real chain for the depth refusal instead. */
    const v = vault();
    let parent = "a";
    for (let i = 0; i < 8; i++) {
      const id = `deep${i}`;
      v.categories.push({ id, name: `Deep ${i}`, sortOrder: i, parentId: parent });
      parent = id;
    }
    const deep = resolveDrop(v, { kind: "folder", id: "a" }, {
      kind: "position",
      parentId: parent,
      beforeId: null,
    });
    expect(deep.op).toBe("refuse");
  });

  it("member-position: insert-before-myself is my own slot (silent no-op)", () => {
    /* The i1 drag released on the gap above i1's own member row inside a
     * group holding it — the full list's own slot, never a tail move. */
    const v = vault();
    v.groups[0]!.itemIds = ["i1", "i2"];
    const self = resolveDrop(v, { kind: "item", id: "i1" }, {
      kind: "member-position",
      groupId: "g1",
      beforeId: "i1",
    });
    expect(self).toEqual({ op: "noop", toast: "" });
    /* Sanity: a real member reorder resolves to the full next order. */
    const swap = resolveDrop(v, { kind: "item", id: "i2" }, {
      kind: "member-position",
      groupId: "g1",
      beforeId: "i1",
    });
    expect(swap.op).toBe("move");
    if (swap.op === "move") {
      expect(swap.payload["itemIds"]).toEqual(["i2", "i1"]);
    }
  });

  it("resolves item and group drags onto a position target (v1.21.0)", () => {
    /* i2 (in Bravo) dropped at the root level's item end: the root has no
     * loose items, so the sibling index is 0 — an item-track moveEntry. */
    const target = { kind: "position" as const, parentId: null, beforeId: null };
    const v = vault();
    const action = resolveDrop(v, { kind: "item", id: "i2" }, target);
    expect(action.op).toBe("move");
    if (action.op === "move") {
      expect(action.verb).toBe("moveEntry");
      expect(action.payload["kind"]).toBe("item");
      expect(action.payload["parentId"]).toBeNull();
      expect(action.payload["index"]).toBe(0); // no root items yet
    }
    /* An item anchored before a GROUP row refuses: items sort among items. */
    const badAnchor = resolveDrop(v, { kind: "item", id: "i1" }, {
      kind: "position",
      parentId: null,
      beforeId: "g1",
    });
    expect(badAnchor.op).toBe("refuse");
  });
});

describe("sort modes (the list header's picker)", () => {
  it("manual keeps the vault order: folders by sortOrder, entries by rank", () => {
    const rows = buildTreeRows(vault(), { view: "all" }, new Set());
    expect(namesOf(folderRows(rows))).toEqual(["Alpha", "Delta", "Bravo", "Charlie"]);
    /* Root entries (no folder): the group and items ranked — nothing at
     * root here except nothing; the folder segments carry them. */
  });

  it("name-asc sorts folders and entries alphabetically", () => {
    const rows = buildTreeRows(vault(), { view: "all" }, new Set(), "name-asc");
    expect(namesOf(folderRows(rows))).toEqual(["Alpha", "Delta", "Bravo", "Charlie"]);
    const swapped = vault();
    swapped.categories[0].name = "Zulu";
    const swappedRows = buildTreeRows(swapped, { view: "all" }, new Set(), "name-asc");
    expect(namesOf(folderRows(swappedRows))).toEqual(["Bravo", "Charlie", "Zulu", "Delta"]);
  });

  it("name-desc reverses the alphabetical order", () => {
    const rows = buildTreeRows(vault(), { view: "all" }, new Set(), "name-desc");
    /* Top folders reversed (Charlie, Bravo, Alpha); Delta still follows
     * its parent Alpha — nesting order is never inverted. */
    expect(namesOf(folderRows(rows))).toEqual(["Charlie", "Bravo", "Alpha", "Delta"]);
  });

  it("recent-used puts the newest-used folder first (subtree recency)", () => {
    const rows = buildTreeRows(vault(), { view: "all" }, new Set(), "recent-used");
    /* Alpha's subtree holds the only used entry (2025-03) → Alpha first;
     * never-used folders fall back to name order behind it. */
    expect(namesOf(folderRows(rows))[0]).toBe("Alpha");
  });

  it("recent-added orders entries by createdAt within their folder", () => {
    const v = vault();
    /* Two items in Bravo: the June creation before the January one. */
    v.items.push({
      id: "i3", name: "FAKE old note", key: "", value: "", note: "",
      categoryId: "b", tags: [], isSecret: false, pinned: false, useCount: 9,
      lastUsedAt: "2025-09-01T00:00:00.000Z",
      createdAt: "2025-01-01T00:00:00.000Z", updatedAt: "2025-01-01T00:00:00.000Z", deletedAt: null,
    });
    const rows = buildTreeRows(v, { view: "all" }, new Set(), "recent-added");
    const bravoSegment = namesOf(rows).filter((n) => n.startsWith("FAKE"));
    /* Bravo's segment: fresh (June) before old (January) despite useCount. */
    expect(bravoSegment.indexOf("FAKE fresh key")).toBeLessThan(bravoSegment.indexOf("FAKE old note"));
  });

  it("folder rows carry the gap-insert anchors (parentId + siblingIndex)", () => {
    const rows = buildTreeRows(vault(), { view: "all" }, new Set());
    const delta = folderRows(rows).find((r) => r.name === "Delta")!;
    expect(delta.parentId).toBe("a");
    expect(delta.siblingIndex).toBe(0);
    const bravo = folderRows(rows).find((r) => r.name === "Bravo")!;
    expect(bravo.parentId).toBeNull();
    expect(bravo.siblingIndex).toBe(1);
  });

  it("every mode is a valid SortMode string and manual is the default", () => {
    const modes: SortMode[] = ["manual", "name-asc", "name-desc", "recent-used", "recent-added"];
    const rowsDefault = buildTreeRows(vault(), { view: "all" }, new Set());
    const rowsManual = buildTreeRows(vault(), { view: "all" }, new Set(), "manual");
    expect(namesOf(rowsDefault)).toEqual(namesOf(rowsManual));
    expect(modes.length).toBe(5);
  });
});
