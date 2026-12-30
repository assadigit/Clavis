/**
 * CLAVIS — the document panel of an open whole-document group (v1.5.0,
 * DECISIONS.md §40; dual-mode since v1.15.0, §57).
 *
 * MODE 1 "Paste whole document": the group IS one verbatim pasted file.
 * This panel shows the editor that saves over the stored document
 * byte-exact. (UX Round 11: the Secret toggle and its clipboard-history
 * exclusion are GONE — document copies ride the normal clipboard.)
 * UX Round 5 (U52, the owner's ask): the ONE prominent Copy
 * button RELOCATED to the group editor header's right corner (a compact
 * glass shape) — its verb, the §5.2 privacy seam and its manual-copy
 * fallback now live in the group editor's own copyDocument.
 *
 * v1.15.0: the editor is dual-mode — the plain byte-exact TextArea, or the
 * rich WYSIWYG editor (Bold/Italic/Emoji/Alignment…). The mode lives in the
 * stored string (the rich sentinel), so the "Full editor" carry needs no
 * extra plumbing and a plain document never changes form until the owner
 * flips the switch. Rich → plain with formatting present asks first.
 *
 * S7 (2026-12-17, MASTER-SPEC "Document"): the panel-level hint row hides
 * while the editor is open (the editor carries its own mode hint; a rich
 * document showed the same sentence twice).
 *
 * UX Round 3 S2 (U29): the editor is the panel's DEFAULT content — the
 * fetch that the retired "Edit document" reveal used to trigger is now
 * the panel's own MOUNT effect (request-id guarded; the manager's
 * key={id-updatedAt} remount re-runs it on every group change and every
 * save, so the baseline stays honest), the toolbar + editor render
 * immediately, save/cancel sit right under it, and the ghost reveal button
 * is gone. An EMPTY document group opens ready to receive the paste — the
 * caret waits in the empty plain editor, the placeholder visible. The §57
 * mode toggle and the byte-exact save contract are untouched; a failed
 * fetch degrades to the reveal-era closed panel (stats/toggle + the stored hint), never a dead editor (U52: the Copy now lives in the editor header).
 *
 * S2 (2026-12-30, markdown-import-and-preview.md §5; DECISIONS §217): a
 * document that IS Markdown (isMarkdownDoc, detected from the content — D7:
 * no new stored fields) gains a [Preview | Source] switch beside the Full
 * editor button and opens on Preview (D1): the WHOLE document styled
 * (MarkdownView), scrolling inside the panel's own capped container — the
 * 2-paragraph capped preview never applies to a Markdown document (neither
 * view, any length; Source keeps Save/Cancel at any length too). An
 * over-limit doc (> MARKDOWN_PREVIEW_LIMIT_BYTES) opens on Source with the
 * preview half speaking the "Show preview" affordance. Plain and Rich
 * documents render exactly today's panel, zero new controls.
 */
"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { ChevronDown, ChevronUp, Maximize2, Save, X } from "lucide-react";
import type { CallFn } from "@/lib/clavis/client";
import { useStrings } from "@/lib/clavis/i18n";
import type { Group } from "@/lib/clavis/types";
import { Btn, FieldHint, Modal, TextArea } from "../ui-bits";
import { Ix } from "../icons";
import { DocModeToggle, type DocMode } from "../editors/doc-mode-toggle";
import { RichTextEditor } from "../editors/rich-text-editor";
import { htmlFromRichDoc, isRichDoc, plainToRich, richDocFromHtml, richHasFormatting, richPlainText, richToPlain, sanitizeRich } from "../editors/rich-text";
import { isMarkdownDoc, MARKDOWN_PREVIEW_LIMIT_BYTES } from "../editors/markdown-detect";
import { MarkdownView } from "../editors/markdown-view";
import { MdViewToggle, type MdPanelView } from "../editors/md-view-toggle";

export interface DocumentPanelProps {
  group: Group;
  call: CallFn;
  readOnly: boolean;
  /** v1.14.0 (DECISIONS §56): opens the whole document in the full-modal
   *  editor. Receives the current inline draft so the session — including
   *  unsaved edits — continues in the bigger editor. */
  onOpenFullEditor?: (initialText: string | null) => void;
}

/** S2 (§5/§6): the panel's opening view for a freshly landed document —
 *  Preview for a Markdown document under the tested size, Source otherwise
 *  (an over-limit doc opens in Source with the "Show preview" affordance;
 *  a not-Markdown document is today's editor, which IS Source). */
function panelMdView(doc: string): MdPanelView {
  if (!isMarkdownDoc(doc)) return "source";
  return new TextEncoder().encode(doc).length > MARKDOWN_PREVIEW_LIMIT_BYTES ? "source" : "preview";
}

export function DocumentPanel({ group, call, readOnly, onOpenFullEditor }: DocumentPanelProps) {
  const t = useStrings();
  /* The document text lives in the backend only; both the copy fallback and
     the editor fetch it on demand ("getGroupDocument"), mirroring how the
     item editor fetches one value. */
  const [draft, setDraft] = useState<string | null>(null);
  const [mode, setMode] = useState<DocMode>("plain");
  /* The document as loaded — the dirty baseline (a mode round-trip that
     lands on the identical string is not dirty). */
  const [baseline, setBaseline] = useState<string | null>(null);
  /* U29: the fetch starts on mount — loading begins true so the first
     paint already speaks it. */
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  /* v1.15.0 (§57): the rich → plain formatting-loss guard. */
  const [confirmStrip, setConfirmStrip] = useState(false);
  const editRequestId = useRef(0);
  /* The custom-fields/document round (the owner's ask): the capped
   * preview shows the FIRST ~2 PARAGRAPHS with a Read more — never a
   * flat 300-character guillotine mid-sentence. Expanded flips to the
   * whole plain text (still read-only); the Full editor stays the way
   * to edit. Reset by the caller's key remount on every group change. */
  const [expanded, setExpanded] = useState(false);
  /* S2 (markdown-import-and-preview.md §5): a Markdown document's panel
   * view — "preview" (the whole document styled, D1) or "source" (today's
   * raw editor). Seeded with the document below: Preview by default,
   * Source when it is over the tested size or not Markdown at all. The
   * panel re-seeds on every remount (the manager's key={id-updatedAt}). */
  const [mdView, setMdView] = useState<MdPanelView>("source");

  const dirty = draft !== null && baseline !== null && draft !== baseline;

  /* UX Round 6 (A8, the owner's ask): a stored document whose PLAIN text
     exceeds 300 characters renders a capped read-only preview inline —
     no editing, no toolbar, no mode pair, no Save/Cancel for the long
     doc; the Full editor carries the whole document. The threshold is
     measured on the PLAIN text (the rich doc's richPlainText, the plain
     string itself) — never the HTML, never the sentinel. */
  const plainText = draft === null ? "" : isRichDoc(draft) ? richPlainText(draft) : draft;
  /* S2: Markdown is detected from the CURRENT draft every render (D7 — no
   * stored flag), so a Source edit that reshapes the document can flip the
   * switch in or out of existence; the chosen view state stays the user's.
   * Over-limit is measured on UTF-8 bytes (TextEncoder), the same byte
   * budget the import cap counts. */
  const md = draft !== null && isMarkdownDoc(draft);
  const overLimit = md && new TextEncoder().encode(draft).length > MARKDOWN_PREVIEW_LIMIT_BYTES;
  /* The 300-char cap NEVER applies to a Markdown document (neither view,
   * any length) — capped stays true only for non-Markdown docs. */
  const capped = !md && [...plainText].length > 300;
  /* The paragraph preview: split on blank lines (a rich doc's plain text
   * carries one paragraph per line — the §57 lossless rule — so a plain
   * split on \n\n covers both shapes); the preview keeps the first two
   * NON-EMPTY paragraphs, or fewer when the document is short. */
  const paragraphs = plainText
    .split(/\n\s*\n/)
    .map((s) => s.trim())
    .filter((s) => s !== "");
  const previewText = paragraphs.slice(0, 2).join("\n\n");
  const restCount = Math.max(0, [...plainText].length - [...previewText].length);

  /* U29: the mount fetch — the request-id guard kills a response that
     lands after an unmount or a re-run (the group editor remounts on every
     group change AND on every save — key={id-updatedAt} — so this effect
     re-seeds the panel with the freshly stored document each time). */
  useEffect(() => {
    const req = ++editRequestId.current;
    setLoading(true);
    void (async () => {
      const res = await call("getGroupDocument", { id: group.id });
      if (req !== editRequestId.current) return;
      setLoading(false);
      if (res.ok && typeof res.document === "string") {
        setDraft(res.document);
        setBaseline(res.document);
        setMode(isRichDoc(res.document) ? "rich" : "plain");
        /* S2: the Markdown view seeds with the document (Preview by default,
           Source over the limit or for non-Markdown). */
        setMdView(panelMdView(res.document));
      } else {
        /* A failed fetch degrades to the closed-era panel (no editor) —
           never a dead editor and never a fake empty one. */
        setDraft(null);
        setBaseline(null);
      }
    })();
  }, [group.id, call]);

  /* U29: the editor stays open — Cancel resets the draft to the stored
     baseline (the mode rides the draft string, so it resets with it);
     only the §57 strip guard closes. */
  function cancelEditing() {
    if (baseline !== null) {
      setDraft(baseline);
      setMode(isRichDoc(baseline) ? "rich" : "plain");
    }
    setConfirmStrip(false);
  }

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

  async function saveDocument() {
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
      /* The save bumps updatedAt → the manager re-keys the group editor →
         this panel remounts and re-fetches the stored document (the
         editor stays open with the fresh baseline — U29's edit-in-place
         close). The local state below is only the in-flight fallback. */
      setDraft(payload);
      setBaseline(payload);
    }
  }

  return (
    <section className="flex flex-col" style={{ gap: "var(--space-2)" }} aria-label={t.docPanel.storedAria}>
      {/* S7 + U29: the panel-level hint row renders only while the editor
          area does NOT (a failed fetch). UX Round 6 (A5, the owner's ask):
          the richHint sentence DIES — the failed-fetch row speaks the
          stored-verbatim note alone (still honest for both doc kinds). */}
      {!loading && draft === null ? (
        <FieldHint>
          {t.docPanel.storedVerbatim}
        </FieldHint>
      ) : null}

      {/* UX Round 6 (A4, the owner's rework): the stats glass-row DIES —
          the "N characters · M lines" meta rides the group editor's
          HEADING line as dim trailing metadata (group-editor.tsx's
          .clavis-title-meta, grafted this round); the panel leads with
          the options row instead. */}

      {/* U29: the editor renders immediately — the mount fetch seeds it.
          While loading the panel speaks the status line; the options row
          + toolbar + editor + Secret + save/cancel land under. */}
      {loading ? (
        <p className="t-muted" style={{ margin: 0, fontSize: "var(--text-sm)" }} role="status">
          {t.common.loading}
        </p>
      ) : draft !== null ? (
        <div className="flex flex-col" style={{ gap: "var(--space-2)" }}>
          {/* UX Round 6 (A4): ONE options row — the Plain/Rich pair joins
              the Full editor button (both editor-scoped controls; the row
              reads [Plain text | Rich text] [⤢ Full editor]). A4's third
              move: the Full editor leaves ghost for the GLASS family — a
              visible hairline border in both themes (the v1.36.0 outlined
              Copy's own treatment). A8: a capped (read-only) doc hides
              the mode pair — there is no mode to switch in a preview; the
              bordered Full editor stays (it IS the way to the document).
              v1.14.0 (§56): the button moves this editing session (draft
              included) into the full-modal editor; the inline session
              resets to the stored baseline so no stale draft can
              overwrite a save made up there. The mode travels inside the
              draft string itself (§57). Not disabled in read-only: it
              opens the read-only full view.
              S2 (§5): a MARKDOWN document leads the row with its
              [Preview | Source] pair — the row reads [Preview | Source]
              [⤢ Full editor]; the Plain/Rich pair joins it (before the
              Full editor button) ONLY inside Source, so a previewed doc
              shows exactly one switch. Non-Markdown docs: today's row,
              zero new controls. */}
          <div className="flex flex-wrap items-center justify-end" style={{ gap: "var(--space-2)", flexShrink: 0 }}>
            {md ? (
              <MdViewToggle
                pair="panelView"
                view={mdView}
                onChange={setMdView}
                disabled={saving}
                altPreviewLabel={overLimit ? t.markdown.showPreview : undefined}
              />
            ) : null}
            {!capped && !readOnly && !(md && mdView === "preview") ? (
              <DocModeToggle mode={mode} onChange={switchMode} disabled={readOnly || saving} />
            ) : null}
            {onOpenFullEditor ? (
              <Btn
                variant="glass"
                icon={Maximize2}
                label={t.docPanel.fullEditor}
                onClick={() => {
                  const carry = draft;
                  onOpenFullEditor(carry);
                  cancelEditing();
                }}
                disabled={saving}
                ariaLabel={t.docPanel.openFullEditor}
                title={t.docPanel.fullEditorTitle}
              />
            ) : null}
          </div>
          {md && mdView === "preview" ? (
            /* S2 (§5, D1): the Markdown document's PREVIEW — the whole
               document styled by MarkdownView, scrolling inside the
               panel's OWN capped container (the view itself never caps
               its height — the caller owns the scroll). This replaces the
               2-paragraph capped preview and its Read more entirely for
               Markdown documents: no editor, no Save/Cancel, no mode
               switch — the CURRENT draft renders, so a Source edit then a
               switch shows the edited text styled. Read-only documents
               sit here by default (it is the read path). The fenced code
               blocks carry their own Copy buttons through the panel's
               call seam (the §154 one-voice rule). */
            <div
              className="clavis-scroll"
              style={{ maxHeight: "calc(60dvh - var(--space-6))", overflowY: "auto" }}
            >
              <MarkdownView text={draft} call={call} />
            </div>
          ) : capped || (readOnly && !md) ? (
            /* The document round (the owner's ask): the read-only preview
               shows the FIRST ~2 PARAGRAPHS behind a Read more — never a
               flat 300-character cut mid-sentence. Collapsed shows the
               two-paragraph preview + the Read more button; expanded
               shows the whole plain text + Show less. No inline editing,
               no toolbar, no Save/Cancel for the long doc; the Full
               editor above stays the way to edit. The heading's stats
               (A4) still report the true full size. */
            <div className="flex flex-col" style={{ gap: "var(--space-2)" }}>
              <p
                className="glass-row"
                dir="auto"
                style={{ margin: 0, padding: "var(--space-3)", fontSize: "var(--text-sm)", lineHeight: "var(--leading-relaxed)", whiteSpace: "pre-wrap", wordBreak: "break-word" }}
              >
                {expanded ? plainText : previewText}
              </p>
              {(capped && !expanded && restCount > 0) || expanded ? (
                <button
                  type="button"
                  className="clavis-btn clavis-btn-ghost clavis-focusable clavis-btn-bare self-start"
                  onClick={() => setExpanded((v) => !v)}
                  aria-expanded={expanded}
                  style={{ padding: "var(--space-1) var(--space-2)", fontWeight: "var(--weight-regular)" }}
                >
                  <Ix icon={expanded ? ChevronUp : ChevronDown} size="sm" />
                  {expanded ? t.docPanel.showLess : t.docPanel.readMore}
                </button>
              ) : null}
            </div>
          ) : (
            <>
          {mode === "plain" ? (
            <TextArea
              font="value"
              dir="auto"
              /* U29: an EMPTY document opens ready to receive the paste —
                 the caret waits in the editor (a document with content
                 never steals focus from the list). */
              autoFocus={draft === "" && !readOnly}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              disabled={readOnly || saving}
              rows={14}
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
              rows={14}
            />
          )}
          {/* UX Round 6 (A5): the rich mode's helper sentence DIES here —
              the plain mode keeps its overwrite note (the round's scope
              default: ONLY the richHint sentence). */}
          {mode === "plain" ? (
            <FieldHint>
              {t.docPanel.overwriteNote}
            </FieldHint>
          ) : null}
            </>
          )}
          {/* UX Round 11 (the owner's ask): the Secret toggle DIES here —
              the toggle, its docSecretNote caption, and the clipboard-
              history exclusion behind them are gone entirely (Go side:
              document copies always ride the normal clipboard).
              S2 (§5): a Markdown document in PREVIEW shows no Save/Cancel
              (nothing is being edited); in Source it keeps them at ANY
              length — the 300-char cap never gated a Markdown doc. */}
          {!readOnly && !capped && !(md && mdView === "preview") ? (
            <div className="flex items-center" style={{ gap: "var(--space-2)" }}>
              <Btn
                variant="success"
                icon={Save}
                label={saving ? t.common.saving : t.docPanel.saveDocument}
                onClick={() => void saveDocument()}
                disabled={saving || !dirty}
              />
              <Btn variant="ghost" icon={X} label={t.common.cancel} onClick={cancelEditing} disabled={saving} />
            </div>
          ) : null}
        </div>
      ) : null}

      <Modal
        open={confirmStrip}
        onClose={() => setConfirmStrip(false)}
        title={t.doc.stripTitle}
        footer={
          <>
            <Btn variant="ghost" label={t.doc.stripKeep} onClick={() => setConfirmStrip(false)} />
            <Btn variant="danger" label={t.doc.stripConfirm} onClick={stripFormatting} />
          </>
        }
      >
        <p className="t-muted" style={{ margin: 0, fontSize: "var(--text-sm)", lineHeight: "var(--leading-relaxed)" }}>
          {t.doc.stripBody(group.name)}
        </p>
      </Modal>
    </section>
  );
}
