/**
 * CLAVIS — manager list column (SPEC §5.3): instant search, New menu,
 * items and groups mixed; rows select on click and with Up/Down arrows.
 * Every row carries an instant-copy button and a working pin toggle.
 * Item rows also carry the full-editor launch button (v1.13.0, §55).
 *
 * v1.18.0 (DECISIONS §61): with an empty query, the All and category views
 * render as the TREE (TreeView — folders, groups with their members,
 * drag-and-drop moves); any query (and every other view) keeps today's
 * flat ranked list. The query is the toggle: search is for finding,
 * the tree is for browsing.
 */
"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { ArrowDownUp, Check, ChevronsDownUp, FolderPlus, Key, Layers, ListX, LogIn, Maximize2, Pencil, Plus, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { isDocumentGroup } from "@/lib/clavis/types";
import type { ListFilter, Selection } from "./app-types";
import { LIST_WIDTH_DEFAULT } from "./column-sizes";
import {
  categoryName,
  categorySubtreeIds,
  categoryTree,
  deletedEntries,
  formatDateTime,
  liveGroups,
  liveItems,
  metaLine,
  sharedCountMap,
} from "./derive";
import { EntryTile } from "./icons";
import { EmptyIllustration } from "./empty-illustrations";
import { Btn, Menu, MenuItem, SearchField } from "./ui-bits";
import { EntryListRow, type EntryRowData, type RowRenameState } from "./entry-list/entry-list-row";
import {
  FolderImportHeaderButton,
  FolderImportLauncher,
  type FolderImportLauncherHandle,
  type FolderImportTarget,
} from "./entry-list/folder-import-launcher";
import { RowContextMenu } from "./entry-list/row-context-menu";
import { TreeView } from "./entry-list/tree-view";
import { DEFAULT_SORT_MODE, type SortMode } from "./entry-list/tree";
import { buildSearchEntries, searchEntries, type SearchEntry } from "@/lib/clavis/search";
import { useContentMatches } from "@/lib/clavis/content-search";
import { matchInfo } from "@/lib/clavis/search-match";
import { useStrings } from "@/lib/clavis/i18n";
import type { CallFn } from "@/lib/clavis/client";
import type { ClavisState } from "@/lib/clavis/types";

export interface EntryListProps {
  state: ClavisState;
  query: string;
  setQuery: (q: string) => void;
  filter: ListFilter;
  selection: Selection | null;
  onSelect: (sel: Selection) => void;
  onCreate: (kind: "item" | "group" | "login" | "folder") => void;
  /* UX Round 14 (A7): the row context menu's Remove seam (the manager's
   *  existing delete flow — its confirm rides the same verb). */
  deleteEntry?: (kind: "item" | "group", id: string) => void;
  /* UX Round 15: a FOLDER row's Remove seam — the manager's category
   *  delete flow (the sidebar's own: the verb + the toast + the open
   *  folder view resets when the deleted folder was showing). */
  deleteFolder?: (id: string) => void;
  onOpenSettings: () => void;
  readOnly: boolean;
  /** Instant copy: returns true when the value actually reached the clipboard. */
  copyEntry: (kind: "item" | "group", id: string) => Promise<boolean>;
  /** Pin/unpin straight from the row. */
  togglePin: (kind: "item" | "group", id: string, pinned: boolean) => void;
  /** v1.13.0 (DECISIONS §55): open an item directly in the full-modal
   *  editor from its row. Passed down to item rows only. */
  onOpenEditor?: (sel: { kind: "item"; id: string }) => void;
  /** v1.18.0 (§61): the dispatch channel the tree's drag-and-drop moves
   *  ride (updateItem / updateGroup / addItemsToGroup / setCategoryParent). */
  call: CallFn;
  /** U25 (UX Round 3 S3): the list's pixel width, driven by the
   *  manager's drag handle (column-sizes.ts normalizes the stored
   *  value). Absent = today's F-009 shape byte-identical. When set, the
   *  column may flex-shrink toward --col-list-min so a too-narrow
   *  window degrades the list, never into a horizontal scrollbar. */
  width?: number;
}

type ListRow = EntryRowData;

/* The tree's sort picker labels (the modes live in tree.ts — one source).
 * A per-device display choice: persisted in localStorage like the emoji
 * picker's recents, never in the vault (the mobile's own picker mirrors
 * the same five modes). */
/* The labels moved to the dictionary (§120): sortMenu.*, read at render
 * through useStrings so the picker speaks the active locale. */
const SORT_LABELS: Record<SortMode, (t: ReturnType<typeof useStrings>) => string> = {
  manual: (t) => t.sortMenu.manual,
  "name-asc": (t) => t.sortMenu.nameAsc,
  "name-desc": (t) => t.sortMenu.nameDesc,
  "recent-used": (t) => t.sortMenu.recentUsed,
  "recent-added": (t) => t.sortMenu.recentAdded,
};
const SORT_KEY = "clavis.treeSort";
const SORT_ORDER: SortMode[] = ["manual", "name-asc", "name-desc", "recent-used", "recent-added"];

function readSortPref(): SortMode {
  try {
    const raw = localStorage.getItem(SORT_KEY);
    if (raw !== null && (SORT_ORDER as string[]).includes(raw)) return raw as SortMode;
  } catch {
    /* private-mode webviews can refuse localStorage — fall back to manual */
  }
  return DEFAULT_SORT_MODE;
}

export function EntryList({
  state,
  query,
  setQuery,
  filter,
  selection,
  onSelect,
  onCreate,
  deleteEntry,
  deleteFolder,
  onOpenSettings,
  readOnly,
  copyEntry,
  togglePin,
  call,
  width,
}: EntryListProps) {
  const t = useStrings();
  const data = state.data;
  const rowRefs = useRef<(HTMLDivElement | null)[]>([]);
  /* S3 (markdown-import-and-preview.md §5): the folder import's launcher —
   *  armed imperatively by the header's Import square (the OPEN folder) and
   *  the folder row's context-menu item (the RIGHT-CLICKED one). The
   *  picker machinery and the review window live in the launcher file. */
  const importLauncher = useRef<FolderImportLauncherHandle | null>(null);
  const [sortMode, setSortMode] = useState<SortMode>(readSortPref);
  /* U3 (UX Round 2, S2): the tree's collapsed set, lifted here from
   *  TreeView so the header's Collapse-all trigger can flatten and
   *  restore the whole tree. Same contract as before — session-only
   *  React state (never the vault, never persisted); the tree starts
   *  fully expanded. */
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  /* UX Round 14 (A7, the owner's ask): the row's right-click context menu
     — Open / Rename / Remove with icons. ROWS ONLY, never inputs: the
     delegation rides the list containers, and a right-click that misses a
     row (an input, the chrome) falls through to the native menu. The
     verbs ride the row's own seams: Open = the row's select, Rename = the
     ROW'S OWN inline input (UX Round 15, the owner's ask — the name
     edits in place on the main list, no detour through the detail title),
     Remove = the manager's existing deleteEntry (its confirm stays). */
  const [ctxMenu, setCtxMenu] = useState<{ sel: { kind: "item" | "group" | "folder"; id: string }; domId: string; x: number; y: number } | null>(null);
  /* UX Round 15: the row's inline rename — which row is editing (null =
     none). The commit routes by kind: updateItem / updateGroup /
     renameCategory (folders speak the sidebar's own verb). */
  const [renaming, setRenaming] = useState<{ kind: RowRenameState["kind"]; id: string; domId: string; draft: string } | null>(null);
  function handleRowContextMenu(e: React.MouseEvent) {
    const rowEl = (e.target as HTMLElement).closest('[id^="clavis-list-row-"]');
    if (!rowEl) return; /* not a row: the native menu stands */
    e.preventDefault();
    const kind = (rowEl.getAttribute("data-clavis-kind") ?? "item") as "item" | "group" | "folder";
    const id = rowEl.getAttribute("data-clavis-id") ?? "";
    if (id === "") return;
    setCtxMenu({ sel: { kind, id }, domId: rowEl.id, x: e.clientX, y: e.clientY });
  }
  /* The row's own name (items/groups live only; folders from the
     categories) — the rename seed and the unchanged-name short-circuit. */
  function nameOf(sel: { kind: "item" | "group" | "folder"; id: string }): string | null {
    if (sel.kind === "folder") return data.categories.find((c) => c.id === sel.id)?.name ?? null;
    if (sel.kind === "item") return data.items.find((i) => i.id === sel.id && !i.deletedAt)?.name ?? null;
    return data.groups.find((g) => g.id === sel.id && !g.deletedAt)?.name ?? null;
  }
  function contextOpen() {
    if (!ctxMenu) return;
    const { kind, id } = ctxMenu.sel;
    if (kind === "folder") return; /* folders render no Open item */
    onSelect({ kind, id });
    setCtxMenu(null);
  }
  /* S3 (§5): the FOLDER row's import — the picker targets THIS folder (the
     right-clicked one, never the open view), armed through the launcher. */
  function contextImportFiles() {
    if (!ctxMenu) return;
    const { sel } = ctxMenu;
    setCtxMenu(null);
    const name = nameOf(sel);
    if (name === null) return;
    importLauncher.current?.openFor({ id: sel.id, name });
  }
  function contextRename() {
    if (!ctxMenu) return;
    /* UX Round 15 (the owner's ask): the ROW edits in place — the input
       swaps into the row itself (the sidebar folder's own U39 pattern),
       never a detour through the detail panel's title. */
    const sel = ctxMenu.sel;
    setCtxMenu(null);
    const name = nameOf(sel);
    if (name === null) return;
    setRenaming({ kind: sel.kind, id: sel.id, domId: ctxMenu.domId, draft: name });
  }
  async function commitRowRename() {
    /* Reads `renaming` at call time (the input's blur/Enter fires it once;
       the state clears first so a second blur cannot double-commit). */
    if (!renaming) return;
    const { kind, id } = renaming;
    const name = renaming.draft.trim();
    setRenaming(null);
    if (name === "") {
      toast.error(t.entryList.renameEmpty);
      return;
    }
    if (name === nameOf({ kind, id })) return;
    const res =
      kind === "folder"
        ? await call("renameCategory", { id, name })
        : kind === "item"
          ? await call("updateItem", { id, patch: { name } })
          : await call("updateGroup", { id, patch: { name } });
    if (res.ok) toast.success(t.entryList.renamedToast(name));
  }
  function contextRemove() {
    if (!ctxMenu) return;
    const { sel } = ctxMenu;
    setCtxMenu(null);
    if (sel.kind === "folder") {
      /* UX Round 15: a FOLDER row's Remove rides the manager's category
         delete seam (the sidebar's own flow — toast + the view reset if
         the deleted folder was open). */
      deleteFolder?.(sel.id);
      return;
    }
    deleteEntry?.(sel.kind, sel.id);
  }
  /* The rename hooks threaded to the rows (one object; each row renders
     the input only when its own id matches). */
  const renameState: RowRenameState | null = renaming
    ? {
        ...renaming,
        onChange: (v) => setRenaming((r) => (r ? { ...r, draft: v } : r)),
        onCommit: () => void commitRowRename(),
        onCancel: () => setRenaming(null),
      }
    : null;
  /* U3: the pre-collapse snapshot — what the tree showed before the
   *  flatten; the second click restores it (the toggle's memory,
   *  component state only). */
  const preCollapseRef = useRef<Set<string> | null>(null);

  const pickSort = (mode: SortMode) => {
    setSortMode(mode);
    try {
      localStorage.setItem(SORT_KEY, mode);
    } catch {
      /* same private-mode fallback — the choice lives for this session */
    }
  };

  const entries = useMemo(() => buildSearchEntries(data), [data]);

  /* S2 (2026-12-17): the previous render's ranked list (query + rows), for
   * the flat list's late-merge stability rule below. */
  const lastRankedRef = useRef<{ query: string; ids: SearchEntry[] } | null>(null);

  /* §71 W2 + UX Round 2 S3: the live content answer over the Manager's
   * list — same gate as the popup's. OFF (the default) = Go's content ids
   * merge at the note tier (and non-secret, displayable hits carry the
   * Go-derived snippet), one call per keystroke (the instant engine stays
   * primary — no debounce); ON = never called, today's §59 metadata-only
   * ranking (and the service answers nothing on that seam either). */
  const content = useContentMatches(query, !(data.settings.searchRedact ?? false), call);

  const results: ListRow[] = useMemo(() => {
    let items = liveItems(data);
    let groups = liveGroups(data);
    if (filter.view === "pinned") {
      items = items.filter((i) => i.pinned);
      groups = groups.filter((g) => g.pinned);
    } else if (filter.view === "recent") {
      items = items.filter((i) => i.lastUsedAt !== null);
      groups = groups.filter((g) => g.lastUsedAt !== null);
    } else if (filter.view === "shared") {
      /* v1.6.0 (DECISIONS §44): the Shared view lists shared credentials —
       *  items only; groups can't be shared. */
      items = items.filter((i) => i.shared === true);
      groups = [];
    } else if (filter.view === "category") {
      /* v1.4.0: a category view includes every descendant category's
       * entries (DECISIONS.md §41) — “Projects” shows Hibana's keys too. */
      const ids = categorySubtreeIds(data, filter.categoryId);
      items = items.filter((i) => i.categoryId !== null && ids.has(i.categoryId));
      groups = groups.filter((g) => g.categoryId !== null && ids.has(g.categoryId));
    } else if (filter.view === "tag") {
      const t = filter.tag.toLowerCase();
      items = items.filter((i) => i.tags.some((x) => x.toLowerCase() === t));
      groups = groups.filter((g) => g.tags.some((x) => x.toLowerCase() === t));
    }
    const ids = new Set<string>([...items.map((i) => i.id), ...groups.map((g) => g.id)]);
    const filtered = entries.filter((e) => ids.has(e.id));
    let ranked = searchEntries(query, filtered, content?.ids ?? null);
    /* S2 (2026-12-17): the LATE-MERGE STABILITY RULE — a content-id set
     * arriving after the first paint (the async useContentMatches pass) must
     * not reorder rows the user is already looking at. Within one query:
     * the metadata-ranked order stays as first rendered; rows that ONLY
     * the late merge added are APPENDED after it, in the merge's own
     * order. A fresh query (or a data change) starts a new stable block.
     * (The first paint's content answer is null — the metadata order alone
     * — so the rule triggers only for the second pass onward.) */
    const prevRef = lastRankedRef.current;
    if (prevRef && prevRef.query === query && prevRef.ids.length > 0) {
      const seen = new Set(prevRef.ids.map((e) => `${e.kind}:${e.id}`));
      const kept = ranked.filter((e) => seen.has(`${e.kind}:${e.id}`));
      const keptSet = new Set(kept.map((e) => `${e.kind}:${e.id}`));
      const appended = ranked.filter((e) => !keptSet.has(`${e.kind}:${e.id}`));
      ranked = [...kept, ...appended];
    }
    lastRankedRef.current = { query, ids: ranked.map((e) => e) };
    if (filter.view === "recent") {
      /* §5.1: the 10 most recently used/copied — items AND groups. */
      const lastUsed = new Map<string, number>();
      for (const i of items) lastUsed.set(i.id, Date.parse(i.lastUsedAt ?? "") || 0);
      for (const g of groups) lastUsed.set(g.id, Date.parse(g.lastUsedAt ?? "") || 0);
      ranked = ranked
        .filter((e) => (lastUsed.get(e.id) ?? 0) > 0)
        .sort((a, b) => (lastUsed.get(b.id) ?? 0) - (lastUsed.get(a.id) ?? 0))
        .slice(0, 10);
    }
    const shared = sharedCountMap(data);
    const itemMap = new Map(items.map((i) => [i.id, i]));
    const groupMap = new Map(groups.map((g) => [g.id, g]));
    /* S3 (2026-12-17): the search-results state — every row carries its
     * SAFE match context (matchInfo over the snapshot's own public
     * fields + the ids-only content set). The tree and the empty-query
     * views never reach this code (treeMode guards render); the plain
     * non-query flat views (pinned/shared/tag/recent with empty query)
     * pass match: undefined through `searching === false` below and
     * render byte-for-byte as before. */
    const searching = query.trim() !== "";
    return ranked.map((e) => {
      const mi = searching ? matchInfo(query, e, content?.ids ?? null, content?.snippets) : null;
      if (e.kind === "group") {
        const g = groupMap.get(e.id);
        const isDoc = isDocumentGroup(g);
        return {
          kind: "group" as const,
          id: e.id,
          name: e.name,
          meta: metaLine(categoryName(data, g?.categoryId ?? null), e.tags),
          isSecret: g?.isSecret ?? false,
          icon: g?.icon,
          iconName: g?.iconName,
          pinned: e.pinned,
          shared: 0,
          /* Document groups carry a whole file, not members (§40). */
          memberCount: isDoc
            ? undefined
            : g
              ? g.itemIds.filter((id) => data.items.some((i) => i.id === id && !i.deletedAt)).length
              : 0,
          isDocument: isDoc,
          docChars: g?.docChars,
          match: mi
            ? {
                nameRanges: mi.nameRanges,
                snippet: mi.snippet,
                snippetRanges: mi.snippetRanges,
                fieldKind: mi.fieldKind,
                contentSnippet: mi.contentSnippet,
              }
            : undefined,
        };
      }
      const it = itemMap.get(e.id);
      return {
        kind: "item" as const,
        id: e.id,
        name: e.name,
        meta: metaLine(categoryName(data, it?.categoryId ?? null), e.tags),
        isSecret: it?.isSecret ?? false,
        icon: it?.icon,
        iconName: it?.iconName,
        pinned: e.pinned,
        shared: shared.get(e.id) ?? 0,
        isShared: it?.shared === true,
        match: mi
          ? {
              nameRanges: mi.nameRanges,
              snippet: mi.snippet,
              snippetRanges: mi.snippetRanges,
              fieldKind: mi.fieldKind,
              contentSnippet: mi.contentSnippet,
            }
          : undefined,
      };
    });
  }, [data, entries, filter, query, content]);

  const trashResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    return deletedEntries(data).filter(
      (e) => q === "" || e.name.toLowerCase().includes(q) || e.key.toLowerCase().includes(q)
    );
  }, [data, query]);

  const liveCount = liveItems(data).length + liveGroups(data).length;
  const isTrash = filter.view === "trash";
  /* S3 (markdown-import-and-preview.md §5): the folder view's Import square
   *  targets the OPEN folder — the view's own id + display name. Null in
   *  every other view (the square renders there and nowhere else). */
  const openFolder: FolderImportTarget | null =
    filter.view === "category" ? { id: filter.categoryId, name: categoryName(data, filter.categoryId) } : null;
  /* v1.18.0 (§61): the tree owns the empty-query All and category views —
   * any query flattens back to today's ranked list. */
  const treeMode =
    !isTrash && (filter.view === "all" || filter.view === "category") && query.trim() === "";

  /* U3 (UX Round 2, S2): every folder/group id that CAN expand — the
   * Collapse-all trigger's target set. A folder expands when it holds
   * anything (entries or subfolders); a group expands when it has
   * members (document groups hold one file, never members — §40). */
  const expandableIds = useMemo(() => {
    const ids = new Set<string>();
    const groups = liveGroups(data);
    const items = liveItems(data);
    const walk = (nodes: ReturnType<typeof categoryTree>): void => {
      for (const n of nodes) {
        const holds =
          groups.some((g) => g.categoryId === n.cat.id) ||
          items.some((i) => i.categoryId === n.cat.id) ||
          n.children.length > 0;
        if (holds) ids.add(n.cat.id);
        walk(n.children);
      }
    };
    walk(categoryTree(data));
    for (const g of groups) {
      if (!isDocumentGroup(g) && g.itemIds.length > 0) ids.add(g.id);
    }
    return ids;
  }, [data]);

  /* U3: the row toggle the tree speaks — one Set, add/remove the id. */
  const onToggle = useCallback((id: string) => {
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  /* U3: Collapse all / Expand all. The label reads the tree's live
   * truth — "Collapse all" while anything expandable is expanded,
   * "Expand all" once everything is flat. One click flattens every
   * expanded folder and group to depth 0 (remembering the previous
   * expansion set); the second click restores it. Per-device choice,
   * never in the vault (the sortMode rule). */
  const allCollapsed = treeMode && [...expandableIds].every((id) => collapsed.has(id));
  const collapseAll = () => {
    if (!allCollapsed) {
      preCollapseRef.current = new Set(collapsed);
      setCollapsed(new Set(expandableIds));
    } else {
      setCollapsed(preCollapseRef.current ?? new Set());
      preCollapseRef.current = null;
    }
  };

  function move(dir: 1 | -1) {
    if (results.length === 0) return;
    const idx = results.findIndex((r) => selection && r.id === selection.id && r.kind === selection.kind);
    const cur = idx >= 0 ? idx : -1;
    const next = cur === -1 ? 0 : (cur + dir + results.length) % results.length;
    const row = results[next];
    onSelect({ kind: row.kind, id: row.id });
    rowRefs.current[next]?.focus();
  }

  /* UX Round 13 (the owner's e34 report): the Recent view's Clear verb —
     wipes every live entry's recency stamp (the Go clearRecents verb);
     the lifetime useCount stays, the next copy re-stamps. hasRecents
     reads the LIVE data (not the ranked rows — a query can hide the
     rows while the stamps are still there). */
  const hasRecents = useMemo(
    () => liveItems(data).some((i) => i.lastUsedAt !== null) || liveGroups(data).some((g) => g.lastUsedAt !== null),
    [data],
  );
  const clearRecents = useCallback(async () => {
    const res = await call("clearRecents");
    if (res.ok) toast.success(t.entryList.recentsCleared);
  }, [call, t.entryList.recentsCleared]);

  return (
    <section
      aria-label={isTrash ? t.entryList.trashAria : t.entryList.entriesAria}
      className="clavis-col flex flex-none flex-col"
      style={{
        /* F-009 (UI-audit round 1 Phase 6): the list is the column users scan
           most, so it gets a real budget. UX Round 13 (the owner's e34.png
           report) rebalances the DEFAULT: 416 → 336 — the sidebar grows,
           the detail column gains the difference, and the list keeps its
           own scroll for long names.
           U25 (S3): a passed width is the drag-resized size; absent
           renders the rebalanced default (column-sizes.ts, the one source
           of truth). With a width the column may
           FLEX-SHRINK toward --col-list-min (its clamp floor) when the
           fixed pair outgrows the window — the graceful degrade that keeps
           the 800px window min scroll-free; the sidebar never yields, so
           the list is the flexible column. */
        width: width !== undefined ? `min(100%, ${width}px)` : `min(100%, ${LIST_WIDTH_DEFAULT}px)`,
        ...(width !== undefined ? { flexShrink: 1, minWidth: "var(--col-list-min)" } : {}),
        /* D2 (the design-system program's spacing round): the list column's
           padding goes 8px-all-sides → 8px block / 12px INLINE (--space-3,
           the pack's list horizontal padding 12 / vertical 8): the rows'
           12px inline rhythm and the column frame now agree, and the tree
           content clears the 1px column divider by the same step the rows
           clear their content. The block padding stays 8 (the vertical air
           the toolbar and the list top already carry). */
        padding: "var(--space-2) var(--space-3)",
        gap: "var(--space-2)",
        overflow: "hidden",
        borderInlineEnd: "1px solid var(--border-default)"   /* logical (§120): trailing side in RTL */,
      }}
    >
      {/* §129 R4 (the PC polish round): ONE flex row — the search input and
          the New/sort triggers share the input's centerline (the triggers
          ride inside the SearchField's row); the live scope hint moved
          under the row as its own line, its left edge unchanged. The hint
          still says which world the current search covers (§71 W2; it
          moves when the Settings toggle flips; the trash view is
          metadata-only by construction, so it carries no hint). */}
      <header className="flex flex-col" style={{ gap: "calc(var(--space-1) / 2)" }}>
        {/* UX Round 14 (A7): the row context menu — portaled to body, so
            its render seat is the always-present header row. UX Round 15
            (the owner's ask): Rename edits the ROW in place (the input
            swap, no detour through the detail title); a FOLDER row speaks
            Rename/Remove only (its own click verb is the expand toggle —
            "Open" would say nothing it doesn't). S3 (§5) adds the folder's
            most natural verb: "Import files…" LEADS the menu, targeting
            the right-clicked folder through the launcher. */}
        {ctxMenu ? (
          <RowContextMenu x={ctxMenu.x} y={ctxMenu.y} onClose={() => setCtxMenu(null)} ariaLabel={t.entryList.contextMenuAria}>
            {ctxMenu.sel.kind === "folder" ? (
              <MenuItem
                icon={Upload}
                label={t.folderImport.contextImportFiles}
                onClick={contextImportFiles}
                disabled={readOnly}
              />
            ) : null}
            {ctxMenu.sel.kind !== "folder" ? (
              <MenuItem icon={Maximize2} label={t.entryList.contextOpen} onClick={contextOpen} />
            ) : null}
            <MenuItem icon={Pencil} label={t.entryList.contextRename} onClick={contextRename} disabled={readOnly} />
            <MenuItem icon={Trash2} label={t.entryList.contextRemove} danger onClick={contextRemove} disabled={readOnly} />
          </RowContextMenu>
        ) : null}
        <SearchField
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={isTrash ? t.search.trash : t.search.managerPlaceholder}
          ariaLabel={t.entryList.searchAria}
          /* D2 (the spacing round): the search box rides the ~42px toolbar
             row (--toolbar-min-h) — the pack's toolbar target. The row's
             other members: the LABELED triggers (New/Clear) ride the same
             token below; the icon-only squares (Collapse/Sort) keep their
             compact 32px boxes (growing them to 42 squares was measured
             live and OVERFLOWS the 240px list floor — the floor budget
             stays byte-identical to pre-D2). --btn-min-h stays 36 for the
             whole app (the D0 audit's interplay warning honored). */
          inputStyle={{ minHeight: "var(--toolbar-min-h)" }}
        >
          {!isTrash ? (
            <Menu
              triggerIcon={Plus}
              triggerLabel={t.entryList.new}
              triggerVariant="primary"
              triggerTitle={t.entryList.newTitle}
              align="end"
              disabled={readOnly}
              triggerStyle={{ flexShrink: 0, minHeight: "var(--toolbar-min-h)" }}
            >
              <MenuItem
                icon={Key}
                label={
                  <span className="flex flex-col" style={{ lineHeight: "var(--leading-tight)" }}>
                    <span>{t.entryList.newItem}</span>
                    <span className="t-muted" style={{ fontSize: "var(--text-xs)" }}>
                      {t.entryList.newItemNote}
                    </span>
                  </span>
                }
                onClick={() => onCreate("item")}
              />
              {/* The owner's round-7 mode (2026-12-23): New → Add Login —
                  the login-shaped create form (name, folder, the
                  credentials box, websites, notes). First in the menu: a
                  login is the most common thing a vault holds. */}
              <MenuItem
                icon={LogIn}
                label={
                  <span className="flex flex-col" style={{ lineHeight: "var(--leading-tight)" }}>
                    <span>{t.entryList.newLogin}</span>
                    <span className="t-muted" style={{ fontSize: "var(--text-xs)" }}>
                      {t.entryList.newLoginNote}
                    </span>
                  </span>
                }
                onClick={() => onCreate("login")}
              />
              {/* UX Round 14 (A6, the owner's ask): New folder — the list's
                  own create lane for folders (the catModal route; a
                  category view pre-seeds the parent, the sidebar's own
                  "New subcategory" semantics now reachable from the New
                  menu). The folder sits beside the group: both
                  containers. */}
              <MenuItem
                icon={FolderPlus}
                label={
                  <span className="flex flex-col" style={{ lineHeight: "var(--leading-tight)" }}>
                    <span>{t.entryList.newFolder}</span>
                    <span className="t-muted" style={{ fontSize: "var(--text-xs)" }}>
                      {t.entryList.newFolderNote}
                    </span>
                  </span>
                }
                onClick={() => onCreate("folder")}
              />
              <MenuItem
                icon={Layers}
                label={
                  <span className="flex flex-col" style={{ lineHeight: "var(--leading-tight)" }}>
                    <span>{t.entryList.newGroup}</span>
                    <span className="t-muted" style={{ fontSize: "var(--text-xs)" }}>
                      {t.entryList.newGroupNote}
                    </span>
                  </span>
                }
                onClick={() => onCreate("group")}
              />
            </Menu>
          ) : null}
          {/* UX Round 13 (the owner's e34 report): the Recent view's
              Clear button, next to New — the same immediate-verb shape the
              trash's Empty trash wears (labeled glass, disabled with
              nothing to clear or in read-only, a success toast on done).
              The recent view renders no collapse/sort triggers (those are
              tree-only), so the row reads [search][New][Clear]. */}
          {filter.view === "recent" ? (
            <Btn
              variant="glass"
              icon={ListX}
              label={t.entryList.clearRecents}
              title={t.entryList.clearRecentsTitle}
              ariaLabel={t.entryList.clearRecentsTitle}
              onClick={() => void clearRecents()}
              disabled={readOnly || !hasRecents}
              /* D2 (the spacing round): the label may ELLIPSIZE at
                 sub-fit widths (U36's own button-label pattern — the row
                 degrades gracefully at the 240px list floor instead of
                 clipping the button's trailing edge off the column; at
                 every normal width the label renders whole: the row only
                 shrinks it once the search input is already at its own
                 floor). The New trigger and the icon squares keep their
                 flexShrink: 0 — the primary verb and the fixed squares
                 never degrade. minWidth 0 + the label's own U36 ellipsis
                 guard let the button's box itself shrink below the
                 nowrap label (the automatic minimum would otherwise hold
                 it at the full string's width). */
              style={{ minHeight: "var(--toolbar-min-h)", minWidth: 0 }}
            />
          ) : null}
          {/* U3 (UX Round 2, S2): Collapse all — the glass icon trigger
              between New and Sort (the owner's [New][Collapse][Sort]
              sketch). One click flattens every expanded folder and group
              to depth 0, the second restores the previous expansion set;
              the accessible label/title reads the live state. Icon-only
              like the Sort trigger (rows are tight); hidden outside the
              tree (search-results rows are flat) and when nothing can
              expand. Per-device, never in the vault. */}
          {treeMode && expandableIds.size > 0 ? (
            /* UX Round 11: the bordered icon-only family is the rounded
               square (clavis-btn-icon + the equal space-2 padding). */
            <Btn
              variant="glass"
              icon={ChevronsDownUp}
              ariaLabel={allCollapsed ? t.entryList.expandAll : t.entryList.collapseAll}
              title={allCollapsed ? t.entryList.expandAll : t.entryList.collapseAll}
              onClick={collapseAll}
              className="clavis-btn-icon"
              style={{ flexShrink: 0, padding: "var(--space-2)" }}
            />
          ) : null}
          {/* The tree's sort picker (tree views only — the queried flat list
              stays search-ranked). Per device, never in the vault. */}
          {treeMode ? (
            /* UX Round 11: the trigger joins the rounded-square family. */
            <Menu
              triggerIcon={ArrowDownUp}
              triggerTitle={t.sortMenu.trigger(SORT_LABELS[sortMode](t))}
              triggerVariant="glass"
              align="end"
              triggerClassName="clavis-btn-icon"
              triggerStyle={{ flexShrink: 0, padding: "var(--space-2)" }}
            >
              {SORT_ORDER.map((mode) => (
                <MenuItem
                  key={mode}
                  icon={mode === sortMode ? Check : undefined}
                  label={SORT_LABELS[mode](t)}
                  onClick={() => pickSort(mode)}
                />
              ))}
            </Menu>
          ) : null}
          {/* S3 (markdown-import-and-preview.md §5): the folder view's
              Import square — the Collapse/Sort family's shape, targeting
              the OPEN folder (every other view renders no square: the
              import belongs to a folder). The picker input, the preview
              call and the review window all live in the launcher file. */}
          {openFolder !== null ? (
            <FolderImportHeaderButton
              target={openFolder}
              disabled={readOnly}
              onImport={(folder) => importLauncher.current?.openFor(folder)}
            />
          ) : null}
        </SearchField>
        {!isTrash ? (
          <p
            className="t-muted"
            style={{ margin: 0, paddingLeft: "var(--space-3)", fontSize: "var(--text-xs)" }}
          >
            {/* Round 8 (the owner's ask): the search-scope hint text DIES —
                the box is clean; the aria-label keeps the scope words for
                screen readers (the visual seat is gone, not the a11y one). */}
          </p>
        ) : null}
        {/* S3 (2026-12-17): the dedicated search-results state's header —
            a clearly identifiable results presentation (MASTER-SPEC
            "Manager search UI"): the query stays visible in the box above,
            and this line names the query and carries the LIVE count
            (words-only and filter-only queries both count; the count moves
            the moment results do — including the async content merge).
            Empty query = no header at all: today's browse/tree chrome,
            byte-for-byte. */}
        {!isTrash && query.trim() !== "" ? (
          <div
            className="flex items-center justify-between"
            data-clavis-search-state="results"
            style={{ padding: "0 var(--space-3)", minHeight: "var(--text-xl)" }}
          >
            <span
              className="t-muted"
              style={{ fontSize: "var(--text-xs)", fontWeight: "var(--weight-medium)", letterSpacing: "var(--tracking-label)", textTransform: "uppercase", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}
            >
              {t.search.resultsFor(query.trim())}
            </span>
            <span className="t-muted" style={{ fontSize: "var(--text-xs)", flexShrink: 0 }}>
              {/* The LIVE count of rendered rows. the content answer non-null
                  means ids for THIS query landed (stale answers are
                  seq-discarded — never shown); null means the content pass
                  is still pending, where the metadata count is still the
                  truth (the late merge APPENDS, so the count only grows).
                  The count is therefore always honest: no "Searching…" —
                  the instant engine renders rows immediately. */}
              {t.search.resultCount(results.length)}
            </span>
          </div>
        ) : null}
      </header>

      {isTrash ? (
        <div
          role="list"
          aria-label={t.entryList.deletedAria}
          className="clavis-scroll clavis-divided flex flex-col"
          style={{ overflowY: "auto", flex: 1, minHeight: 0, paddingBottom: "var(--space-1)" }}
        >
          {trashResults.map((e) => (
            <div
              key={`${e.kind}:${e.id}`}
              role="listitem"
              className="glass-row flex items-center"
              style={{ gap: "var(--space-3)", padding: "var(--space-2) var(--space-3)", borderRadius: 0 }}
            >
              <EntryTile kind={e.kind} isSecret={e.isSecret} icon={e.icon} iconName={e.iconName} />
              <span className="flex min-w-0 flex-1 flex-col" style={{ gap: "calc(var(--space-1) / 2)" }}>
                <span className="truncate" style={{ fontSize: "var(--text-sm)", fontWeight: "var(--weight-medium)" }}>
                  {e.name}
                </span>
                <span className="t-muted" style={{ fontSize: "var(--text-xs)" }}>
                  {t.entryList.deletedOn(formatDateTime(e.deletedAt))}
                </span>
              </span>
            </div>
          ))}
          {trashResults.length === 0 ? (
            /* Round 8 (the owner's ask): the empty states render a
               transparent-background ILLUSTRATION of the empty thing —
               the trash's own empty can. Centered, quiet, both themes. */
            <div className="flex flex-col items-center" style={{ gap: "var(--space-2)", padding: "var(--space-4) var(--space-3)", textAlign: "center" }}>
              {query.trim() === "" ? (
                <EmptyIllustration name="trash" />
              ) : (
                <EmptyIllustration name="search" />
              )}
              <span className="t-muted" style={{ fontSize: "var(--text-sm)" }}>
                {query.trim() === "" ? t.entryList.trashEmpty : t.nothing.found}
              </span>
            </div>
          ) : null}
        </div>
      ) : liveCount === 0 ? (
        <div className="flex flex-col items-center" style={{ padding: "var(--space-5) var(--space-4)", gap: "var(--space-3)", textAlign: "center", flex: 1, justifyContent: "center" }}>
          {/* The 2026-12-26 artist commission: the empty vault's welcome
              seat — the stately-key-in-vault illustration replaces the old
              Key glyph (the brief's IL-01, the first-run promise). The
              enlargement round (§181) rode the owner's 2.5-3x directive to
              352 px; the evening tune-down (§183) walks it back ~18% to
              288 px on the corrected rendering (the 1024 px master).
              The title, hint and buttons are untouched below it. */}
          <EmptyIllustration name="all" px={288} />
          <p style={{ margin: 0, fontSize: "var(--text-md)", fontWeight: "var(--weight-semibold)" }}>
            {t.welcome.listTitle}
          </p>
          <p className="t-muted" style={{ margin: 0, fontSize: "var(--text-sm)" }}>
            {t.welcome.listBody}
          </p>
          <div className="flex flex-wrap justify-center" style={{ gap: "var(--space-2)" }}>
            <Btn variant="primary" icon={Plus} label={t.welcome.addItem} onClick={() => onCreate("item")} disabled={readOnly} />
            <Btn variant="glass" icon={Upload} label={t.welcome.import} onClick={onOpenSettings} />
          </div>
        </div>
      ) : treeMode ? (
        <div style={{ display: "contents" }} onContextMenu={handleRowContextMenu}>
        <TreeView
          state={state}
          call={call}
          readOnly={readOnly}
          filter={filter}
          selection={selection}
          onSelect={onSelect}
          copyEntry={copyEntry}
          togglePin={togglePin}
          sortMode={sortMode}
          collapsed={collapsed}
          onToggle={onToggle}
          rename={renameState}
        />
        </div>
      ) : (
        <div
          onContextMenu={handleRowContextMenu}
          role="list"
          aria-label={t.entryList.flatListAria}
          tabIndex={0}
          data-clavis-search-state={query.trim() !== "" ? "results" : undefined}
          className="clavis-scroll clavis-focusable clavis-divided flex flex-col"
          style={{ overflowY: "auto", flex: 1, minHeight: 0, paddingBottom: "var(--space-1)" }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              move(1);
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              move(-1);
            }
          }}
        >
          {results.map((row, i) => (
            <EntryListRow
              key={`${row.kind}:${row.id}`}
              row={row}
              index={i}
              selected={selection !== null && selection.kind === row.kind && selection.id === row.id}
              readOnly={readOnly}
              registerRef={(el) => {
                rowRefs.current[i] = el;
              }}
              onSelect={onSelect}
              copyEntry={copyEntry}
              togglePin={togglePin}
              rename={renameState?.domId === `clavis-list-row-${i}` ? renameState : undefined}
            />
          ))}
          {results.length === 0 ? (
            filter.view === "pinned" && query.trim() === "" ? (
              /* UX Round 4 S2 (U44): the Favorites view's own zero-rows
                  state — the title plus the muted hint naming the one
                  gesture that fills the view (the star). The generic
                  "Nothing found — try another word." stays home at the
                  trash-with-query, the popup drill-down and the add-picker;
                  the queried no-results state (search.noResultsFor) is
                  untouched. Icon-led like the other empties, Star instead
                  of Search — the view's own glyph. */
              <div
                className="flex flex-col items-center"
                style={{ gap: "var(--space-2)", padding: "var(--space-4) var(--space-3)", textAlign: "center" }}
                data-clavis-empty-state="favorites"
              >
                <EmptyIllustration name="favorites" />
                <span className="flex flex-col" style={{ gap: "calc(var(--space-1) / 2)" }}>
                  <span className="t-muted" style={{ fontSize: "var(--text-sm)" }}>
                    {t.nothing.favorites}
                  </span>
                  <span className="t-muted" style={{ fontSize: "var(--text-2xs)" }}>
                    {t.nothing.favoritesHint}
                  </span>
                </span>
              </div>
            ) : (
              <div
                className="flex flex-col items-center"
                style={{ gap: "var(--space-2)", padding: "var(--space-4) var(--space-3)", textAlign: "center" }}
                data-clavis-search-state={query.trim() !== "" ? "no-results" : undefined}
              >
                {/* Round 8: each empty view carries its own illustration —
                    the queried no-results gets the magnifier; the Recent
                    view the bare clock; the Shared view the two keys. */}
                {(() => {
                  if (query.trim() !== "") return <EmptyIllustration name="search" />;
                  if (filter.view === "recent") return <EmptyIllustration name="recent" />;
                  if (filter.view === "shared") return <EmptyIllustration name="shared" />;
                  return <EmptyIllustration name="search" />;
                })()}
                <span className="t-muted" style={{ fontSize: "var(--text-sm)" }}>
                  {/* S3: a queried list with zero rows is the EXPLICIT
                      no-results state (the query, quoted, plus what to do
                      next) — not the old bare "Nothing found" line. The
                      non-query empties keep their own words. */}
                  {query.trim() !== ""
                    ? t.search.noResultsFor(query.trim())
                    : filter.view === "recent" && query.trim() === ""
                      ? t.entryList.nothingUsed
                      : filter.view === "shared" && query.trim() === ""
                        ? t.entryList.noShared
                        : t.nothing.found}
                </span>
              </div>
            )
          ) : null}
        </div>
      )}
      {/* S3: the folder import's machinery — the hidden picker input and
          the review window; armed by the header square above and the
          folder row's "Import files…" item. */}
      <FolderImportLauncher ref={importLauncher} call={call} readOnly={readOnly} />
    </section>
  );
}
