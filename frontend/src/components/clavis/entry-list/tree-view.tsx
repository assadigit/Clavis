/**
 * CLAVIS — the manager's tree view (v1.18.0, DECISIONS §61): the list
 * column's browsing surface for the All and category views. Folders nest,
 * groups open to their members, items sit under their folder; every row
 * drags by its grip onto folders, non-document groups, or the root strip
 * (the pure rules live in tree.ts — this file renders and dispatches).
 *
 * Keyboard-first (the app's spine): the container keeps the flat list's
 * tabIndex model — Up/Down walk the visible rows (entries select, folders
 * take focus), Right/Left expand/collapse, Enter toggles a folder or
 * selects an entry. The session's expand state is React state only —
 * nothing is written to the vault; the tree starts fully expanded (the
 * sidebar's precedent).
 */
"use client";

import { Fragment, useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { toast } from "sonner";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import type { ClavisState } from "@/lib/clavis/types";
import type { CallFn } from "@/lib/clavis/client";
import type { ListFilter, Selection } from "../app-types";
import { buildTreeRows, resolveDrop, type DragDescriptor, type DropTarget, type SortMode } from "./tree";
import { useStrings } from "@/lib/clavis/i18n";
import { TreeRowView } from "./tree-row";
import type { RowRenameState } from "./entry-list-row";
import { Ix } from "../icons";
import { EmptyIllustration } from "../empty-illustrations";
import { GripVertical } from "lucide-react";

export interface TreeViewProps {
  state: ClavisState;
  call: CallFn;
  readOnly: boolean;
  filter: ListFilter;
  selection: Selection | null;
  onSelect: (sel: Selection) => void;
  copyEntry: (kind: "item" | "group", id: string) => Promise<boolean>;
  togglePin: (kind: "item" | "group", id: string, pinned: boolean) => void;
  onOpenEditor?: (sel: { kind: "item"; id: string }) => void;
  /** The header's sort picker choice (per device, never in the vault). */
  sortMode: SortMode;
  /** U3 (UX Round 2, S2): the collapsed-folder set, OWNED by the list
   *  header (EntryList) so the Collapse-all trigger can flatten/restore
   *  the whole tree — lifted from TreeView's session state, same lifetime
   *  (React state only, never the vault, never persisted). */
  collapsed: Set<string>;
  /** U3: the toggle the rows, the keyboard and the hover-expand speak —
   *  the same onToggle TreeView owned before the lift. */
  onToggle: (id: string) => void;
  /** UX Round 15: the row inline-rename state — the list owns it; each
   *  row renders the input when its own id matches. */
  rename?: RowRenameState | null;
}

/** Resting the pointer on a collapsed folder's drop target this long
 * expands it — nesting into closed folders without a detour. */
const HOVER_EXPAND_MS = 600;

/** §71 W3 — the GapStrip's hit band: 10 px (≥ the 8 px the report
 * asked for; the old --space-3 band measured 12 px but the inner line
 * read as 2 px, so the AIM felt thin), with the line thickening + the
 * brand color on hover. */
const GAP_BAND_PX = 10;

/** §71 W3 — the drop-settle: DragOverlay fades/scales into the row's
 * landing slot over 150 ms, killing the snap. */
const DROP_SETTLE_MS = 150;

/** §71 W3 — container autoscroll: the tree's own scroller. dnd-kit's
 * measured droppables never scroll ancestors, so a long drag dead-ends
 * at the viewport edge; the context scrolls it on proximity instead.
 * The band (px from the container's edge) and the step per frame. */
const AUTOSCROLL_BAND = 80;
const AUTOSCROLL_STEP = 12;

/** The "move to the top level" landing strip, rendered while a drag is
 *  active — the one affordance for lifting an entry out of every folder. */
function RootStrip({ overId }: { overId: string | null }) {
  const t = useStrings();
  const { setNodeRef, isOver } = useDroppable({ id: "drop:root", data: { target: { kind: "root" } } });
  return (
    <div
      ref={setNodeRef}
      data-droptarget={isOver || overId === "drop:root" ? "true" : undefined}
      className="glass-row"
      style={{
        marginTop: "var(--space-2)",
        padding: "var(--space-2) var(--space-3)",
        border: "1px solid var(--glass-border)",
        borderRadius: "var(--radius-row)",
        textAlign: "center",
      }}
    >
      <span className="t-muted" style={{ fontSize: "var(--text-sm)" }}>
        {t.tree.rootDrop}
      </span>
    </div>
  );
}

/** The insert-between landing line, rendered in the gap above a row while
 * a drag is active: dropping on it moves the dragged row to exactly that
 * sibling position — folders reorder among folders (moveCategory),
 * entries among their own kind (moveEntry, v1.21.0), member rows inside
 * their group (reorderGroupItems). The ranked list never had a position
 * to drop on; the gap is the feature. §71 W3: the hit band is a fixed
 * 10 px (≥ 8 — the "inaccurate" half of the report), the line inside it
 * THICKENS to 4 px and takes the brand color on hover (the affordance),
 * with a CSS transition so the affordance reads as a spring, not a flip. */
function GapStrip({ id, target, overId }: { id: string; target: DropTarget; overId: string | null }) {
  const { setNodeRef, isOver } = useDroppable({
    id,
    data: { target },
  });
  const hot = isOver || overId === id;
  return (
    <div
      ref={setNodeRef}
      data-dropline={hot ? "true" : undefined}
      aria-hidden
      style={{ height: `${GAP_BAND_PX}px`, display: "flex", alignItems: "center", flexShrink: 0 }}
    >
      <div
        style={{
          height: hot ? "var(--drop-line-hot)" : "var(--drop-line)",
          width: "100%",
          borderRadius: "var(--radius-chip)",
          background: hot ? "var(--brand-foreground)" : "var(--border-default)",
          opacity: hot ? 1 : 0.7,
          transition: "height var(--motion-toast) ease, background var(--motion-toast) ease, opacity var(--motion-toast) ease",
        }}
      />
    </div>
  );
}

export function TreeView({
  state,
  call,
  readOnly,
  filter,
  selection,
  onSelect,
  copyEntry,
  togglePin,
  sortMode,
  collapsed,
  onToggle,
  rename,
}: TreeViewProps) {
  const t = useStrings();
  const data = state.data;
  /* U3 (UX Round 2, S2): the collapsed-folder set lives UP in the list
     header (EntryList) — the Collapse-all trigger owns it now. Same
     contract as before: session-only, starts fully expanded, never in
     the vault, never persisted. */
  /* Live drag state (drop-target highlight + the root strip's life). */
  const [activeDrag, setActiveDrag] = useState<DragDescriptor | null>(null);
  const [overId, setOverId] = useState<string | null>(null);
  /* §71 W3 — the settle overlay: the active row's name + the 150 ms
     fade/scale that lands the chip into the slot. */
  const [overlayName, setOverlayName] = useState<string | null>(null);
  const [settling, setSettling] = useState(false);
  const rowRefs = useRef<(HTMLDivElement | null)[]>([]);
  const focusIdx = useRef(-1);
  /* Hover-to-expand: the folder under the pointer and its pending timer. */
  const hoverFolder = useRef<string | null>(null);
  const hoverTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const rows = useMemo(
    () =>
      buildTreeRows(
        data,
        filter.view === "category"
          ? { view: "category", categoryId: filter.categoryId }
          : { view: "all" },
        collapsed,
        sortMode
      ),
    [data, filter, collapsed, sortMode]
  );

  /* §71 W3 — container autoscroll: dnd-kit's measured droppables never
     scroll ancestors, so a long drag dead-ends at the viewport edge.
     The tree's own scroll container rides a ref; onDragOver arms a
     rAF loop while the pointer sits inside the edge band, one step
     (12 px) per frame — smooth, cancels the moment the drag ends or
     the pointer leaves the band. */
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const autoScrollDir = useRef(0);
  const autoScrollRaf = useRef<number | null>(null);
  const pointerY = useRef(0);
  const stopAutoScroll = useCallback(() => {
    autoScrollDir.current = 0;
    if (autoScrollRaf.current !== null) {
      cancelAnimationFrame(autoScrollRaf.current);
      autoScrollRaf.current = null;
    }
  }, []);
  const armAutoScroll = useCallback(
    (clientY: number) => {
      pointerY.current = clientY;
      const el = scrollRef.current;
      if (el === null) return;
      const rect = el.getBoundingClientRect();
      const fromTop = clientY - rect.top;
      const fromBottom = rect.bottom - clientY;
      let dir = 0;
      if (fromTop < AUTOSCROLL_BAND && fromTop < rect.height / 2) dir = -1;
      else if (fromBottom < AUTOSCROLL_BAND && fromBottom < rect.height / 2) dir = 1;
      if (dir !== 0 && el.scrollHeight - el.clientHeight < 1) dir = 0; // nothing to scroll
      if (dir === autoScrollDir.current) return;
      autoScrollDir.current = dir;
      if (dir === 0) {
        stopAutoScroll();
        return;
      }
      if (autoScrollRaf.current !== null) return; // already looping
      const step = () => {
        if (autoScrollDir.current === 0) {
          autoScrollRaf.current = null;
          return;
        }
        const scroller = scrollRef.current;
        if (scroller !== null) {
          scroller.scrollTop += autoScrollDir.current * AUTOSCROLL_STEP;
        }
        autoScrollRaf.current = requestAnimationFrame(step);
      };
      autoScrollRaf.current = requestAnimationFrame(step);
    },
    [stopAutoScroll]
  );
  useEffect(() => stopAutoScroll, [stopAutoScroll]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor)
  );

  /* U3 (UX Round 2, S2): the toggle is the header's now (EntryList
     passes it down); the rows, the keyboard handler and the
     hover-to-expand timer all speak this one — the internal
     useCallback wrapper is gone. */
  /* Hover-to-expand: resting on a closed folder's drop target for a beat
     opens it; moving on or dropping cancels the pending expand. */
  const scheduleExpand = useCallback(
    (folderId: string | null) => {
      if (hoverFolder.current === folderId) return;
      hoverFolder.current = folderId;
      if (hoverTimer.current !== null) {
        clearTimeout(hoverTimer.current);
        hoverTimer.current = null;
      }
      if (folderId !== null) {
        hoverTimer.current = setTimeout(() => {
          hoverTimer.current = null;
          onToggle(folderId);
        }, HOVER_EXPAND_MS);
      }
    },
    [onToggle]
  );

  useEffect(
    () => () => {
      if (hoverTimer.current !== null) clearTimeout(hoverTimer.current);
    },
    []
  );

  const clearDrag = () => {
    setActiveDrag(null);
    setOverId(null);
    scheduleExpand(null);
    stopAutoScroll();
  };

  function onDragStart(e: DragStartEvent) {
    setActiveDrag((e.active.data.current as { drag?: DragDescriptor } | undefined)?.drag ?? null);
    /* §71 W3: the active row's name rides the overlay settle. */
    const activeRow = rows.find((r) => r.key === String(e.active.id));
    setOverlayName(activeRow !== undefined ? activeRow.name : null);
    setSettling(false);
  }

  function onDragEnd(e: DragEndEvent) {
    const drag = (e.active.data.current as { drag?: DragDescriptor } | undefined)?.drag;
    const target = (e.over?.data.current as { target?: DropTarget } | undefined)?.target;
    /* §71 W3 — the drop-settle: 150 ms of overlay fade+scale into the
       landing slot before the drag state tears down, killing the snap.
       The settle is visual only; the dispatch below is immediate. */
    setSettling(true);
    window.setTimeout(() => {
      clearDrag();
      setSettling(false);
    }, DROP_SETTLE_MS);
    if (!drag || !target || readOnly) return;
    const action = resolveDrop(data, drag, target);
    if (action.toast === "") return; // silent self-drop
    if (action.op === "move") {
      void call(action.verb, action.payload).then((res) => {
        if (res.ok) toast.success(action.toast);
      });
    } else {
      toast(action.toast);
    }
  }

  /* Keyboard: Up/Down walk visible rows (entries select, folders take
     focus — the flat list's traversal, folders included). Right/Left
     expand/collapse the expandable row under the cursor (folders and
     member-bearing groups); Enter toggles a folder or selects an entry. */
  const currentRow = () => {
    const idx = selection
      ? rows.findIndex(
          (r) => r.rowKind !== "folder" && r.id === selection.id && r.kind === selection.kind
        )
      : -1;
    const cur = idx >= 0 ? idx : focusIdx.current;
    return rows[cur] ?? null;
  };

  function move(dir: 1 | -1) {
    if (rows.length === 0) return;
    const idx = selection
      ? rows.findIndex(
          (r) => r.rowKind !== "folder" && r.id === selection.id && r.kind === selection.kind
        )
      : -1;
    const cur = idx >= 0 ? idx : focusIdx.current;
    const next = cur === -1 ? 0 : (cur + dir + rows.length) % rows.length;
    focusIdx.current = next;
    const row = rows[next];
    if (!row) return;
    rowRefs.current[next]?.focus();
    if (row.rowKind !== "folder") onSelect({ kind: row.kind, id: row.id });
  }

  function onKeyDown(e: ReactKeyboardEvent<HTMLDivElement>) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      move(1);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      move(-1);
    } else if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      const row = currentRow();
      if (row && row.expandable) {
        const wants = e.key === "ArrowRight" ? !row.expanded : row.expanded;
        if (wants) {
          e.preventDefault();
          onToggle(row.id);
        }
      }
    } else if (e.key === "Enter") {
      const row = currentRow();
      if (row) {
        e.preventDefault();
        if (row.rowKind === "folder") onToggle(row.id);
        else onSelect({ kind: row.kind, id: row.id });
      }
    }
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragStart={onDragStart}
      onDragOver={(e) => {
        const id = e.over ? String(e.over.id) : null;
        setOverId(id);
        /* §71 W3 — container autoscroll: the pointer's proximity to the
           tree scroller's edges arms the rAF loop; leaving the band (or
           ending the drag) stops it. */
        armAutoScroll(e.activatorEvent instanceof PointerEvent ? e.activatorEvent.clientY : pointerY.current);
        /* Hover-to-expand: over a collapsed folder's row → arm the timer. */
        let folderId: string | null = null;
        if (id !== null && id.startsWith("drop:folder:")) {
          const fid = id.slice("drop:folder:".length);
          if (collapsed.has(fid)) folderId = fid;
        }
        scheduleExpand(folderId);
      }}
      onDragEnd={onDragEnd}
      onDragCancel={() => {
        clearDrag();
        setSettling(false);
      }}
    >
      <div
        ref={(el) => {
          scrollRef.current = el;
        }}
        role="tree"
        aria-label={t.tree.entriesAria}
        tabIndex={0}
        className="clavis-scroll clavis-focusable clavis-divided flex flex-col"
        style={{ overflowY: "auto", flex: 1, minHeight: 0, paddingBottom: "var(--space-1)" }}
        onKeyDown={onKeyDown}
      >
        {rows.map((row, i) => {
          /* D2 (the design-system program's spacing round): the 12px
                (--space-3) GROUP SEPARATION — a row STARTS a section when it
                is a folder, a top-level group header, or the first row
                after a group's member run (the row above is a member);
                the separation rides that row's block start, logical for
                RTL. Rows inside a section stay flush with their 1px
                hairlines (restrained separators, the pack's own rule);
                the very first row never carries it. */
          const prev = rows[i - 1];
          const sectionStart =
            i > 0 &&
            (row.rowKind === "folder" ||
              (row.rowKind === "group" && row.memberOf === null) ||
              /* the member run ABOVE this row ended (prev is a member, this
                 row is not one of its siblings) — a member row itself never
                 carries the separation: its section began at its group's
                 header, and members stay flush under it. */
              (prev.rowKind !== "folder" && prev.memberOf !== null && row.memberOf === null));
          return (
            <Fragment key={row.key}>
            {/* Folder drags show the insert-between line above every folder
                row — the gap IS the reorder target (moveCategory). */}
            {activeDrag !== null && activeDrag.kind === "folder" && !readOnly && row.rowKind === "folder" ? (
              <GapStrip
                id={`gap:${row.key}`}
                target={{ kind: "position", parentId: row.parentId, beforeId: row.id }}
                overId={overId}
              />
            ) : null}
            {/* v1.21.0: entry drags show the line above every entry row of
                the dragged kind's segments (moveEntry), and item drags
                show it above member rows too (reorderGroupItems). */}
            {activeDrag !== null && !readOnly && row.rowKind !== "folder" ? (
              <>
                {activeDrag.kind === row.rowKind && row.memberOf === null ? (
                  <GapStrip
                    id={`gap:${row.key}`}
                    target={{ kind: "position", parentId: row.parentId, beforeId: row.id }}
                    overId={overId}
                  />
                ) : null}
                {activeDrag.kind === "item" && row.memberOf !== null && row.rowKind === "item" ? (
                  <GapStrip
                    id={`gap:${row.key}`}
                    target={{ kind: "member-position", groupId: row.memberOf, beforeId: row.id }}
                    overId={overId}
                  />
                ) : null}
              </>
            ) : null}
            <TreeRowView
              row={row}
              index={i}
              readOnly={readOnly}
              selected={
                selection !== null && row.rowKind !== "folder" && selection.kind === row.kind && selection.id === row.id
              }
              onToggle={onToggle}
              onSelect={onSelect}
              copyEntry={copyEntry}
              togglePin={togglePin}
              registerRef={(el) => {
                rowRefs.current[i] = el;
              }}
              activeDrag={activeDrag}
              overId={overId}
              sectionStart={sectionStart}
              rename={rename?.domId === `clavis-list-row-${i}` ? rename : undefined}
            />
          </Fragment>
          );
        })}
        {rows.length === 0 ? (
          /* The 2026-12-26 artist commission (IL-05): an open folder with
             nothing inside gains the waiting-folder illustration above
             the existing hint line — a NEW art seat on both platforms
             (the brief), the words and the tree layout untouched. */
          <div className="flex flex-col items-center" style={{ gap: "var(--space-2)", padding: "var(--space-4) var(--space-3)", textAlign: "center" }}>
            <EmptyIllustration name="folder" />
            <span className="t-muted" style={{ fontSize: "var(--text-sm)" }}>
              {t.tree.nothingYet}
            </span>
          </div>
        ) : null}
        {activeDrag !== null && !readOnly ? <RootStrip overId={overId} /> : null}
      </div>
      {/* §71 W3 — the drop-settle: during the drag the overlay rides the
          pointer as the dragged row's name chip; on drop it fades + scales
          into the landing slot over 150 ms (the snap killed), then the
          drag state tears down and the row re-renders in place.
          S8 (the visual pass): the chip's surface/text rode two tokens
          that do not exist (--color-surface / --text-primary, the
          pre-Bitwarden names the rename never reached), so its
          background silently fell back to transparent and the rows
          behind bled through the "chip" (the light-theme VLM find).
          Both now ride the real flat tokens: an OPAQUE --glass-bg chip
          like every menu/modal — same recipe in Light and Dark. */}
      <DragOverlay dropAnimation={null}>
        {activeDrag !== null && overlayName !== null ? (
          <div
            data-dragoverlay="true"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "var(--space-2)",
              padding: "var(--space-2) var(--space-3)",
              borderRadius: "var(--radius-row)",
              background: "var(--glass-bg)",
              border: "1px solid var(--color-accent-text)",
              boxShadow: "var(--overlay-shadow)",
              fontSize: "var(--text-sm)",
              fontWeight: "var(--weight-medium)",
              color: "var(--text)",
              opacity: settling ? 0 : 1,
              transform: settling ? "scale(0.92)" : "scale(1)",
              transition: `opacity ${DROP_SETTLE_MS}ms ease, transform ${DROP_SETTLE_MS}ms ease`,
            }}
          >
            <Ix icon={GripVertical} size="sm" style={{ color: "var(--text-muted)" }} />
            <span className="truncate" dir="auto">
              {overlayName}
            </span>
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}
