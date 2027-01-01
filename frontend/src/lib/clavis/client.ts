/**
 * CLAVIS — desktop transport (Wails runtime).
 *
 * Same exported API as the web client so the UI components work unchanged:
 * fetchState, apiCall, downloadExport. All calls go through Call.ByName to
 * the Go service (package main, struct Clavis). Item values never cross to
 * the UI: copying is executed by the backend, which also applies the
 * Windows clipboard-privacy formats; nothing here is logged.
 */
import { Call } from "@wailsio/runtime";
import { currentStrings } from "@/lib/clavis/i18n";
import type { ClavisState, SharedDuplicateCluster } from "@/lib/clavis/types";

export interface BackupPreview {
  valid: boolean;
  error?: string;
  incoming: { items: number; groups: number; categories: number };
  /** UI-audit round 1 Phase 4: set when the file is a clavis-fragment
   * (a partial export that merges). */
  fragment?: { type: "item" | "group"; id?: string; name: string };
}

export interface FilesPreview {
  conflicts: import("@/lib/clavis/types").ImportConflict[];
  parsedCount: number;
}

/** "importFolderPreview" (S1, DECISIONS §213): the review list — the
 *  Go contract's FolderImportPreview (internal/store/folderimport.go),
 *  one row per picked file with the status/reason/choice codes the UI
 *  words. */
export interface FolderImportPreviewPayload {
  rows: {
    index: number;
    name: string;
    size: number;
    status: "new" | "duplicate" | "cantImport";
    reason?: string;
    kind: string;
    entryName: string;
    existingKind?: string;
    existingName?: string;
    twinIsPicked?: boolean;
    choices: string[];
    default: string;
  }[];
  new: number;
  duplicates: number;
  cantImport: number;
}

/** The Settings import family's summary (importBackup / importFiles):
 *  added / updated / skipped. */
export interface ImportSummaryPayload {
  added: number;
  updated: number;
  skipped: number;
}

/** "importFolderApply": the summary — what the apply did (added /
 *  replaced / skipped / can't-import). */
export interface FolderImportSummaryPayload {
  added: number;
  replaced: number;
  skipped: number;
  cantImport: number;
}

/** Envelope returned by every API call (mirrors the web edition). */
export interface ApiResult {
  ok: boolean;
  status: number;
  error?: string;
  state?: ClavisState;
  id?: string;
  undoToken?: string;
  /** "copy": did the value reach the clipboard (written by the backend)? */
  copied?: boolean;
  lineCount?: number;
  containsSecret?: boolean;
  /** "getValue" / "getGroupDocument" / "getGroupCopyText": on-demand
   *  payloads for the edit form and the manual-copy fallback. getValue's
   *  payload grew in v1.17.0 (§59): the item's custom fields ride along
   *  with the value (field values are secret-class in state, fetched here). */
  value?: string;
  fields?: import("@/lib/clavis/types").CustomField[];
  document?: string;
  text?: string;
  /** "contentMatches" (§71 W2, v1.26.0 + UX Round 2 S3/U18): the
   *  full-content scope's match IDS — and, for NON-SECRET, displayable
   *  items only, the Go-derived SNIPPETS (bounded text + rune ranges;
   *  the §134 envelope's S3 extension, derived server-side, never
   *  here). The instant engine merges the ids into its candidate pool
   *  at the note tier; the frontend never asks when the scope toggle is
   *  ON. */
  ids?: string[];
  snippets?: Record<string, ContentSnippetPayload>;
  summary?: ImportSummaryPayload | FolderImportSummaryPayload;
  preview?: BackupPreview | FilesPreview | FolderImportPreviewPayload;
  /** "detectSharedDuplicates": the backend scan result (v1.8.0 §48) —
   *  name-only summaries, never values. */
  clusters?: SharedDuplicateCluster[];
  /** The at-rest vault verbs (docs/specs/at-rest-vault-encryption.md,
   *  S2): recoveryFile carries the recovery key file's BYTES as base64
   *  (DECISIONS §201 — binary never rides a JSON string; the shell's
   *  save dialog writes the decoded bytes); password is vaultSeal's
   *  ONCE-shown generated password (the generated case's only
   *  crossing, never persisted); sealed is vaultSealCommit's answer. */
  recoveryFile?: string;
  password?: string;
  sealed?: boolean;
  /** The clipboard history's answers (docs/specs/clipboard-history.md, the
   *  S1 contract): "clipHistoryGet" → the per-PC switch + the list
   *  (previews and ids only — never the copied text); "clipHistorySetEnabled"
   *  → the switch after the change. */
  enabled?: boolean;
  items?: import("@/lib/clavis/types").ClipHistoryItem[];
}

/** One Go-derived content snippet (UX Round 2 S3, U18/U19): a bounded
 *  window around the first match (~64 runes of context) with the matched
 *  word's highlight ranges as RUNE indices into text. Derived in Go
 *  (internal/search/snippet.go) for non-secret, displayable items only —
 *  the frontend renders it, it never derives it. */
export interface ContentSnippetPayload {
  text: string;
  ranges: { start: number; end: number }[];
}

export type CallFn = (
  action: string,
  payload?: Record<string, unknown>
) => Promise<ApiResult>;

export async function fetchState(): Promise<ClavisState> {
  try {
    const state = (await Call.ByName("main.Clavis.GetState")) as ClavisState & {
      osTransparency?: boolean;
    };
    if (!state || !state.data) throw new Error("no state");
    return state;
  } catch {
    throw new Error("Could not load your Clavis data.");
  }
}

export async function apiCall(
  action: string,
  payload: Record<string, unknown> = {}
): Promise<ApiResult> {
  try {
    const res = (await Call.ByName(
      "main.Clavis.Dispatch",
      action,
      JSON.stringify(payload)
    )) as ApiResult;
    return { ...res, status: res.ok ? 200 : res.status ?? 400 };
  } catch (err) {
    return { ok: false, status: 0, error: String((err as Error)?.message ?? err) };
  }
}

/* v1.23.0 (the vault round): the vault verbs have NO wrappers here — the
 * Manager rides its call() prop (the one seam), whose action names
 * ("createVault"/"renameVault"/"switchVault"/"removeVault") are the ones
 * the Go Dispatch passthrough and the dev harness's fake backend both
 * speak. platform.ts keeps listVaults (the exported method the migration
 * notice reads at boot). */

export type ExportWhat =
  | "backup"
  | "item-md"
  | "group-md"
  | "item-txt"
  | "group-txt"
  | "item-json"
  | "group-json";

/** Export through the Windows save dialog. */
export async function downloadExport(what: ExportWhat, id?: string): Promise<void> {
  const { toast } = await import("sonner");
  try {
    const res = (await Call.ByName("main.Clavis.ExportSave", what, id ?? "")) as {
      ok: boolean;
      canceled?: boolean;
      savedPath?: string;
      error?: string;
    };
    if (res?.ok && res.savedPath) {
      toast.success(currentStrings().export.saved(res.savedPath));
    } else if (res && !res.ok && !res.canceled && res.error) {
      toast.error(res.error);
    }
  } catch {
    toast.error(currentStrings().export.failed);
  }
}
