/**
 * CLAVIS — manager window (SPEC §3.4, §5.3): custom title bar + the
 * three-column body (sidebar / list / detail), or the settings panel.
 * "Windowed" mode mimics the desktop's floating 1000×680 window.
 */
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Key, Maximize2, Minimize2, Minus, Plus, Lock, X } from "lucide-react";
import { platform } from "@/desktop/platform";
import type { Creating, ListFilter, Selection } from "./app-types";
import { ColumnResizer } from "./column-resizer";
import {
  DETAIL_WIDTH_MIN,
  LIST_WIDTH_DEFAULT,
  LIST_WIDTH_MAX,
  LIST_WIDTH_MIN,
  SIDEBAR_WIDTH_DEFAULT,
  SIDEBAR_WIDTH_MAX,
  SIDEBAR_WIDTH_MIN,
  normalizeListWidth,
  normalizeSidebarWidth,
} from "./column-sizes";
import { EntryList } from "./entry-list";
import { pinRefused } from "./entry-list/tree";
import { GroupEditor } from "./group-editor";
import { DocumentFullEditor } from "./group-editor/document-full-editor";
import { EmptyIllustration } from "./empty-illustrations";
import { Ix, ShortcutKeycaps } from "./icons";
import { ItemEditor } from "./item-editor";
import { LoginEditor } from "./editors/login-editor";
import type { InlineEditGuard } from "./editors/inline-guard";
import { ManageItemsModal } from "./manage-items-modal";
import { VaultManageModal, toastVaultCreated, toastVaultRefused, toastVaultRemoved, toastVaultRenamed } from "./vault-manage-modal";
import { toastVaultSwitched } from "./vault-switcher";
import { SettingsView } from "./settings-view";
import { UpdateProgressModal } from "./settings/update-progress-modal";
import { SharedHome } from "./shared-duplicates";
import { Sidebar, type CatModal } from "./sidebar";
import { TrashView } from "./trash-view";
import { Btn, Modal, useMaximized } from "./ui-bits";
import { liveGroups, liveItems } from "./derive";
import type { CallFn } from "@/lib/clavis/client";
import { currentStrings, useStrings } from "@/lib/clavis/i18n";
import { isDocumentGroup } from "@/lib/clavis/types";
import type { ClavisState } from "@/lib/clavis/types";

export interface ManagerProps {
  state: ClavisState;
  call: CallFn;
  readOnly: boolean;
  filter: ListFilter;
  setFilter: React.Dispatch<React.SetStateAction<ListFilter>>;
  query: string;
  setQuery: React.Dispatch<React.SetStateAction<string>>;
  selection: Selection | null;
  setSelection: React.Dispatch<React.SetStateAction<Selection | null>>;
  creating: Creating | null;
  setCreating: React.Dispatch<React.SetStateAction<Creating | null>>;
  onHide: () => void;
  deleteEntry: (kind: "item" | "group", id: string) => void;
}

export function Manager(props: ManagerProps) {
  const { state, call, readOnly, filter, setFilter, query, setQuery, selection, setSelection, creating, setCreating, onHide, deleteEntry } = props;
  const t = useStrings();
  /* Real window: the maximize state is mirrored for the button glyph.
     F-027 (UI-audit round 1 Phase 10): the shared hook replaces this
     component's own resize listener. */
  const maximized = useMaximized();
  /* The Manage items modal lives HERE (not inside the group editor) so it
     survives the editor remounts that every membership change triggers
     (the editor's key includes the group's updatedAt). */
  const [managingGroupId, setManagingGroupId] = useState<string | null>(null);
  /* v1.23.0 (the vault round): the Manage vaults modal — manager-owned,
   *  beside managingGroupId, for the same remount-survival reason. */
  const [managingVaults, setManagingVaults] = useState(false);
  /* UX Round 14 (A6): the category modal's state — lifted from the sidebar
   *  so the New menu's "New folder" create can route to the same modal. */
  const [catModal, setCatModal] = useState<CatModal | null>(null);
  /* The §53 dirty-guard-before-switch: a pending switch waits here while
   *  an open editor/create form (whose draft would be silently discarded)
   *  asks the user to confirm. */
  const [pendingVaultSwitch, setPendingVaultSwitch] = useState<{ id: string; name: string } | null>(null);
  /* v1.12.0 (DECISIONS §53): the full-modal item editor — owned HERE, like
   *  managingGroupId, so a save inside it (which re-keys the inline editor
   *  behind) never closes the modal mid-edit. */
  const [fullEditId, setFullEditId] = useState<string | null>(null);
  /* U23 (UX Round 3 S1, DECISIONS §149): the inline dirty-leave guard —
   *  the audit's §2 find: this component re-keys the inline editor on
   *  every selection change (key={id-updatedAt}), so a dirty draft
   *  silently vanished on any list click, row-expand or New-item click.
   *  The editors publish their edit-draft state through inlineGuardRef
   *  (fresh per render, nulled on unmount); requestLeave asks before any
   *  switch that would discard — Save / Discard / Stay, the §53
   *  dirty-guard family's inline member. Only the EDIT-mode inline
   *  editors register; a create form keeps today's deliberate flow. */
  const inlineGuardRef = useRef<InlineEditGuard | null>(null);
  /* The pending switch lives in a REF + a boolean flag, never in state
   *  itself: React treats a function passed to a state setter as an
   * UPDATER and would call it mid-render (the first draft's bug — the
   * switch fired immediately and the ask appeared after). The ref carries
   * the closure; the flag opens the modal. */
  const pendingLeaveRef = useRef<(() => void) | null>(null);
  const [leaveAsk, setLeaveAsk] = useState(false);
  /* U25 (UX Round 3 S3): the manager's fluid columns. The widths live HERE
   * (the layout's owner), seeded from the per-device settings fields and
   * driven live by the two ColumnResizer handles (the drag re-renders both
   * columns per pointer move — no virtualization to fight). Persisted
   * through the ManagerBounds-precedent seam: additive settings fields,
   * debounced (a held arrow key or a drag's commit beats once, 400ms after
   * the last change), normalized + clamped by column-sizes.ts. */
  const [sidebarWidth, setSidebarWidth] = useState(() => normalizeSidebarWidth(state.data.settings.sidebarWidth));
  const [listWidth, setListWidth] = useState(() => normalizeListWidth(state.data.settings.listWidth));
  /* UX Round 15 (565656.png): the live window width — the resizer maxes
     clamp DYNAMICALLY so no drag can push the detail column below its
     280px floor (jsdom reports 1024; 0 = unknown → the static clamps). */
  const [winWidth, setWinWidth] = useState(() => (typeof window === "undefined" ? 0 : window.innerWidth));
  useEffect(() => {
    const onResize = () => setWinWidth(window.innerWidth);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);
  const dynSidebarMax = winWidth > 0 ? Math.max(SIDEBAR_WIDTH_MIN, Math.min(SIDEBAR_WIDTH_MAX, winWidth - LIST_WIDTH_MIN - DETAIL_WIDTH_MIN)) : SIDEBAR_WIDTH_MAX;
  const dynListMax = winWidth > 0 ? Math.max(LIST_WIDTH_MIN, Math.min(LIST_WIDTH_MAX, winWidth - Math.min(sidebarWidth, dynSidebarMax) - DETAIL_WIDTH_MIN)) : LIST_WIDTH_MAX;
  /* Stored widths re-clamp at render (a shrunken window degrades the
     columns gracefully, never into a broken detail). */
  const effSidebarWidth = Math.min(sidebarWidth, dynSidebarMax);
  const effListWidth = Math.min(listWidth, dynListMax);
  /* The LATEST widths, ref-shaped: the debounce must fire with the values
   * at FIRE time, not the closure at SCHEDULE time (a keyboard step right
   * after a drag would otherwise persist the pre-step numbers — the
   * latest-ref idiom the inline guard uses). */
  const widthsRef = useRef({ sidebarWidth, listWidth });
  widthsRef.current = { sidebarWidth, listWidth };
  /* The debounce timer for the persistence beat (drag release, key steps,
   * clamp jumps — the LAST value within the window wins). */
  const widthsPersistRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const persistWidths = useCallback(() => {
    if (widthsPersistRef.current) clearTimeout(widthsPersistRef.current);
    widthsPersistRef.current = setTimeout(() => {
      widthsPersistRef.current = null;
      void call("updateSettings", { patch: { ...widthsRef.current } });
    }, 400);
  }, [call]);
  /* Double-click on either handle: BOTH columns return to today's
   * defaults. The persistence patch sends explicit 0s — the omitempty
   * default, so the keys DROP from the vault and a reset vault reads
   * exactly like a never-touched one (the shortcutOpens stored-form
   * discipline). */
  const resetColumnWidths = useCallback(() => {
    if (widthsPersistRef.current) {
      clearTimeout(widthsPersistRef.current);
      widthsPersistRef.current = null;
    }
    setSidebarWidth(SIDEBAR_WIDTH_DEFAULT);
    setListWidth(LIST_WIDTH_DEFAULT);
    void call("updateSettings", { patch: { sidebarWidth: 0, listWidth: 0 } });
  }, [call]);
  /* Re-seed when the STORED widths change (a vault switch swaps the
   * settings object). The values this component itself persists come
   * back identical, so the effect is a no-op after every drag; a live
   * drag is untouched (its writes reach the settings only after
   * release). */
  useEffect(() => {
    setSidebarWidth(normalizeSidebarWidth(state.data.settings.sidebarWidth));
    setListWidth(normalizeListWidth(state.data.settings.listWidth));
  }, [state.data.settings.sidebarWidth, state.data.settings.listWidth]);
  const requestLeave = useCallback((apply: () => void) => {
    const guard = inlineGuardRef.current;
    if (guard && guard.dirty) {
      pendingLeaveRef.current = apply;
      setLeaveAsk(true);
    } else apply();
  }, []);
  const stayLeave = useCallback(() => {
    pendingLeaveRef.current = null;
    setLeaveAsk(false);
  }, []);
  const discardLeave = useCallback(() => {
    const apply = pendingLeaveRef.current;
    pendingLeaveRef.current = null;
    setLeaveAsk(false);
    apply?.();
  }, []);
  const saveLeave = useCallback(async () => {
    const guard = inlineGuardRef.current;
    const apply = pendingLeaveRef.current;
    pendingLeaveRef.current = null;
    setLeaveAsk(false);
    if (!guard) {
      apply?.();
      return;
    }
    const landed = await guard.save();
    if (landed) apply?.();
    /* false = the shared-item modal opened (the user finishes the chain),
     *  the name was empty, or the call failed — STAY: the draft is intact
     *  and the next click asks again. */
  }, []);
  const closeFullEditor = useCallback(() => setFullEditId(null), []);
  /* v1.13.0 (DECISIONS §55): one open-handler for every full-editor launch
   *  point outside the modal itself — entry-list rows (manager list column)
   *  and group member rows. Selects the entry first so the inline editor
   *  behind the modal matches and the §5.6 shared-split context
   *  (groupContextId, wired by the member rows) keeps flowing; clears any
   *  create form; then opens the modal. */
  const openFullEditor = useCallback((sel: Selection) => {
    setSelection(sel);
    setCreating(null);
    if (sel.kind === "item") setFullEditId(sel.id);
  }, []);
  /* v1.14.0 (DECISIONS §56): the whole-document group's full-modal editor —
   *  owned HERE for the same reason as the two above: setGroupDocument
   *  bumps the group's updatedAt, which re-keys the group editor (and the
   *  document panel inside it); a panel-owned modal would be torn down by
   *  its own save. The carried inline draft is captured at open time. */
  const [docEdit, setDocEdit] = useState<{ groupId: string; initialText: string | null } | null>(null);
  const openDocumentEditor = useCallback(
    (groupId: string, initialText: string | null) => setDocEdit({ groupId, initialText }),
    []
  );
  const closeDocEditor = useCallback(() => setDocEdit(null), []);

  /* v1.23.0 (the vault round): the switch choreography's frontend half.
   *  The §53 guard first: a full editor, a document editor or a create
   *  form holds a draft a switch would silently discard — ask. U23 (UX
   *  Round 3 S1): a dirty INLINE edit draft joins the guarded set (the
   *  same silent-discard hole — the ref read is always fresh, so the
   *  callback needs no extra dep). */
  const editingSession = creating !== null || fullEditId !== null || docEdit !== null;
  const requestVaultSwitch = useCallback(
    async (id: string, name: string) => {
      if (editingSession || inlineGuardRef.current?.dirty) setPendingVaultSwitch({ id, name });
      else await doVaultSwitch(id, name);
    },
    [creating, fullEditId, docEdit, editingSession],
  );
  const doVaultSwitch = useCallback(
    async (id: string, name: string) => {
      setPendingVaultSwitch(null);
      /* Close the open editor sessions (the guard already confirmed). */
      setCreating(null);
      setFullEditId(null);
      setDocEdit(null);
      setSelection(null);
      /* v1.23.0: rides the call() seam (the one path the real app's
         Dispatch passthrough, the tests' mock call and the dev harness's
         fake verbs all share — the harness round's find #2: the client.ts
         wrappers used mismatched action names, so the verbs silently
         no-opped in the harness and fell through to the service
         dispatcher in the real app). */
      const res = await call("switchVault", { id });
      if (res.ok) toastVaultSwitched(name);
      else if (res.error) toastVaultRefused(res.error);
    },
    [call],
  );
  const doVaultCreate = useCallback(
    async (name: string): Promise<boolean> => {
      const res = await call("createVault", { name });
      if (res.ok) {
        toastVaultCreated(name);
        setSelection(null);
        setCreating(null);
        setFullEditId(null);
        setDocEdit(null);
        return true;
      }
      if (res.error) toastVaultRefused(res.error);
      return false;
    },
    [call],
  );
  const doVaultRename = useCallback(
    async (id: string, name: string) => {
      const res = await call("renameVault", { id, name });
      if (res.ok) toastVaultRenamed();
      else if (res.error) toastVaultRefused(res.error);
    },
    [call],
  );
  const doVaultRemove = useCallback(
    async (id: string) => {
      const res = await call("removeVault", { id });
      if (res.ok) toastVaultRemoved();
      else if (res.error) toastVaultRefused(res.error);
    },
    [call],
  );

  const data = state.data;
  const liveCount = liveItems(data).length + liveGroups(data).length;
  const selItem = selection?.kind === "item" ? data.items.find((i) => i.id === selection.id && !i.deletedAt) : undefined;
  const selGroup = selection?.kind === "group" ? data.groups.find((g) => g.id === selection.id && !g.deletedAt) : undefined;
  const managingGroup = managingGroupId ? data.groups.find((g) => g.id === managingGroupId && !g.deletedAt) : undefined;
  const fullEditItem = fullEditId ? data.items.find((i) => i.id === fullEditId && !i.deletedAt) : undefined;
  const docEditGroup = docEdit ? data.groups.find((g) => g.id === docEdit.groupId && !g.deletedAt && isDocumentGroup(g)) : undefined;
  const activeSelection: Selection | null =
    selItem || selGroup ? (selection as Selection) : null;

  /* UX Round 14 (A6): the New menu's fourth create — "folder" routes to
   *  the SAME category modal the sidebar's flows use (the state is lifted
   *  here so the list column can reach it). A category view pre-seeds the
   *  parent: the in-context subfolder create. */
  function startCreating(kind: "item" | "group" | "login" | "folder") {
    if (kind === "folder") {
      requestLeave(() => {
        setSelection(null);
        setCatModal({ mode: "add", parentId: filter.view === "category" ? filter.categoryId : null });
      });
      return;
    }
    /* U23: a dirty inline edit draft asks before the create form replaces
       it (the same silent-discard hole as a list click). */
    requestLeave(() => {
      setSelection(null);
      setCreating({ kind });
    });
  }

  /* v1.12.0: Duplicate or "Only for this group" inside the full editor —
     the modal follows the new copy; a group jump just moves the selection
     behind it. */
  const followFullEdit = useCallback((sel: Selection) => {
    setSelection(sel);
    if (sel.kind === "item") setFullEditId(sel.id);
  }, []);

  /* Instant copy from a list row: the backend writes the clipboard (value
     for items, KEY=value block for groups) and applies the privacy formats
     for secret payloads. Returns true only when the write succeeded. */
  const copyEntry = useCallback(
    async (kind: "item" | "group", id: string): Promise<boolean> => {
      const res = await call("copy", { kind, id });
      if (res.ok && res.copied) {
        const name =
          kind === "item"
            ? data.items.find((i) => i.id === id)?.name
            : data.groups.find((g) => g.id === id)?.name;
        /* F-012 (UI-audit round 1 Phase 7): one voice — messages.ts, now
           retired into the dictionary's copy.* section. Item copies are one
           value (lineCount means nothing); groups report their block size.
           HOTFIX U59 (2026-12-22, DECISIONS §160): the confirmation's own
           duration — 1600ms, the app's copied-feedback rhythm (the popup's
           copied-state beat + the row buttons' 1400ms ✓ beat) — so "Copied
           Clavis." stops hanging at the manager's 4000ms default. */
        const m = currentStrings();
        toast.success(
          kind === "group" && res.lineCount != null && name
            ? m.copy.copiedEntryLines(name, res.lineCount)
            : m.copy.copiedEntry(name ?? "entry"),
          { duration: 1600 }
        );
        return true;
      }
      if (res.ok) {
        toast.error(currentStrings().copy.failed);
      }
      return false;
    },
    [call, data.items, data.groups]
  );

  /* Pin/unpin straight from the row (SPEC §5.1: pinned entries show
     first). UX Round 17 D4: the cap — a sixth pin at one level is refused
     HERE, at the toggle seat (never at load: a vault holding more keeps
     every pin), with the house sentence; unpinning never refuses. */
  const togglePin = useCallback(
    (kind: "item" | "group", id: string, pinned: boolean) => {
      if (pinned && pinRefused(state.data, { kind, id })) {
        toast.error(currentStrings().listRow.pinCapToast);
        return;
      }
      const action = kind === "item" ? "updateItem" : "updateGroup";
      void call(action, { id, patch: { pinned } });
    },
    [call, state.data]
  );

  /* UX Round 15 (the tree's folder rows join the context menu): the
     category delete seam the sidebar's own flow speaks, lifted here so
     the row menu rides the same verb + toast + open-view reset — the
     owner's delete rule shape: UNDO + close button + the 5s beat. */
  const deleteFolder = useCallback(
    async (id: string) => {
      const data = state.data;
      const name = data.categories.find((c) => c.id === id)?.name ?? "";
      const hasChildren = data.categories.some((c) => c.parentId != null && c.parentId === id);
      const res = await call("deleteCategory", { id });
      if (res.ok) {
        if (res.undoToken) {
          toast(hasChildren ? t.sidebar.deletedCategoryWithSubs(name) : t.sidebar.deletedCategory(name), {
            duration: 5000,
            closeButton: true,
            action: {
              label: t.undo.action,
              onClick: () => {
                void call("undoDelete", { undoToken: res.undoToken }).then((r) => {
                  if (r.ok) toast.success(t.trash.restored(name));
                });
              },
            },
          });
        } else {
          toast(hasChildren ? t.sidebar.deletedCategoryWithSubs(name) : t.sidebar.deletedCategory(name));
        }
        if (filter.view === "category" && filter.categoryId === id) setFilter({ view: "all" });
      }
    },
    [call, state.data.categories, t, filter, setFilter]
  );

  /* The mobile drawer was removed in UI-audit round 1 Phase 9 (F-021): the
     manager window cannot be resized below 800 DIP, so a <768px layout was
     unreachable in practice (only a high-DPI scaling edge case could show
     it) and had never been tested. */

  function detailContent() {
    if (filter.view === "trash") {
      return <TrashView state={state} call={call} readOnly={readOnly} />;
    }
    if (creating) {
      if (creating.kind === "login") {
        /* The owner's round-7 mode: New → Add Login (the login-shaped create
           form — name/folder/credentials box/websites/notes). It rides the
           same detail column, the same onDone selection flow. */
        return (
          <LoginEditor
            key="create-login"
            state={state}
            call={call}
            readOnly={readOnly}
            prefillName={creating.prefillName}
            onDone={(sel) => {
              setSelection(sel);
              setCreating(null);
            }}
            onCancel={() => setCreating(null)}
          />
        );
      }
      if (creating.kind === "item") {
        return (
          <ItemEditor
            key={`create-item-${creating.forGroupId ?? "root"}-${creating.prefillName ?? ""}`}
            mode="create"
            /* v1.30.1 (§130): the create form's full-screen presentation.
               Flipping the variant on the SAME instance (the key is
               unchanged) keeps the draft — what the owner typed inline is
               what the full editor opens with. */
            variant={creating.fullscreen ? "modal" : "inline"}
            state={state}
            call={call}
            readOnly={readOnly}
            prefillName={creating.prefillName}
            forGroupId={creating.forGroupId}
            onDone={(sel) => {
              setSelection(sel);
              setCreating(null);
            }}
            onSelectEntry={(sel) => setSelection(sel)}
            deleteEntry={deleteEntry}
            onCancelCreate={() => setCreating(null)}
            onOpenFullEditor={() =>
              setCreating((c) => (c && c.kind === "item" ? { ...c, fullscreen: true } : c))
            }
            onClose={
              creating.fullscreen
                ? () => setCreating((c) => (c && c.kind === "item" ? { ...c, fullscreen: false } : c))
                : undefined
            }
          />
        );
      }
      return (
        <GroupEditor
          key="create-group"
          mode="create"
          state={state}
          call={call}
          readOnly={readOnly}
          onDone={(sel) => {
            setSelection(sel);
            setCreating(null);
          }}
          onSelectEntry={(sel) => setSelection(sel)}
          deleteEntry={deleteEntry}
          onCancelCreate={() => setCreating(null)}
        />
      );
    }
    if (selItem && selection) {
      return (
        <ItemEditor
          key={`item-${selItem.id}-${selItem.updatedAt}`}
          mode="edit"
          state={state}
          call={call}
          readOnly={readOnly}
          item={selItem}
          groupContextId={selection.groupContextId}
          leaveGuardRef={inlineGuardRef}
          onOpenFullEditor={() => setFullEditId(selItem.id)}
          onDone={(sel) => setSelection(sel)}
          onSelectEntry={(sel) => requestLeave(() => setSelection(sel))}
          deleteEntry={deleteEntry}
          onCancelCreate={() => setCreating(null)}
        />
      );
    }
    if (selGroup && selection) {
      return (
        <GroupEditor
          key={`group-${selGroup.id}-${selGroup.updatedAt}`}
          mode="edit"
          state={state}
          call={call}
          readOnly={readOnly}
          group={selGroup}
          leaveGuardRef={inlineGuardRef}
          onDone={(sel) => setSelection(sel)}
          onSelectEntry={(sel) => requestLeave(() => setSelection(sel))}
          deleteEntry={deleteEntry}
          onManageItems={() => setManagingGroupId(selGroup.id)}
          onOpenFullEditor={openFullEditor}
          onOpenDocumentEditor={openDocumentEditor}
          onCancelCreate={() => setCreating(null)}
        />
      );
    }
    /* The Shared view's home (v1.8.0 §48): when nothing is selected, the
       detail column becomes the shared-credentials overview — explainer
       plus the backend-driven duplicate detection with one-click merges. */
    if (filter.view === "shared" && !activeSelection) {
      return <SharedHome state={state} call={call} readOnly={readOnly} />;
    }
    /* Empty store: orient a brand-new user instead of repeating the
       list column's call-to-action (which confused first-time users). */
    if (liveCount === 0) {
      return (
        <div className="flex flex-1 flex-col items-center justify-center" style={{ gap: "var(--space-3)", padding: "var(--space-5)", textAlign: "center" }}>
          <Ix icon={Key} size="lg" style={{ color: "var(--brand-foreground)" }} />
          <p style={{ margin: 0, fontSize: "var(--text-md)", fontWeight: "var(--weight-semibold)" }}>{t.welcome.title}</p>
          <p className="t-muted" style={{ margin: 0, fontSize: "var(--text-sm)", maxWidth: "calc(var(--space-6) * 15)", lineHeight: "var(--leading-relaxed)" }}>
            {t.welcome.detailLead}{" "}
            <ShortcutKeycaps shortcut={data.settings.shortcut} />{" "}
            {t.welcome.detailTail}
          </p>
        </div>
      );
    }
    return (
      <div className="flex flex-1 flex-col items-center justify-center" style={{ gap: "var(--space-3)", padding: "var(--space-5)", textAlign: "center" }}>
        {/* The 2026-12-26 artwork round (§181): the small Key glyph
            above "Nothing selected" becomes the artist's glass/acrylic
            no-selection hero (empty-nothing-selected, the pack's own
            150-180 px suggestion, taken at the top). The evening
            tune-down (§183) walks it back ~18% to 148 px. The heading,
            helper text and the two buttons below are untouched. */}
        <EmptyIllustration name="nothing-selected" px={148} />
        <p style={{ margin: 0, fontSize: "var(--text-md)", fontWeight: "var(--weight-semibold)" }}>{t.nothing.selected}</p>
        <p className="t-muted" style={{ margin: 0, fontSize: "var(--text-sm)", maxWidth: "calc(var(--space-6) * 15)" }}>
          {t.nothing.selectedBody}
        </p>
        {/* F-010 (UI-audit round 1 Phase 6): one row, one center line —
            alignItems centers the two variants so their glyphs sit level. */}
        <div className="flex flex-wrap justify-center" style={{ gap: "var(--space-2)", marginTop: "var(--space-2)", alignItems: "center" }}>
          <Btn variant="primary" icon={Plus} label={t.editorFields.newItem} onClick={() => startCreating("item")} disabled={readOnly} />
          <Btn variant="glass" icon={Key} label={t.groupEditor.newGroup} onClick={() => startCreating("group")} disabled={readOnly} />
        </div>
      </div>
    );
  }

  return (
    <div
      className="clavis-app-shell"
      style={{
        /* The desk frame already insets the window by the shadow pad; sizing
           to 100dvh here made the manager 2×pad taller than the visible frame,
           clipping the bottom of every view (Settings looked cut off). */
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <div
        className="flex flex-col"
        style={{
          display: "flex",
          flexDirection: "column",
          width: "100%",
          height: "100%",
        }}
      >
        {/* v1.16.0: clavis-titlebar makes this row the frameless window's
            drag region (Wails --wails-draggable contract — see globals.css);
            the three clavis-titlebar-btn buttons opt out so their clicks
            can never become drags. */}
        <header
          className="clavis-titlebar flex select-none items-center justify-between"
          style={{ height: "calc(var(--space-5) * 2)", padding: "0 var(--space-2)", borderBottom: "1px solid var(--border-default)", background: "var(--surface-list)", flexShrink: 0 }}
        >
          <div className="flex items-center" style={{ gap: "var(--space-2)", minWidth: 0 }}>
            <Ix icon={Key} size="md" style={{ color: "var(--brand-foreground)", flexShrink: 0 }} />
            {/* inline-block as a guard: the drag runtime bounds-checks
                against clientWidth, which is 0 for inline elements. A flex
                child is blockified anyway, but this keeps the title
                draggable even if the row stops being flex one day. */}
            <span style={{ fontSize: "var(--text-md)", fontWeight: "var(--weight-semibold)", display: "inline-block" }}>{t.shell.appName}</span>
            {/* v1.23.0: the manager title bar carries the active vault's
                name — Clavis — <vault>; the name span is dir=auto (§66). */}
            <span aria-hidden style={{ color: "var(--text-muted)" }}>—</span>
            <span dir="auto" className="truncate" style={{ fontSize: "var(--text-md)", fontWeight: "var(--weight-medium)", display: "inline-block", minWidth: 0 }} data-testid="titlebar-vault-name">
              {state.vault.name}
            </span>
          </div>
          <div className="flex items-center">
            <button
              type="button"
              className="clavis-titlebar-btn"
              onClick={() => platform.minimiseManager()}
              aria-label={t.shell.minimizeAria}
              title={t.shell.minimize}
            >
              <Ix icon={Minus} size="sm" />
            </button>
            <button
              type="button"
              className="clavis-titlebar-btn"
              onClick={() => platform.toggleMaximiseManager()}
              aria-label={maximized ? t.shell.restoreAria : t.shell.maximize}
              title={maximized ? t.shell.restore : t.shell.maximize}
            >
              <Ix icon={maximized ? Minimize2 : Maximize2} size="sm" />
            </button>
            <button
              type="button"
              className="clavis-titlebar-btn"
              data-close="true"
              onClick={onHide}
              aria-label={t.shell.closeAria}
              title={t.shell.close}
            >
              <Ix icon={X} size="sm" />
            </button>
          </div>
        </header>

        {readOnly ? (
          <div
            className="flex flex-wrap items-center"
            role="alert"
            /* D3: the standing read-only warning adopts the contract's
               warning-subtle surface (the quiet amber wash, gated since
               D1); icon + label carry the meaning, never color alone. */
            style={{ gap: "var(--space-2)", padding: "var(--space-2) var(--space-4)", borderBottom: "1px solid var(--border-default)", background: "var(--status-warning-subtle-bg)", flexShrink: 0 }}
          >
            <Ix icon={Lock} size="sm" style={{ color: "var(--status-warning-fg)" }} />
            <span className="t-warning" style={{ fontSize: "var(--text-sm)", fontWeight: "var(--weight-medium)" }}>
              {t.shell.readOnly}
            </span>
            <span style={{ fontSize: "var(--text-sm)" }}>{state.readOnlyReason}</span>
            <span className="t-muted" style={{ fontSize: "var(--text-xs)" }}>
              {t.shell.readOnlyNote}
            </span>
          </div>
        ) : null}

        {/* U25 (S3): the row is the app's MAIN landmark — the three columns
            are the manager's primary content, and the zero-layout drag
            handles between them must live inside a landmark too (the axe
            region rule caught them naked between the aside landmarks —
            fixed at the markup cause, the S1 banner lesson). */}
        <div role="main" className="flex min-h-0 flex-1" style={{ gap: 0, padding: 0 }}>
          <Sidebar
            state={state}
            call={call}
            readOnly={readOnly}
            filter={filter}
            setFilter={setFilter}
            catModal={catModal}
            setCatModal={setCatModal}
            onSwitchVault={requestVaultSwitch}
            onCreateVault={doVaultCreate}
            onManageVaults={() => setManagingVaults(true)}
            width={effSidebarWidth}
          />
          {/* U25 (S3): the sidebar|list boundary — the drag handle owns the
              sidebar's width (it also rides beside the Settings view, where
              there is no list: the boundary belongs to the sidebar). */}
          <ColumnResizer
            ariaLabel={t.shell.resizeSidebarAria}
            hint={t.shell.resizeHint}
            width={effSidebarWidth}
            min={SIDEBAR_WIDTH_MIN}
            max={dynSidebarMax}
            onLive={setSidebarWidth}
            onCommit={persistWidths}
            onReset={resetColumnWidths}
          />
          {filter.view === "settings" ? (
            <SettingsView state={state} call={call} readOnly={readOnly} />
          ) : (
            <>
              <EntryList
                state={state}
                query={query}
                setQuery={setQuery}
                filter={filter}
                selection={activeSelection}
                onSelect={(sel) => {
                  /* U23: a dirty inline edit draft asks before the switch
                     (Save / Discard / Stay) — the silent discard dies. */
                  requestLeave(() => {
                    setSelection(sel);
                    setCreating(null);
                  });
                }}
                onCreate={startCreating}
                onOpenSettings={() => setFilter({ view: "settings" })}
                readOnly={readOnly}
                copyEntry={copyEntry}
                togglePin={togglePin}
                onOpenEditor={(sel) => requestLeave(() => openFullEditor(sel))}
                call={call}
                width={effListWidth}
                deleteFolder={deleteFolder}
                deleteEntry={deleteEntry}
              />
              {/* U25 (S3): the list|detail boundary — this handle owns the
                  ENTRY LIST's width. */}
              <ColumnResizer
                ariaLabel={t.shell.resizeListAria}
                hint={t.shell.resizeHint}
                width={effListWidth}
                min={LIST_WIDTH_MIN}
                max={dynListMax}
                onLive={setListWidth}
                onCommit={persistWidths}
                onReset={resetColumnWidths}
              />
              <aside
                aria-label={t.shell.detailsAria}
                className="clavis-detail-col clavis-col flex flex-col"
                style={{ flex: 1, minWidth: "var(--col-detail-min)", overflow: "hidden", background: "var(--surface-detail)" }}
              >
                {detailContent()}
              </aside>
            </>
          )}
        </div>
      </div>

      {/* UX Round 2 S4 (U13): the app-level update progress modal — listens
          to the clavis:update-progress seam for the whole Manager (the
          Settings card keeps its inline status; failures land here). */}
      <UpdateProgressModal />

      {managingVaults ? (
        <VaultManageModal
          open
          vaults={state.vaults}
          active={state.vault}
          dataDir={state.dataDir}
          onSwitch={requestVaultSwitch}
          onCreate={doVaultCreate}
          onRename={doVaultRename}
          onRemove={doVaultRemove}
          onClose={() => setManagingVaults(false)}
          readOnly={readOnly}
        />
      ) : null}

      {/* The §53 dirty-guard confirm before a vault switch. */}
      <Modal
        open={pendingVaultSwitch !== null}
        onClose={() => setPendingVaultSwitch(null)}
        title={t.editorDirty.title}
        width="min(440px, calc(100vw - var(--space-6)))"
        footer={
          <>
            <Btn variant="ghost" label={t.editorDirty.keepEditing} onClick={() => setPendingVaultSwitch(null)} />
            <Btn
              variant="danger"
              label={t.editorDirty.discard}
              onClick={() => {
                if (pendingVaultSwitch) void doVaultSwitch(pendingVaultSwitch.id, pendingVaultSwitch.name);
              }}
            />
          </>
        }
      >
        <p className="t-muted" style={{ margin: 0, fontSize: "var(--text-sm)", lineHeight: "var(--leading-relaxed)" }}>
          {t.editorDirty.body(currentStrings().vault.label)}
        </p>
      </Modal>

      {/* U23 (UX Round 3 S1): the inline dirty-leave guard — Save runs the
          editor's own save() and completes the pending switch only when it
          landed; Discard drops the draft and switches; Stay (and Esc, and
          the scrim) keeps the editor exactly as it was. The §53 family's
          inline member (DECISIONS §149). */}
      <Modal
        open={leaveAsk}
        onClose={stayLeave}
        title={t.saveConfirm.leaveTitle}
        width="min(440px, calc(100vw - var(--space-6)))"
        footer={
          <>
            <Btn variant="ghost" label={t.editorDirty.keepEditing} onClick={stayLeave} />
            <Btn variant="danger" label={t.editorDirty.discard} onClick={discardLeave} />
            <Btn variant="primary" label={t.common.save} onClick={() => void saveLeave()} />
          </>
        }
      >
        <p className="t-muted" style={{ margin: 0, fontSize: "var(--text-sm)", lineHeight: "var(--leading-relaxed)" }}>
          {t.saveConfirm.leaveBody(inlineGuardRef.current?.name ?? "")}
        </p>
      </Modal>

      {managingGroup ? (
        <ManageItemsModal
          key={`manage-${managingGroup.id}`}
          group={managingGroup}
          state={state}
          call={call}
          readOnly={readOnly}
          onClose={() => setManagingGroupId(null)}
          onCreateItemHere={(gid) => {
            setManagingGroupId(null);
            setCreating({ kind: "item", forGroupId: gid });
          }}
        />
      ) : null}

      {/* v1.12.0 (DECISIONS §53): the full-modal item editor. Re-keyed on
          updatedAt like the inline editor (fresh draft after every save);
          the open state (fullEditId) survives that remount, and a deleted
          item unmounts it naturally. */}
      {fullEditItem ? (
        <ItemEditor
          key={`full-item-${fullEditItem.id}-${fullEditItem.updatedAt}`}
          mode="edit"
          variant="modal"
          state={state}
          call={call}
          readOnly={readOnly}
          item={fullEditItem}
          groupContextId={selection?.kind === "item" && selection.id === fullEditItem.id ? selection.groupContextId : undefined}
          onDone={followFullEdit}
          onSelectEntry={followFullEdit}
          deleteEntry={deleteEntry}
          onClose={closeFullEditor}
          onCancelCreate={() => setCreating(null)}
        />
      ) : null}

      {/* v1.14.0 (DECISIONS §56): the document group's full-modal editor.
          Keyed by id only — deliberately WITHOUT updatedAt: a save bumps the
          group behind this modal, and the session (draft, dirty state) must
          survive that re-render; the modal closes itself after saving. */}
      {docEdit && docEditGroup ? (
        <DocumentFullEditor
          key={`doc-full-${docEditGroup.id}`}
          group={docEditGroup}
          call={call}
          readOnly={readOnly}
          initialText={docEdit.initialText}
          onClose={closeDocEditor}
        />
      ) : null}
    </div>
  );
}
