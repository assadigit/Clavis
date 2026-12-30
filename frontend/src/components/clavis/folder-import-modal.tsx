/**
 * CLAVIS — the folder import's review window
 * (docs/specs/markdown-import-and-preview.md §5, session S3).
 *
 * THE CONTRACT (this file): the engine and its two verbs
 * importFolderPreview / importFolderApply are on main since S1
 * (DECISIONS §213); this component is the review window the spec words:
 * titled "Import into <folder>", ONE ROW PER PICKED FILE (name, size,
 * status New / Duplicate / Can't import) with the duplicate choice ON THE
 * ROW and the "apply to all duplicates" checkbox; the primary "Import N
 * files" button and Cancel; the window still shows when there are no
 * problems, so the owner sees what will happen; after the import a toast
 * with added / replaced / skipped; the engine's limits (100 files, 10 MB
 * total) surface honestly in the window.
 *
 * THE ROW CODES ARE THE GO CONTRACT (internal/store/folderimport.go),
 * worded in the dictionary's folderImport.* section — S3 never touches
 * the Go side:
 *   status: new | duplicate | cantImport
 *   reasons (cantImport): empty | notText | tooManyFiles | overSizeLimit
 *                         | unsupported | brokenHeader
 *   duplicate reasons:   identical | differentText | existingNotDocument
 *   choices: skip | replace | keepBoth
 *   summary: added / replaced / skipped / cantImport
 *
 * Two recorded edges word honestly (§213, never fixed engine-side):
 *   - a file whose front matter carries a type: key Clavis does not
 *     understand is "Can't import" (reasonBrokenHeader words it);
 *   - a picked file literally named "Name (2).md" beside "Name.md" lands
 *     as "Name (2) (2)" — keep-both's own numbering (keepBothHint words
 *     the numbering; the row shows the name the entry would get).
 *
 * A read-only vault still gets the review (the engine allows the
 * preview), but the Import button stands disabled: the engine refuses the
 * apply for a vault it cannot write (assertWritable, the same refusal
 * family as the app lock's 423 — a window that offered the write would
 * be a lie). A failed preview toasts Go's own refusal words and closes —
 * never a fabricated review list.
 *
 * S3 (DECISIONS §217's split): sub-agent A filled this file in (the
 * render below + the tests beside it); sub-agent B wires the callers
 * (the folder view header's Import button, the folder's right-click
 * "Import files…") against exactly the props below — the shape is the
 * contract, do not change it without telling the lead.
 */
"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { toast } from "sonner";
import { Check } from "lucide-react";
import type { CallFn } from "@/lib/clavis/client";
import type { Strings } from "@/lib/clavis/locales/en";
import { useStrings } from "@/lib/clavis/i18n";
import { Btn, CheckBox, Modal } from "./ui-bits";

/** One picked file, as the engine's FolderImportFile: the name as picked
 *  and the decoded text. The caller (the hidden file input's change) reads
 *  the files; this component never touches the disk. */
export interface FolderImportFilePayload {
  name: string;
  content: string;
}

/** The Go contract's FolderImportRow, verbatim (internal/store/
 *  folderimport.go) — one line of the review list. */
export interface FolderImportRow {
  index: number;
  name: string;
  size: number;
  status: "new" | "duplicate" | "cantImport";
  /** cantImport's reason code, or the duplicate reason code. */
  reason?: string;
  kind: "document" | "item" | "group" | "";
  /** The name the new entry would get. */
  entryName: string;
  existingKind?: "document" | "item" | "group";
  existingName?: string;
  /** The twin is an earlier picked file, not a live entry. */
  twinIsPicked?: boolean;
  /** The choices offered on a duplicate row; else empty. */
  choices: string[];
  /** The default choice on a duplicate row; else "". */
  default: string;
}

/** The Go contract's FolderImportPreview: the rows in picked order plus
 *  the counts. */
export interface FolderImportPreview {
  rows: FolderImportRow[];
  new: number;
  duplicates: number;
  cantImport: number;
}

/** The Go contract's FolderImportSummary: what the apply did. */
export interface FolderImportSummary {
  added: number;
  replaced: number;
  skipped: number;
  cantImport: number;
}

export interface FolderImportModalProps {
  open: boolean;
  /** The folder the files import into (filter.view === "category"'s id). */
  folderId: string;
  /** The folder's display name (the window's title). */
  folderName: string;
  /** The picked files, as read by the caller. */
  files: FolderImportFilePayload[];
  call: CallFn;
  readOnly: boolean;
  /** Cancel / the scrim / Esc: nothing happened, nothing was written. */
  onClose: () => void;
}

/* ---- the contract's codes, worded from the dictionary ---- */

/** The "Can't import" reason codes → their words. An unknown code (a Go
 *  build the dictionary does not know) words nothing — never invented. */
function cantImportWord(t: Strings, reason: string): string {
  switch (reason) {
    case "empty":
      return t.folderImport.reasonEmpty;
    case "notText":
      return t.folderImport.reasonNotText;
    case "tooManyFiles":
      return t.folderImport.reasonTooManyFiles;
    case "overSizeLimit":
      return t.folderImport.reasonOverSizeLimit;
    case "unsupported":
      return t.folderImport.reasonUnsupported;
    case "brokenHeader":
      return t.folderImport.reasonBrokenHeader;
    default:
      return "";
  }
}

/** The duplicate reason codes (§4's table rows) → their words. */
function duplicateWord(t: Strings, reason: string): string {
  switch (reason) {
    case "identical":
      return t.folderImport.dupIdentical;
    case "differentText":
      return t.folderImport.dupDifferent;
    case "existingNotDocument":
      return t.folderImport.dupNotDocument;
    default:
      return "";
  }
}

/** The three choices → their words (Skip / Replace / Keep both). */
function choiceWord(t: Strings, choice: string): string {
  switch (choice) {
    case "skip":
      return t.folderImport.choiceSkip;
    case "replace":
      return t.folderImport.choiceReplace;
    case "keepBoth":
      return t.folderImport.choiceKeepBoth;
    default:
      return "";
  }
}

/** The file's name minus its one extension — the engine's own BaseName
 *  rule (the last dot, and only when it is not the leading one), with
 *  the .txt path's trim. The "as <name>" line shows exactly when the
 *  entry's name differs from this. */
function fileBaseName(name: string): string {
  const dot = name.lastIndexOf(".");
  return (dot > 0 ? name.slice(0, dot) : name).trim();
}

/** The segmented choice pair (the settings' ChoicePair shape: aria-pressed
 *  buttons, the brand fill on the active one) with the folder import's
 *  skip/replace/keepBoth vocabulary — rendering only the choices the row
 *  (or the apply-to-all row) offers, the value preselected. */
function ChoiceButtons({
  offered,
  value,
  onChange,
  ariaLabel,
}: {
  offered: string[];
  value: string;
  onChange: (choice: string) => void;
  ariaLabel: string;
}) {
  const t = useStrings();
  const style = (active: boolean): CSSProperties => ({
    /* D3: the active segment is the brand-fill state — the contract's
       brand/surface/border names (choice-pair.tsx's own). */
    background: active ? "var(--brand-primary)" : "var(--surface-list)",
    color: active ? "var(--content-inverse)" : "var(--content-primary)",
    borderColor: active ? "transparent" : "var(--border-default)",
  });
  return (
    <span className="flex items-center" style={{ gap: "var(--space-1)", flexShrink: 0 }} role="group" aria-label={ariaLabel}>
      {offered.map((choice) => (
        <button
          key={choice}
          type="button"
          className="clavis-btn"
          style={style(value === choice)}
          onClick={() => onChange(choice)}
          aria-pressed={value === choice}
        >
          {choiceWord(t, choice)}
        </button>
      ))}
    </span>
  );
}

/** The row's status chip — New / Duplicate / Can't import on the quiet
 *  status-subtle surfaces (the D1-gated --text-on-subtle pairs; the
 *  update-card's up-to-date chip shape). */
function StatusChip({ status }: { status: FolderImportRow["status"] }) {
  const t = useStrings();
  const word =
    status === "new"
      ? t.folderImport.statusNew
      : status === "duplicate"
        ? t.folderImport.statusDuplicate
        : t.folderImport.statusCantImport;
  const surface =
    status === "new"
      ? "var(--status-info-subtle-bg)"
      : status === "duplicate"
        ? "var(--status-warning-subtle-bg)"
        : "var(--status-danger-subtle-bg)";
  return (
    <span
      style={{
        background: surface,
        borderRadius: "var(--radius-chip)",
        padding: "var(--space-1) var(--space-2)",
        fontSize: "var(--text-xs)",
        color: "var(--content-primary)",
        flexShrink: 0,
      }}
    >
      {word}
    </span>
  );
}

/** The review window: one row per picked file, the duplicate choices on
 *  the rows, the apply-to-all checkbox, and the Import N files / Cancel
 *  pair. */
export function FolderImportModal({
  open,
  folderId,
  folderName,
  files,
  call,
  readOnly,
  onClose,
}: FolderImportModalProps) {
  const t = useStrings();
  /* The review list — null while it loads. */
  const [preview, setPreview] = useState<FolderImportPreview | null>(null);
  /* The duplicate resolution's two stores, the Settings import's shape:
   * the apply-to-all checkbox + its global choice, and the per-row
   * overrides (a row the owner never touched rides its default). */
  const [applyAll, setApplyAll] = useState(false);
  const [globalChoice, setGlobalChoice] = useState("skip");
  const [choices, setChoices] = useState<Record<number, string>>({});
  const [applyBusy, setApplyBusy] = useState(false);

  /* The latest closer, held in a ref so a parent's inline onClose
     identity never re-triggers the load (the Modal's own render-time ref
     read is the house pattern); the request id drops a superseded
     answer (a new batch opened before the old preview resolved). */
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const loadReq = useRef(0);

  useEffect(() => {
    if (!open || files.length === 0) return;
    const req = ++loadReq.current;
    setPreview(null);
    setApplyAll(false);
    setGlobalChoice("skip");
    setChoices({});
    void (async () => {
      const res = await call("importFolderPreview", { folderId, files });
      if (req !== loadReq.current) return;
      if (!res.ok) {
        /* Go's refusal words (the lock's 423, an unknown folder) — the
           toast speaks them and the caller closes: never a fake window. */
        toast.error(res.error);
        onCloseRef.current();
        return;
      }
      /* The envelope's preview field carries the lead's named
         FolderImportPreviewPayload (client.ts, M0.5) — the same Go
         contract, worded here through this file's own exported types. */
      setPreview(res.preview as FolderImportPreview);
    })();
  }, [open, folderId, files, call]);

  const rows = preview?.rows ?? [];
  const duplicates = preview?.duplicates ?? 0;
  /* N: the files that will actually be processed (new + duplicates). */
  const importable = rows.filter((r) => r.status === "new" || r.status === "duplicate").length;
  const duplicateRows = rows.filter((r) => r.status === "duplicate");

  /* The choice a locked row shows (and the engine takes) under
     apply-to-all: the global choice where the row offers it, else the
     row's default — the engine's own folderImportVerb rule. */
  function effectiveChoice(row: FolderImportRow): string {
    return row.choices.includes(globalChoice) ? globalChoice : row.default;
  }

  async function applyImport() {
    if (preview === null || applyBusy || readOnly || importable === 0) return;
    setApplyBusy(true);
    const resolution: Record<string, unknown> = applyAll
      ? { applyToAll: true, choice: globalChoice }
      : {
          applyToAll: false,
          perFile: duplicateRows.map((r) => ({
            index: r.index,
            choice: choices[r.index] ?? r.default,
          })),
        };
    const res = await call("importFolderApply", { folderId, files, resolution });
    setApplyBusy(false);
    if (res.ok && res.summary) {
      /* The envelope's named FolderImportSummaryPayload (client.ts, M0.5)
         — this file's own exported shape of the same Go contract. */
      const s = res.summary as FolderImportSummary;
      toast.success(t.folderImport.importedToast(s.added, s.replaced, s.skipped));
      onCloseRef.current();
    } else if (!res.ok) {
      /* A failed apply changed nothing (all or nothing) — Go's words,
         the window stays open for another try. */
      toast.error(res.error);
    }
  }

  return (
    <Modal
      open={open && files.length > 0}
      onClose={onClose}
      title={t.folderImport.title(folderName)}
      width="min(640px, calc(100vw - var(--space-6)))"
      footer={
        <>
          <Btn variant="ghost" label={t.common.cancel} onClick={onClose} disabled={applyBusy} />
          <Btn
            variant="primary"
            icon={Check}
            label={t.folderImport.importN(importable)}
            onClick={() => void applyImport()}
            disabled={applyBusy || readOnly || preview === null || importable === 0}
          />
        </>
      }
    >
      {preview === null ? (
        <p style={{ margin: 0, fontSize: "var(--text-sm)" }}>{t.common.loading}</p>
      ) : (
        <div className="flex flex-col" style={{ gap: "var(--space-3)" }}>
          {duplicates > 0 ? (
            <CheckBox checked={applyAll} onChange={setApplyAll} label={t.common.applyToAll} />
          ) : null}
          {applyAll ? (
            /* The apply-to-all row: the THREE-choice pair (a row that does
               not offer the chosen one falls back to its own default —
               the engine's rule, shown honestly on the locked rows). */
            <div
              className="glass-row flex items-center"
              style={{ gap: "var(--space-2)", padding: "var(--space-2) var(--space-3)" }}
            >
              <span className="flex-1" style={{ fontSize: "var(--text-sm)" }}>
                {t.folderImport.forEvery}
              </span>
              <ChoiceButtons
                offered={["skip", "replace", "keepBoth"]}
                value={globalChoice}
                onChange={setGlobalChoice}
                ariaLabel={t.folderImport.forEvery}
              />
            </div>
          ) : null}
          {rows.map((row) => (
            <div
              key={row.index}
              className="glass-row flex flex-wrap items-center"
              style={{ gap: "var(--space-2)", padding: "var(--space-2) var(--space-3)" }}
            >
              <span className="flex min-w-0 flex-1 flex-col" style={{ gap: "calc(var(--space-1) / 2)" }}>
                <span className="flex min-w-0 flex-wrap items-center" style={{ gap: "var(--space-2)" }}>
                  <span
                    className="truncate"
                    dir="auto"
                    style={{ fontSize: "var(--text-sm)", fontWeight: "var(--weight-medium)" }}
                  >
                    {row.name}
                  </span>
                  <span className="t-muted" style={{ fontSize: "var(--text-xs)", flexShrink: 0 }}>
                    {t.settings.bytes(row.size)}
                  </span>
                  <StatusChip status={row.status} />
                </span>
                {row.status === "cantImport" ? (
                  <span className="t-muted" style={{ fontSize: "var(--text-xs)" }}>
                    {cantImportWord(t, row.reason ?? "")}
                  </span>
                ) : null}
                {row.status === "duplicate" ? (
                  <span className="t-muted" style={{ fontSize: "var(--text-xs)" }}>
                    {duplicateWord(t, row.reason ?? "")} —{" "}
                    {row.twinIsPicked
                      ? t.folderImport.duplicatePicked(row.existingName ?? "")
                      : t.folderImport.duplicateOf(row.existingName ?? "")}
                  </span>
                ) : null}
                {row.status !== "cantImport" && row.entryName.trim() !== fileBaseName(row.name) ? (
                  <span className="t-muted" dir="auto" style={{ fontSize: "var(--text-xs)" }}>
                    {t.folderImport.entryAs(row.entryName)}
                  </span>
                ) : null}
              </span>
              {row.status === "duplicate" ? (
                applyAll ? (
                  /* Locked to the global choice: the muted word of what
                     the engine will actually take with this row. */
                  <span className="t-muted" style={{ fontSize: "var(--text-xs)", flexShrink: 0 }}>
                    {choiceWord(t, effectiveChoice(row))}
                  </span>
                ) : (
                  <ChoiceButtons
                    offered={row.choices}
                    value={choices[row.index] ?? row.default}
                    onChange={(choice) => setChoices((prev) => ({ ...prev, [row.index]: choice }))}
                    ariaLabel={row.name}
                  />
                )
              ) : null}
            </div>
          ))}
          {importable === 0 ? (
            <p className="t-muted" style={{ margin: 0, fontSize: "var(--text-xs)" }}>
              {t.folderImport.nothingImportable}
            </p>
          ) : null}
          {/* The engine's limits and the two recorded §213 edges, worded
              once, quietly, at the bottom of the window. */}
          <p className="t-muted" style={{ margin: 0, fontSize: "var(--text-xs)" }}>
            {t.folderImport.limitsNote}
          </p>
          <p className="t-muted" style={{ margin: 0, fontSize: "var(--text-xs)" }}>
            {t.folderImport.keepBothHint} {t.folderImport.replaceHint}
          </p>
        </div>
      )}
    </Modal>
  );
}
