/**
 * CLAVIS — the detail sidebar's inline title edit (S6, 2026-12-17;
 * MASTER-SPEC "Detail sidebar: quick-view/quick-edit", the Credential
 * section). The displayed item title is NOT a permanent input: idle
 * renders the same heading text inside a quiet button whose only
 * affordance is a subtle underline that fades in on hover/focus —
 * clicking it swaps in a same-box input (auto-focused, text selected).
 *
 * Semantics (the spec's words, pinned in item-editor-s6.test.tsx):
 *  - Enter COMMITS the edit into the editor's draft (the form's own
 *    Save/Enter flow stays the save path — nothing auto-saves);
 *  - Escape CANCELS (the only reverting path, always user-initiated);
 *  - OUTSIDE-CLICK commits exactly like Enter — the edit rides the
 *    draft, so an edit is never silently lost (blur = the outside click);
 *  - committing an EMPTY name is refused with the editor's own
 *    "name required" toast: Enter keeps the input open, blur reverts
 *    (an empty title is not an edit anyone can keep, and the toast
 *    says why — never silent).
 *
 * The no-layout-shift rule (the S5 reserved-space lesson, applied to a
 * text box): both states share ONE metrics rule in globals.css
 * (.clavis-title-display/.clavis-title-input — same font, line-height,
 * padding and 1px border-bottom, transparent at idle), so display→edit
 * causes zero reflow. The consumer's separate Name input (the full
 * editor's) is untouched — this supplements it, per the spec.
 */
"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

export function InlineTitle({
  /** The name as displayed (idle shows it verbatim; edit seeds from it). */
  value,
  /** False renders today's static heading, byte-identical markup. */
  editable,
  /** Commits a trimmed, non-empty edit (called only when it changed). */
  onCommit,
  /** The hover tooltip + the input's aria label (the dictionary's
   *  "Rename") — the affordance's name, never the item's. */
  renameHint,
  /** The editor's own "name required" toast string. */
  requiredError,
}: {
  value: string;
  editable: boolean;
  onCommit: (next: string) => void;
  renameHint: string;
  requiredError: string;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const inputRef = useRef<HTMLInputElement | null>(null);

  /* Focus + select-on-open: the whole name sits selected so typing
     replaces it (the standard rename gesture). */
  useEffect(() => {
    if (editing) inputRef.current?.select();
  }, [editing]);

  if (!editable) {
    return (
      <h2
        className="truncate min-w-0"
        /* UX Round 4 S4 (U48): flex "1 1 auto" — a CONTENT basis, not
           the old flex-1's zero basis (grow-into-leftover only). The
           inline header row at the default 360px detail column was
           ALREADY degenerate (the title ~25px, the audit's recorded
           pre-existing condition); U48's heading-copy button joins the
           row, and a zero-basis title collapses to nothing beside it.
           With a content basis the title takes its real width when the
           row has room and SHRINKS (ellipsis) only alongside the
           Fullscreen button's own label yield — both stay visible. The
           display/edit states keep identical metrics (the no-shift rule). */
        style={{ margin: 0, flex: "1 1 auto", fontSize: "var(--text-lg)", fontWeight: "var(--weight-semibold)" }}
        dir="auto"
      >
        {value}
      </h2>
    );
  }

  function startEdit() {
    setDraft(value);
    setEditing(true);
  }

  function commit(fromBlur: boolean) {
    const next = draft.trim();
    if (next === "") {
      /* Never silent: the toast says why the empty edit cannot land.
         Enter keeps the input (the user is mid-edit); an outside click
         reverts — there is nothing to keep in an empty title. */
      toast.error(requiredError);
      if (fromBlur) setEditing(false);
      return;
    }
    if (next !== value) onCommit(next);
    setEditing(false);
  }

  return (
    <h2
      className="min-w-0"
      /* U48's budget rule — same shape as the idle branch above. */
      style={{ margin: 0, flex: "1 1 auto", fontSize: "var(--text-lg)", fontWeight: "var(--weight-semibold)" }}
      dir="auto"
    >
      {editing ? (
        <input
          ref={inputRef}
          className="clavis-title-input"
          value={draft}
          dir="auto"
          autoFocus
          spellCheck={false}
          aria-label={renameHint}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              /* The form's container listens for Enter (save) — the title's
                 Enter COMMITS the edit only; stop it reaching the form. */
              e.preventDefault();
              e.stopPropagation();
              commit(false);
            } else if (e.key === "Escape") {
              e.preventDefault();
              e.stopPropagation();
              setEditing(false); /* the explicit cancel — pre-edit name stays */
            }
          }}
          onBlur={() => commit(true)}
        />
      ) : (
        <button
        data-clavis-inline-title
          type="button"
          className="clavis-title-display clavis-focusable"
          onClick={startEdit}
          title={renameHint}
        >
          {value}
        </button>
      )}
    </h2>
  );
}
