/**
 * CLAVIS — the item editor's NOTE field (UX Round 4 S3, U40): the note
 * joins the §57 contract the value field already rides — PLAIN BY
 * DEFAULT. A new/empty note opens as a bare TextArea with NO toolbar;
 * the compact mode switch (U38's .clavis-mode-group) rides the label
 * line ("Note" inline / the "Note · Optional" disclosure row in the
 * modal), and engaging "Rich" swaps in the RichTextEditor WITH its
 * toolbar — exactly the owner's ask ("only show rich editor options
 * when the user clicked rich features"). A note that already carries the
 * rich sentinel opens rich (the user engaged rich features once — the
 * toolbar shows for that note).
 *
 * The stored form is the vault's own convention, byte-identical: an
 * unformatted note is byte-exact plain text; formatting opts into the
 * <!--clavis-rich--> sentinel + sanitized HTML (editors/rich-text.ts's
 * noteToEditorHtml / noteFromEditorHtml boundary — the sentinel
 * round-trip is the §57 pin set). The mode is DERIVED from the stored
 * string (isRichDoc — no second state, no desync), and a rich→plain
 * flip that would DROP formatting refuses through onStripRequest (the
 * caller's confirm modal — the value field's own guard shape).
 *
 * UX Round 14 (A4, 4.png — the owner's "there is no way to toggle-off
 * and collapse the note editor"): BOTH variants ride the same two-way
 * disclosure — the "Note · Optional" pill expands AND collapses the
 * editor; a note with content starts EXPANDED and carries the filled
 * has-content pill state while collapsed; an empty note starts
 * collapsed. The open state is controllable (open/onOpenChange) so the
 * item heading's note indicator (A5) opens the section in place.
 */
"use client";

import { useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import { Ix } from "../icons";
import { TextArea } from "../ui-bits";
import { DocModeToggle, type DocMode } from "./doc-mode-toggle";
import { RichTextEditor } from "./rich-text-editor";
import {
  htmlFromRichDoc,
  isRichDoc,
  noteFromEditorHtml,
  noteToEditorHtml,
  richHasFormatting,
  richPlainText,
  richToPlain,
} from "./rich-text";
import { useStrings } from "@/lib/clavis/i18n";

export function NoteField({
  value,
  onChange,
  onStripRequest,
  disabled,
  variant,
  id,
  open: openProp,
  onOpenChange,
}: {
  /** The stored note (draft.note) — plain or the sentinel form. */
  value: string;
  /** The whole-stored-string commit path (the setDraft note writer). */
  onChange: (next: string) => void;
  /** A rich→plain switch that would DROP formatting refuses here — the
   *  caller shows its confirm modal, then commits through onChange. */
  onStripRequest: () => void;
  disabled: boolean;
  /** The editor variant: inline (compact, 4 rows) or modal (the "Note ·
   *  Optional" disclosure, 10 rows when expanded). */
  variant: "inline" | "modal";
  /** The field id — the caller passes a variant-unique id. */
  id: string;
  /** UX Round 14 (A4/A5): the disclosure's open state is CONTROLLABLE —
   *  the item heading's note indicator (A5) opens the section in place.
   *  Uncontrolled callers keep the internal default: a note with content
   *  starts EXPANDED, an empty note starts collapsed (A4's contract). */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const t = useStrings();
  /* UX Round 14 (A4, 4.png — "there is no way to toggle-off and collapse
     the note editor"): the inline variant gains the modal's own
     disclosure, and the disclosure is a TWO-WAY toggle — the pill expands
     AND collapses. A note with content starts expanded (the editor opens
     on the text it holds); an empty note starts collapsed (the pill
     alone, the quiet default). Collapse is safe by construction: the
     draft's note string is the source of truth (the textarea is
     controlled) — collapsing only hides the editor; re-expanding shows
     the same text. */
  const [openInternal, setOpenInternal] = useState(value !== "");
  const open = openProp ?? openInternal;
  const setOpen = (next: boolean) => {
    setOpenInternal(next);
    onOpenChange?.(next);
  };
  /* The §57 rule with the NOTE's own boundary nuance: the note's stored
     form keeps the sentinel ONLY while formatting exists (editors/
     rich-text.ts: "an unformatted note is byte-exact plain text") — so
     the derived mode (isRichDoc) is the DEFAULT surface, and an explicit
     switch holds a session-local ENGAGED override. Plain→Rich swaps the
     editor in WITHOUT writing the string (the sentinel lands on the
     first formatted keystroke through noteFromEditorHtml); the editor
     remounts per item (the manager re-keys it), so the override never
     leaks across items. An EXISTING rich note opens rich (the derived
     mode — the toolbar shows because the user engaged rich features). */
  const [engaged, setEngaged] = useState<DocMode | null>(null);
  const mode: DocMode = engaged ?? (isRichDoc(value) ? "rich" : "plain");

  function switchMode(next: DocMode) {
    if (disabled || next === mode) return;
    if (next === "rich") {
      /* Lossless and string-silent: the editor renders through
         noteToEditorHtml (a plain note shows as paragraphs); the stored
         string takes the sentinel on the first formatted edit. */
      setEngaged("rich");
      return;
    }
    const html = htmlFromRichDoc(value);
    if (richHasFormatting(html)) {
      /* The strip guard: a lossy flip is never silent — the caller's
         modal confirms, then commits (the §53/§56 guard pattern). */
      onStripRequest();
      return;
    }
    /* No formatting: normalize the stored form to the byte-exact plain
     * string and take the plain surface (the vault's own convention). */
    setEngaged("plain");
    onChange(richToPlain(html));
  }

  const editor =
    mode === "plain" ? (
      <TextArea
        id={id}
        font="ui"
        dir="auto"
        value={value}
        disabled={disabled}
        spellCheck={false}
        aria-label={t.editorFields.note}
        placeholder={t.editorFields.notePlaceholder}
        rows={variant === "modal" ? 10 : 4}
        onChange={(e) => onChange(e.target.value)}
        /* UX Round 11: the content editors' faint-blue frame (the rich
           area's own token border — one object in both modes). */
        className="clavis-editor-frame"
      />
    ) : (
      <RichTextEditor
        id={id}
        value={noteToEditorHtml(value)}
        onChange={(html) => onChange(noteFromEditorHtml(html))}
        disabled={disabled}
        ariaLabel={t.editorFields.note}
        placeholder={t.editorFields.notePlaceholder}
        rows={variant === "modal" ? 10 : 4}
      />
    );

  /* UX Round 14 (A4): ONE disclosure shape, both variants — the pill (the
     whole pill toggles, not just the chevron), the preview line beside it
     when a note exists and the editor is collapsed, the mode switch on
     the pill's own line (U38's re-home). The pill's data-has-content
     fill keeps the "a note exists" signal alive while collapsed (also
     A5's contract — the heading's indicator and this pill are the same
     open/closed pair). */
  const hasContent = value !== "";
  return (
    <div className="flex flex-col" style={{ gap: "var(--space-1)" }}>
      <div className="flex items-center justify-between" style={{ gap: "var(--space-2)", minWidth: 0, flexWrap: "wrap" }}>
        <span className="flex items-center" style={{ gap: "var(--space-2)", minWidth: 0, flexShrink: 0 }}>
          <button
            type="button"
            className="clavis-btn clavis-btn-ghost clavis-focusable clavis-note-pill"
            data-has-content={hasContent ? "true" : undefined}
            onClick={() => setOpen(!open)}
            aria-expanded={open}
            style={{ padding: "calc(var(--space-1) / 2) var(--space-2)", flexShrink: 0 }}
          >
            <Ix icon={open ? ChevronDown : ChevronRight} size="sm" />
            {t.editorFields.noteOptional}
          </button>
          {!open && hasContent ? (
            <span
              className="t-muted truncate"
              dir="auto"
              style={{ fontSize: "var(--text-sm)", flex: "1 1 auto", minWidth: 0 }}
            >
              {richPlainText(value)}
            </span>
          ) : null}
        </span>
        <DocModeToggle mode={mode} onChange={switchMode} disabled={disabled} />
      </div>
      {open ? editor : null}
    </div>
  );
}
