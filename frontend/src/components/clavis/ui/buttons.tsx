/**
 * CLAVIS — token-styled button. Moved from ui-bits.tsx (move-only;
 * ui-bits.tsx re-exports the public surface).
 */
"use client";

import type { CSSProperties, ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { Ix } from "../icons";

export type BtnVariant = "primary" | "success" | "glass" | "ghost" | "danger" | "dangerSolid";

/* The variant → class mapping, exported for the Menu trigger (F-014,
   UI-audit round 1 Phase 10): one definition instead of two drifting ones.
   UX Round 2 S4: `success` (U6 — the green Save-family CTA) and
   `dangerSolid` (U10 — the solid-red erase trigger; the pastel `danger`
   stays for recoverable delete verbs). */
export function btnClasses(variant: BtnVariant): string {
  return variant === "primary"
    ? "clavis-btn-primary"
    : variant === "success"
      ? "clavis-btn-success"
      : variant === "dangerSolid"
        ? "clavis-btn-danger-solid"
        : variant === "danger"
          ? "clavis-btn-danger"
          : variant === "ghost"
            ? "clavis-btn-ghost"
            : "clavis-btn-glass";
}

export function Btn({
  variant = "glass",
  icon,
  label,
  onClick,
  onMouseDown,
  disabled,
  title,
  type = "button",
  style,
  className,
  ariaLabel,
  size,
}: {
  variant?: BtnVariant;
  icon?: LucideIcon;
  label?: ReactNode;
  onClick?: () => void;
  onMouseDown?: () => void;
  disabled?: boolean;
  title?: string;
  type?: "button" | "submit";
  style?: CSSProperties;
  className?: string;
  ariaLabel?: string;
  /* UX Round 3 S1 (U30): the lg size treatment (.clavis-btn-lg in
     globals.css) — the editors' Save CTAs; size only, never color. */
  size?: "lg";
}) {
  const v = btnClasses(variant);
  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      onMouseDown={onMouseDown}
      title={title}
      aria-label={ariaLabel ?? (title && label === undefined ? title : undefined)}
      className={`clavis-btn ${v} ${size === "lg" ? "clavis-btn-lg" : ""} ${className ?? ""}`}
      style={style}
    >
      {icon ? <Ix icon={icon} size="sm" /> : null}
      {label !== undefined ? <span className="clavis-btn-label">{label}</span> : null}
    </button>
  );
}
