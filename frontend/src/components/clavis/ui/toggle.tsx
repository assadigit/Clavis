/**
 * CLAVIS — toggle switch + checkbox. Moved from ui-bits.tsx (move-only;
 * ui-bits.tsx re-exports the public surface).
 */
"use client";

import type { ReactNode } from "react";
import { Check } from "lucide-react";
import { useLocale } from "@/lib/clavis/i18n";
import { Ix } from "../icons";

export function Toggle({
  checked,
  onChange,
  label,
  note,
  disabled,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: ReactNode;
  note?: ReactNode;
  disabled?: boolean;
  /* UX Round 5 (U50, the owner's ask — DECISIONS §157): the secret
   * family's light-red on-fill (U45/§154) is RETIRED — every ON toggle
   * speaks the conventional green, one switch voice across the app. The
   * U45 secret variant prop died with it (the round4-s4 census pins its
   * absence). Off-states keep the neutral --control-track. */
}) {
  /* The RTL small round (DECISIONS §232): the track is a flex row, so the
     OFF thumb already rests at the layout's start side in fa (right); the
     ON travel must follow the same direction. A physical +20 px threw the
     ON thumb out of its track on the wrong side in RTL — measured in the
     harness. The LTR values are byte-identical to before. */
  const { rtl } = useLocale();
  const onTravel = rtl
    ? "translateX(calc((var(--space-4) + var(--space-1)) * -1))"
    : "translateX(calc(var(--space-4) + var(--space-1)))";
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="clavis-focusable flex items-center"
      style={{
        gap: "var(--space-3)",
        cursor: disabled ? "not-allowed" : "pointer",
        textAlign: "start",   /* logical (§120) */
        opacity: disabled ? 0.7 : 1,  /* D4 (§189): the disabled dim 0.5→0.7 — the F.8 legibility floor (globals.css's own .clavis-btn/:menu-item disabled rides the same value) */
        background: "transparent",
        border: "none",
        padding: 0,
      }}
    >
      <span
        aria-hidden
        style={{
          width: "calc(var(--space-5) + var(--space-4))",
          height: "calc(var(--space-4) + var(--space-1))",
          borderRadius: "var(--radius-chip)",
          border: "1px solid var(--border-default)",
          /* UX Round 5 (U50): the ON track is ALWAYS the switch family's
             green — never the CTA blue, never the retired U45 light red
             (the owner asked for green actives, full stop). D3: the
             contract's control names (--control-track-on/-thumb); the
             OFF branch keeps --control-track (the round-4-s4 census pin). */
          background: checked ? "var(--control-track-on)" : "var(--control-track)",
          display: "inline-flex",
          alignItems: "center",
          padding: "calc(var(--space-1) / 2)",
          transition: `background var(--motion-toast) var(--ease)`,
          flexShrink: 0,
        }}
      >
        <span
          style={{
            width: "var(--space-4)",
            height: "var(--space-4)",
            borderRadius: "var(--radius-chip)",
            background: "var(--control-thumb)",
            transform: checked ? onTravel : "translateX(0)",
            transition: `transform var(--motion-toast) var(--ease)`,
          }}
        />
      </span>
      <span className="flex flex-col" style={{ gap: "calc(var(--space-1) / 2)" }}>
        <span style={{ fontSize: "var(--text-sm)", fontWeight: "var(--weight-medium)", color: "var(--content-primary)" }}>{label}</span>
        {note ? (
          <span className="t-muted" style={{ fontSize: "var(--text-xs)" }}>
            {note}
          </span>
        ) : null}
      </span>
    </button>
  );
}

export function CheckBox({
  checked,
  onChange,
  label,
  disabled,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: ReactNode;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="clavis-focusable flex items-center"
      style={{ gap: "var(--space-2)", cursor: disabled ? "not-allowed" : "pointer", textAlign: "start", padding: 0, border: "none", background: "transparent" }}   /* logical (§120) */
    >
      <span
        aria-hidden
        style={{
          width: "var(--text-lg)",
          height: "var(--text-lg)",
          borderRadius: "var(--radius-row)",
          border: "1px solid var(--border-default)",
          background: checked ? "var(--brand-primary)" : "var(--surface-list)",
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          flexShrink: 0,
        }}
      >
        {checked ? <Ix icon={Check} size="sm" style={{ color: "var(--content-inverse)", width: "var(--text-sm)", height: "var(--text-sm)" }} /> : null}
      </span>
      <span style={{ fontSize: "var(--text-sm)", color: "var(--content-primary)" }}>{label}</span>
    </button>
  );
}
