/**
 * CLAVIS — the whole-document group's full-modal editor (v1.14.0, DECISIONS
 * §56; dual-mode since v1.15.0, §57). The document panel's inline editor
 * (§40) stays as-is; its "Full editor" button moves the whole editing
 * session into this modal — the inline draft carries over as `initialText`,
 * so no unsaved edit is lost on the way up.
 *
 * The manager owns the open state (like the Manage items modal and the item
 * full editor): `setGroupDocument` bumps the group's `updatedAt`, which
 * re-keys the group editor behind this modal — a panel-owned modal would be
 * yanked away mid-session by its own save.
 *
 * v1.15.0: the editor is dual-mode. Plain mode is the byte-exact mono
 * TextArea of v1.14.0; rich mode is the WYSIWYG editor (editors/
 * rich-text-editor.tsx). The mode lives in the stored string itself (the
 * rich sentinel), so the inline ↔ modal carry needs no extra plumbing, and
 * a plain document never changes form until the owner deliberately flips
 * it. Rich → plain with formatting present asks first (the §53/§56 guard
 * pattern). "Copy formatted" puts styled text on the standard webview
 * clipboard; the backend "Copy document" stays the plain, privacy-guarded
 * path for every window.
 *
 * S2 (2026-12-30, markdown-import-and-preview.md §5; DECISIONS §217): a
 * Markdown document (isMarkdownDoc, detected from the content — D7) gains
 * an [Edit | Preview] switch and OPENS ON PREVIEW (D5): Preview renders the
 * CURRENT UNSAVED DRAFT styled (MarkdownView in a capped scroll container);
 * Edit is exactly today's plain-mode editor. Switching never changes or
 * saves the text (D2) — the dirty-close guard and Save are untouched. An
 * over-limit draft (> MARKDOWN_PREVIEW_LIMIT_BYTES) opens on Edit with the
 * preview half speaking the "Show preview" affordance; an empty or
 * not-Markdown draft opens on Edit with zero new controls. If the draft
 * stops being Markdown mid-session (a plain→rich switch converts the
 * string), the effective view falls back to Edit and the switch disappears.
 */
"use client";

import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Copy, FileText, Save, X } from "lucide-react";
import type { CallFn } from "@/lib/clavis/client";
import { useStrings } from "@/lib/clavis/i18n";
import type { Group } from "@/lib/clavis/types";
import { Ix } from "../icons";
import { Btn, FieldHint, Modal, TextArea } from "../ui-bits";
import { DocModeToggle, type DocMode } from "../editors/doc-mode-toggle";
import { RichTextEditor } from "../editors/rich-text-editor";
import { htmlFromRichDoc, isRichDoc, plainToRich, richDocFromHtml, richHasFormatting, richStats, richToPlain, sanitizeRich } from "../editors/rich-text";
import { isMarkdownDoc, MARKDOWN_PREVIEW_LIMIT_BYTES } from "../editors/markdown-detect";
import { MarkdownView } from "../editors/markdown-view";
import { MdViewToggle, type MdEditorView } from "../editors/md-view-toggle";

export interface DocumentFullEditorProps {
  group: Group;
  call: CallFn;
  readOnly: boolean;
  /** The inline draft carried up by the launch button; null = fetch the
   * stored document on open (the modal is keyed by group id, so this seeds
   * exactly once per open). */
  initialText: string | null;
  onClose: () => void;
}

/** S2 (§5/§6): the editor's opening view for a draft — Preview for a
 *  Markdown document under the tested size (D5), Edit otherwise (an
 *  over-limit draft opens on Edit with the "Show preview" affordance; an
 *  empty or not-Markdown draft is today's editor, which IS Edit). */
function editorMdView(text: string | null): MdEditorView {
  if (text === null || !isMarkdownDoc(text)) return "edit";
  return new TextEncoder().encode(text).length > MARKDOWN_PREVIEW_LIMIT_BYTES ? "edit" : "preview";
}

export function DocumentFullEditor({ group, call, readOnly, initialText, onClose }: DocumentFullEditorProps) {
  const t = useStrings();
  const [draft, setDraft] = useState<string | null>(initialText);
  const [mode, setMode] = useState<DocMode>(initialText !== null && isRichDoc(initialText) ? "rich" : "plain");
  /* The draft as it entered this editor — the dirty baseline. A mode
     round-trip that lands on the identical string is not dirty. */
  const [baseline, setBaseline] = useState<string | null>(initialText);
  const [loading, setLoading] = useState(initialText === null);
  const [saving, setSaving] = useState(false);
  /* v1.12.0 (§53) pattern: the dirty-close guard — every close path (Esc,
     scrim, ×, Cancel) funnels here; a dirty draft asks first. */
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  /* v1.15.0 (§57): the rich → plain formatting-loss guard. */
  const [confirmStrip, setConfirmStrip] = useState(false);
  /* S2 (§5, D5): the Markdown document's view — seeded when the draft
     first arrives (the carried initialText or the fetch): Preview for a
     Markdown document under the tested size, Edit over it or not
     Markdown. The user's own switch afterwards; only the draft's
     Markdown-ness can override it (below). */
  const [feView, setFeView] = useState<MdEditorView>(() => editorMdView(initialText));

  /* No carried draft: fetch the stored document once per open. */
  useEffect(() => {
    if (initialText !== null) return;
    let alive = true;
    setLoading(true);
    void (async () => {
      const res = await call("getGroupDocument", { id: group.id });
      if (!alive) return;
      setLoading(false);
      if (res.ok && typeof res.document === "string") {
        setDraft(res.document);
        setBaseline(res.document);
        setMode(isRichDoc(res.document) ? "rich" : "plain");
        /* S2: the view seeds with the fetched document (Preview for
           Markdown under the limit, D5). */
        setFeView(editorMdView(res.document));
      } else {
        /* Nothing to edit: leave rather than show a dead editor. */
        onClose();
      }
    })();
    return () => {
      alive = false;
    };
  }, [initialText, group.id, call, onClose]);

  /* Dirty = the draft moved from what this editor opened with — whether by
     typing or by a mode switch (a switch that round-trips to the identical
     string lands clean, like the plain editor's untouched state). */
  const dirty = useMemo(() => draft !== null && baseline !== null && draft !== baseline, [draft, baseline]);

  /* S2: Markdown is detected from the CURRENT draft every render (D7) —
     it can change while open (typing, a plain→rich mode switch). While the
     draft is Markdown the effective view is the user's feView; the moment
     it stops being Markdown (rich sentinel, emptied) the effective view
     falls back to Edit and the switch disappears — today's editor, zero
     new controls. Over-limit is measured on UTF-8 bytes (TextEncoder). */
  const md = draft !== null && isMarkdownDoc(draft);
  const overLimit = md && new TextEncoder().encode(draft).length > MARKDOWN_PREVIEW_LIMIT_BYTES;
  const effectiveView: MdEditorView = md ? feView : "edit";

  function requestClose() {
    if (dirty) setConfirmDiscard(true);
    else onClose();
  }
  const cancelDiscard = () => setConfirmDiscard(false);
  const cancelStrip = () => setConfirmStrip(false);

  function switchMode(next: DocMode) {
    if (saving || next === mode || draft === null) return;
    if (next === "rich") {
      /* Lossless: the words are untouched, one paragraph per line. */
      setDraft(richDocFromHtml(plainToRich(draft)));
      setMode("rich");
      return;
    }
    const html = htmlFromRichDoc(draft);
    if (richHasFormatting(html)) {
      setConfirmStrip(true);
      return;
    }
    setDraft(richToPlain(html));
    setMode("plain");
  }

  function stripFormatting() {
    if (draft === null) return;
    setDraft(richToPlain(htmlFromRichDoc(draft)));
    setMode("plain");
    setConfirmStrip(false);
  }

  async function save() {
    if (readOnly || saving || draft === null) return;
    let payload = draft;
    if (mode === "rich") {
      const html = sanitizeRich(htmlFromRichDoc(draft));
      if (richToPlain(html).trim() === "") {
        /* Byte-exact means byte-exact in both directions: saving an empty
           editor would wipe the document — require the user to write. */
        toast.error(t.doc.emptyWarning);
        return;
      }
      payload = richDocFromHtml(html);
    } else if (draft === "") {
      toast.error(t.doc.emptyWarning);
      return;
    }
    setSaving(true);
    const res = await call("setGroupDocument", { id: group.id, document: payload });
    setSaving(false);
    if (res.ok) {
      toast.success(t.doc.saved(group.name));
      onClose();
    }
  }

  /** Rich mode only: the current draft on the standard webview clipboard as
   *  text/html + text/plain, so pasting into Word/Gmail/Slack keeps the
   *  styling. This is deliberately NOT the backend copy path (§5.2 privacy
   *  formats apply to the plain "Copy document"); the hint says so. */
  async function copyFormatted() {
    if (mode !== "rich" || draft === null || saving) return;
    const html = sanitizeRich(htmlFromRichDoc(draft));
    const plain = richToPlain(html);
    if (plain.trim() === "") {
      toast.error(t.doc.emptyWarning);
      return;
    }
    try {
      const item = new ClipboardItem({
        "text/plain": new Blob([plain], { type: "text/plain" }),
        "text/html": new Blob([html], { type: "text/html" }),
      });
      await navigator.clipboard.write([item]);
      /* HOTFIX U59 (2026-12-22, DECISIONS §160): 1600ms — the
         copied-feedback rhythm (the popup's beat), not the 4000ms
         manager default. */
      toast.success(t.copy.formatted, { duration: 1600 });
    } catch {
      try {
        await navigator.clipboard.writeText(plain);
        /* HOTFIX U59 (2026-12-22): the fallback rides the same 1600ms
           copied-feedback rhythm. */
        toast(t.copy.formattedFallback, { duration: 1600 });
      } catch {
        toast.error(t.copy.failed);
      }
    }
  }

  /* The backend's stats rule (service.go): rune count, newline+1 lines. */
  /* UX Round 11: the stats keep ONE number — the character count. */
  const statsText =
    draft === null
      ? ""
      : mode === "rich"
        ? (() => {
            const s = richStats(htmlFromRichDoc(draft));
            return t.doc.stats(s.chars);
          })()
        : t.doc.stats([...draft].length);

  return (
    <>
      <Modal
        open
        onClose={requestClose}
        width="min(900px, calc(100vw - var(--space-6)))"
        ariaLabel={t.docPanel.dirtyTitle(group.name)}
        title={
          <span className="flex min-w-0 items-center" style={{ gap: "var(--space-2)" }}>
            <Ix icon={FileText} size="md" style={{ color: "var(--brand-foreground)", flexShrink: 0 }} />
            <span className="truncate" dir="auto">
              {group.name}
            </span>
          </span>
        }
        footer={
          <>
            <Btn
              variant="success"
              icon={Save}
              label={saving ? t.common.saving : t.docPanel.saveDocument}
              onClick={() => void save()}
              disabled={saving || !dirty}
            />
            {mode === "rich" ? (
              <Btn variant="glass" icon={Copy} label={t.docPanel.copyFormatted} onClick={() => void copyFormatted()} disabled={saving} title={t.docPanel.copyFormattedTitle} />
            ) : null}
            <Btn variant="ghost" icon={X} label={t.common.cancel} onClick={requestClose} disabled={saving} />
          </>
        }
      >
        {loading || draft === null ? (
          <p className="t-muted" style={{ margin: 0, fontSize: "var(--text-sm)" }} role="status">
            {t.common.loading}
          </p>
        ) : (
          <div className="flex flex-col" style={{ gap: "var(--space-2)" }}>
            <div className="flex flex-wrap items-center justify-between" style={{ gap: "var(--space-2)" }}>
              {/* S2 (§5): a Markdown draft leads with its [Edit | Preview]
                  pair; the Plain/Rich DocModeToggle renders ONLY in the
                  Edit view (the panel's own §5 rule mirrored — a previewed
                  draft shows exactly one switch). A not-Markdown draft
                  renders today's row untouched. */}
              <div className="flex flex-wrap items-center" style={{ gap: "var(--space-2)" }}>
                {md ? (
                  <MdViewToggle
                    pair="editorView"
                    view={feView}
                    onChange={setFeView}
                    disabled={saving}
                    altPreviewLabel={overLimit ? t.markdown.showPreview : undefined}
                  />
                ) : null}
                {effectiveView === "edit" ? (
                  <DocModeToggle mode={mode} onChange={switchMode} disabled={readOnly || saving} />
                ) : null}
              </div>
              <span className="t-muted" style={{ fontSize: "var(--text-xs)" }} aria-live="polite">
                {statsText}
              </span>
            </div>
            {effectiveView === "preview" ? (
              /* S2 (§5, D2): the preview renders the CURRENT UNSAVED
                 DRAFT styled (MarkdownView), scrolling inside the modal's
                 own capped container — the view itself never caps its
                 height. Switching never touches the draft's bytes; the
                 stats line, the Save/Cancel footer and the dirty-close
                 guard are all unchanged — Save still persists the dirty
                 draft byte-exact from right here. */
              <div
                className="clavis-scroll"
                style={{ maxHeight: "calc(var(--clavis-modal-vh, 100dvh) - var(--space-6) * 5)", overflowY: "auto" }}
              >
                <MarkdownView text={draft} call={call} />
              </div>
            ) : mode === "plain" ? (
              <TextArea
                font="value"
                dir="auto"
                autoFocus
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                disabled={readOnly || saving}
                rows={26}
                spellCheck={false}
                aria-label={t.docPanel.contentAria}
                placeholder={t.docPanel.pastePlaceholder}
                style={{ fontSize: "var(--text-sm)" }}
                className="clavis-editor-frame"
              />
            ) : (
              <RichTextEditor
                value={htmlFromRichDoc(draft)}
                onChange={(html) => setDraft(richDocFromHtml(html))}
                disabled={readOnly || saving}
                ariaLabel={t.docPanel.contentLabel}
                placeholder={t.docPanel.richPlaceholder}
                rows={26}
              />
            )}
            {/* UX Round 6 (A5): the richHint sentence dies here too — the
                plain mode keeps its overwrite note (scope default #1).
                S2: the note belongs to the EDIT view (the preview is not
                an editor). */}
            {effectiveView === "edit" && mode === "plain" ? (
              <FieldHint>
                {t.docPanel.overwriteNote}
              </FieldHint>
            ) : null}
          </div>
        )}
      </Modal>
      <Modal
        open={confirmDiscard}
        onClose={cancelDiscard}
        title={t.editorDirty.title}
        footer={
          <>
            <Btn variant="ghost" label={t.editorDirty.keepEditing} onClick={cancelDiscard} />
            <Btn
              variant="danger"
              label={t.editorDirty.discard}
              onClick={() => {
                setConfirmDiscard(false);
                onClose();
              }}
            />
          </>
        }
      >
        <p className="t-muted" style={{ margin: 0, fontSize: "var(--text-sm)", lineHeight: "var(--leading-relaxed)" }}>
          {t.editorDirty.body(group.name)}
        </p>
      </Modal>
      <Modal
        open={confirmStrip}
        onClose={cancelStrip}
        title={t.doc.stripTitle}
        footer={
          <>
            <Btn variant="ghost" label={t.doc.stripKeep} onClick={cancelStrip} />
            <Btn variant="danger" label={t.doc.stripConfirm} onClick={stripFormatting} />
          </>
        }
      >
        <p className="t-muted" style={{ margin: 0, fontSize: "var(--text-sm)", lineHeight: "var(--leading-relaxed)" }}>
          {t.doc.stripBody(group.name)}
        </p>
      </Modal>
    </>
  );
}
