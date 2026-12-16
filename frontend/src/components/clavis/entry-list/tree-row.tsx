/**
 * CLAVIS — one row of the manager's tree (v1.18.0, DECISIONS §61):
 * folder rows (expand/collapse + subtree count) and entry rows (items,
 * groups, and a group's member items) reusing EntryListRow's markup
 * through the tree hooks (role/level/expanded + leading cluster + indent).
 * Every row is draggable through its grip handle and folder/non-document
 * group rows are droppables — the Manage-items modal's dnd-kit pattern
 * (PointerSensor + KeyboardSensor on a grip, never on the whole row, so
 * drag never fights click-to-select).
 */
"use client";

import type { CSSProperties, ReactNode } from "react";
import { useDraggable, useDroppable } from "@dnd-kit/core";
import { CSS } from "@dnd-kit/utilities";
import { ChevronDown, ChevronRight, GripVertical } from "lucide-react";
import { EntryTypeIcon, Ix } from "../icons";
import { EntryListRow } from "./entry-list-row";
import { useStrings } from "@/lib/clavis/i18n";
import { acceptsDrop, type DragDescriptor, type DropTarget, type TreeRow as TreeRowData } from "./tree";

/** Width reserved for the disclosure chevron so every tree row aligns
 *  (the sidebar's CHEVRON_SLOT, mirrored). */
const CHEVRON_SLOT = "calc(var(--text-md) + 2 * var(--space-1))";

export interface TreeRowViewProps {
  row: TreeRowData;
  index: number;
  readOnly: boolean;
  selected: boolean;
  onToggle: (id: string) => void;
  onSelect: (sel: { kind: "item" | "group"; id: string }) => void;
  copyEntry: (kind: "item" | "group", id: string) => Promise<boolean>;
  togglePin: (kind: "item" | "group", id: string, pinned: boolean) => void;
  onOpenEditor?: (sel: { kind: "item"; id: string }) => void;
  registerRef: (el: HTMLDivElement | null) => void;
  /** Live drag state for the drop-target highlight. */
  activeDrag: DragDescriptor | null;
  overId: string | null;
}

/** The drag descriptor a row carries (its entry id, not its position). */
function dragOf(row: TreeRowData): DragDescriptor {
  return row.rowKind === "folder" ? { kind: "folder", id: row.id } : { kind: row.rowKind, id: row.id };
}

/** The drop target a row accepts, when it is one (folders and non-document
 *  groups; items never accept drops; document groups hold one file). */
function targetOf(row: TreeRowData): DropTarget | null {
  if (row.rowKind === "folder") return { kind: "folder", id: row.id };
  if (row.rowKind === "group" && !row.isDocument) return { kind: "group", id: row.id };
  return null;
}

/** The grip handle carrying the drag listeners (the modal's pattern). The
 *  listeners/attributes bags arrive as dnd-kit's own draggable handle
 *  slice — typed by useDraggable's return, no local re-declaration. */
function Grip({
  name,
  disabled,
  handle,
}: {
  name: string;
  disabled: boolean;
  handle: Pick<ReturnType<typeof useDraggable>, "attributes" | "listeners">;
}) {
  const t = useStrings();
  if (disabled) return null;
  return (
    <button
      type="button"
      {...handle.attributes}
      {...handle.listeners}
      aria-label={t.tree.dragGrip(name)}
      title={t.tree.dragToMove}
      className="clavis-focusable"
      style={{
        display: "inline-flex",
        /* Faint on purpose: the grip is an affordance, not content — it
           must whisper until the pointer finds it (the "too dark" ask). */
        color: "var(--text-faint)",
        background: "transparent",
        border: "none",
        cursor: "grab",
        padding: "var(--space-1)",
        flexShrink: 0,
      }}
    >
      <Ix icon={GripVertical} size="sm" />
    </button>
  );
}

export function TreeRowView(props: TreeRowViewProps) {
  const { row, index, readOnly, selected, onToggle, registerRef, activeDrag, overId } = props;
  const t = useStrings();
  const dragDesc = dragOf(row);
  const target = targetOf(row);
  const dropKey = `drop:${row.key}`;

  const drag = useDraggable({ id: row.key, data: { drag: dragDesc }, disabled: readOnly });
  const drop = useDroppable({
    id: dropKey,
    data: { target: target ?? { kind: "root" } },
    disabled: target === null,
  });

  const highlight =
    activeDrag !== null &&
    overId === dropKey &&
    target !== null &&
    acceptsDrop(activeDrag, target);

  const mergedRef = (el: HTMLDivElement | null) => {
    drag.setNodeRef(el);
    drop.setNodeRef(el);
    registerRef(el);
  };

  const chevron: ReactNode = row.expandable ? (
    <button
      type="button"
      className="clavis-btn clavis-btn-ghost clavis-focusable"
      aria-expanded={row.expanded}
      aria-label={row.expanded ? t.tree.collapse(row.name) : t.tree.expand(row.name)}
      title={row.expanded ? t.tree.collapse(row.name) : t.tree.expand(row.name)}
      onClick={(e) => {
        e.stopPropagation();
        onToggle(row.id);
      }}
      style={{ padding: "var(--space-1)", width: CHEVRON_SLOT, flexShrink: 0, display: "inline-flex", justifyContent: "center" }}
    >
      <Ix icon={row.expanded ? ChevronDown : ChevronRight} size="sm" style={{ color: "var(--text-muted)" }} />
    </button>
  ) : (
    <span aria-hidden style={{ width: CHEVRON_SLOT, flexShrink: 0 }} />
  );

  const grip = <Grip name={row.name} disabled={readOnly} handle={drag} />;

  if (row.rowKind === "folder") {
    const style: CSSProperties = {
      gap: "var(--space-3)",
      padding: "var(--space-2) var(--space-3)",
      paddingInlineStart: `calc(var(--space-3) + ${row.depth} * var(--space-2))`,   /* logical (§120) */
      /* §129 R5: folder rows ride the tree's taller --tree-row-min-h with
         the 4px inner gap, matching the entry rows beside them. */
      minHeight: "var(--tree-row-min-h)",
      borderRadius: 0,
      transform: CSS.Transform.toString(drag.transform),
      opacity: drag.isDragging ? 0.85 : undefined,
    };
    return (
      <div
        ref={mergedRef}
        id={`clavis-list-row-${index}`}
        role="treeitem"
        aria-level={row.depth + 1}
        aria-expanded={row.expanded}
        aria-current={selected ? "true" : undefined}
        tabIndex={-1}
        data-droptarget={highlight ? "true" : undefined}
        data-dragging={drag.isDragging ? "true" : undefined}
        className="glass-row clavis-focusable flex cursor-pointer items-center"
        style={style}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => onToggle(row.id)}
      >
        {chevron}
        <EntryTypeIcon kind="category" isSecret={false} size="sm" style={{ color: "var(--text-muted)" }} />
        <span className="flex min-w-0 flex-1 flex-col" style={{ gap: "var(--space-1)", minWidth: 0 }}>
          <span className="truncate" dir="auto" style={{ fontSize: "var(--text-sm)", fontWeight: "var(--weight-medium)" }}>
            {row.name}
          </span>
          <span className="truncate t-muted" style={{ fontSize: "var(--text-xs)" }}>
            {t.tree.folderCount(row.count)}
          </span>
        </span>
        {grip}
      </div>
    );
  }

  /* Item and group rows (a group's member items included) reuse the flat
     row's markup through the tree hooks — one row component everywhere. */
  return (
    <EntryListRow
      row={row}
      index={index}
      selected={selected}
      readOnly={readOnly}
      registerRef={mergedRef}
      onSelect={props.onSelect}
      copyEntry={props.copyEntry}
      togglePin={props.togglePin}
      onOpenEditor={
        row.rowKind === "item" && props.onOpenEditor
          ? () => props.onOpenEditor?.({ kind: "item", id: row.id })
          : undefined
      }
      tree={{
        level: row.depth + 1,
        expanded: row.expandable ? row.expanded : undefined,
        leading: (
          <>
            {chevron}
            {grip}
          </>
        ),
        indent: row.depth,
        dragging: drag.isDragging,
        droptarget: highlight,
        transform: CSS.Transform.toString(drag.transform),
      }}
    />
  );
}
