/**
 * CLAVIS — manager sidebar (SPEC §5.3): All, Pinned, Categories (+ / rename /
 * delete / subcategories), Tags, Trash, Settings at the bottom.
 *
 * v1.4.0 (DECISIONS.md §41): categories render as a collapsible tree, like
 * Obsidian's folders — a category created "inside" another nests under it.
 * Rows stay plain buttons with aria-current (v1.3.1 a11y hardening); the
 * chevron is a separate disclosure button with aria-expanded, so no
 * interactive element ever nests inside another.
 */
"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import {
  ChevronDown,
  ChevronRight,
  Folder,
  FolderPlus,
  Hash,
  History,
  Inbox,
  Link2,
  MoreHorizontal,
  Pencil,
  Pin,
  Plus,
  Settings,
  Star,
  Trash2,
} from "lucide-react";
import type { ListFilter } from "./app-types";
import { SIDEBAR_WIDTH_DEFAULT } from "./column-sizes";
import {
  allTags,
  categoryTree,
  deletedEntries,
  liveGroups,
  liveItems,
  sharedItems,
  subtreeCounts,
  tagCounts,
  type CatNode,
} from "./derive";
import { EntryGlyph, Ix } from "./icons";
import { FolderEditorBody } from "./folder-editor";
import { pinRefused } from "./entry-list/tree";
import { Btn, Menu, MenuItem, Modal, TextInput } from "./ui-bits";
import { VaultSwitcher } from "./vault-switcher";
import type { CallFn } from "@/lib/clavis/client";
import type { ClavisState } from "@/lib/clavis/types";
import { useLocale, useStrings } from "@/lib/clavis/i18n";

export interface SidebarProps {
  state: ClavisState;
  call: CallFn;
  readOnly: boolean;
  filter: ListFilter;
  setFilter: (f: ListFilter) => void;
  /* UX Round 14 (A6): the lifted category-modal pair (the New menu route). */
  catModal?: CatModal | null;
  setCatModal?: React.Dispatch<React.SetStateAction<CatModal | null>>;
  /** v1.23.0 (the vault round): switch vaults — the parent runs the
   *  §53 dirty-editor guard BEFORE the verb; it owns the toast. */
  onSwitchVault?: (id: string, name: string) => Promise<void>;
  /** v1.23.0: create a vault (the switcher's dialog + the manage modal
   *  share the parent's verb; the toast is the parent's). Unwired here
   *  the dialog refuses to “succeed” — a visible no-op, never a fake
   *  success. */
  onCreateVault?: (name: string) => Promise<boolean>;
  /** Open the manager-owned Manage vaults modal. */
  onManageVaults?: () => void;
  /** U25 (UX Round 3 S3): the sidebar's pixel width, driven by the
   *  manager's drag handle (column-sizes.ts normalizes the stored
   *  value). Absent = today's token-math width, byte-identical — the
   *  unit tests and any other consumer keep the default shape. */
  width?: number;
}

interface NavRowProps {
  icon: typeof Inbox;
  /** UX Round 17 D5: a folder's picked mark renders INSTEAD of the lucide
   *  glyph (the same bare chain the tree's folder row rides). */
  iconSlot?: React.ReactNode;
  label: string;
  count?: number;
  active: boolean;
  onClick: () => void;
}

function NavRow({ icon, iconSlot, label, count, active, onClick }: NavRowProps) {
  const { digits } = useLocale();
  return (
    <button
      type="button"
      aria-current={active ? "true" : undefined}
      data-selected={active ? "true" : "false"}
      onClick={onClick}
      className="glass-row clavis-focusable flex w-full items-center"
      style={{ gap: "var(--space-2)", padding: "var(--space-2) var(--space-3)", cursor: "pointer", textAlign: "start" }}
    >
      {/* D3: the selected nav row's marker icon rides the contract's
          brand-foreground name (selection = fill via the recipe + this
          icon + the medium weight — never color alone). */}
      {iconSlot ?? (
        <Ix icon={icon} size="sm" style={{ color: active ? "var(--brand-foreground)" : "var(--text-muted)" }} />
      )}
      <span className="flex-1 truncate" style={{ fontSize: "var(--text-sm)", fontWeight: active ? "var(--weight-medium)" : "var(--weight-regular)" }}>
        {label}
      </span>
      {count !== undefined ? (
        <span className="t-muted" style={{ fontSize: "var(--text-xs)", flexShrink: 0 }}>
          {digits(count)}
        </span>
      ) : null}
    </button>
  );
}

function SectionTitle({ children, action, onTitleClick, titleAria }: { children: string; action?: React.ReactNode; onTitleClick?: () => void; titleAria?: string }) {
  /* hh.png (the owner's ask): the FOLDERS heading itself is clickable — it
     opens the full folder tree in the main view. Plain span when no
     click rides (the Tags heading, the read-only sidebar). */
  const label = (
    <span
      className="t-muted"
      style={{ fontSize: "var(--text-xs)", fontWeight: "var(--weight-medium)", letterSpacing: "var(--tracking-label)", textTransform: "uppercase" }}
    >
      {children}
    </span>
  );
  return (
    <div className="flex items-center justify-between" style={{ padding: "0 var(--space-3)", minHeight: "var(--text-xl)" }}>
      {onTitleClick ? (
        <button
          type="button"
          className="clavis-btn clavis-btn-ghost clavis-btn-bare clavis-focusable"
          onClick={onTitleClick}
          aria-label={titleAria ?? children}
          title={titleAria ?? children}
          style={{ padding: "var(--space-1) 0", textTransform: "uppercase" }}
        >
          {label}
        </button>
      ) : (
        label
      )}
      {action}
    </div>
  );
}

/** Width reserved for the disclosure chevron so every tree row aligns. */
const CHEVRON_SLOT = "calc(var(--text-md) + 2 * var(--space-1))";

export type CatModal =
  | { mode: "add"; parentId: string | null }
  | { mode: "rename"; id: string; name: string };

export function Sidebar({ state, call, readOnly, filter, setFilter, catModal: catModalProp, setCatModal: setCatModalProp, onSwitchVault, onCreateVault, onManageVaults, width }: SidebarProps) {
  /* UX Round 14 (A6): the lifted pair's internal fallback — standalone
   *  callers (tests) keep the sidebar's own state; the manager passes both. */
  const [internalCatModal, setInternalCatModal] = useState<CatModal | null>(null);
  const catModal = catModalProp ?? internalCatModal;
  const setCatModal = setCatModalProp ?? setInternalCatModal;
  const t = useStrings();
  /* UX Round 14 (A6): the catModal state is LIFTED into the manager (the
   *  New menu's "New folder" routes here); the sidebar keeps its own flows
   *  (the + beside CATEGORIES, the per-folder ⋯ verbs) through the props. */
  const [catName, setCatName] = useState("");
  /* UX Round 17 D5: the folder editor's icon pair — the draft the body
     reports; reset to the rename target's pair (or empty) whenever the
     modal changes, so a cancelled pick never leaks into the next folder. */
  const [catIcon, setCatIcon] = useState("");
  const [catIconName, setCatIconName] = useState("");
  const [busy, setBusy] = useState(false);
  /* Collapsed category ids — the tree starts fully expanded. */
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  /* UX Round 4 S5 (U39): the inline rename state — which folder's NAME is
   * being edited in place (null = none). The dblclick swaps the NavRow for
   * a same-row input (the inline-title pattern); Enter/blur commits through
   * the existing renameCategory verb + its toast, Escape cancels. */
  const [inlineRename, setInlineRename] = useState<{ id: string; draft: string } | null>(null);

  const data = state.data;
  useEffect(() => {
    if (catModal?.mode === "rename") {
      const target = data.categories.find((c) => c.id === catModal.id);
      setCatIcon(target?.icon ?? "");
      setCatIconName(target?.iconName ?? "");
    } else {
      setCatIcon("");
      setCatIconName("");
    }
  }, [catModal, data.categories]);
  const liveCount = liveItems(data).length + liveGroups(data).length;
  const recentCount =
    liveItems(data).filter((i) => i.lastUsedAt !== null).length +
    liveGroups(data).filter((g) => g.lastUsedAt !== null).length;
  const pinnedCount =
    liveItems(data).filter((i) => i.pinned).length + liveGroups(data).filter((g) => g.pinned).length;
  /* v1.6.0 (DECISIONS §44): shared credentials — define once, add to any
   *  number of project groups. Only items can be shared. */
  const sharedCount = sharedItems(data).length;
  const trashCount = deletedEntries(data).length;
  const tree = categoryTree(data);
  const sCounts = subtreeCounts(data);
  /* hh.png (the owner's rule): the sidebar lists at most 5 folders —
     favorites (pinned) first; the remaining slots go to the most
     commonly used + recent folders; everything else stays reachable in
     the main tree (the FOLDERS heading click). Folders carry no usage
     stamps of their own, so the ranking derives from each folder's
     subtree entries (the tree's own recent-* precedent). */
  const SIDEBAR_FOLDER_CAP = 5;
  const folderStamps = new Map<string, { use: number; last: number }>();
  for (const c of data.categories) folderStamps.set(c.id, { use: 0, last: 0 });
  const childIdsOf = new Map<string, string[]>();
  for (const c of data.categories) {
    const p = c.parentId ?? "";
    if (!childIdsOf.has(p)) childIdsOf.set(p, []);
    childIdsOf.get(p)!.push(c.id);
  }
  for (const e of [...liveItems(data), ...liveGroups(data)]) {
    if (e.categoryId != null) {
      const s = folderStamps.get(e.categoryId);
      if (s) {
        s.use += e.useCount ?? 0;
        s.last = Math.max(s.last, Date.parse(e.lastUsedAt ?? "") || 0);
      }
    }
  }
  /* Roll the leaves up: a parent inherits its children's use + recency. */
  const rollUp = (id: string): { use: number; last: number } => {
    const s = folderStamps.get(id) ?? { use: 0, last: 0 };
    for (const ch of childIdsOf.get(id) ?? []) {
      const cs = rollUp(ch);
      s.use += cs.use;
      s.last = Math.max(s.last, cs.last);
    }
    return s;
  };
  const flatFolders: CatNode[] = [];
  const walkCats = (ns: CatNode[]) => ns.forEach((n) => { flatFolders.push(n); walkCats(n.children); });
  walkCats(tree);
  const folderOrder = new Map(flatFolders.map((n, i) => [n.cat.id, i] as const));
  const cappedFolders = (() => {
    const pinned = flatFolders.filter((n) => n.cat.pinned === true).slice(0, SIDEBAR_FOLDER_CAP);
    const pinnedSet = new Set(pinned.map((n) => n.cat.id));
    const rest = flatFolders
      .filter((n) => !pinnedSet.has(n.cat.id))
      .sort((a, b) => {
        const sa = rollUp(a.cat.id);
        const sb = rollUp(b.cat.id);
        return (
          sb.last - sa.last ||
          sb.use - sa.use ||
          (folderOrder.get(a.cat.id) ?? 0) - (folderOrder.get(b.cat.id) ?? 0)
        );
      });
    return [...pinned, ...rest].slice(0, SIDEBAR_FOLDER_CAP);
  })();
  const catNameOf = (id: string | null): string =>
    id ? (data.categories.find((c) => c.id === id)?.name ?? "") : "";
  const tags = allTags(data);
  const tCounts = tagCounts(data);

  const pick = useCallback(
    (f: ListFilter) => {
      setFilter(f);
    },
    [setFilter]
  );

  const toggleCollapse = useCallback((id: string) => {
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  async function submitCategory() {
    const name = catName.trim();
    if (name === "" || busy) return;
    setBusy(true);
    if (catModal && catModal.mode === "add") {
      const res = await call("createCategory", { name, parentId: catModal.parentId, icon: catIcon, iconName: catIconName });
      if (res.ok && res.id) {
        pick({ view: "category", categoryId: res.id });
        toast.success(
          catModal.parentId
            ? t.sidebar.subcategoryAdded(name, catNameOf(catModal.parentId))
            : t.sidebar.categoryAdded(name)
        );
        setCatModal(null);
        setCatName("");
      }
    } else if (catModal && catModal.mode === "rename") {
      const res = await call("renameCategory", { id: catModal.id, name });
      if (res.ok) {
        /* UX Round 17 D5: the pair rides the edit — one write when it
           changed (the mobile's setCategoryIcon twin); an unchanged pair
           asks nothing. */
        const target = data.categories.find((c) => c.id === catModal.id);
        if (target && ((target.icon ?? "") !== catIcon || (target.iconName ?? "") !== catIconName)) {
          await call("setCategoryIcon", { id: catModal.id, icon: catIcon, iconName: catIconName });
        }
        toast.success(t.sidebar.renamedToast(name));
        setCatModal(null);
        setCatName("");
      }
    }
    setBusy(false);
  }

  /* UX Round 4 S5 (U39): the inline rename's commit — the modal path's own
   * verb + toast, driven from the row itself. An empty name is refused
   * (the input stays until the blur reverts — the inline-title rule: an
   * empty name is not an edit anyone can keep); an UNCHANGED name asks
   * nothing. Escape reverts without a verb. */
  async function commitInlineRename(id: string, next: string) {
    const name = next.trim();
    setInlineRename(null);
    if (name === "") {
      toast.error(t.sidebar.folderNameRequired);
      return;
    }
    if (name === catNameOf(id)) return;
    const res = await call("renameCategory", { id, name });
    if (res.ok) toast.success(t.sidebar.renamedToast(name));
  }

  const renderCatNode = (node: CatNode, nested = true): React.ReactNode => {
    const c = node.cat;
    const active = filter.view === "category" && filter.categoryId === c.id;
    const isCollapsed = collapsed.has(c.id);
    const hasChildren = node.children.length > 0;
    /* v1.11.0 (DECISIONS §51): pinned folders ride the mini palette. */
    const isPinned = c.pinned === true;
    /* U39: THIS folder's name is being renamed in place. */
    const renaming = inlineRename?.id === c.id ? inlineRename : null;
    return (
      <div key={c.id}>
        <div
          className="flex items-center"
          style={{
            gap: "var(--space-1)",
            /* Visual nesting: one indent step per level under the top. */
            paddingInlineStart: `calc(var(--space-2) * ${node.depth})`,   /* logical (§120): the nesting indent mirrors in RTL */
          }}
        >
          {hasChildren ? (
            <button
              type="button"
              className="clavis-btn clavis-btn-ghost clavis-focusable clavis-btn-bare"
              aria-expanded={!isCollapsed}
              aria-label={isCollapsed ? t.sidebar.expand(c.name) : t.sidebar.collapse(c.name)}
              title={isCollapsed ? t.sidebar.expand(c.name) : t.sidebar.collapse(c.name)}
              onClick={() => toggleCollapse(c.id)}
              style={{ padding: "var(--space-1)", width: CHEVRON_SLOT, flexShrink: 0, display: "inline-flex", justifyContent: "center" }}
            >
              <Ix icon={isCollapsed ? ChevronRight : ChevronDown} size="sm" style={{ color: "var(--text-muted)" }} />
            </button>
          ) : (
            <span aria-hidden style={{ width: CHEVRON_SLOT, flexShrink: 0 }} />
          )}
          <div
            className="min-w-0 flex-1"
            /* UX Round 4 S5 (U39): double-click the NAME area (this wrapper,
               the NavRow's own box — never the chevron/pin/⋯ controls
               flanking it) to rename in place. Single-click keeps picking:
               a double-click's two singles select the folder first —
               harmless; the dblclick then swaps the row for the input. */
            onDoubleClick={() => {
              if (!readOnly) setInlineRename({ id: c.id, draft: c.name });
            }}
          >
            {renaming ? (
              <TextInput
                autoFocus
                value={renaming.draft}
                dir="auto"
                spellCheck={false}
                aria-label={t.common.rename}
                title={t.common.rename}
                style={{ width: "100%", fontSize: "var(--text-sm)" }}
                onChange={(e) => setInlineRename({ id: c.id, draft: e.target.value })}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    void commitInlineRename(c.id, renaming.draft);
                  } else if (e.key === "Escape") {
                    e.preventDefault();
                    setInlineRename(null); /* the explicit cancel — pre-edit name stays */
                  }
                }}
                onBlur={() => void commitInlineRename(c.id, renaming.draft)}
              />
            ) : (
              <NavRow
                icon={Folder}
                /* UX Round 17 D5: the folder's picked mark (absent → the
                   fixed Folder glyph inside NavRow). */
                iconSlot={
                  c.icon || c.iconName ? (
                    <span style={{ display: "inline-flex", width: "var(--text-md)", height: "var(--text-md)", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                      <EntryGlyph kind="category" isSecret={false} icon={c.icon} iconName={c.iconName} size="sm" style={{ color: active ? "var(--brand-foreground)" : "var(--text-muted)" }} />
                    </span>
                  ) : undefined
                }
                label={c.name}
                count={sCounts.get(c.id) ?? 0}
                active={active}
                onClick={() => pick({ view: "category", categoryId: c.id })}
              />
            )}
          </div>
          {/* v1.11.0 (DECISIONS.md §51): pin a folder — it rides the mini
              palette's top list and drills into its whole subtree. */}
          {!readOnly ? (
            <button
              type="button"
              className="clavis-btn clavis-btn-ghost clavis-focusable clavis-btn-bare"
              role="switch"
              aria-checked={isPinned}
              aria-label={isPinned ? t.sidebar.unpin(c.name) : t.sidebar.pin(c.name)}
              title={
                isPinned
                  ? t.sidebar.unpinTitle
                  : t.sidebar.pinTitle
              }
              style={{
                padding: "var(--space-1)",
                flexShrink: 0,
                color: isPinned ? "var(--brand-foreground)" : "var(--text-muted)",
              }}
              onClick={() => {
                /* UX Round 17 D4: the cap — a sixth pinned folder at one
                   level is refused at the seat with the house sentence
                   (never at load); unpinning never refuses. */
                if (!isPinned && pinRefused(data, { kind: "category", id: c.id })) {
                  toast.error(t.listRow.pinCapToast);
                  return;
                }
                void call("setCategoryPinned", { id: c.id, pinned: !isPinned });
              }}
            >
              {/* U8 (UX Round 2): the pinned folder's pin FILLS with the
                  accent color — the same fix as the row favorite star
                  (lucide's fill="none" beat the button's color before).
                  Outline when unpinned, filled when pinned. */}
              <Ix icon={Pin} size="sm" fill={isPinned ? "var(--color-accent-text)" : undefined} />
            </button>
          ) : null}
          {!readOnly ? (
            <Menu
              triggerIcon={MoreHorizontal}
              triggerTitle={t.sidebar.optionsAria(c.name)}
              triggerStyle={{ padding: "var(--space-1)", flexShrink: 0 }}
              triggerClassName="clavis-btn-bare"
              triggerVariant="ghost"
            >
              <MenuItem
                icon={FolderPlus}
                label={t.sidebar.newSubcategory}
                onClick={() => {
                  setCatName("");
                  setCatModal({ mode: "add", parentId: c.id });
                }}
              />
              <MenuItem
                icon={Pencil}
                label={t.common.rename}
                onClick={() => {
                  setCatName(c.name);
                  setCatModal({ mode: "rename", id: c.id, name: c.name });
                }}
              />
              <MenuItem
                icon={Trash2}
                label={t.common.delete}
                danger
                hint={hasChildren ? t.sidebar.subcategoriesMoveUp : undefined}
                onClick={async () => {
                  const res = await call("deleteCategory", { id: c.id });
                  if (res.ok) {
                    /* UX Round 15 (the owner's delete rule): the folder
                       delete carries UNDO + a close button + the 5s beat
                       — the same shape deleteEntry's toast speaks. */
                    if (res.undoToken) {
                      toast(
                        hasChildren
                          ? t.sidebar.deletedCategoryWithSubs(c.name)
                          : t.sidebar.deletedCategory(c.name),
                        {
                          duration: 5000,
                          closeButton: true,
                          action: {
                            label: t.undo.action,
                            onClick: () => {
                              void call("undoDelete", { undoToken: res.undoToken }).then((r) => {
                                if (r.ok) toast.success(t.trash.restored(c.name));
                              });
                            },
                          },
                        }
                      );
                    } else {
                      toast(
                        hasChildren
                          ? t.sidebar.deletedCategoryWithSubs(c.name)
                          : t.sidebar.deletedCategory(c.name)
                      );
                    }
                    if (filter.view === "category" && filter.categoryId === c.id) setFilter({ view: "all" });
                  }
                }}
              />
            </Menu>
          ) : null}
        </div>
        {!isCollapsed && nested ? node.children.map((ch) => renderCatNode(ch)) : null}
      </div>
    );
  };

  return (
    <aside
      aria-label={t.sidebar.navAria}
      className="clavis-sidebar-col clavis-col clavis-scroll flex flex-col"
      style={{
        /* U25 (S3): a passed width is the drag-resized size (the
           manager's handle owns it); absent renders the Round 13
           rebalanced default (column-sizes.ts, the one source of truth).
           flexShrink stays 0 — the sidebar never yields; the
           list is the flexible column. */
        width: width !== undefined ? `${width}px` : `${SIDEBAR_WIDTH_DEFAULT}px`,
        flexShrink: 0,
        padding: "var(--space-3)",
        gap: "var(--space-1)",
        overflowY: "auto",
        borderInlineEnd: "1px solid var(--border-default)"   /* logical (§120) */
      }}
    >
      <VaultSwitcher
        active={state.vault}
        vaults={state.vaults}
        onSwitch={async (id, name) => {
          await onSwitchVault?.(id, name);
        }}
        onCreate={async (name) => {
          /* v1.23.0 (the harness round's find #3): the create verb MUST
             thread down to the dialog — unwired, refuse visibly (the
             dialog stays open, no fake success), never silently no-op. */
          if (!onCreateVault) return false;
          return onCreateVault(name);
        }}
        onManage={() => onManageVaults?.()}
        readOnly={readOnly}
        dataDir={state.dataDir}
      />
      <div style={{ height: "var(--space-2)" }} />
      <NavRow icon={Inbox} label={t.sidebar.all} count={liveCount} active={filter.view === "all"} onClick={() => pick({ view: "all" })} />
      <NavRow icon={History} label={t.sidebar.recent} count={recentCount} active={filter.view === "recent"} onClick={() => pick({ view: "recent" })} />
      {/* Favorites = the entries' pinned flag, renamed and starred to match
          the mobile's Favorites tab (one concept, one star, both apps). */}
      <NavRow icon={Star} label={t.sidebar.favorites} count={pinnedCount} active={filter.view === "pinned"} onClick={() => pick({ view: "pinned" })} />
      <NavRow icon={Link2} label={t.sidebar.shared} count={sharedCount} active={filter.view === "shared"} onClick={() => pick({ view: "shared" })} />

      <div style={{ height: "var(--space-2)" }} />
      <SectionTitle
        onTitleClick={() => pick(filter.view === "all" ? { view: "all" } : { view: "all" })}
        titleAria={t.sidebar.showAllFolders}
        action={
          readOnly ? null : (
            <button
              type="button"
              className="clavis-btn clavis-btn-ghost clavis-btn-bare"
              onClick={() => {
                setCatName("");
                setCatModal({ mode: "add", parentId: null });
              }}
              aria-label={t.sidebar.addCategory}
              title={t.sidebar.addCategory}
              style={{ padding: "var(--space-1)" }}
            >
              <Ix icon={Plus} size="sm" />
            </button>
          )
        }
      >
        {t.sidebar.categories}
      </SectionTitle>
      {cappedFolders.map((n) => renderCatNode({ ...n, depth: 0 }, false))}

      {tags.length > 0 ? (
        <>
          <div style={{ height: "var(--space-2)" }} />
          <SectionTitle>{t.sidebar.tags}</SectionTitle>
          {tags.map((t) => {
            const active = filter.view === "tag" && filter.tag === t;
            return (
              <NavRow
                key={t}
                icon={Hash}
                label={t}
                count={tCounts.get(t.toLowerCase()) ?? 0}
                active={active}
                onClick={() => pick(active ? { view: "all" } : { view: "tag", tag: t })}
              />
            );
          })}
        </>
      ) : null}

      <div style={{ marginTop: "auto", paddingTop: "var(--space-3)", borderTop: "1px solid var(--border-default)", display: "flex", flexDirection: "column", gap: "var(--space-1)" }}>
        <NavRow
          icon={Trash2}
          label={t.sidebar.trash}
          count={trashCount}
          active={filter.view === "trash"}
          onClick={() => pick({ view: "trash" })}
        />
        <NavRow
          icon={Settings}
          label={t.sidebar.settings}
          active={filter.view === "settings"}
          onClick={() => pick({ view: "settings" })}
        />
        {/* U4 (UX Round 2, S2): the footer's "8 items · 6 groups" counts
            line is RETIRED — the owner called it redundant (the sidebar's
            own rows already count every section, and the vault switcher
            names the active vault). The whole status div is gone; the
            dictionary key went with it (en + fa, the M1 sweep precedent).
            The settings row directly above is now the column's last row. */}
      </div>

      <Modal
        open={catModal !== null}
        onClose={() => setCatModal(null)}
        title={
          catModal?.mode === "rename"
            ? t.sidebar.renameCategory
            : catModal?.mode === "add" && catModal.parentId
              ? t.sidebar.newSubcategoryTitle
              : t.sidebar.newCategoryTitle
        }
        width="min(440px, calc(100vw - var(--space-6)))"
        footer={
          <>
            <Btn variant="ghost" label={t.common.cancel} onClick={() => setCatModal(null)} disabled={busy} />
            <Btn
              variant="primary"
              label={catModal?.mode === "rename" ? t.common.rename : t.common.add}
              onClick={() => void submitCategory()}
              disabled={busy || catName.trim() === ""}
            />
          </>
        }
      >
        {catModal?.mode === "add" && catModal.parentId ? (
          <p className="t-muted" style={{ margin: "0 0 var(--space-2)", fontSize: "var(--text-sm)" }}>
            {t.sidebar.inside(catNameOf(catModal.parentId))}
          </p>
        ) : null}
        {/* UX Round 17 D5: the folder editor — the xl preview tile (the
            picker's trigger) beside the name field, the unified panel in
            flow; create AND rename both carry the pair. */}
        <FolderEditorBody
          name={catName}
          onNameChange={setCatName}
          nameAria={t.sidebar.categoryNameAria}
          namePlaceholder={catModal?.mode === "add" && catModal.parentId ? t.sidebar.subcategoryNamePlaceholder : t.sidebar.categoryNamePlaceholder}
          initialIcon={catIcon}
          initialIconName={catIconName}
          onIconChange={(icon, iconName) => {
            setCatIcon(icon);
            setCatIconName(iconName);
          }}
          onNameEnter={() => void submitCategory()}
          readOnly={readOnly}
        />
      </Modal>

    </aside>
  );
}
