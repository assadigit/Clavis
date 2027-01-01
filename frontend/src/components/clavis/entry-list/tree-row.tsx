/**
 * CLAVIS — one row of the manager's tree (v1.18.0, DECISIONS §61):
 * folder rows (expand/collapse + subtree count) and entry rows (items,
 * groups, and a group's member items) reusing EntryListRow's markup
 * through the tree hooks (role/level/expanded + leading cluster + indent).
 * Every row is draggable through its grip handle and folder/non-document
 * group rows are droppables — the Manage-items modal's dnd-kit pattern
 * (PointerSensor + KeyboardSensor on a grip, never on the whole row, so
 * drag never fights click-to-select).
 *
 * S5 (2026-12-17, MASTER-SPEC "Manager hierarchy and item rows"): the
 * folder row's count moved INLINE beside the heading ("Prompts · 2
 * entries" — one line, the heading-to-count gap closed; the row drops its
 * second subtext line so folders read as the group headers entries hang
 * under), and the grip joins the hover/focus-only RARE actions
 * (clavis-row-rare, entry-list-row.tsx's Favorite the other): hidden at
 * idle with its space reserved, revealed on row hover/focus/selection —
 * listeners, droppables and ARIA byte-equivalent (drag/drop untouched).
 */
"use client";

import type { CSSProperties, ReactNode } from "react";
import { useDraggable, useDroppable } from "@dnd-kit/core";
import { CSS } from "@dnd-kit/utilities";
import { ChevronDown, ChevronRight, GripVertical } from "lucide-react";
import { EntryGlyph, Ix } from "../icons";
import { EntryListRow, RowRenameInput, type RowRenameState } from "./entry-list-row";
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
  /** D2 (the design-system program's spacing round): this row STARTS a
   *  section (a folder, a top-level group header, or the first row after
   *  a group's member run) — the row above is a member or this is a
   *  header, so the 12px group separation rides this row's block start
   *  (--space-3 through the tree hooks, never a raw margin). */
  sectionStart?: boolean;
  onToggle: (id: string) => void;
  onSelect: (sel: { kind: "item" | "group"; id: string }) => void;
  copyEntry: (kind: "item" | "group", id: string) => Promise<boolean>;
  togglePin: (kind: "item" | "group", id: string, pinned: boolean) => void;
  onOpenEditor?: (sel: { kind: "item"; id: string }) => void;
  registerRef: (el: HTMLDivElement | null) => void;
  /** Live drag state for the drop-target highlight. */
  activeDrag: DragDescriptor | null;
  overId: string | null;
  /** UX Round 15: the row inline-rename state (the list owns it; this row
   *  renders the input when its own id matches — folders and entries
   *  alike). */
  rename?: RowRenameState;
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
  overlaySlot,
}: {
  name: string;
  disabled: boolean;
  handle: Pick<ReturnType<typeof useDraggable>, "attributes" | "listeners">;
  /** U7 (UX Round 2, S2): on leaf rows the grip slides LEFT over the
   *  reserved-but-empty chevron slot (negative inline-start margin) —
   *  the leading cluster's width cost halves while the reveal paints
   *  exactly where it always did (the slot's whitespace is the canvas).
   *  Expandable rows keep today's in-flow layout. The dnd-kit listeners
   *  and attributes ride the button either way. */
  overlaySlot?: boolean;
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
      /* S5: clavis-row-rare — the grip is the row's Move affordance, a
         rare action: transparent (space reserved) until the row engages,
         revealed by globals.css on hover/focus-within/selection and by
         the grip's own keyboard focus. The dnd-kit listeners ride the
         button exactly as before (drag/drop untouched). */
      className="clavis-focusable clavis-row-rare"
      style={{
        display: "inline-flex",
        /* S8 (the visual pass): the grip's glyph rides --text-muted, not
           --text-faint — the S5 faint value measured 2.24:1 (light) /
           2.83:1 (dark) over the selection tint, below WCAG 1.4.11's 3:1
           for a visible component glyph, in BOTH themes. The grip is
           invisible at idle (the rare-action opacity-0 rule carries the
           "whisper"), so its revealed state is the ONLY state a user
           sees — and revealed must read. Muted = 4.68:1 / 4.78:1 on a
           selected row, the same treatment the Favorite star beside it
           already had. */
        color: "var(--text-muted)",
        background: "transparent",
        border: "none",
        cursor: "grab",
        padding: "var(--space-1)",
        flexShrink: 0,
        /* U7: the leaf overlay — negative inline-start margin pulls the
           grip over the empty chevron slot (logical, mirrors in RTL);
           constant margin = zero layout shift by construction. The value
           is -1 × CHEVRON_SLOT, spelled flat (no nested calc). */
        ...(overlaySlot ? { marginInlineStart: "calc((var(--text-md) + 2 * var(--space-1)) * -1)" } : {}),
      }}
    >
      <Ix icon={GripVertical} size="sm" />
    </button>
  );
}

export function TreeRowView(props: TreeRowViewProps) {
  const { row, index, readOnly, selected, onToggle, registerRef, activeDrag, overId, rename } = props;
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
      className="clavis-btn clavis-btn-ghost clavis-focusable clavis-btn-bare"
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

  const grip = (
    <Grip
      name={row.name}
      disabled={readOnly}
      handle={drag}
      /* U7: leaves (items + document groups) overlay the empty chevron
         slot; folders and member-bearing groups keep the in-flow grip. */
      overlaySlot={!row.expandable}
    />
  );

  if (row.rowKind === "folder") {
    const style: CSSProperties = {
      gap: "var(--space-3)",
      /* D2 (the spacing round): the tree rows' vertical padding halves
         (space-2 → space-1) — the breathing room now comes from the
         DETERMINISTIC height floors below (the content stack must sit
         under the floor so rows render the token height in long AND
         short lists — the squeeze quirk dies). Horizontal padding
         stays space-3 (the 12px inline rhythm, unchanged). */
      padding: "var(--space-1) var(--space-3)",
      /* U7 (UX Round 2, S2): the indent step halves (space-2 → space-1 per
         level) with a floor at depth 3 — the name buys back width at every
         depth without flattening the nesting cue. Logical (§120). */
      paddingInlineStart: `calc(var(--space-3) + ${Math.min(row.depth, 3)} * var(--space-1))`,   /* logical (§120) */
      /* D2: folder rows ride the HEADER floor (--tree-header-min-h, the
         pack's ~42px group-header target) — the folder reads as the
         section header its entries hang under, a touch tighter than the
         46px entry rows (§129 R5's taller-tree intent, now two-tier). */
      minHeight: "var(--tree-header-min-h)",
      ...(props.sectionStart ? { marginBlockStart: "var(--space-3)" } : {}),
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
        /* UX Round 15 (the owner's ask): the folder rows join the
           delegated context menu — the row's identity rides the same
           data-clavis-* contract the entry rows speak (kind "folder"),
           so Rename edits the row in place and Remove rides the category
           delete seam. */
        data-clavis-kind="folder"
        data-clavis-id={row.id}
        data-droptarget={highlight ? "true" : undefined}
        data-dragging={drag.isDragging ? "true" : undefined}
        className="glass-row clavis-focusable flex cursor-pointer items-center"
        style={style}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => onToggle(row.id)}
      >
        {chevron}
        {/* UX Round 17 D5: a folder with a picked mark (the Category icon
            pair — an emoji, a lucide/brand/Iran name) renders it here, the
            same bare chain every entry tile rides; every other folder keeps
            the fixed Folder glyph, byte-identical. */}
        <EntryGlyph kind="category" isSecret={false} icon={row.icon} iconName={row.iconName} size="sm" style={{ color: "var(--text-muted)" }} />
        {/* UX Round 15 (the owner's ask): the folder row's OWN inline
            rename — the input swaps the name line in place (the same
            gesture the entry rows speak). Below: the S5 count INLINE
            beside the heading ("Prompts · 2 entries" — MASTER-SPEC
            "close to folder heading, reduce the gap"), one line: the
            folder reads as the group header its entries hang under,
            distinct from the two-line entry rows. The middot is
            punctuation only (the string lint's symbol exemption — the
            count words themselves stay the dictionary's tree.folderCount,
            byte-identical for the popup's reuse) and aria-hidden so
            screen readers read name then count. */}
        {rename ? (
          <RowRenameInput rename={rename} ariaLabel={t.common.rename} />
        ) : (
        <span className="flex min-w-0 flex-1 items-baseline" style={{ gap: "var(--space-2)", minWidth: 0 }}>
          <span className="min-w-0 truncate" dir="auto" style={{ fontSize: "var(--text-sm)", fontWeight: "var(--weight-medium)" }}>
            {row.name}
          </span>
          <span
            className="t-muted"
            dir="auto"
            style={{ fontSize: "var(--text-xs)", flexShrink: 0, whiteSpace: "nowrap" }}
          >
            <span aria-hidden>·</span> {t.tree.folderCount(row.count)}
          </span>
        </span>
        )}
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
      rename={rename?.domId === `clavis-list-row-${index}` ? rename : undefined}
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
        /* D2: the 12px section separation rides this row's block start
           (folders, group headers, the row after a member run). */
        sectionStart: props.sectionStart,
      }}
    />
  );
}
