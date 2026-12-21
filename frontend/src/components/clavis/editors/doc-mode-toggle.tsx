/**
 * CLAVIS — the Plain text / Rich text mode switch of the document editors
 * (v1.15.0, DECISIONS §57). One control, two presentations of the same
 * document editor (the inline panel and the full modal); the mode lives in
 * the stored string itself (the rich sentinel), never in separate state.
 *
 * UX Round 4 S3 (U38): the pair drops the toolbar's boxed chrome for the
 * quiet segmented .clavis-mode-group (globals.css) — it now rides the
 * FieldLabel's OWN line (label left, switch right) in the value field,
 * the note field and the document panel, instead of its own full-width
 * row. The radiogroup semantics and the keyboard path are unchanged.
 */
"use client";

import { useStrings } from "@/lib/clavis/i18n";

export type DocMode = "plain" | "rich";

export function DocModeToggle({ mode, onChange, disabled }: { mode: DocMode; onChange: (m: DocMode) => void; disabled?: boolean }) {
  const t = useStrings();
  return (
    <div className="clavis-mode-group" role="radiogroup" aria-label={t.docMode.aria}>
      <button
        type="button"
        role="radio"
        aria-checked={mode === "plain"}
        disabled={disabled}
        onClick={() => onChange("plain")}
        className="clavis-btn clavis-btn-ghost clavis-mode"
      >
        <span className="clavis-btn-label">{t.docMode.plain}</span>
      </button>
      <button
        type="button"
        role="radio"
        aria-checked={mode === "rich"}
        disabled={disabled}
        onClick={() => onChange("rich")}
        className="clavis-btn clavis-btn-ghost clavis-mode"
      >
        <span className="clavis-btn-label">{t.docMode.rich}</span>
      </button>
    </div>
  );
}
