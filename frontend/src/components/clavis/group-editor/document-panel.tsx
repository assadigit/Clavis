/**
 * CLAVIS — the document panel of an open whole-document group (v1.5.0,
 * DECISIONS.md §40; dual-mode since v1.15.0, §57).
 *
 * MODE 1 "Paste whole document": the group IS one verbatim pasted file.
 * This panel shows the size stats, the Secret toggle (clipboard-history
 * exclusion) and the editor that saves over the stored document
 * byte-exact. UX Round 5 (U52, the owner's ask): the ONE prominent Copy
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
 */
"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Maximize2, Save, X } from "lucide-react";
import type { CallFn } from "@/lib/clavis/client";
import { useStrings } from "@/lib/clavis/i18n";
import type { Group } from "@/lib/clavis/types";
import { Btn, FieldHint, Modal, TextArea, Toggle } from "../ui-bits";
import { DocModeToggle, type DocMode } from "../editors/doc-mode-toggle";
import { RichTextEditor } from "../editors/rich-text-editor";
import { htmlFromRichDoc, isRichDoc, plainToRich, richDocFromHtml, richHasFormatting, richPlainText, richToPlain, sanitizeRich } from "../editors/rich-text";

export interface DocumentPanelProps {
  group: Group;
  call: CallFn;
  readOnly: boolean;
  /** v1.14.0 (DECISIONS §56): opens the whole document in the full-modal
   *  editor. Receives the current inline draft so the session — including
   *  unsaved edits — continues in the bigger editor. */
  onOpenFullEditor?: (initialText: string | null) => void;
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

  const dirty = draft !== null && baseline !== null && draft !== baseline;

  /* UX Round 6 (A8, the owner's ask): a stored document whose PLAIN text
     exceeds 300 characters renders a capped read-only preview inline —
     no editing, no toolbar, no mode pair, no Save/Cancel for the long
     doc; the Full editor carries the whole document. The threshold is
     measured on the PLAIN text (the rich doc's richPlainText, the plain
     string itself) — never the HTML, never the sentinel. */
  const plainText = draft === null ? "" : isRichDoc(draft) ? richPlainText(draft) : draft;
  const capped = [...plainText].length > 300;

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
              opens the read-only full view. */}
          <div className="flex flex-wrap items-center justify-end" style={{ gap: "var(--space-2)", flexShrink: 0 }}>
            {!capped && !readOnly ? (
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
          {capped || readOnly ? (
            /* UX Round 6 (A8): the read-only capped preview — the first 300
               plain-text characters + an ellipsis. No inline editing, no
               toolbar, no Save/Cancel for the long doc; the Full editor
               above carries the whole document. The heading's stats (A4)
               still report the true full size. */
            <p
              className="glass-row"
              dir="auto"
              style={{ margin: 0, padding: "var(--space-3)", fontSize: "var(--text-sm)", lineHeight: "var(--leading-relaxed)", whiteSpace: "pre-wrap", wordBreak: "break-word" }}
            >
              {/* The owner's round-7 ask: the first 300 characters, no more
                  scrolling — the preview renders its natural height (the
                  maxHeight/overflowY box died with it); the Full editor
                  above still carries the whole document. */}
              {[...plainText].slice(0, 300).join("")}…
            </p>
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
              rows={12}
              spellCheck={false}
              aria-label={t.docPanel.contentAria}
              placeholder={t.docPanel.pastePlaceholder}
              style={{ fontSize: "var(--text-sm)" }}
            />
          ) : (
            <RichTextEditor
              value={htmlFromRichDoc(draft)}
              onChange={(html) => setDraft(richDocFromHtml(html))}
              disabled={readOnly || saving}
              ariaLabel={t.docPanel.contentLabel}
              placeholder={t.docPanel.richPlaceholder}
              rows={12}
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
          {/* UX Round 6 (A4, move 4): the Secret toggle renders UNDER the
              editor (between it and the Save/Cancel row) — was above the
              editor. Label + docSecretNote caption + updateGroup verb
              unchanged; rendered for capped docs too (a group setting,
              not doc editing). */}
          <Toggle
            checked={group.isSecret ?? true}
            onChange={(v) => void call("updateGroup", { id: group.id, patch: { isSecret: v } })}
            label={t.editorFields.secret}
            note={t.groupEditor.docSecretNote}
            disabled={readOnly}
          />
          {!readOnly && !capped ? (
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
