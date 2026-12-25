/**
 * CLAVIS — the item editor's value field: masked preview + reveal, or the
 * multi-line textarea with the Enter/Ctrl+Enter hint. Moved move-only from
 * item-editor.tsx in UI-audit round 1 Phase 11 (F-026); the reveal state
 * lives here and resets on remount exactly as before (the editor remounts
 * with a fresh key whenever the item changes).
 *
 * U1 (UX Round 2, S1): the value gains the Note field's Plain/Rich
 * DocModeToggle (DECISIONS §57 — the mode lives in the STORED STRING
 * itself: plain stays a byte-exact plain string; formatting opts into the
 * <!--clavis-rich--> sentinel + sanitized HTML; no second format flag).
 * The rich mode is the document editor's RichTextEditor surface. Every
 * consumer of the value derives its plain text (copy, search, export,
 * popup preview — the Go side's DocumentPlainText, mirrored by
 * richPlainText here); the masked preview masks the PLAIN text. The secret
 * masked+reveal dance applies to either mode (a secret can be rich — the
 * mask covers the words).
 *
 * The strip guard is the CALLER's modal (the document panel's own
 * pattern): switchMode reports a refused lossy flip through
 * onStripRequest instead of dropping formatting silently.
 */
"use client";

import { useState } from "react";
import { Eye, EyeOff, Pencil } from "lucide-react";
import { maskValue } from "../derive";
import { Ix } from "../icons";
import { Btn, FieldHint, FieldLabel, TextArea } from "../ui-bits";
import { DocModeToggle, type DocMode } from "./doc-mode-toggle";
import { RichTextEditor } from "./rich-text-editor";
import { htmlFromRichDoc, isRichDoc, plainToRich, richDocFromHtml, richHasFormatting, richPlainText, richToPlain } from "./rich-text";
import { useStrings } from "@/lib/clavis/i18n";

export function ValueField({
  isEdit,
  secret,
  value,
  onChange,
  onValueChange,
  onStripRequest,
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
  /** U1: the whole-stored-string commit path (plain or sentinel+HTML).
   *  The plain textarea keeps `onChange` (byte-identical today); the
   *  rich editor and the mode switches speak this one. */
  onValueChange: (next: string) => void;
  /** U1: a rich→plain switch that would DROP formatting refuses here —
   *  the caller shows its confirm modal, then commits through
   *  onValueChange (the document panel's strip guard, same shape). */
  onStripRequest: () => void;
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
  /* UX Round 14 (A3, 3.png — the owner's "no transformation, just reveal
     the item"): the EDIT surface is armed explicitly. A reveal swaps the
     dots for the plaintext INSIDE the same box (read-only); the pencil
     Edit button is what mounts the textarea/DocModeToggle surface (today's
     editing shape, unchanged). Re-mask (EyeOff) or the editor's remount
     (item switch) re-locks it — the reveal state itself stays independent
     (a reveal can persist while edit is locked). */
  const [editing, setEditing] = useState(false);
  /* U1: the mode is DERIVED from the stored string (the §57 sentinel —
     no second state, no desync: isRichDoc(value) is the one truth). */
  const mode: DocMode = isRichDoc(value) ? "rich" : "plain";
  /* v1.17.0 §59: only the MASKED (absent) level keeps the masked+reveal
     dance for secrets — and the mask covers the PLAIN text (the words,
     never the markup).
     UX Round 14 (A3): the masked and the revealed-read-only states render
     the SAME box (one branch) — only the span's content swaps, so the
     reveal is a content change, never a structure change (the box-model
     pin rides the harness probe + the jsdom node-identity pin). */
  const boxed = isEdit && secret && !visibility && !editing;

  function switchMode(next: DocMode) {
    if (disabled || next === mode) return;
    if (next === "rich") {
      /* Lossless: the words are untouched, one paragraph per line. */
      onValueChange(richDocFromHtml(plainToRich(value)));
      return;
    }
    const html = htmlFromRichDoc(value);
    if (richHasFormatting(html)) {
      /* The strip guard: a lossy flip is never silent — the caller's
         modal confirms, then commits (the §53/§56 guard pattern). */
      onStripRequest();
      return;
    }
    onValueChange(richToPlain(html));
  }

  if (boxed) {
    return (
      <div className="flex flex-col" style={{ gap: "var(--space-1)" }}>
        <FieldLabel htmlFor={id}>{t.editorFields.value}</FieldLabel>
        {/* The ONE box: masked dots or the revealed plaintext, byte-identical
            chrome either way (glass-input, same padding, same radius — the
            geometry never moves between the two states). */}
        <div
          className="glass-input flex items-center justify-between"
          data-revealed={revealed ? "true" : undefined}
          style={{ padding: "var(--space-2) var(--space-3)", gap: "var(--space-2)" }}
        >
          <span
            className={`t-value truncate${revealed ? "" : " t-muted"}`}
            dir="auto"
            style={{ fontSize: "var(--text-sm)" }}
          >
            {revealed ? richPlainText(value) : maskValue(richPlainText(value), showLast4)}
          </span>
          <span className="flex items-center" style={{ gap: "var(--space-1)", flexShrink: 0 }}>
            {/* UX Round 14 (A3): the explicit Edit affordance — visible ONLY
                in the revealed state (a masked Edit would reveal first
                anyway, the owner never sees that). Read-only vaults render
                it disabled, the title carries the why (§59's viewing rule:
                Reveal always works). */}
            {revealed ? (
              <button
                type="button"
                className="clavis-btn clavis-btn-ghost clavis-focusable clavis-btn-icon"
                aria-label={t.valueField.editAria}
                title={disabled ? t.valueField.editReadOnlyTitle : t.valueField.editAria}
                disabled={disabled}
                onClick={() => setEditing(true)}
                style={{ padding: "var(--space-1)", flexShrink: 0, color: "var(--color-accent-text)" }}
              >
                <Ix icon={Pencil} size="sm" />
              </button>
            ) : null}
            <Btn
              variant="glass"
              icon={revealed ? EyeOff : Eye}
              label={revealed ? t.valueField.hide : t.valueField.reveal}
              onClick={() => {
                /* EyeOff re-locks the edit state with the re-mask (the
                   reveal state and the edit state share the lock beat). */
                setEditing(false);
                setRevealed((v) => !v);
              }}
              ariaLabel={revealed ? t.valueField.hideAria : t.valueField.revealAria}
            />
          </span>
        </div>
      </div>
    );
  }
  return (
    <div className="flex flex-col" style={{ gap: "var(--space-1)" }}>
      {/* UX Round 4 S3 (U38): the label's OWN line — the FieldLabel sits
          left and the mode switch (plus the optional Hide control) rides
          the same line's right end, vertically centered: ONE line of
          chrome above the box, the fff.png wasted row gone. The box
          follows directly under it. */}
      <div className="flex items-center justify-between" style={{ gap: "var(--space-2)", flexWrap: "wrap" }}>
        <FieldLabel htmlFor={id}>{t.editorFields.value}</FieldLabel>
        <span className="flex items-center" style={{ gap: "var(--space-2)", minWidth: 0 }}>
          {isEdit && secret && !visibility ? (
            <Btn
              variant="ghost"
              icon={EyeOff}
              label={t.valueField.hide}
              onClick={() => {
                setEditing(false);
                setRevealed(false);
              }}
              ariaLabel={t.valueField.hideAria}
            />
          ) : null}
          <DocModeToggle mode={mode} onChange={switchMode} disabled={disabled} />
        </span>
      </div>
      <div className="flex flex-col" style={{ gap: "var(--space-1)", width: "100%" }}>
        {mode === "plain" ? (
          <TextArea
            id={id}
            font="value"
            dir="auto"
            value={value}
            disabled={disabled}
            spellCheck={false}
            aria-label={t.valueField.ariaLabel}
            placeholder={t.valueField.placeholder}
            rows={rows ?? 6}
            onChange={onChange}
            /* UX Round 11: the content editors' faint-blue frame (the rich
               area's own token border — one object in both modes). */
            className="clavis-editor-frame"
          />
        ) : (
          <RichTextEditor
            id={id}
            value={htmlFromRichDoc(value)}
            onChange={(html) => onValueChange(richDocFromHtml(html))}
            disabled={disabled}
            ariaLabel={t.valueField.ariaLabel}
            placeholder={t.valueField.placeholder}
            rows={rows ?? 6}
          />
        )}
        {/* UX Round 11 (the owner's ask): the rich hint sentence DIES here —
            the value field's last such seat. The plain mode keeps its
            Enter hint; rich mode renders no caption at all. */}
        {mode === "plain" ? <FieldHint>{t.valueField.hint}</FieldHint> : null}
      </div>
    </div>
  );
}
