/**
 * CLAVIS — UX Round 4 S4 (U46/U48, spec §3.13/§3.15): the editor's
 * draft-string copy affordance — the row-copy pattern
 * (entry-list-row.tsx:411-431) re-homed as the one component both new
 * homes ride: the custom-field rows (U46) and the editor header beside
 * the title (U48).
 *
 * One icon-only ghost button, accent blue at idle → the ✓ success-green
 * 1400 ms beat. The copy routes through the Go "copyText" verb — the
 * one-voice rule (DECISIONS §154): the §5.2 privacy formats + the 60 s
 * auto-clear live behind the Go seam (internal/clipboard), never a raw
 * webview clipboard write. The caller carries the copy's secret verdict
 * (the item's IsSecret for a field value; a name is never secret-class)
 * — the same verdict the entry copy itself derives from the stored
 * entry. An empty string disables the button (muted, titled).
 */
"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Check, Copy } from "lucide-react";
import { Ix } from "../icons";
import { useStrings } from "@/lib/clavis/i18n";
import type { CallFn } from "@/lib/clavis/client";

export function CopyTextButton({
  call,
  text,
  secret,
  label,
  copiedLabel,
  title,
  disabled = false,
  className,
}: {
  /** The editor's call() seam — the verb speaks Dispatch like every action. */
  call: CallFn;
  /** The CURRENT DRAFT string (a field's value, the item's name). */
  text: string;
  /** The §5.2 verdict — the entry copy's own ContainsSecret semantics. */
  secret: boolean;
  /** aria-label at idle (names the thing being copied). */
  label: string;
  /** aria-label during the ✓ beat. */
  copiedLabel: string;
  /** The tooltip (explains the button even while it sits disabled). */
  title: string;
  disabled?: boolean;
  /** UX Round 14 (A1, 2.png): the DETAIL HEADING seats pass the pale
   *  action elevation (clavis-action-shadow) — the heading's action
   *  buttons are the owner's named shadow seats. The custom-field row
   *  copies stay flat (rows stay quiet; a seat class, never a family
   *  rule). */
  className?: string;
}) {
  const t = useStrings();
  const [copied, setCopied] = useState(false);
  /* The ✓ beat — the row copy's own 1400 ms shape. */
  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 1400);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const empty = text === "";

  async function copy() {
    if (copied || empty) return;
    const res = await call("copyText", { text, secret });
    if (res.ok && res.copied) setCopied(true);
    else toast.error(res.error ?? t.copy.failed);
  }

  return (
    <button
      type="button"
      className={`clavis-btn clavis-btn-ghost clavis-focusable clavis-btn-icon${className ? " " + className : ""}`}
      aria-label={copied ? copiedLabel : label}
      title={title}
      disabled={disabled || empty}
      style={{
        padding: "var(--space-1)",
        flexShrink: 0,
        color: copied ? "var(--color-success-text)" : "var(--color-accent-text)",
      }}
      onClick={(e) => {
        e.stopPropagation();
        void copy();
      }}
    >
      {/* UX Round 6 (A1): the conventional copy glyph at the smPlus step —
          one family, one swap, all three copy surfaces (the row, this
          detail-bar Copy, the popup rows). */}
      <Ix icon={copied ? Check : Copy} size="smPlus" />
    </button>
  );
}
