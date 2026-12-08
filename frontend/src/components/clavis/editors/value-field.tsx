/**
 * CLAVIS — the item editor's value field: masked preview + reveal, or the
 * multi-line textarea with the Enter/Ctrl+Enter hint. Moved move-only from
 * item-editor.tsx in UI-audit round 1 Phase 11 (F-026); the reveal state
 * lives here and resets on remount exactly as before (the editor remounts
 * with a fresh key whenever the item changes).
 */
"use client";

import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { maskValue } from "../derive";
import { Btn, FieldHint, FieldLabel, TextArea } from "../ui-bits";
import { useStrings } from "@/lib/clavis/i18n";

export function ValueField({
  isEdit,
  secret,
  value,
  onChange,
  disabled,
  showLast4,
  rows,
  id = "clavis-item-value",
  visibility,
}: {
  /** Edit mode: secrets start masked (create mode shows the plain textarea). */
  isEdit: boolean;
  /** Effective secret flag (draft or Credentials-derived). */
  secret: boolean;
  value: string;
  onChange: (e: React.ChangeEvent<HTMLTextAreaElement>) => void;
  disabled: boolean;
  showLast4: boolean;
  /** v1.12.0 (DECISIONS §53): taller value area in the full-modal editor
   *  (default 6 = the inline behavior, unchanged). */
  rows?: number;
  /** v1.12.0: the field id — the modal passes a variant-unique id so the
   *  two mounted editors never share one. */
  id?: string;
  /** v1.17.0 (§59): the item's per-item visibility level. `partial`/`full`
   *  relax the masked+reveal default for secrets (one rule with the
   *  mobile's plaintext editor, §96) — the owner already chose how visible
   *  this value is. */
  visibility?: string;
}) {
  const t = useStrings();
  const [revealed, setRevealed] = useState(false);
  /* v1.17.0 §59: only the MASKED (absent) level keeps the masked+reveal
   *  dance for secrets. */
  const masked = isEdit && secret && !visibility && !revealed;

  if (masked) {
    return (
      <div className="flex flex-col" style={{ gap: "var(--space-1)" }}>
        <FieldLabel htmlFor={id}>{t.editorFields.value}</FieldLabel>
        <div className="glass-input flex items-center justify-between" style={{ padding: "var(--space-2) var(--space-3)", gap: "var(--space-2)" }}>
          <span className="t-mono t-muted truncate" dir="auto" style={{ fontSize: "var(--text-sm)" }}>
            {maskValue(value, showLast4)}
          </span>
          <Btn variant="glass" icon={Eye} label={t.valueField.reveal} onClick={() => setRevealed(true)} ariaLabel={t.valueField.revealAria} />
        </div>
      </div>
    );
  }
  return (
    <div className="flex flex-col" style={{ gap: "var(--space-1)" }}>
      <FieldLabel htmlFor={id}>{t.editorFields.value}</FieldLabel>
      <div className="flex flex-col" style={{ gap: "var(--space-1)", width: "100%" }}>
        {isEdit && secret && !visibility ? (
          <div className="flex justify-end">
            <Btn variant="ghost" icon={EyeOff} label={t.valueField.hide} onClick={() => setRevealed(false)} ariaLabel={t.valueField.hideAria} />
          </div>
        ) : null}
        <TextArea
          id={id}
          mono
          dir="auto"
          value={value}
          disabled={disabled}
          spellCheck={false}
          aria-label={t.valueField.ariaLabel}
          placeholder={t.valueField.placeholder}
          rows={rows ?? 6}
          onChange={onChange}
        />
        <FieldHint>{t.valueField.hint}</FieldHint>
      </div>
    </div>
  );
}
