/**
 * CLAVIS — settings › import conflicts: the reuse/keep-both pair of buttons.
 * Moved from settings-view.tsx (move-only).
 */
"use client";

import { useStrings } from "@/lib/clavis/i18n";

export type FileChoice = "reuse" | "keepBoth";

export function ChoicePair({ value, onChange }: { value: FileChoice; onChange: (c: FileChoice) => void }) {
  const t = useStrings();
  const style = (active: boolean): React.CSSProperties => ({
    /* D3: the active segment is the brand-fill state — the contract's
       brand/surface/border names (values identical through the aliases). */
    background: active ? "var(--brand-primary)" : "var(--surface-list)",
    color: active ? "var(--content-inverse)" : "var(--content-primary)",
    borderColor: active ? "transparent" : "var(--border-default)",
  });
  return (
    <span className="flex items-center" style={{ gap: "var(--space-1)", flexShrink: 0 }} role="group" aria-label={t.dataTools.conflictsAria}>
      <button
        type="button"
        className="clavis-btn"
        style={style(value === "reuse")}
        onClick={() => onChange("reuse")}
        aria-pressed={value === "reuse"}
      >
        {t.dataTools.reuse}
      </button>
      <button
        type="button"
        className="clavis-btn"
        style={style(value === "keepBoth")}
        onClick={() => onChange("keepBoth")}
        aria-pressed={value === "keepBoth"}
      >
        {t.dataTools.keepBoth}
      </button>
    </span>
  );
}
