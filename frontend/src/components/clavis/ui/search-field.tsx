/**
 * CLAVIS — the list-column search box: icon + token-styled input. Extracted
 * in UI-audit round 1 Phase 10 (F-027): the entry list and the manage-items
 * modal each carried a copy of the icon positioning + input styling.
 * §129 R4 (v1.30.0): optional children render INSIDE the field's row — the
 * entry list's New/sort triggers share the input's centerline on one flex
 * row instead of sitting beside a two-line stack (the manage-items modal
 * passes none and renders exactly as before).
 */
"use client";

import type { CSSProperties, KeyboardEvent, ReactNode } from "react";
import { Search } from "lucide-react";
import { Ix } from "../icons";

export function SearchField({
  value,
  onChange,
  placeholder,
  ariaLabel,
  autoFocus,
  onKeyDown,
  id,
  children,
  inputStyle,
}: {
  value: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  placeholder: string;
  ariaLabel: string;
  autoFocus?: boolean;
  onKeyDown?: (e: KeyboardEvent<HTMLInputElement>) => void;
  id?: string;
  children?: ReactNode;
  /** D2 (the design-system program's spacing round): an optional style
   *  pass onto the input itself — the manager's list toolbar passes
   *  { minHeight: var(--toolbar-min-h) } so the search box rides the
   *  ~42px toolbar row. Absent (the manage-items modal's seat) renders
   *  byte-identically as before: the toolbar carries its own height, the
   *  modal is a different surface (the D0 audit's own boundary). */
  inputStyle?: CSSProperties;
}) {
  return (
    <div className="relative flex min-w-0 flex-1 items-center" style={{ gap: "var(--space-2)" }}>
      <Ix
        icon={Search}
        size="sm"
        style={{
          position: "absolute",
          insetInlineStart: "var(--space-3)",   /* logical (§120): the leading icon mirrors in RTL */
          top: "50%",
          transform: "translateY(-50%)",
          color: "var(--text-muted)",
          pointerEvents: "none",
        }}
      />
      <input
        id={id}
        className="glass-input"
        value={value}
        onChange={onChange}
        onKeyDown={onKeyDown}
        placeholder={placeholder}
        aria-label={ariaLabel}
        spellCheck={false}
        autoComplete="off"
        autoFocus={autoFocus}
        style={{
          width: "100%",
          minWidth: 0,
          padding: "var(--space-2) var(--space-3)",
          paddingInlineStart: "calc(var(--space-3) + var(--text-lg) + var(--space-1))",   /* logical (§120) */
          fontSize: "var(--text-sm)",
          fontFamily: "var(--font-ui)",
          color: "var(--content-primary)",
          ...inputStyle,
        }}
      />
      {children}
    </div>
  );
}
