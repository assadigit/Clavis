/**
 * CLAVIS — the manager's resizable column divider (UX Round 3 S3, U25).
 *
 * One shared handle, mounted twice by the manager: between the sidebar
 * and the entry list (it owns the SIDEBAR's width), and between the
 * entry list and the detail column (it owns the LIST's width). Each
 * instance carries its own clamp pair (column-sizes.ts).
 *
 * The hit strip: ~6px (the --col-resize-hit token) with NEGATIVE inline
 * margins, so it costs zero layout — it overlays the two column borders
 * it straddles, and the border stays the visual divider (§120 logical
 * properties: the strip mirrors in RTL automatically). The affordance —
 * a quiet chip with a centered GripVertical — reveals on hover/focus
 * (globals.css .clavis-col-resizer), and the §129 native tooltip
 * pattern ("Drag to resize · double-click to reset") carries the slow
 * path.
 *
 * The drag rides POINTER events (mouse + touch + pen) with pointer
 * capture, so it survives the pointer leaving the strip. The live delta
 * is computed in LOGICAL space (positive = toward inline-end), which
 * auto-inverts in RTL: dragging toward the sidebar's far edge always
 * GROWS it, in either direction. The width re-layouts live through
 * onLive (the manager's state — both columns re-render per move);
 * onCommit fires on release for the debounced persistence beat.
 *
 * The keyboard owns the same handle (the a11y gate's arrow traversal):
 * ←/→ step ±8px — PHYSICAL directions, like every split pane (in RTL
 * the physical meaning stays; the logical mapping flips) — and
 * Home/End jump to the clamp's min/max. Double-click resets BOTH
 * widths to the defaults (the manager's onReset — one gesture, both
 * columns; the tooltip says so).
 */
"use client";

import { useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { GripVertical } from "lucide-react";
import { Ix } from "./icons";
import { COLUMN_KEY_STEP } from "./column-sizes";

export function ColumnResizer({
  ariaLabel,
  hint,
  width,
  min,
  max,
  onLive,
  onCommit,
  onReset,
}: {
  /** The accessible name — which column this handle resizes. */
  ariaLabel: string;
  /** The §129 native tooltip (shared by both handles). */
  hint: string;
  /** The current width (aria-valuenow + the drag's origin). */
  width: number;
  min: number;
  max: number;
  /** The live width while dragging / on a key step (the manager's state). */
  onLive: (next: number) => void;
  /** The persistence beat — drag release, a key step, or a clamp jump. */
  onCommit: () => void;
  /** Double-click — resets BOTH columns to their defaults. */
  onReset: () => void;
}) {
  /* The drag's origin: pointer x + the width at grab time. A ref, never
     state — the moves flow through onLive into the MANAGER's state, so
     this component re-renders per move with the fresh width prop. */
  const origin = useRef({ x: 0, width });
  const [dragging, setDragging] = useState(false);

  const clamp = (v: number) => Math.max(min, Math.min(max, v));
  /* The app's own RTL read (the settings tabs' convention,
     settings-view.tsx) — resolved per event so a live locale switch
     cannot strand a drag on the wrong axis. */
  const isRTL = () => typeof document !== "undefined" && document.documentElement.dir === "rtl";

  function onPointerDown(e: PointerEvent<HTMLDivElement>) {
    /* Touch: the strip must resize, never scroll the page —
       touch-action: none in the CSS owns it; the capture owns the
       pointer. Only the primary button starts a drag. The capture
       calls are optional-chained: jsdom (the unit suite) ships no
       pointer-capture API — the drag math is pinned there without it. */
    if (e.pointerType === "mouse" && e.button !== 0) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    origin.current = { x: e.clientX, width };
    setDragging(true);
    /* The drag must not smear text selection across the columns (the
       captured pointer still moves over them) — the VS Code pane rule. */
    if (typeof document !== "undefined") document.body.style.userSelect = "none";
  }

  function onPointerMove(e: PointerEvent<HTMLDivElement>) {
    if (!dragging) return;
    /* LOGICAL delta: positive = toward inline-end. In RTL that is the
       physical LEFT, so the factor flips — the sidebar/list still grow
       when dragged toward their far edge, whichever way the window
       reads. */
    const delta = (e.clientX - origin.current.x) * (isRTL() ? -1 : 1);
    onLive(clamp(origin.current.width + delta));
  }

  function endDrag(e: PointerEvent<HTMLDivElement>) {
    if (!dragging) return;
    if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    setDragging(false);
    if (typeof document !== "undefined") document.body.style.userSelect = "";
    onCommit();
  }

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    /* PHYSICAL arrows (the split-pane convention): ArrowRight moves the
       boundary right in LTR and SHRINKS the owned column in RTL. */
    let next: number | null = null;
    if (e.key === "ArrowRight") next = width + (isRTL() ? -COLUMN_KEY_STEP : COLUMN_KEY_STEP);
    else if (e.key === "ArrowLeft") next = width + (isRTL() ? COLUMN_KEY_STEP : -COLUMN_KEY_STEP);
    else if (e.key === "Home") next = min;
    else if (e.key === "End") next = max;
    else return;
    e.preventDefault();
    e.stopPropagation();
    onLive(clamp(next));
    onCommit();
  }

  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label={ariaLabel}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={width}
      tabIndex={0}
      title={hint}
      className={`clavis-col-resizer${dragging ? " clavis-col-resizer-dragging" : ""}`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onKeyDown={onKeyDown}
      onDoubleClick={onReset}
    >
      <span className="clavis-col-grip" aria-hidden>
        <Ix icon={GripVertical} size="sm" />
      </span>
    </div>
  );
}
