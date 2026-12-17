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
        className="flex-1 truncate"
        style={{ margin: 0, fontSize: "var(--text-lg)", fontWeight: "var(--weight-semibold)" }}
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
      className="flex-1 min-w-0"
      style={{ margin: 0, fontSize: "var(--text-lg)", fontWeight: "var(--weight-semibold)" }}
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
