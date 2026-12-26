/**
 * CLAVIS — UX Round 14 (A7, the owner's ask): the entry row's right-click
 * context menu — Open / Rename / Remove with icons, at the pointer.
 *
 * The existing Menu (ui/menu.tsx) is TRIGGER-locked (v1.16.0: its panel
 * anchors to the trigger button's rect), so the pointer seat reuses the
 * same ITEM family + the same portaled fixed-panel pattern in this small
 * component instead of surgery on the shared Menu — no new menu
 * machinery, the same visual language (MenuItem + the overlay shadow +
 * the row radius + the glass border), the same dismiss contract
 * (outside-click/Escape via useDismiss; any scroll or resize closes it —
 * a fixed panel must never detach from its point).
 *
 * Rows only, never inputs: the single consumer is the entry row's root
 * (entry-list-row.tsx) — text inputs and every other surface keep the
 * native menu by construction (the handler rides no other element).
 */
"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useDismiss } from "../ui/dismiss";

export function RowContextMenu({
  x,
  y,
  onClose,
  ariaLabel,
  children,
}: {
  /** The pointer's viewport point (the contextmenu event's clientX/Y). */
  x: number;
  y: number;
  onClose: () => void;
  /** The panel's accessible name (the caller's dictionary string). */
  ariaLabel: string;
  children: ReactNode;
}) {
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  /* UX Round 15 (66.png — the owner's find): the panel div carries the ref
     useDismiss RETURNS (its own internal ref) — `menuRef` never attached,
     so the measure below never ran (size stayed null, w/h = 0) and the
     flip/clamp math rendered the menu at the RAW pointer point, clipping
     at the window's bottom edge (the screenshot's cut-off third item).
     The measure reads the attached ref now; `menuRef` stays as useDismiss's
     "extra" inside-check target (harmless — the primary ref covers it). */
  const ref = useDismiss(true, onClose, menuRef);

  /* Measure once per mount (menu children are static per usage) — jsdom
     reports 0×0, which still counts as measured, so tests see a panel. */
  useLayoutEffect(() => {
    if (!ref.current) return;
    const el = ref.current;
    setSize({ w: el.offsetWidth, h: el.offsetHeight });
  }, []);

  /* A fixed panel must never detach from its point: any scroll (capture on
     document — scroll events do not bubble) or window resize closes it. */
  useEffect(() => {
    const onMove = () => onClose();
    document.addEventListener("scroll", onMove, true);
    window.addEventListener("resize", onMove);
    return () => {
      document.removeEventListener("scroll", onMove, true);
      window.removeEventListener("resize", onMove);
    };
  }, [onClose]);

  /* Escape is useDismiss's own beat (the keyboard path, same as ⋯ menus). */

  const vw = typeof window === "undefined" ? 0 : window.innerWidth;
  const vh = typeof window === "undefined" ? 0 : window.innerHeight;
  const w = size?.w ?? 0;
  const h = size?.h ?? 0;
  const GAP = 8;
  let left = x;
  let top = y;
  if (vw > 0) {
    left = Math.min(Math.max(x, GAP), Math.max(GAP, vw - w - GAP));
  }
  if (vh > 0) {
    /* Below the pointer first, flipped only when it cannot fit. */
    if (top + h > vh - GAP && y - h - GAP >= GAP) top = y - h - GAP;
    top = Math.min(Math.max(top, GAP), Math.max(GAP, vh - h - GAP));
  }

  return createPortal(
    <div
      ref={ref}
      role="menu"
      aria-label={ariaLabel}
      className="flex flex-col"
      style={{
        position: "fixed",
        top,
        left,
        zIndex: 80,
        minWidth: "calc(var(--space-6) * 4)",
        padding: "var(--space-1)",
        background: "var(--surface-list)",
        border: "1px solid var(--border-default)",
        borderRadius: "var(--radius-row)",
        boxShadow: "var(--overlay-shadow)",
      }}
      onContextMenu={(e) => e.preventDefault()}
    >
      {children}
    </div>,
    document.body,
  );
}
