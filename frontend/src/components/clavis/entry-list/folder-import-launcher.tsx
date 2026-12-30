/**
 * CLAVIS — the folder import's launcher (docs/specs/
 * markdown-import-and-preview.md §5, session S3, sub-agent B): the wiring
 * between the import's two entry points and the review window.
 *
 * EntryList already sits over the 800-line line (AGENTS §4's god-module
 * rule), so the PICKER MACHINERY lives here and the list column grows by
 * the smallest possible diff — it renders the two exported seats and
 * speaks one imperative verb back:
 *
 *  - FolderImportHeaderButton — the folder view header's Import square
 *    (the Collapse/Sort icon-only family), targeting the OPEN folder;
 *  - FolderImportLauncher — the hidden multiple .md/.txt input, the armed
 *    target (the open folder, or the right-clicked one from the row's
 *    context menu), the importFolderPreview call, and the review window
 *    (FolderImportModal, sub-agent A's file — the stub's props are the
 *    contract, never changed here).
 *
 * The picker discipline is import-flows.tsx's own (the Settings import's
 * direct precedent): the input is hidden, tabIndex -1, aria-hidden, and
 * triggered imperatively — never a visible control. Its change reads every
 * picked file with f.text() and RESETS e.target.value so the same file can
 * be picked again; ZERO picked files (the picker cancelled) calls nothing
 * and opens nothing — §5's own "picker cancelled: nothing happens".
 */
"use client";

import { useCallback, useImperativeHandle, useRef, useState, type Ref } from "react";
import { Upload } from "lucide-react";
import { FolderImportModal, type FolderImportFilePayload } from "../folder-import-modal";
import { Btn } from "../ui-bits";
import { useStrings } from "@/lib/clavis/i18n";
import type { CallFn } from "@/lib/clavis/client";

/** The folder a pick targets: the OPEN folder (the header square) or the
 *  RIGHT-CLICKED one (the row menu item) — the id the engine's two verbs
 *  speak, plus the display name the window's title wears. */
export interface FolderImportTarget {
  id: string;
  name: string;
}

/** The imperative seam EntryList speaks: arm the target and open the
 *  picker. One verb — the list never owns the picker's state. */
export interface FolderImportLauncherHandle {
  openFor: (target: FolderImportTarget) => void;
}

/** The folder view header's Import square (§5): the Collapse/Sort family's
 *  own shape — icon-only glass with the equal space-2 padding, title and
 *  accessible name from the dictionary's one line. Read-only vaults cannot
 *  import (§4's safety rule), so the square stands disabled. */
export function FolderImportHeaderButton({
  target,
  disabled,
  onImport,
}: {
  target: FolderImportTarget;
  disabled: boolean;
  onImport: (target: FolderImportTarget) => void;
}) {
  const t = useStrings();
  return (
    <Btn
      variant="glass"
      icon={Upload}
      ariaLabel={t.folderImport.buttonTitle}
      title={t.folderImport.buttonTitle}
      onClick={() => onImport(target)}
      disabled={disabled}
      className="clavis-btn-icon"
      style={{ flexShrink: 0, padding: "var(--space-2)" }}
    />
  );
}

/** The launcher proper: the hidden picker input and the review window's
 *  render. EntryList triggers it through the `openFor` handle; nothing
 *  here is reachable by keyboard (the input is aria-hidden, tabIndex -1 —
 *  import-flows' discipline). */
export function FolderImportLauncher({
  ref,
  call,
  readOnly,
}: {
  ref?: Ref<FolderImportLauncherHandle>;
  call: CallFn;
  readOnly: boolean;
}) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  /* The armed target + the picked files — the pair the window needs.
   * Null files = no window; both clear together when it closes, so a
   * second Import re-runs from a clean slate. */
  const [target, setTarget] = useState<FolderImportTarget | null>(null);
  const [files, setFiles] = useState<FolderImportFilePayload[] | null>(null);

  const openFor = useCallback((folder: FolderImportTarget) => {
    setTarget(folder);
    setFiles(null);
    /* The imperative pick: the hidden input's own click, exactly how the
     * Settings import's labeled buttons reach theirs. */
    inputRef.current?.click();
  }, []);

  useImperativeHandle(ref, () => ({ openFor }), [openFor]);

  async function onFilesChosen(e: React.ChangeEvent<HTMLInputElement>) {
    const list = Array.from(e.target.files ?? []);
    e.target.value = "";
    /* ZERO files = the picker was cancelled: no call, no window (§5's
     * rule). A read-only vault never reaches the picker (both entries
     * stand disabled); the guard rides import-flows' discipline anyway.
     * A null target is unreachable through those same two entries — it
     * only crash-proofs the read. */
    if (list.length === 0 || readOnly || target === null) return;
    const picked: FolderImportFilePayload[] = [];
    for (const f of list) {
      picked.push({ name: f.name, content: await f.text() });
    }
    /* The preview verb before the window: the engine builds the review
     * list read-only (it answers on a locked vault too) and refuses an
     * unknown folder — a refused answer opens nothing, same as a
     * cancelled pick. The window re-asks with its own call seam. */
    const res = await call("importFolderPreview", { folderId: target.id, files: picked });
    if (!res.ok) return;
    setFiles(picked);
  }

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept=".md,.txt,.markdown,text/plain,text/markdown"
        multiple
        hidden
        tabIndex={-1}
        aria-hidden
        onChange={(e) => void onFilesChosen(e)}
      />
      {target !== null && files !== null ? (
        <FolderImportModal
          open
          folderId={target.id}
          folderName={target.name}
          files={files}
          call={call}
          readOnly={readOnly}
          onClose={() => {
            setFiles(null);
            setTarget(null);
          }}
        />
      ) : null}
    </>
  );
}
