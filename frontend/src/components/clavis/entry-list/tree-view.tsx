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
}

/** Resting the pointer on a collapsed folder's drop target this long
 * expands it — nesting into closed folders without a detour. */
const HOVER_EXPAND_MS = 600;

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
 *  a drag is active: dropping on it moves the dragged row to exactly that
 *  sibling position — folders reorder among folders (moveCategory),
 *  entries among their own kind (moveEntry, v1.21.0), member rows inside
 *  their group (reorderGroupItems). The ranked list never had a position
 *  to drop on; the gap is the feature. */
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
      style={{ height: "var(--space-3)", display: "flex", alignItems: "center", flexShrink: 0 }}
    >
      <div
        style={{
          height: "var(--drop-line)",
          width: "100%",
          borderRadius: "var(--radius-chip)",
          background: hot ? "var(--color-accent-text)" : "var(--glass-border)",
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
  onOpenEditor,
  sortMode,
}: TreeViewProps) {
  const t = useStrings();
  const data = state.data;
  /* Collapsed folder/group ids — session-only, starts fully expanded. */
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  /* Live drag state (drop-target highlight + the root strip's life). */
  const [activeDrag, setActiveDrag] = useState<DragDescriptor | null>(null);
  const [overId, setOverId] = useState<string | null>(null);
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

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor)
  );

  const onToggle = useCallback((id: string) => {
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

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
  };

  function onDragStart(e: DragStartEvent) {
    setActiveDrag((e.active.data.current as { drag?: DragDescriptor } | undefined)?.drag ?? null);
  }

  function onDragEnd(e: DragEndEvent) {
    const drag = (e.active.data.current as { drag?: DragDescriptor } | undefined)?.drag;
    const target = (e.over?.data.current as { target?: DropTarget } | undefined)?.target;
    clearDrag();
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
        /* Hover-to-expand: over a collapsed folder's row → arm the timer. */
        let folderId: string | null = null;
        if (id !== null && id.startsWith("drop:folder:")) {
          const fid = id.slice("drop:folder:".length);
          if (collapsed.has(fid)) folderId = fid;
        }
        scheduleExpand(folderId);
      }}
      onDragEnd={onDragEnd}
      onDragCancel={clearDrag}
    >
      <div
        role="tree"
        aria-label={t.tree.entriesAria}
        tabIndex={0}
        className="clavis-scroll clavis-focusable clavis-divided flex flex-col"
        style={{ overflowY: "auto", flex: 1, minHeight: 0, paddingBottom: "var(--space-1)" }}
        onKeyDown={onKeyDown}
      >
        {rows.map((row, i) => (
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
              onOpenEditor={onOpenEditor}
              registerRef={(el) => {
                rowRefs.current[i] = el;
              }}
              activeDrag={activeDrag}
              overId={overId}
            />
          </Fragment>
        ))}
        {rows.length === 0 ? (
          <div className="flex items-center" style={{ gap: "var(--space-2)", padding: "var(--space-3)" }}>
            <span className="t-muted" style={{ fontSize: "var(--text-sm)" }}>
              {t.tree.nothingYet}
            </span>
          </div>
        ) : null}
        {activeDrag !== null && !readOnly ? <RootStrip overId={overId} /> : null}
      </div>
    </DndContext>
  );
}
