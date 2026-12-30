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
 * STUB (the lead's contract-first pattern, §217's own): sub-agent A fills
 * this file in (the render and the tests); sub-agent B wires the callers
 * (the folder view header's Import button, the folder's right-click
 * "Import files…") against exactly the props below — the shape is the
 * contract, do not change it without telling the lead.
 */
"use client";

import type { CallFn } from "@/lib/clavis/client";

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

/** The review window (the STUB — sub-agent A fills this in). */
export function FolderImportModal(_props: FolderImportModalProps): null {
  return null;
}
