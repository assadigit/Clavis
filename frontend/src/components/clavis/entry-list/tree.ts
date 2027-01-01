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
import { currentStrings } from "@/lib/clavis/i18n-core";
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
  | { kind: "root" }
  /** The gap between two rows — insert the dragged row as a sibling at
   * that position (before `beforeId`, or at the end when null). Folders
   * order among folders (moveCategory); items and groups order among
   * their own kind within `parentId`'s segment (moveEntry, v1.21.0);
   * member rows order inside the group (reorderGroupItems). */
  | { kind: "position"; parentId: string | null; beforeId: string | null }
  /** The gap between two MEMBER rows of one group — reorder the member
   * reference at that position (reorderGroupItems, v1.21.0). */
  | { kind: "member-position"; groupId: string; beforeId: string | null };

/** One folder row of the tree. */
export interface TreeFolderRow {
  rowKind: "folder";
  /** Unique row key (folders appear once — their own id is unique). */
  key: string;
  id: string;
  name: string;
  /** 0 = top level; children of a depth-d folder render at d+1. */
  depth: number;
  /** The folder's parent id (null = top level) — the gap-insert scope. */
  parentId: string | null;
  /** Position among its siblings in the CURRENT display order — the
   * gap-insert anchor ("insert before me"). */
  siblingIndex: number;
  /** Live entries in the whole subtree (the sidebar's count). */
  count: number;
  /** UX Round 17 D4: the folder's pin — a pinned folder rides the top of
   *  its level in every sort mode (the sticky placement). */
  pinned: boolean;
  /** UX Round 17 D5: the folder's picked mark (the Category icon pair);
   *  absent = the fixed Folder glyph. */
  icon?: string;
  iconName?: string;
  expandable: boolean;
  expanded: boolean;
}

/** One item or group row (a group's member items are item rows too). */
export interface TreeEntryRow extends EntryRowData {
  rowKind: "item" | "group";
  /** Unique row key — an item appears under its folder AND under every
   *  group referencing it, so the key carries its position context. */
  key: string;
  /** The segment this row orders within (its folder id, null = root) —
   *  the v1.21.0 gap-insert scope for position drops. */
  parentId: string | null;
  /** The group id when this row is a MEMBER row (gap drops inside a
   *  group reorder the member reference); null = a folder-level row. */
  memberOf: string | null;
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

const byRankAdapter = (a: Item | Group, b: Item | Group): number =>
  byRank(
    { pinned: a.pinned, useCount: a.useCount, lastUsedAt: epoch(a.lastUsedAt), name: a.name },
    { pinned: b.pinned, useCount: b.useCount, lastUsedAt: epoch(b.lastUsedAt), name: b.name }
  );

/* ── The manual sibling order (v1.21.0 — MoveEntry's entrySiblingsLocked
 *    mirrors): explicitly ordered entries (sortOrder > 0, ascending)
 *    first, then never-ordered entries in the finding rank. Items and
 *    groups each order inside their own kind's segment. */
const manualEntryCmp = (a: Item | Group, b: Item | Group): number => {
  const oa = a.sortOrder ?? 0;
  const ob = b.sortOrder ?? 0;
  const ea = oa > 0;
  const eb = ob > 0;
  if (ea !== eb) return ea ? -1 : 1;
  if (ea && oa !== ob) return oa - ob;
  return byRankAdapter(a, b);
};

const manualItemCmp = (a: Item, b: Item) => manualEntryCmp(a, b);
const manualGroupCmp = (a: Group, b: Group) => manualEntryCmp(a, b);

/* ── pin = always-on-top (UX Round 17 D4 — the owner's "ALWAYS stay on
 *    top", the mobile's §194 ask 5 twin so one vault means the same thing
 *    on both apps) ────────────────────────────────────────────────────── */

/** PIN_CAP — at most this many pinned entries ride the top of ONE level
 *  (a kind's sibling set under one parent: items, groups, or folders). The
 *  cap guards NEW pins only (the toggle seats refuse the sixth with the
 *  house sentence — never at load); nothing is ever un-pinned by the app —
 *  a vault that already holds more keeps every pin in Favorites, and only
 *  the top PIN_CAP BY RANK get the sticky placement. */
export const PIN_CAP = 5;

/** stickyPinnedIds — the pinned rows of one level that get the sticky
 *  placement: every pinned row while they fit the cap, else the top PIN_CAP
 *  by the caller's rank (byRank for entries, the folder order for folders).
 *  The rest stay pinned (Favorites keeps them; the row draws the star) and
 *  sort among the unpinned rows by the mode's own order. Pure. */
export function stickyPinnedIds<T extends { id: string; pinned?: boolean }>(
  rows: ReadonlyArray<T>,
  rank: (a: T, b: T) => number
): ReadonlySet<string> {
  const pinned = rows.filter((r) => r.pinned === true).sort((x, y) => rank(x, y));
  if (pinned.length <= PIN_CAP) return new Set(pinned.map((r) => r.id));
  return new Set(pinned.slice(0, PIN_CAP).map((r) => r.id));
}

/** stickyFirst — the display comparator: the sticky rows first (ordered
 *  among themselves by rank — pinned beats sortOrder, the drag never
 *  displaces a sticky row), then everything else by the mode's base
 *  comparator. The drop math (resolveDrop) keeps reading the STORE's order,
 *  so a landed index still renumbers against the ranks the store itself
 *  uses — the display re-floats the sticky rows on top of whatever the
 *  ranks say. */
export function stickyFirst<T extends { id: string }>(
  sticky: ReadonlySet<string>,
  rank: (a: T, b: T) => number,
  base: (a: T, b: T) => number
): (a: T, b: T) => number {
  return (a, b) => {
    const sa = sticky.has(a.id);
    const sb = sticky.has(b.id);
    if (sa !== sb) return sa ? -1 : 1;
    if (sa && sb) return rank(a, b);
    return base(a, b);
  };
}

/** The level key of an entry / folder: its kind's sibling set under one parent. */
const levelKey = (kind: "item" | "group" | "category", parentId: string | null): string =>
  `${kind}@${parentId ?? "r"}`;

/** pinnedCountAt — how many pinned siblings ONE level holds: the cap's
 *  single count for every toggle seat, and the editor's own probe (a
 *  not-yet-saved entry has no id for pinRefused to test — the editor asks
 *  about the level its draft would land in). Pure. */
export function pinnedCountAt(
  data: Pick<VaultData, "items" | "groups" | "categories">,
  kind: "item" | "group" | "category",
  parentId: string | null
): number {
  const level = levelKey(kind, parentId);
  if (kind === "category") {
    return data.categories.filter((c) => c.pinned === true && levelKey("category", c.parentId ?? null) === level).length;
  }
  if (kind === "group") {
    return data.groups.filter((g) => g.deletedAt === null && g.pinned === true && levelKey("group", g.categoryId ?? null) === level).length;
  }
  return data.items.filter((i) => i.deletedAt === null && i.pinned === true && levelKey("item", i.categoryId ?? null) === level).length;
}

/** pinWouldRefuse — the EDITOR's probe: a draft that is about to be
 *  pinned (create or edit) asks about the LEVEL it would land in, by the
 *  draft's own folder — a not-yet-saved entry has no id for pinRefused. */
export function pinWouldRefuse(
  data: Pick<VaultData, "items" | "groups" | "categories">,
  kind: "item" | "group",
  level: string | null
): boolean {
  return pinnedCountAt(data, kind, level) >= PIN_CAP;
}

/** pinRefused — the cap's pure half: TRUE when pinning this entry would
 *  ride a sixth sticky row at its level (the entry is NOT pinned today and
 *  its level already holds PIN_CAP pinned siblings). An already-pinned row
 *  never refuses (unpinning is always allowed); an unknown row never
 *  refuses (the verb's own not-found error is the refusal's voice). */
export function pinRefused(
  data: Pick<VaultData, "items" | "groups" | "categories">,
  target: { kind: "item" | "group" | "category"; id: string }
): boolean {
  if (target.kind === "category") {
    const node = data.categories.find((c) => c.id === target.id);
    if (node === undefined || node.pinned === true) return false;
    return pinnedCountAt(data, "category", node.parentId ?? null) >= PIN_CAP;
  }
  if (target.kind === "group") {
    const row = data.groups.find((g) => g.id === target.id);
    if (row === undefined || row.deletedAt !== null || row.pinned === true) return false;
    return pinnedCountAt(data, "group", row.categoryId ?? null) >= PIN_CAP;
  }
  const row = data.items.find((i) => i.id === target.id);
  if (row === undefined || row.deletedAt !== null || row.pinned === true) return false;
  return pinnedCountAt(data, "item", row.categoryId ?? null) >= PIN_CAP;
}

/* ── Sort modes (the list header's picker) ───────────────────────────── */

/** The tree's sort modes: "manual" keeps the vault's own order (folders by
 * sortOrder, entries by rank — the drag-reorderable one); the rest are the
 * conventional finding orders for when the library grows. A per-device
 * display choice — never written to the vault. */
export type SortMode = "manual" | "name-asc" | "name-desc" | "recent-used" | "recent-added";

export const DEFAULT_SORT_MODE: SortMode = "manual";

/** A folder's recency for the recent-* modes: the newest stamp among its
 * whole subtree's live entries — a folder is as recent as what you last
 * copied from it. Categories carry no timestamps of their own. */
function subtreeStamps(
  categories: Category[],
  entries: { categoryId: string | null; lastUsedAt: string | null; createdAt: string }[]
): Map<string, { used: number; created: number }> {
  const out = new Map<string, { used: number; created: number }>();
  const kidsOf = new Map<string | null, string[]>();
  for (const c of categories) {
    const key = c.parentId ?? null;
    const list = kidsOf.get(key) ?? [];
    list.push(c.id);
    kidsOf.set(key, list);
  }
  const walk = (id: string): { used: number; created: number } => {
    const hit = out.get(id);
    if (hit) return hit;
    let used = 0;
    let created = 0;
    for (const e of entries) {
      if (e.categoryId === id) {
        const u = epoch(e.lastUsedAt);
        const c = epoch(e.createdAt);
        if (u > used) used = u;
        if (c > created) created = c;
      }
    }
    for (const kid of kidsOf.get(id) ?? []) {
      const sub = walk(kid);
      if (sub.used > used) used = sub.used;
      if (sub.created > created) created = sub.created;
    }
    const best = { used, created };
    out.set(id, best);
    return best;
  };
  for (const c of categories) walk(c.id);
  return out;
}

/** Folders in the mode's order. Manual = the vault's own (sortOrder, name). */
function folderComparator(mode: SortMode, stamps: Map<string, { used: number; created: number }> | null) {
  if (mode === "name-asc" || mode === "name-desc") {
    const dir = mode === "name-asc" ? 1 : -1;
    return (a: Category, b: Category) => a.name.localeCompare(b.name) * dir;
  }
  if (mode === "recent-used" || mode === "recent-added") {
    const key = mode === "recent-used" ? "used" : "created";
    return (a: Category, b: Category) => {
      const ea = stamps?.get(a.id)?.[key] ?? 0;
      const eb = stamps?.get(b.id)?.[key] ?? 0;
      if (eb !== ea) return eb - ea;
      return a.name.localeCompare(b.name);
    };
  }
  return (a: Category, b: Category) =>
    a.sortOrder !== b.sortOrder ? a.sortOrder - b.sortOrder : a.name.localeCompare(b.name);
}

/** Entries (groups and items alike) in the mode's order. Manual = the
 * v1.21.0 manual order: explicitly ordered entries (sortOrder > 0,
 * ascending) first, then never-ordered entries in the finding rank —
 * exactly MoveEntry's sibling order (the store's entrySiblingsLocked). */
function entryComparator(mode: SortMode): (a: Item | Group, b: Item | Group) => number {
  if (mode === "name-asc" || mode === "name-desc") {
    const dir = mode === "name-asc" ? 1 : -1;
    return (a, b) => a.name.localeCompare(b.name) * dir;
  }
  if (mode === "recent-used") {
    return (a, b) => {
      const ea = epoch(a.lastUsedAt);
      const eb = epoch(b.lastUsedAt);
      if (eb !== ea) return eb - ea;
      return a.name.localeCompare(b.name);
    };
  }
  if (mode === "recent-added") {
    return (a, b) => {
      const ea = epoch(a.createdAt);
      const eb = epoch(b.createdAt);
      if (eb !== ea) return eb - ea;
      return a.name.localeCompare(b.name);
    };
  }
  if (mode === "manual") {
    /* sortOrder is only ever compared inside one segment (MoveEntry
     * renumbers one folder's one kind at a time), so a plain pairwise
     * compare over the segment the caller sorts is exactly the store's
     * order. */
    return manualEntryCmp;
  }
  return byRankAdapter;
}

/**
 * The visible tree rows, in order: per folder — subfolders (the sort mode's
 * folder order; manual = sortOrder, name) → groups → loose items (the sort
 * mode's entry order; manual = the flat list's rank), group children in the
 * group's own itemIds order (reorderGroupItems manages exactly that order),
 * live entries only. The "All" view starts at the vault root (top folders,
 * then root groups, then root items); a category view is rooted at that
 * folder (shown as the first row).
 */
export function buildTreeRows(
  data: VaultData,
  view: { view: "all" } | { view: "category"; categoryId: string },
  collapsed: Set<string>,
  sortMode: SortMode = DEFAULT_SORT_MODE
): TreeRow[] {
  const items = liveItems(data);
  const groups = liveGroups(data);
  const sCounts = subtreeCounts(data);
  const shared = sharedCountMap(data);
  const stamps =
    sortMode === "recent-used" || sortMode === "recent-added"
      ? subtreeStamps(data.categories, [...items, ...groups])
      : null;
  const folderCmp = folderComparator(sortMode, stamps);
  /* UX Round 17 D4: the sticky placement — pinned rows ride the top of
     their level in EVERY sort mode (the owner's "ALWAYS"; the mobile's
     twin applies it to the manual view only — DECISIONS §238 records the
     difference), the top PIN_CAP by rank (stickyPinnedIds), and the drop
     math below still reads the store's order. */
  const folderRank = (a: Category, b: Category): number =>
    a.sortOrder !== b.sortOrder ? a.sortOrder - b.sortOrder : a.name.localeCompare(b.name);
  const stickyFolderCmp = (children: CatNode[]): ((a: CatNode, b: CatNode) => number) => {
    /* stickyFirst's rule over CatNode (whose id lives on .cat, so the
       { id } shape is met through the adapter, not a cast). */
    const sticky = stickyPinnedIds(children.map((n) => n.cat), folderRank);
    return (x, y) => {
      const sx = sticky.has(x.cat.id);
      const sy = sticky.has(y.cat.id);
      if (sx !== sy) return sx ? -1 : 1;
      if (sx && sy) return folderRank(x.cat, y.cat);
      return sortMode === "manual" ? folderRank(x.cat, y.cat) : folderCmp(x.cat, y.cat);
    };
  };
  const stickyEntryCmp = (segment: (Item | Group)[]): ((a: Item | Group, b: Item | Group) => number) =>
    stickyFirst(stickyPinnedIds(segment, byRankAdapter), byRankAdapter, entryComparator(sortMode));
  const out: TreeRow[] = [];

  const groupsOf = (folderId: string | null) => groups.filter((g) => g.categoryId === folderId);
  const itemsOf = (folderId: string | null) => items.filter((i) => i.categoryId === folderId);

  /* §129 R5 (the PC polish round): under-folder rows stop repeating their
     parent folder's name in meta — the tree itself shows the parent (the
     flat list keeps the folder, and a member row of a root-level group
     still names its own folder, which is information, not repetition). */
  const itemRow = (it: Item, depth: number, ctx: string, parentId: string | null, memberOf: string | null, suppressFolder: boolean): TreeEntryRow => ({
    kind: "item",
    id: it.id,
    name: it.name,
    meta: metaLine(suppressFolder ? "" : categoryName(data, it.categoryId), it.tags),
    isSecret: it.isSecret,
    pinned: it.pinned,
    icon: it.icon,
    iconName: it.iconName,
    shared: shared.get(it.id) ?? 0,
    isShared: it.shared === true,
    rowKind: "item",
    key: `item:${it.id}@${ctx}`,
    parentId,
    memberOf,
    depth,
    /* items never have tree children. */
    expandable: false,
    expanded: false,
  });

  const groupRow = (g: Group, depth: number, ctx: string, parentId: string | null, suppressFolder: boolean): TreeEntryRow => ({
    kind: "group",
    id: g.id,
    name: g.name,
    meta: metaLine(suppressFolder ? "" : categoryName(data, g.categoryId), g.tags),
    isSecret: g.isSecret ?? false,
    pinned: g.pinned,
    icon: g.icon,
    iconName: g.iconName,
    shared: 0,
    /* Document groups carry a whole file, not members (§40). */
    memberCount: isDocumentGroup(g)
      ? undefined
      : g.itemIds.filter((id) => items.some((i) => i.id === id)).length,
    isDocument: isDocumentGroup(g),
    docChars: g.docChars,
    rowKind: "group",
    key: `group:${g.id}@${ctx}`,
    parentId,
    memberOf: null,
    depth,
    expandable: !isDocumentGroup(g) && g.itemIds.length > 0,
    expanded: !collapsed.has(g.id),
  });

  const emitGroupMembers = (g: Group, depth: number, parentId: string | null) => {
    for (const id of g.itemIds) {
      const it = items.find((i) => i.id === id);
      if (!it) continue; // tombstoned member ids are skipped, not shown
      /* A member's own folder is only suppressed when the GROUP's folder —
         the one the tree walks it under — is that same folder (it is an
         ancestor above the row). A member of a root-level group keeps its
         own folder's name: the tree never shows it otherwise. */
      out.push(itemRow(it, depth, `g:${g.id}`, parentId, g.id, it.categoryId === g.categoryId));
    }
  };

  const emitEntries = (folderId: string | null, depth: number, ctx: string) => {
    /* Each kind orders inside its own segment (MoveEntry's tracks). Every
       direct child's categoryId IS the walked folder (the filters below),
       so the folder's name is always suppressed here. */
    const gCmp = stickyEntryCmp(groupsOf(folderId));
    const iCmp = stickyEntryCmp(itemsOf(folderId));
    for (const g of [...groupsOf(folderId)].sort(gCmp)) {
      out.push(groupRow(g, depth, ctx, folderId, true));
      if (!collapsed.has(g.id) && !isDocumentGroup(g)) emitGroupMembers(g, depth + 1, folderId);
    }
    for (const it of [...itemsOf(folderId)].sort(iCmp)) {
      out.push(itemRow(it, depth, ctx, folderId, null, true));
    }
  };

  /** A folder's row, with its gap-insert anchors (parentId + the position
   * among the ordered siblings of its scope). */
  const folderRow = (node: CatNode, depth: number, siblingIndex: number): TreeFolderRow => {
    const c = node.cat;
    const hasEntries =
      groupsOf(c.id).length > 0 || itemsOf(c.id).length > 0 || node.children.length > 0;
    return {
      rowKind: "folder",
      key: `folder:${c.id}`,
      id: c.id,
      name: c.name,
      depth,
      parentId: c.parentId ?? null,
      siblingIndex,
      count: sCounts.get(c.id) ?? 0,
      pinned: c.pinned === true,
      icon: c.icon,
      iconName: c.iconName,
      expandable: hasEntries,
      expanded: !collapsed.has(c.id),
    };
  };

  /** A node's children in the sort mode's order — the pinned ones first
   *  (UX Round 17 D4, every mode). */
  const orderedChildren = (nodes: CatNode[]): CatNode[] => [...nodes].sort(stickyFolderCmp(nodes));

  const emitFolder = (node: CatNode, siblingIndex: number) => {
    out.push(folderRow(node, node.depth, siblingIndex));
    if (!collapsed.has(node.cat.id)) {
      orderedChildren(node.children).forEach((ch, i) => emitFolder(ch, i));
      emitEntries(node.cat.id, node.depth + 1, `f:${node.cat.id}`);
    }
  };

  const tree = categoryTree(data);
  if (view.view === "all") {
    orderedChildren(tree).forEach((n, i) => emitFolder(n, i));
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
  /* hh.png (the owner's ask): a sidebar folder click opens the folder's
     CONTENTS — the folder itself is NOT re-shown as the first row (the
     sidebar already names the view; the breadcrumb-less tree drills
     straight into the children and the folder's own entries). */
  const emitRooted = (node: CatNode, depth: number, siblingIndex: number) => {
    const c = node.cat;
    const hasEntries =
      groupsOf(c.id).length > 0 || itemsOf(c.id).length > 0 || node.children.length > 0;
    out.push({
      rowKind: "folder",
      key: `folder:${c.id}`,
      id: c.id,
      name: c.name,
      depth,
      parentId: c.parentId ?? null,
      siblingIndex,
      count: sCounts.get(c.id) ?? 0,
      pinned: c.pinned === true,
      icon: c.icon,
      iconName: c.iconName,
      expandable: hasEntries,
      expanded: !collapsed.has(c.id),
    });
    if (!collapsed.has(c.id)) {
      orderedChildren(node.children).forEach((ch, i) => emitRooted(ch, depth + 1, i));
      emitEntries(c.id, depth + 1, `f:${c.id}`);
    }
  };
  orderedChildren(root.children).forEach((ch, i) => emitRooted(ch, 0, i));
  emitEntries(root.cat.id, 0, `f:${root.cat.id}`);
  return out;
}

/* ── Drop resolution ─────────────────────────────────────────────────── */

export type DropAction =
  | {
      op: "move";
      verb:
        | "updateItem"
        | "updateGroup"
        | "addItemsToGroup"
        | "setCategoryParent"
        | "moveCategory"
        | "moveEntry"
        | "reorderGroupItems";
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
 *  root/member-position; group → folder/root; folder → folder/root;
 *  position (the gap insertion line) → folders AND same-kind entries
 *  (v1.21.0). Exact rules (member checks, cycles, depth, the kind
 *  separator) live in resolveDrop, which toasts the reasons. */
export function acceptsDrop(drag: DragDescriptor, target: DropTarget): boolean {
  if (target.kind === "position") return true;
  if (target.kind === "member-position") return drag.kind === "item";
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
    if (!item) return { op: "refuse", toast: currentStrings().tree.goneItem };
    /* v1.21.0: the gap between MEMBER rows of one group — reorder the
     * member reference (reorderGroupItems rewrites itemIds). */
    if (target.kind === "member-position") {
      const group = liveGroup(data, target.groupId);
      if (!group) return { op: "refuse", toast: currentStrings().tree.goneGroup };
      if (!group.itemIds.includes(item.id))
        return {
          op: "refuse",
          toast: `“${item.name}” is not a member of “${group.name}” — drop it on the group to add it.`,
        };
      /* The full next order: move the id before `beforeId` (or to the
       * end); resolveDrop's payload carries the COMPLETE itemIds list. */
      const rest = group.itemIds.filter((id) => id !== item.id);
      let at = rest.length;
      if (target.beforeId !== null) {
        /* "Insert before myself" = my own slot: the members that precede
         * me in the full list, in rest coordinates. */
        const idx =
          target.beforeId === item.id
            ? group.itemIds.indexOf(item.id)
            : rest.indexOf(target.beforeId);
        if (idx >= 0) at = idx;
      }
      const next = [...rest.slice(0, at), item.id, ...rest.slice(at)];
      if (next.length === group.itemIds.length && next.every((id, i) => id === group.itemIds[i]))
        return { op: "noop", toast: "" }; // dropped on its own slot
      return {
        op: "move",
        verb: "reorderGroupItems",
        payload: { groupId: group.id, itemIds: next },
        toast: `Reordered “${item.name}” inside “${group.name}”.`,
      };
    }
    if (target.kind === "position") {
      /* Items order among ITEMS only (the store's kind tracks) — the
       * anchor must be an item, or null (the segment's end). */
      const anchor = target.beforeId !== null ? liveItem(data, target.beforeId) : undefined;
      if (target.beforeId !== null && !anchor)
        return { op: "refuse", toast: currentStrings().tree.itemsAmongItems };
      const destFolder = target.parentId !== null ? folderById(data, target.parentId) : undefined;
      if (target.parentId !== null && !destFolder)
        return { op: "refuse", toast: currentStrings().tree.goneFolder };
      /* Siblings in display order (the store's entrySiblingsLocked
       * mirror), the moved item excluded. */
      const siblings = data.items
        .filter((i) => i.deletedAt === null && i.categoryId === (target.parentId ?? null) && i.id !== item.id)
        .sort(manualItemCmp);
      let index = siblings.length;
      if (anchor) {
        const at = siblings.findIndex((i) => i.id === anchor.id);
        if (at >= 0) index = at;
        /* UX Round 17 D4: a PINNED anchor rides the top of its level by
           display rule and can never be displaced — a drop aimed above it
           lands at the head of the unpinned block (the first un-pinned
           sibling in the store's order), which is where the user sees it. */
        if (anchor.pinned === true) {
          const firstPlain = siblings.findIndex((i) => i.pinned !== true);
          index = firstPlain >= 0 ? firstPlain : siblings.length;
        }
      }
      /* Same-folder drop onto its own slot: silent no-op. The truth test:
       * inserting at `index` among the siblings-without must reproduce
       * today's order — any other index is a real reorder. */
      if ((item.categoryId ?? null) === (target.parentId ?? null)) {
        const current = data.items
          .filter((i) => i.deletedAt === null && i.categoryId === (target.parentId ?? null))
          .sort(manualItemCmp);
        const next = [...siblings.slice(0, index), item.id, ...siblings.slice(index)];
        const curIds = current.map((i) => i.id);
        if (next.length === curIds.length && next.every((id, i) => id === curIds[i]))
          return { op: "noop", toast: "" };
      }
      return {
        op: "move",
        verb: "moveEntry",
        payload: { kind: "item", id: item.id, parentId: target.parentId, index },
        toast:
          destFolder && destFolder.id !== item.categoryId
            ? `Moved “${item.name}” to “${destFolder.name}”.`
            : `Reordered “${item.name}”.`,
      };
    }
    if (target.kind === "folder") {
      const folder = folderById(data, target.id);
      if (!folder) return { op: "refuse", toast: currentStrings().tree.goneFolder };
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
      if (!group) return { op: "refuse", toast: currentStrings().tree.goneGroup };
      if (isDocumentGroup(group))
        return { op: "refuse", toast: currentStrings().tree.documentNoJoin };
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
    if (!group) return { op: "refuse", toast: currentStrings().tree.goneGroup };
    /* v1.21.0: the gap between group rows — groups order among groups
     * (moveEntry's group track). Member gaps are item-only. */
    if (target.kind === "member-position")
      return { op: "refuse", toast: currentStrings().tree.itemsInGroup };
    if (target.kind === "position") {
      const anchor = target.beforeId !== null ? liveGroup(data, target.beforeId) : undefined;
      if (target.beforeId !== null && !anchor)
        return { op: "refuse", toast: currentStrings().tree.groupsAmongGroups };
      const destFolder = target.parentId !== null ? folderById(data, target.parentId) : undefined;
      if (target.parentId !== null && !destFolder)
        return { op: "refuse", toast: currentStrings().tree.goneFolder };
      const siblings = data.groups
        .filter(
          (g) => g.deletedAt === null && g.categoryId === (target.parentId ?? null) && g.id !== group.id
        )
        .sort(manualGroupCmp);
      let index = siblings.length;
      if (anchor) {
        const at = siblings.findIndex((g) => g.id === anchor.id);
        if (at >= 0) index = at;
        /* UX Round 17 D4: the pinned-anchor rule (the item branch's twin). */
        if (anchor.pinned === true) {
          const firstPlain = siblings.findIndex((g) => g.pinned !== true);
          index = firstPlain >= 0 ? firstPlain : siblings.length;
        }
      }
      if ((group.categoryId ?? null) === (target.parentId ?? null)) {
        const current = data.groups
          .filter((g) => g.deletedAt === null && g.categoryId === (target.parentId ?? null))
          .sort(manualGroupCmp);
        const next = [...siblings.slice(0, index), group.id, ...siblings.slice(index)];
        const curIds = current.map((g) => g.id);
        if (next.length === curIds.length && next.every((id, i) => id === curIds[i]))
          return { op: "noop", toast: "" };
      }
      return {
        op: "move",
        verb: "moveEntry",
        payload: { kind: "group", id: group.id, parentId: target.parentId, index },
        toast:
          destFolder && destFolder.id !== group.categoryId
            ? `Moved “${group.name}” to “${destFolder.name}”.`
            : `Reordered “${group.name}”.`,
      };
    }
    if (target.kind === "folder") {
      const folder = folderById(data, target.id);
      if (!folder) return { op: "refuse", toast: currentStrings().tree.goneFolder };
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
        toast: currentStrings().tree.groupsNoNest,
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
  if (!folder) return { op: "refuse", toast: currentStrings().tree.goneFolder };
  if (target.kind === "group" || target.kind === "member-position")
    return { op: "refuse", toast: currentStrings().tree.foldersHoldGroups };
  /* The gap insertion line: re-parent (or same-parent reorder) at the
   * position the line showed — moveCategory renumbers the siblings. */
  if (target.kind === "position") {
    const parent = target.parentId ? folderById(data, target.parentId) : undefined;
    if (target.parentId && !parent)
      return { op: "refuse", toast: currentStrings().tree.goneFolder };
    if (parent) {
      if (parent.id === folder.id) return { op: "noop", toast: "" }; // can't nest beside itself
      if (isDescendantOrSelf(data, folder.id, parent.id))
        return {
          op: "refuse",
          toast: "cannot move a category under one of its own subcategories",
        };
      if (folderDepth(data, parent.id) + folderHeight(data, folder.id) > MAX_CATEGORY_DEPTH)
        return {
          op: "refuse",
          toast: `categories cannot nest more than ${MAX_CATEGORY_DEPTH} levels deep`,
        };
    }
    /* The insert index among the parent's other children (display order,
     * the moved folder excluded) — "before the row under the line". */
    const siblings = data.categories
      .filter((c) => (c.parentId ?? null) === target.parentId && c.id !== folder.id)
      .sort((a, b) =>
        a.sortOrder !== b.sortOrder ? a.sortOrder - b.sortOrder : a.name.localeCompare(b.name)
      );
    let index = siblings.length;
    if (target.beforeId !== null) {
      const at = siblings.findIndex((c) => c.id === target.beforeId);
      if (at >= 0) index = at;
      /* UX Round 17 D4: a pinned folder anchor rides the top of its level
         by display rule — a drop aimed above it lands at the head of the
         un-pinned block (the entry branches' twin). */
      if (siblings[at]?.pinned === true) {
        const firstPlain = siblings.findIndex((c) => c.pinned !== true);
        index = firstPlain >= 0 ? firstPlain : siblings.length;
      }
    }
    /* Same-parent drop onto its own slot: a silent no-op (the self-drop
     * rule). Current slot = position among the parent's children. */
    if ((folder.parentId ?? null) === target.parentId) {
      const children = data.categories
        .filter((c) => (c.parentId ?? null) === target.parentId)
        .sort((a, b) =>
          a.sortOrder !== b.sortOrder ? a.sortOrder - b.sortOrder : a.name.localeCompare(b.name)
        );
      const at = children.findIndex((c) => c.id === folder.id);
      if (at >= 0 && index === at) return { op: "noop", toast: "" };
    }
    return {
      op: "move",
      verb: "moveCategory",
      payload: { id: folder.id, parentId: target.parentId, index },
      toast: parent
        ? `Moved “${folder.name}” into “${parent.name}”.`
        : `Moved “${folder.name}” to the top level.`,
    };
  }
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
  if (!dest) return { op: "refuse", toast: currentStrings().tree.goneFolder };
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
