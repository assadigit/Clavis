/**
 * CLAVIS — tree derivation + drop-resolution tests (v1.18.0, DECISIONS
 * §61; audit 2026-12-04): the visible-row order (folders → groups → items,
 * members in itemIds order), collapse handling, rooted category views,
 * and every resolveDrop rule — moves, no-ops, refusals. Fake data only
 * (FAKE-* values). Pure module — no React, no jsdom.
 */
import { describe, expect, it } from "vitest";
import {
  MAX_CATEGORY_DEPTH,
  acceptsDrop,
  buildTreeRows,
  folderDepth,
  folderHeight,
  isDescendantOrSelf,
  resolveDrop,
  type TreeRow,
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
      { id: "c1", name: "Credentials", sortOrder: 0 },
      { id: "w", name: "Work", sortOrder: 1 },
      { id: "srv", name: "Servers", sortOrder: 0, parentId: "w" },
      { id: "zz", name: "Zeta", sortOrder: 2, parentId: "w" },
    ],
    items: [
      {
        id: "i1", name: "FAKE GitHub token", key: "", value: "", note: "",
        categoryId: "c1", tags: [], isSecret: true, pinned: true, useCount: 5,
        lastUsedAt: "2025-01-02T00:00:00.000Z",
        createdAt: "2025-01-01T00:00:00.000Z", updatedAt: "2025-01-01T00:00:00.000Z", deletedAt: null,
      },
      {
        id: "i2", name: "FAKE Backup codes", key: "", value: "", note: "",
        categoryId: "c1", tags: [], isSecret: true, pinned: false, useCount: 0,
        lastUsedAt: null,
        createdAt: "2025-01-01T00:00:00.000Z", updatedAt: "2025-01-01T00:00:00.000Z", deletedAt: null,
      },
      {
        id: "i3", name: "FAKE Prod SSH", key: "", value: "", note: "",
        categoryId: "srv", tags: [], isSecret: true, pinned: false, useCount: 1,
        lastUsedAt: null,
        createdAt: "2025-01-01T00:00:00.000Z", updatedAt: "2025-01-01T00:00:00.000Z", deletedAt: null,
      },
      {
        id: "i5", name: "FAKE Deploy key", key: "", value: "", note: "",
        categoryId: "srv", tags: [], isSecret: true, pinned: false, useCount: 2,
        lastUsedAt: null,
        createdAt: "2025-01-01T00:00:00.000Z", updatedAt: "2025-01-01T00:00:00.000Z", deletedAt: null,
      },
      {
        id: "i4", name: "FAKE Loose note", key: "", value: "", note: "",
        categoryId: null, tags: [], isSecret: false, pinned: false, useCount: 0,
        lastUsedAt: null,
        createdAt: "2025-01-01T00:00:00.000Z", updatedAt: "2025-01-01T00:00:00.000Z", deletedAt: null,
      },
      /* tombstoned: never visible anywhere in the tree */
      {
        id: "i6", name: "FAKE deleted", key: "", value: "", note: "",
        categoryId: "c1", tags: [], isSecret: true, pinned: false, useCount: 0,
        lastUsedAt: null,
        createdAt: "2025-01-01T00:00:00.000Z", updatedAt: "2025-01-01T00:00:00.000Z",
        deletedAt: "2025-01-03T00:00:00.000Z",
      },
    ],
    groups: [
      {
        id: "g1", name: "FAKE Sedanama credentials", categoryId: "c1", tags: [], itemIds: ["i1", "i2"],
        pinned: false, useCount: 0, lastUsedAt: null,
        createdAt: "2025-01-01T00:00:00.000Z", updatedAt: "2025-01-01T00:00:00.000Z", deletedAt: null,
      },
      {
        id: "g2", name: "FAKE Root group", categoryId: null, tags: [], itemIds: ["i1"],
        pinned: false, useCount: 0, lastUsedAt: null,
        createdAt: "2025-01-01T00:00:00.000Z", updatedAt: "2025-01-01T00:00:00.000Z", deletedAt: null,
      },
      {
        id: "g3", name: "FAKE Doc group", categoryId: "srv", tags: [], itemIds: [],
        mode: "document", docChars: 120, docLines: 3,
        pinned: false, useCount: 0, lastUsedAt: null,
        createdAt: "2025-01-01T00:00:00.000Z", updatedAt: "2025-01-01T00:00:00.000Z", deletedAt: null,
      },
      {
        id: "g4", name: "FAKE Empty group", categoryId: "w", tags: [], itemIds: [],
        pinned: false, useCount: 0, lastUsedAt: null,
        createdAt: "2025-01-01T00:00:00.000Z", updatedAt: "2025-01-01T00:00:00.000Z", deletedAt: null,
      },
    ],
  };
}

const rowKeys = (rows: TreeRow[]): string[] => rows.map((r) => r.key);
const rowDepths = (rows: TreeRow[]): number[] => rows.map((r) => r.depth);

describe("buildTreeRows — the All view", () => {
  const rows = buildTreeRows(vault(), { view: "all" }, new Set());

  it("renders folders first, groups then items per folder, members in itemIds order, root entries last", () => {
    expect(rowKeys(rows)).toEqual([
      "folder:c1",
      "group:g1@f:c1",
      "item:i1@g:g1",
      "item:i2@g:g1",
      "item:i1@f:c1",
      "item:i2@f:c1",
      "folder:w",
      "folder:srv",
      "group:g3@f:srv",
      "item:i5@f:srv",
      "item:i3@f:srv",
      "folder:zz",
      "group:g4@f:w",
      "group:g2@r",
      "item:i1@g:g2",
      "item:i4@r",
    ]);
  });

  it("carries depth (members sit two under their folder) and subtree counts", () => {
    const c1 = rows.find((r) => r.key === "folder:c1")!;
    expect(c1.rowKind === "folder" && c1.count).toBe(3); // i1, i2, g1
    const w = rows.find((r) => r.key === "folder:w")!;
    expect(w.rowKind === "folder" && w.count).toBe(4); // i3, i5, g3, g4
    expect(rowDepths(rows)).toEqual([0, 1, 2, 2, 1, 1, 0, 1, 2, 2, 2, 1, 1, 0, 1, 0]);
  });

  it("orders entry segments by the flat rank (pinned first, then useCount)", () => {
    /* i1 (pinned) before i2 in c1's items segment; i5 (use 2) before i3 (use 1). */
    const c1Items = rows.filter((r) => r.key === "item:i1@f:c1" || r.key === "item:i2@f:c1");
    expect(c1Items.map((r) => r.name)).toEqual(["FAKE GitHub token", "FAKE Backup codes"]);
    const srvIdx = rowKeys(rows).indexOf("item:i5@f:srv");
    const i3Idx = rowKeys(rows).indexOf("item:i3@f:srv");
    expect(srvIdx).toBeGreaterThan(-1);
    expect(srvIdx).toBeLessThan(i3Idx);
  });

  it("marks document groups (no members, not expandable) and never shows tombstoned entries", () => {
    const doc = rows.find((r) => r.key === "group:g3@f:srv")!;
    expect(doc.rowKind === "group" && doc.expandable).toBe(false);
    expect(doc.rowKind === "group" && doc.isDocument).toBe(true);
    expect(rows.some((r) => "id" in r && r.id === "i6")).toBe(false);
  });

  it("collapsing a folder hides its whole subtree; collapsing a group hides its members", () => {
    const collapsed = new Set(["c1", "g2"]);
    const rows2 = buildTreeRows(vault(), { view: "all" }, collapsed);
    expect(rowKeys(rows2)).toEqual([
      "folder:c1",
      "folder:w",
      "folder:srv",
      "group:g3@f:srv",
      "item:i5@f:srv",
      "item:i3@f:srv",
      "folder:zz",
      "group:g4@f:w",
      "group:g2@r",
      "item:i4@r",
    ]);
    const c1row = rows2.find((r) => r.key === "folder:c1")!;
    expect(c1row.rowKind === "folder" && c1row.expanded).toBe(false);
  });
});

describe("buildTreeRows — a rooted category view", () => {
  it("opens the folder's CONTENTS (hh.png — the folder itself is not re-shown as the first row)", () => {
    const rows = buildTreeRows(vault(), { view: "category", categoryId: "w" }, new Set());
    expect(rowKeys(rows)).toEqual([
      "folder:srv",
      "group:g3@f:srv",
      "item:i5@f:srv",
      "item:i3@f:srv",
      "folder:zz",
      "group:g4@f:w",
    ]);
    expect(rowDepths(rows)).toEqual([0, 1, 1, 1, 0, 0]);
  });

  it("returns nothing for a missing root (deleted while viewed)", () => {
    expect(buildTreeRows(vault(), { view: "category", categoryId: "nope" }, new Set())).toEqual([]);
  });
});

describe("folder graph helpers", () => {
  it("measures depth, height, and descendant-ness", () => {
    const d = vault();
    expect(folderDepth(d, "srv")).toBe(1);
    expect(folderDepth(d, "c1")).toBe(0);
    expect(folderHeight(d, "w")).toBe(2); // w → srv (leaf)
    expect(folderHeight(d, "srv")).toBe(1);
    expect(isDescendantOrSelf(d, "w", "srv")).toBe(true);
    expect(isDescendantOrSelf(d, "w", "w")).toBe(true);
    expect(isDescendantOrSelf(d, "srv", "w")).toBe(false);
    expect(isDescendantOrSelf(d, "c1", "srv")).toBe(false);
  });

  it("pins the depth cap the store enforces", () => {
    expect(MAX_CATEGORY_DEPTH).toBe(8);
  });
});

describe("acceptsDrop — kind-level acceptance", () => {
  it("items land on folders, groups and root; groups on folders/root; folders on folders/root", () => {
    expect(acceptsDrop({ kind: "item", id: "i1" }, { kind: "folder", id: "c1" })).toBe(true);
    expect(acceptsDrop({ kind: "item", id: "i1" }, { kind: "group", id: "g1" })).toBe(true);
    expect(acceptsDrop({ kind: "item", id: "i1" }, { kind: "root" })).toBe(true);
    expect(acceptsDrop({ kind: "group", id: "g1" }, { kind: "folder", id: "c1" })).toBe(true);
    expect(acceptsDrop({ kind: "group", id: "g1" }, { kind: "group", id: "g2" })).toBe(false);
    expect(acceptsDrop({ kind: "group", id: "g1" }, { kind: "root" })).toBe(true);
    expect(acceptsDrop({ kind: "folder", id: "c1" }, { kind: "folder", id: "w" })).toBe(true);
    expect(acceptsDrop({ kind: "folder", id: "c1" }, { kind: "group", id: "g1" })).toBe(false);
    expect(acceptsDrop({ kind: "folder", id: "c1" }, { kind: "root" })).toBe(true);
  });
});

describe("resolveDrop — item drags", () => {
  it("item → new folder moves via updateItem", () => {
    const a = resolveDrop(vault(), { kind: "item", id: "i4" }, { kind: "folder", id: "srv" });
    expect(a).toEqual({
      op: "move",
      verb: "updateItem",
      payload: { id: "i4", patch: { categoryId: "srv" } },
      toast: "Moved “FAKE Loose note” to “Servers”.",
    });
  });

  it("item → its own folder is a explained no-op", () => {
    const a = resolveDrop(vault(), { kind: "item", id: "i1" }, { kind: "folder", id: "c1" });
    expect(a.op).toBe("noop");
    expect(a.op === "noop" && a.toast).toBe('“FAKE GitHub token” is already in “Credentials”.');
  });

  it("item → group adds the membership; already-member is a no-op; documents refuse", () => {
    const add = resolveDrop(vault(), { kind: "item", id: "i3" }, { kind: "group", id: "g1" });
    expect(add).toEqual({
      op: "move",
      verb: "addItemsToGroup",
      payload: { groupId: "g1", itemIds: ["i3"] },
      toast: "Added “FAKE Prod SSH” to “FAKE Sedanama credentials”.",
    });
    const already = resolveDrop(vault(), { kind: "item", id: "i1" }, { kind: "group", id: "g1" });
    expect(already.op).toBe("noop");
    const doc = resolveDrop(vault(), { kind: "item", id: "i1" }, { kind: "group", id: "g3" });
    expect(doc.op).toBe("refuse");
    expect(doc.op === "refuse" && doc.toast).toBe("Documents hold one file — items can't join them.");
  });

  it('item → root clears the category ("" clears), root items are no-ops', () => {
    const a = resolveDrop(vault(), { kind: "item", id: "i1" }, { kind: "root" });
    expect(a).toEqual({
      op: "move",
      verb: "updateItem",
      payload: { id: "i1", patch: { categoryId: "" } },
      toast: "Moved “FAKE GitHub token” to the top level.",
    });
    expect(resolveDrop(vault(), { kind: "item", id: "i4" }, { kind: "root" }).op).toBe("noop");
  });
});

describe("resolveDrop — group drags", () => {
  it("group → folder moves via updateGroup; group → group refuses; group → root clears", () => {
    const move = resolveDrop(vault(), { kind: "group", id: "g1" }, { kind: "folder", id: "w" });
    expect(move).toEqual({
      op: "move",
      verb: "updateGroup",
      payload: { id: "g1", patch: { categoryId: "w" } },
      toast: "Moved “FAKE Sedanama credentials” to “Work”.",
    });
    const refuse = resolveDrop(vault(), { kind: "group", id: "g1" }, { kind: "group", id: "g2" });
    expect(refuse.op).toBe("refuse");
    expect(refuse.op === "refuse" && refuse.toast).toBe(
      "Groups can't nest inside groups — put both in the same folder."
    );
    const root = resolveDrop(vault(), { kind: "group", id: "g1" }, { kind: "root" });
    expect(root.op).toBe("move");
    expect(root.op === "move" && root.payload).toEqual({ id: "g1", patch: { categoryId: "" } });
    expect(resolveDrop(vault(), { kind: "group", id: "g2" }, { kind: "root" }).op).toBe("noop");
  });
});

describe("resolveDrop — folder drags", () => {
  it("folder → folder reparents via setCategoryParent; self is silent; own subtree refuses with the store's message", () => {
    const move = resolveDrop(vault(), { kind: "folder", id: "zz" }, { kind: "folder", id: "c1" });
    expect(move).toEqual({
      op: "move",
      verb: "setCategoryParent",
      payload: { id: "zz", parentId: "c1" },
      toast: "Moved “Zeta” into “Credentials”.",
    });
    expect(resolveDrop(vault(), { kind: "folder", id: "w" }, { kind: "folder", id: "w" }).op).toBe("noop");
    const cycle = resolveDrop(vault(), { kind: "folder", id: "w" }, { kind: "folder", id: "srv" });
    expect(cycle.op).toBe("refuse");
    expect(cycle.op === "refuse" && cycle.toast).toBe(
      "cannot move a category under one of its own subcategories"
    );
  });

  it("folder → group refuses; folder → root lifts to top level (parentId null)", () => {
    const refuse = resolveDrop(vault(), { kind: "folder", id: "srv" }, { kind: "group", id: "g1" });
    expect(refuse.op).toBe("refuse");
    expect(refuse.op === "refuse" && refuse.toast).toBe(
      "Folders hold groups — they don't join them."
    );
    const lift = resolveDrop(vault(), { kind: "folder", id: "srv" }, { kind: "root" });
    expect(lift).toEqual({
      op: "move",
      verb: "setCategoryParent",
      payload: { id: "srv", parentId: null },
      toast: "Moved “Servers” to the top level.",
    });
    expect(resolveDrop(vault(), { kind: "folder", id: "w" }, { kind: "root" }).op).toBe("noop");
  });

  it("mirrors the store's depth rule: depth(parent) + height(moved) > 8 refuses", () => {
    /* Build f0 → f1 → … → f7 (depth 7) plus a two-level "tall" folder. */
    const d = vault();
    d.categories = [];
    for (let i = 0; i <= 7; i++) {
      d.categories.push({
        id: `f${i}`, name: `F${i}`, sortOrder: i,
        parentId: i === 0 ? undefined : `f${i - 1}`,
      } as (typeof d.categories)[number]);
    }
    d.categories.push({ id: "tall", name: "Tall", sortOrder: 50 });
    d.categories.push({ id: "tall-kid", name: "Tall kid", sortOrder: 51, parentId: "tall" } as (typeof d.categories)[number]);
    /* tall (height 2) under f7 (depth 7) = 9 > 8 → refuse; under f6 = 8 → move. */
    const refuse = resolveDrop(d, { kind: "folder", id: "tall" }, { kind: "folder", id: "f7" });
    expect(refuse.op).toBe("refuse");
    expect(refuse.op === "refuse" && refuse.toast).toBe("categories cannot nest more than 8 levels deep");
    expect(resolveDrop(d, { kind: "folder", id: "tall" }, { kind: "folder", id: "f6" }).op).toBe("move");
  });
});


/* ────────────────────────────────────────────────────────────────
   §129 (the PC polish round) — grafted from the rebuild's saved
   pins (the round's eight new tests, one fact per test).
   ──────────────────────────────────────────────────────────────── */

/* ── §129 R5 (the PC polish round) — the under-folder meta suppression ── */

describe("buildTreeRows — §129 R5 under-folder meta suppression", () => {
  it("rows under a folder never repeat its name in meta; cross-folder members keep their own", () => {
    const rows = buildTreeRows(vault(), { view: "all" }, new Set());
    const metaOf = (key: string): string => {
      const r = rows.find((x) => x.key === key);
      if (!r || r.rowKind === "folder") throw new Error(`missing entry row ${key}`);
      return r.meta;
    };
    /* Direct children of Credentials: the folder name is suppressed — the
       tree itself shows the parent. */
    expect(metaOf("group:g1@f:c1")).not.toContain("Credentials");
    expect(metaOf("item:i1@f:c1")).not.toContain("Credentials");
    /* A member row of a group INSIDE the same folder: suppressed too. */
    expect(metaOf("item:i1@g:g1")).not.toContain("Credentials");
    /* A member row of a ROOT group keeps its own folder's name — it is
       not a repeat of the parent the row sits under. */
    expect(metaOf("item:i1@g:g2")).toContain("Credentials");
    /* The Servers subtree: the same rule. */
    expect(metaOf("item:i3@f:srv")).not.toContain("Servers");
  });
});
