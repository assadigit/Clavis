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
 */
"use client";

import { useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import { Ix } from "../icons";
import { FieldLabel, TextArea } from "../ui-bits";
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
}) {
  const t = useStrings();
  const [open, setOpen] = useState(false);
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

  if (variant === "modal") {
    /* The modal keeps the U31 disclosure — "Note · Optional" + chevron,
       the collapsed row previews an existing note — and the mode switch
       rides the disclosure's own line (the U38 re-home). */
    return (
      <div className="flex flex-col" style={{ gap: "var(--space-1)" }}>
        <div className="flex items-center justify-between" style={{ gap: "var(--space-2)", minWidth: 0, flexWrap: "wrap" }}>
          <span className="flex items-center" style={{ gap: "var(--space-2)", minWidth: 0, flexShrink: 0 }}>
            <button
              type="button"
              className="clavis-btn clavis-btn-ghost clavis-focusable"
              onClick={() => setOpen((v) => !v)}
              aria-expanded={open}
              style={{ padding: "calc(var(--space-1) / 2) var(--space-2)", flexShrink: 0 }}
            >
              <Ix icon={open ? ChevronDown : ChevronRight} size="sm" />
              {t.editorFields.noteOptional}
            </button>
            {!open && value !== "" ? (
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

  /* The inline variant. UX Round 6 (A7, the owner's ask): an EMPTY note
     (no stored note, no draft) renders the collapsed disclosure row — the
     modal's own U31 shape ("Note · Optional" + chevron) — instead of the
     always-open container; tapping it reveals the editor to write one.
     Once the note carries content (stored or in-draft), the container
     renders expanded as today (the label line + the mode switch + the
     editor). Collapsing never discards an in-flight draft: a non-empty
     value keeps the section open until saved or cleared. */
  const empty = value === "";
  if (empty && !open) {
    return (
      <div className="flex flex-col" style={{ gap: "var(--space-1)" }}>
        <button
          type="button"
          className="clavis-btn clavis-btn-bare clavis-focusable"
          onClick={() => setOpen(true)}
          aria-expanded={false}
          style={{ padding: "calc(var(--space-1) / 2) var(--space-2)", alignSelf: "flex-start", flexShrink: 0 }}
        >
          {/* Round 9 (xf.png, the owner's ask): the disclosure wears NO
              border — the bare affordance family; the chevron + the
              "Note · Optional" words carry it. */}
          <Ix icon={ChevronRight} size="sm" />
          {t.editorFields.noteOptional}
        </button>
      </div>
    );
  }
  return (
    <div className="flex flex-col" style={{ gap: "var(--space-1)" }}>
      <div className="flex items-center justify-between" style={{ gap: "var(--space-2)", flexWrap: "wrap" }}>
        <FieldLabel htmlFor={id}>{t.editorFields.note}</FieldLabel>
        <DocModeToggle mode={mode} onChange={switchMode} disabled={disabled} />
      </div>
      {editor}
    </div>
  );
}
