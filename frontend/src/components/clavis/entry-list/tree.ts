/**
 * CLAVIS — the manager list column's tree (v1.18.0, DECISIONS §61):
 * pure derivation of the visible tree rows (folders → groups → items,
 * group members in itemIds order) and pure drop resolution for the
 * drag-and-drop moves. No React, no jsdom — everything here is testable
 * headlessly; the view layer (tree-view.tsx) only renders and dispatches.
 *
 * The vault already encodes the tree (audit 2026-12-04): Category.parentId
 * nests folders, Item/Group.categoryId place entries, Group.itemIds holds
 * ordered member references. This module reads only state-snapshot data;
 * every move resolves to an EXISTING dispatch verb — zero format change.
 */
import type { VaultData } from "@/lib/clavis/types";
import { isDocumentGroup, type Category, type Group, type Item } from "@/lib/clavis/types";
import {
  categoryTree,
  categoryName,
  liveGroups,
  liveItems,
  metaLine,
  sharedCountMap,
  subtreeCounts,
  type CatNode,
} from "../derive";
import type { EntryRowData } from "./entry-list-row";

/* The sidebar's depth cap mirror (internal/store MaxCategoryDepth, §41). */
export const MAX_CATEGORY_DEPTH = 8;

/** What a dragged row carries (the row's entry id, not its tree position). */
export interface DragDescriptor {
  kind: "item" | "group" | "folder";
  id: string;
}

/** What a drop lands on. */
export type DropTarget =
  | { kind: "folder"; id: string }
  | { kind: "group"; id: string }
  | { kind: "root" };

/** One folder row of the tree. */
export interface TreeFolderRow {
  rowKind: "folder";
  /** Unique row key (folders appear once — their own id is unique). */
  key: string;
  id: string;
  name: string;
  /** 0 = top level; children of a depth-d folder render at d+1. */
  depth: number;
  /** Live entries in the whole subtree (the sidebar's count). */
  count: number;
  expandable: boolean;
  expanded: boolean;
}

/** One item or group row (a group's member items are item rows too). */
export interface TreeEntryRow extends EntryRowData {
  rowKind: "item" | "group";
  /** Unique row key — an item appears under its folder AND under every
   * group referencing it, so the key carries its position context. */
  key: string;
  depth: number;
  expandable: boolean;
  expanded: boolean;
}

export type TreeRow = TreeFolderRow | TreeEntryRow;

/** The entry-rank order of the flat list (search.ts compareEntries:
 *  pinned → useCount → lastUsedAt → name), read off the fields it uses. */
function byRank(
  a: { pinned: boolean; useCount: number; lastUsedAt: number; name: string },
  b: { pinned: boolean; useCount: number; lastUsedAt: number; name: string }
): number {
  if (b.pinned !== a.pinned) return b.pinned ? 1 : -1;
  if (b.useCount !== a.useCount) return b.useCount - a.useCount;
  if (b.lastUsedAt !== a.lastUsedAt) return b.lastUsedAt - a.lastUsedAt;
  return a.name.localeCompare(b.name);
}

const epoch = (iso: string | null): number => (iso ? Date.parse(iso) || 0 : 0);

/** byRank over Item/Group entries (the fields it reads are on both). */
const byRankAdapter = (a: Item | Group, b: Item | Group): number =>
  byRank(
    { pinned: a.pinned, useCount: a.useCount, lastUsedAt: epoch(a.lastUsedAt), name: a.name },
    { pinned: b.pinned, useCount: b.useCount, lastUsedAt: epoch(b.lastUsedAt), name: b.name }
  );

/**
 * The visible tree rows, in order: per folder — subfolders (sortOrder,
 * name) → groups → loose items (entry segments by the flat list's rank),
 * group children in the group's own itemIds order (reorderGroupItems
 * manages exactly that order), live entries only. The "All" view starts
 * at the vault root (top folders, then root groups, then root items); a
 * category view is rooted at that folder (shown as the first row).
 */
export function buildTreeRows(
  data: VaultData,
  view: { view: "all" } | { view: "category"; categoryId: string },
  collapsed: Set<string>
): TreeRow[] {
  const items = liveItems(data);
  const groups = liveGroups(data);
  const sCounts = subtreeCounts(data);
  const shared = sharedCountMap(data);
  const out: TreeRow[] = [];

  const groupsOf = (folderId: string | null) => groups.filter((g) => g.categoryId === folderId);
  const itemsOf = (folderId: string | null) => items.filter((i) => i.categoryId === folderId);

  const itemRow = (it: Item, depth: number, ctx: string): TreeEntryRow => ({
    kind: "item",
    id: it.id,
    name: it.name,
    meta: metaLine(categoryName(data, it.categoryId), it.tags),
    isSecret: it.isSecret,
    pinned: it.pinned,
    shared: shared.get(it.id) ?? 0,
    isShared: it.shared === true,
    rowKind: "item",
    key: `item:${it.id}@${ctx}`,
    depth,
    /* items never have tree children. */
    expandable: false,
    expanded: false,
  });

  const groupRow = (g: Group, depth: number, ctx: string): TreeEntryRow => ({
    kind: "group",
    id: g.id,
    name: g.name,
    meta: metaLine(categoryName(data, g.categoryId), g.tags),
    isSecret: g.isSecret ?? false,
    pinned: g.pinned,
    shared: 0,
    /* Document groups carry a whole file, not members (§40). */
    memberCount: isDocumentGroup(g)
      ? undefined
      : g.itemIds.filter((id) => items.some((i) => i.id === id)).length,
    isDocument: isDocumentGroup(g),
    docChars: g.docChars,
    rowKind: "group",
    key: `group:${g.id}@${ctx}`,
    depth,
    expandable: !isDocumentGroup(g) && g.itemIds.length > 0,
    expanded: !collapsed.has(g.id),
  });

  const emitGroupMembers = (g: Group, depth: number) => {
    for (const id of g.itemIds) {
      const it = items.find((i) => i.id === id);
      if (!it) continue; // tombstoned member ids are skipped, not shown
      out.push(itemRow(it, depth, `g:${g.id}`));
    }
  };

  const emitEntries = (folderId: string | null, depth: number, ctx: string) => {
    for (const g of [...groupsOf(folderId)].sort(byRankAdapter)) {
      out.push(groupRow(g, depth, ctx));
      if (!collapsed.has(g.id) && !isDocumentGroup(g)) emitGroupMembers(g, depth + 1);
    }
    for (const it of [...itemsOf(folderId)].sort(byRankAdapter)) {
      out.push(itemRow(it, depth, ctx));
    }
  };

  const emitFolder = (node: CatNode) => {
    const c = node.cat;
    const hasEntries =
      groupsOf(c.id).length > 0 || itemsOf(c.id).length > 0 || node.children.length > 0;
    const expanded = !collapsed.has(c.id);
    out.push({
      rowKind: "folder",
      key: `folder:${c.id}`,
      id: c.id,
      name: c.name,
      depth: node.depth,
      count: sCounts.get(c.id) ?? 0,
      expandable: hasEntries,
      expanded,
    });
    if (expanded) {
      node.children.forEach(emitFolder);
      emitEntries(c.id, node.depth + 1, `f:${c.id}`);
    }
  };

  const tree = categoryTree(data);
  if (view.view === "all") {
    tree.forEach(emitFolder);
    emitEntries(null, 0, "r");
    return out;
  }

  /* Category view: rooted at the folder, which renders as the first row. */
  const find = (nodes: CatNode[]): CatNode | null => {
    for (const n of nodes) {
      if (n.cat.id === view.categoryId) return n;
      const hit = find(n.children);
      if (hit) return hit;
    }
    return null;
  };
  const root = find(tree);
  if (!root) return out; // deleted while viewed — nothing to show
  /* Re-root depths: the folder sits at 0 regardless of its sidebar depth. */
  const emitRooted = (node: CatNode, depth: number) => {
    const c = node.cat;
    const hasEntries =
      groupsOf(c.id).length > 0 || itemsOf(c.id).length > 0 || node.children.length > 0;
    out.push({
      rowKind: "folder",
      key: `folder:${c.id}`,
      id: c.id,
      name: c.name,
      depth,
      count: sCounts.get(c.id) ?? 0,
      expandable: hasEntries,
      expanded: !collapsed.has(c.id),
    });
    if (!collapsed.has(c.id)) {
      node.children.forEach((ch) => emitRooted(ch, depth + 1));
      emitEntries(c.id, depth + 1, `f:${c.id}`);
    }
  };
  emitRooted(root, 0);
  return out;
}

/* ── Drop resolution ─────────────────────────────────────────────────── */

export type DropAction =
  | {
      op: "move";
      verb: "updateItem" | "updateGroup" | "addItemsToGroup" | "setCategoryParent";
      payload: Record<string, unknown>;
      toast: string;
    }
  | { op: "noop"; toast: string }
  | { op: "refuse"; toast: string };

const folderById = (data: VaultData, id: string): Category | undefined =>
  data.categories.find((c) => c.id === id);
const liveItem = (data: VaultData, id: string): Item | undefined =>
  data.items.find((i) => i.id === id && i.deletedAt === null);
const liveGroup = (data: VaultData, id: string): Group | undefined =>
  data.groups.find((g) => g.id === id && g.deletedAt === null);

/** True when `id` is `ancestorId` itself or anywhere in its subtree. */
export function isDescendantOrSelf(data: VaultData, ancestorId: string, id: string): boolean {
  const byId = new Map(data.categories.map((c) => [c.id, c]));
  let cur = byId.get(id);
  const seen = new Set<string>();
  while (cur && !seen.has(cur.id)) {
    seen.add(cur.id);
    if (cur.id === ancestorId) return true;
    cur = cur.parentId ? byId.get(cur.parentId) : undefined;
  }
  return false;
}

/** Levels below a folder, inclusive (a leaf folder = 1) — the store's
 *  categoryHeightLocked mirror. */
export function folderHeight(data: VaultData, id: string): number {
  const children = data.categories.filter((c) => c.parentId === id);
  let best = 0;
  for (const c of children) best = Math.max(best, folderHeight(data, c.id));
  return best + 1;
}

/** Levels above a folder (top level = 0) — categoryDepthLocked's mirror. */
export function folderDepth(data: VaultData, id: string): number {
  let d = 0;
  let cur = folderById(data, id);
  const seen = new Set<string>();
  while (cur?.parentId && !seen.has(cur.id)) {
    seen.add(cur.id);
    d++;
    cur = folderById(data, cur.parentId);
  }
  return d;
}

/** Kind-level acceptance (the highlight predicate): item → folder/group/
 *  root; group → folder/root; folder → folder/root. Exact rules (member
 *  checks, cycles, depth) live in resolveDrop, which toasts the reasons. */
export function acceptsDrop(drag: DragDescriptor, target: DropTarget): boolean {
  if (drag.kind === "item") return true;
  if (drag.kind === "group") return target.kind !== "group";
  return target.kind !== "group";
}

/**
 * Resolve a completed drop into an existing dispatch verb + a toast, a
 * no-op with an explanation, or a refusal. Pure — the view calls it in
 * onDragEnd and never re-derives rules.
 */
export function resolveDrop(
  data: VaultData,
  drag: DragDescriptor,
  target: DropTarget
): DropAction {
  if (drag.kind === "item") {
    const item = liveItem(data, drag.id);
    if (!item) return { op: "refuse", toast: "That item is no longer available." };
    if (target.kind === "folder") {
      const folder = folderById(data, target.id);
      if (!folder) return { op: "refuse", toast: "That folder is no longer available." };
      if (item.categoryId === target.id)
        return { op: "noop", toast: `“${item.name}” is already in “${folder.name}”.` };
      return {
        op: "move",
        verb: "updateItem",
        payload: { id: item.id, patch: { categoryId: target.id } },
        toast: `Moved “${item.name}” to “${folder.name}”.`,
      };
    }
    if (target.kind === "group") {
      const group = liveGroup(data, target.id);
      if (!group) return { op: "refuse", toast: "That group is no longer available." };
      if (isDocumentGroup(group))
        return { op: "refuse", toast: "Documents hold one file — items can't join them." };
      if (group.itemIds.includes(item.id))
        return { op: "noop", toast: `“${item.name}” is already in “${group.name}”.` };
      return {
        op: "move",
        verb: "addItemsToGroup",
        payload: { groupId: group.id, itemIds: [item.id] },
        toast: `Added “${item.name}” to “${group.name}”.`,
      };
    }
    /* target root */
    if (item.categoryId === null)
      return { op: "noop", toast: `“${item.name}” is already at the top level.` };
    return {
      op: "move",
      verb: "updateItem",
      payload: { id: item.id, patch: { categoryId: "" } },
      toast: `Moved “${item.name}” to the top level.`,
    };
  }

  if (drag.kind === "group") {
    const group = liveGroup(data, drag.id);
    if (!group) return { op: "refuse", toast: "That group is no longer available." };
    if (target.kind === "folder") {
      const folder = folderById(data, target.id);
      if (!folder) return { op: "refuse", toast: "That folder is no longer available." };
      if (group.categoryId === target.id)
        return { op: "noop", toast: `“${group.name}” is already in “${folder.name}”.` };
      return {
        op: "move",
        verb: "updateGroup",
        payload: { id: group.id, patch: { categoryId: target.id } },
        toast: `Moved “${group.name}” to “${folder.name}”.`,
      };
    }
    if (target.kind === "group")
      return {
        op: "refuse",
        toast: "Groups can't nest inside groups — put both in the same folder.",
      };
    if (group.categoryId === null)
      return { op: "noop", toast: `“${group.name}” is already at the top level.` };
    return {
      op: "move",
      verb: "updateGroup",
      payload: { id: group.id, patch: { categoryId: "" } },
      toast: `Moved “${group.name}” to the top level.`,
    };
  }

  /* drag folder */
  const folder = folderById(data, drag.id);
  if (!folder) return { op: "refuse", toast: "That folder is no longer available." };
  if (target.kind === "group")
    return { op: "refuse", toast: "Folders hold groups — they don't join them." };
  if (target.kind === "root") {
    if (!folder.parentId) return { op: "noop", toast: `“${folder.name}” is already at the top level.` };
    return {
      op: "move",
      verb: "setCategoryParent",
      payload: { id: folder.id, parentId: null },
      toast: `Moved “${folder.name}” to the top level.`,
    };
  }
  /* folder → folder. Self-drops land here too — silent no-ops. */
  const dest = folderById(data, target.id);
  if (!dest) return { op: "refuse", toast: "That folder is no longer available." };
  if (dest.id === folder.id) return { op: "noop", toast: "" };
  if (isDescendantOrSelf(data, folder.id, dest.id))
    return {
      op: "refuse",
      toast: "cannot move a category under one of its own subcategories",
    };
  /* The store's exact rule: depth(parent) + height(moved) > 8 refuses. */
  if (folderDepth(data, dest.id) + folderHeight(data, folder.id) > MAX_CATEGORY_DEPTH)
    return {
      op: "refuse",
      toast: `categories cannot nest more than ${MAX_CATEGORY_DEPTH} levels deep`,
    };
  return {
    op: "move",
    verb: "setCategoryParent",
    payload: { id: folder.id, parentId: dest.id },
    toast: `Moved “${folder.name}” into “${dest.name}”.`,
  };
}
