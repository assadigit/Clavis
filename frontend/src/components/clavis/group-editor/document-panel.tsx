/**
 * CLAVIS — the document panel of an open whole-document group (v1.5.0,
 * DECISIONS.md §40; dual-mode since v1.15.0, §57).
 *
 * MODE 1 "Paste whole document": the group IS one verbatim pasted file.
 * This panel shows the ONE prominent Copy button that hands back the
 * document as clean PLAIN text (backend-side copy with the §5.2 privacy
 * formats; rich documents are stripped to their words by the backend), the
 * size stats, the Secret toggle (clipboard-history exclusion) and the
 * re-paste editor that saves over the stored document byte-exact.
 *
 * v1.15.0: the editor is dual-mode — the plain byte-exact TextArea, or the
 * rich WYSIWYG editor (Bold/Italic/Emoji/Alignment…). The mode lives in the
 * stored string (the rich sentinel), so the "Full editor" carry needs no
 * extra plumbing and a plain document never changes form until the owner
 * flips the switch. Rich → plain with formatting present asks first.
 *
 * S7 (2026-12-17, MASTER-SPEC "Document"): targeted polish only — the
 * panel-level hint row hides while the editor is open (the editor carries
 * its own mode hint; a rich document showed the same sentence twice). The
 * copy button, stats, save/cancel semantics and the byte-exact contract
 * are untouched.
 */
"use client";

import { useRef, useState } from "react";
import { toast } from "sonner";
import { Copy, FileText, Maximize2, Pencil, Save, X } from "lucide-react";
import type { CallFn } from "@/lib/clavis/client";
import { useStrings } from "@/lib/clavis/i18n";
import type { Group } from "@/lib/clavis/types";
import { ManualCopyModal } from "../manual-copy-modal";
import { Ix } from "../icons";
import { Btn, FieldHint, Modal, TextArea, Toggle } from "../ui-bits";
import { DocModeToggle, type DocMode } from "../editors/doc-mode-toggle";
import { RichTextEditor } from "../editors/rich-text-editor";
import { htmlFromRichDoc, isRichDoc, plainToRich, richDocFromHtml, richHasFormatting, richToPlain, sanitizeRich } from "../editors/rich-text";

export interface DocumentPanelProps {
  group: Group;
  call: CallFn;
  readOnly: boolean;
  /** Live doc stats from the redacted state (no text travels in state). */
  docChars: number;
  docLines: number;
  /** v1.14.0 (DECISIONS §56): opens the whole document in the full-modal
   *  editor. Receives the current inline draft so the session — including
   *  unsaved edits — continues in the bigger editor. */
  onOpenFullEditor?: (initialText: string | null) => void;
}

export function DocumentPanel({ group, call, readOnly, docChars, docLines, onOpenFullEditor }: DocumentPanelProps) {
  const t = useStrings();
  /* The document text lives in the backend only; both the copy fallback and
     the editor fetch it on demand ("getGroupDocument"), mirroring how the
     item editor fetches one value. */
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<string | null>(null);
  const [mode, setMode] = useState<DocMode>("plain");
  /* The document as loaded — the dirty baseline (a mode round-trip that
     lands on the identical string is not dirty). */
  const [baseline, setBaseline] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [manual, setManual] = useState<string | null>(null);
  /* v1.15.0 (§57): the rich → plain formatting-loss guard. */
  const [confirmStrip, setConfirmStrip] = useState(false);
  const editRequestId = useRef(0);

  const dirty = draft !== null && baseline !== null && draft !== baseline;

  async function copyDocument() {
    /* Backend-side copy: the document's bytes never enter the webview on
       the success path; the §5.2 privacy formats apply when Secret is on.
       Rich documents are stripped to plain text by the backend (§57).
       §129 R1b: one voice — the note replaces the label on a secret
       copy; a plain copy keeps its entry label. */
    const res = await call("copy", { kind: "group", id: group.id });
    if (res.ok && res.copied) {
      toast.success(
        res.containsSecret
          ? t.copy.copiedSecretNote
          : res.lineCount != null
            ? t.copy.copiedEntryLines(group.name, res.lineCount)
            : t.copy.copiedEntry(group.name)
      );
      return;
    }
    /* Fallback: fetch the exact payload and hand it over pre-selected. */
    const doc = await call("getGroupDocument", { id: group.id });
    if (doc.ok && typeof doc.document === "string") {
      setManual(doc.document);
    }
  }

  async function startEditing() {
    if (editing) return;
    setEditing(true);
    setLoading(true);
    const req = ++editRequestId.current;
    const res = await call("getGroupDocument", { id: group.id });
    if (req !== editRequestId.current) return;
    setLoading(false);
    if (res.ok && typeof res.document === "string") {
      setDraft(res.document);
      setBaseline(res.document);
      setMode(isRichDoc(res.document) ? "rich" : "plain");
    } else {
      setEditing(false);
    }
  }

  function cancelEditing() {
    editRequestId.current++;
    setEditing(false);
    setDraft(null);
    setBaseline(null);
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
      setEditing(false);
      setDraft(null);
      setBaseline(null);
    }
  }

  return (
    <section className="flex flex-col" style={{ gap: "var(--space-2)" }} aria-label={t.docPanel.storedAria}>
      {/* THE copy button — one prominent affordance for the whole payload. */}
      <Btn
        variant="primary"
        icon={Copy}
        label={t.docPanel.copyDocument}
        onClick={() => void copyDocument()}
        disabled={readOnly}
        title={t.docPanel.copyPlainTitle}
        ariaLabel={t.docPanel.copyEntire}
        style={{ alignSelf: "flex-start", minWidth: "calc(var(--space-6) * 8)" }}
      />
      {/* S7 (MASTER-SPEC "Document": targeted polish only): this panel-level
          hint row hides while the editor is open — the editor carries its
          own mode hint directly under the text area, and for a rich
          document the SAME sentence rendered twice (panel row + editor
          row). One hint stays visible at all times; the words are
          untouched. */}
      {!editing ? (
        <FieldHint>
          {group.docRich
            ? t.doc.richHint
            : t.docPanel.storedVerbatim}
        </FieldHint>
      ) : null}

      <div className="glass-row flex flex-wrap items-center" style={{ gap: "var(--space-2)", padding: "var(--space-2) var(--space-3)" }}>
        <Ix icon={FileText} size="sm" style={{ color: "var(--color-accent-text)", flexShrink: 0 }} />
        <span style={{ fontSize: "var(--text-xs)", fontWeight: "var(--weight-medium)" }}>
          {t.doc.stats(docChars, docLines)}
        </span>
        {!readOnly && !editing ? (
          <Btn
            variant="ghost"
            icon={Pencil}
            label={t.docPanel.editDocument}
            onClick={() => void startEditing()}
            ariaLabel={t.docPanel.replaceDocument}
            style={{ marginInlineStart: "auto",   /* logical (§120): far end in either direction */ padding: "calc(var(--space-1) / 2) var(--space-2)" }}
          />
        ) : null}
      </div>

      <Toggle
        checked={group.isSecret ?? true}
        onChange={(v) => void call("updateGroup", { id: group.id, patch: { isSecret: v } })}
        label={t.editorFields.secret}
        note={t.groupEditor.docSecretNote}
        disabled={readOnly}
      />

      {editing ? (
        <div className="flex flex-col" style={{ gap: "var(--space-2)" }}>
          {/* v1.16.0: the row that carried the bold "Replace document" label
              and the disabled "Loaded/Edited" chip (owner request: both
              removed). What remains is the §56 launch button, right-aligned;
              with no handler wired the row renders nothing at all. */}
          {onOpenFullEditor ? (
            <div className="flex items-center justify-end" style={{ gap: "var(--space-1)", flexShrink: 0 }}>
              {/* v1.14.0 (§56): the launch button at the owner's marked spot —
                  moves this editing session (draft included) into the
                  full-modal editor; the inline session closes so no stale
                  draft can overwrite a save made up there. The mode travels
                  inside the draft string itself (§57). */}
              <Btn
                variant="ghost"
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
            </div>
          ) : null}
          {loading || draft === null ? (
            <p className="t-muted" style={{ margin: 0, fontSize: "var(--text-sm)" }} role="status">
              {t.common.loading}
            </p>
          ) : (
            <>
              <DocModeToggle mode={mode} onChange={switchMode} disabled={readOnly || saving} />
              {mode === "plain" ? (
                <TextArea
                  font="mono"
                  dir="auto"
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
              <FieldHint>
                {mode === "rich"
                  ? t.doc.richHint
                  : t.docPanel.overwriteNote}
              </FieldHint>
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
            </>
          )}
        </div>
      ) : null}

      <ManualCopyModal
        open={manual !== null}
        title={t.manualCopy.withName(group.name)}
        text={manual ?? ""}
        onClose={() => setManual(null)}
      />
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
