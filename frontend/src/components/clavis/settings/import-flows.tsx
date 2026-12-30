/**
 * CLAVIS — settings › data: the import flows (backup JSON incl. fragments,
 * Markdown/TXT files with conflict resolution, folder import) with their
 * dialogs. Moved move-only from settings-view.tsx in UI-audit round 1
 * Phase 11 (F-026); the buttons render in the same order inside the Data
 * section, so the DOM and every interaction are unchanged.
 */
"use client";

import { useRef, useState } from "react";
import { toast } from "sonner";
import { Check, FileText, FolderInput, Info, Upload } from "lucide-react";
import type { BackupPreview, CallFn, FilesPreview, ImportSummaryPayload } from "@/lib/clavis/client";
import { bytesToBase64, hasClavisEnc1Magic, readFileBytes } from "@/lib/clavis/binary";
import { platform } from "@/desktop/platform";
import type { ImportConflict } from "@/lib/clavis/types";
import type { ClavisState } from "@/lib/clavis/types";
import { Ix } from "../icons";
import { Btn, CheckBox, Modal } from "../ui-bits";
import { ChoicePair, type FileChoice } from "./choice-pair";
import { useStrings } from "@/lib/clavis/i18n";

interface FilesImportState {
  files: { name: string; content: string }[];
  conflicts: ImportConflict[];
  parsedCount: number;
  choices: Record<number, FileChoice>;
  applyAll: boolean;
  globalChoice: FileChoice;
}

export function ImportFlows({
  state,
  call,
  readOnly,
}: {
  state: ClavisState;
  call: CallFn;
  readOnly: boolean;
}) {
  const backupInputRef = useRef<HTMLInputElement | null>(null);
  const filesInputRef = useRef<HTMLInputElement | null>(null);
  const [backupImport, setBackupImport] = useState<{ json: string; preview: BackupPreview } | null>(null);
  /* The security protocol's import half (docs/specs/security-protocol.md):
   * a .cvx file (CLAVIS-ENC1) needs its password BEFORE the existing
   * preview/merge path can run — the encrypted payload decrypts into the
   * same JSON the plaintext path speaks. The prompt is a small modal; the
   * password crosses platform.decryptEncryptedBackup's ARGUMENTS only.
   * §202 (DECISIONS §201's discipline): the file's bytes cross as BASE64
   * — a .cvx file is REAL BINARY under its ASCII magic, and the old
   * f.text() read was a lossy UTF-8 decode that could break the GCM tag
   * before Go ever saw the bytes. */
  const [encryptedImport, setEncryptedImport] = useState<{ contentB64: string } | null>(null);
  const [encryptPassword, setEncryptPassword] = useState("");
  const [decryptBusy, setDecryptBusy] = useState(false);
  const [decryptFailed, setDecryptFailed] = useState(false);
  const [filesImport, setFilesImport] = useState<FilesImportState | null>(null);
  const t = useStrings();
  const [importBusy, setImportBusy] = useState(false);

  async function onBackupFileChosen(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0] ?? null;
    e.target.value = "";
    if (!f || readOnly) return;
    /* A .cvx file is BINARY: read the raw bytes, sniff the CLAVIS-ENC1
     * magic ON THE BYTES, and hand the content to Go as base64 — never
     * a text/JSON string. The plaintext .json path below stays
     * f.text() exactly as before. */
    if (/\.cvx$/i.test(f.name)) {
      const bytes = await readFileBytes(f);
      if (hasClavisEnc1Magic(bytes)) {
        setEncryptPassword("");
        setDecryptFailed(false);
        setEncryptedImport({ contentB64: bytesToBase64(bytes) });
        return;
      }
      /* No magic: a plaintext file wearing a .cvx name — the old text
       * fallback (importBackupPreview decides whether it is a backup). */
      await previewBackupJson(new TextDecoder().decode(bytes));
      return;
    }
    const json = await f.text();
    if (json.startsWith("CLAVIS-ENC1\n")) {
      /* An encrypted backup wearing a .json name: re-read the RAW bytes —
       * the text decode already mangled the ciphertext half. */
      const bytes = await readFileBytes(f);
      setEncryptPassword("");
      setDecryptFailed(false);
      setEncryptedImport({ contentB64: bytesToBase64(bytes) });
      return;
    }
    await previewBackupJson(json);
  }

  async function previewBackupJson(json: string) {
    const res = await call("importBackupPreview", { json });
    if (!res.ok) return;
    const preview = res.preview as BackupPreview;
    if (!preview.valid) {
      toast.error(preview.error ?? t.dataTools.notABackup);
      return;
    }
    setBackupImport({ json, preview });
  }

  async function attemptDecrypt() {
    if (!encryptedImport || decryptBusy || encryptPassword === "") return;
    setDecryptBusy(true);
    const res = await platform.decryptEncryptedBackup(encryptedImport.contentB64, encryptPassword);
    setDecryptBusy(false);
    if (res.ok && res.json) {
      const json = res.json;
      setEncryptedImport(null);
      setEncryptPassword("");
      const prev = await call("importBackupPreview", { json });
      if (!prev.ok) return;
      const preview = prev.preview as BackupPreview;
      if (!preview.valid) {
        toast.error(preview.error ?? t.dataTools.notABackup);
        return;
      }
      setBackupImport({ json, preview });
      return;
    }
    setDecryptFailed(true);
  }

  async function applyBackupImport(mode: "replace" | "merge") {
    if (!backupImport || importBusy) return;
    setImportBusy(true);
    const res = await call("importBackup", { mode, json: backupImport.json });
    if (res.ok && res.summary) {
      const summary = res.summary as ImportSummaryPayload;
      toast.success(
        t.dataTools.importedToast(summary.added, summary.updated, summary.skipped)
      );
      setBackupImport(null);
    }
    setImportBusy(false);
  }

  async function onFilesChosen(e: React.ChangeEvent<HTMLInputElement>) {
    const list = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (list.length === 0 || readOnly) return;
    const files: { name: string; content: string }[] = [];
    for (const f of list) {
      files.push({ name: f.name, content: await f.text() });
    }
    await startFilesImport(files);
  }

  async function startFilesImport(files: { name: string; content: string }[]) {
    const res = await call("importFilesPreview", { files });
    if (!res.ok) return;
    const preview = res.preview as FilesPreview;
    if (preview.parsedCount === 0) {
      toast.error(t.dataTools.noImportable);
      return;
    }
    if (preview.conflicts.length === 0) {
      const r2 = await call("importFilesApply", {
        files,
        resolution: { choice: "reuse", applyAll: true },
      });
      if (r2.ok && r2.summary) {
        const summary = r2.summary as ImportSummaryPayload;
        toast.success(
          `Imported — added ${summary.added}, updated ${summary.updated}, skipped ${summary.skipped}.`
        );
      }
      return;
    }
    setFilesImport({
      files,
      conflicts: preview.conflicts,
      parsedCount: preview.parsedCount,
      choices: {},
      applyAll: false,
      globalChoice: "reuse",
    });
  }

  async function onImportFolderPicked() {
    if (readOnly) return;
    const res = await platform.pickImportFolder();
    if (!res.ok || !res.files) {
      if (res.error) toast.error(res.error);
      return;
    }
    await startFilesImport(res.files);
  }

  async function applyFilesImport() {
    if (!filesImport || importBusy) return;
    setImportBusy(true);
    const fileIndexes = [...new Set(filesImport.conflicts.map((c) => c.fileIndex))];
    const perFile = filesImport.applyAll
      ? undefined
      : fileIndexes.map((fi) => ({
          fileIndex: fi,
          choice: filesImport.choices[fi] ?? filesImport.globalChoice,
        }));
    const resolution = {
      choice: filesImport.applyAll
        ? filesImport.globalChoice
        : (filesImport.choices[fileIndexes[0] ?? 0] ?? filesImport.globalChoice),
      applyAll: filesImport.applyAll,
    };
    const res = await call("importFilesApply", {
      files: filesImport.files,
      resolution,
      perFile,
    });
    if (res.ok && res.summary) {
      const summary = res.summary as ImportSummaryPayload;
      toast.success(
        t.dataTools.importedToast(summary.added, summary.updated, summary.skipped)
      );
      setFilesImport(null);
    }
    setImportBusy(false);
  }

  /* Conflicts grouped per file. */
  const conflictGroups: Map<number, ImportConflict[]> = new Map();
  if (filesImport) {
    for (const c of filesImport.conflicts) {
      const arr = conflictGroups.get(c.fileIndex) ?? [];
      arr.push(c);
      conflictGroups.set(c.fileIndex, arr);
    }
  }

  const choiceFor = (fi: number): FileChoice =>
    filesImport?.choices[fi] ?? filesImport?.globalChoice ?? "reuse";

  return (
    <>
      <Btn variant="glass" icon={Upload} label={t.dataTools.importBackup} onClick={() => backupInputRef.current?.click()} disabled={readOnly} title={t.dataTools.importBackupTitle} />
      <Btn variant="glass" icon={FileText} label={t.dataTools.importMarkdown} onClick={() => filesInputRef.current?.click()} disabled={readOnly} title={t.dataTools.importMarkdownTitle} />
      <Btn variant="glass" icon={FolderInput} label={t.dataTools.importFolder} onClick={() => void onImportFolderPicked()} disabled={readOnly} title={t.dataTools.importFolderTitle} />
      <input ref={backupInputRef} type="file" accept=".json,.cvx,application/json" hidden tabIndex={-1} aria-hidden onChange={(e) => void onBackupFileChosen(e)} />
      <input ref={filesInputRef} type="file" accept=".md,.txt,.markdown,text/plain,text/markdown" multiple hidden tabIndex={-1} aria-hidden onChange={(e) => void onFilesChosen(e)} />

      {/* ---------------- Import backup dialog ---------------- */}
      <Modal
        open={backupImport !== null}
        onClose={() => setBackupImport(null)}
        title={t.dataTools.dialogTitle}
        footer={
          backupImport?.preview.fragment ? (
            /* UI-audit round 1 Phase 4: a partial export can only merge — it
               is not a vault, so Replace-everything would be a lie. */
            <>
              <Btn variant="ghost" label={t.common.cancel} onClick={() => setBackupImport(null)} disabled={importBusy} />
              <Btn
                variant="primary"
                label={t.dataTools.merge}
                onClick={() => void applyBackupImport("merge")}
                disabled={importBusy}
                title={t.dataTools.mergeTitle}
              />
            </>
          ) : (
            <>
              <Btn variant="ghost" label={t.common.cancel} onClick={() => setBackupImport(null)} disabled={importBusy} />
              <Btn
                variant="glass"
                label={t.dataTools.merge}
                onClick={() => void applyBackupImport("merge")}
                disabled={importBusy}
                title={t.dataTools.mergeTitle}
              />
              <Btn
                variant="danger"
                label={t.dataTools.replace}
                onClick={() => void applyBackupImport("replace")}
                disabled={importBusy}
              />
            </>
          )
        }
      >
        {backupImport ? (
          <div className="flex flex-col" style={{ gap: "var(--space-3)" }}>
            {backupImport.preview.fragment ? (
              <p style={{ margin: 0, fontSize: "var(--text-sm)" }}>
                {t.dataTools.fragmentLead}{" "}
                {backupImport.preview.fragment.type === "group" ? t.dataTools.fragmentKindGroup : t.dataTools.fragmentKindItem}{" "}
                <strong dir="auto">“{backupImport.preview.fragment.name}”</strong> (
                {t.dataTools.fragmentItems(backupImport.preview.incoming.items)},{" "}
                {t.dataTools.fragmentGroups(backupImport.preview.incoming.groups)}
                {t.dataTools.fragmentMid}
              </p>
            ) : (
              <>
                <p style={{ margin: 0, fontSize: "var(--text-sm)" }}>
                  <strong>
                    {t.dataTools.contains(backupImport.preview.incoming.items, backupImport.preview.incoming.groups, backupImport.preview.incoming.categories)}
                  </strong>
                </p>
                <p style={{ margin: 0, fontSize: "var(--text-sm)" }}>
                  {t.dataTools.replaceDiscards(state.data.items.filter((i) => !i.deletedAt).length, state.data.groups.filter((g) => !g.deletedAt).length)}
                </p>
              </>
            )}
            <p className="t-muted flex items-center" style={{ gap: "var(--space-2)", margin: 0, fontSize: "var(--text-xs)" }}>
              <Ix icon={Info} size="sm" />
              {t.dataTools.preImportNote}
            </p>
          </div>
        ) : null}
      </Modal>

      {/* ---------------- Encrypted-backup password prompt (the security protocol) ---------------- */}
      <Modal
        open={encryptedImport !== null}
        onClose={() => {
          setEncryptedImport(null);
          setDecryptFailed(false);
        }}
        title={t.settings.securityBackupPassword}
        footer={
          <>
            <Btn
              variant="ghost"
              label={t.common.cancel}
              onClick={() => {
                setEncryptedImport(null);
                setDecryptFailed(false);
              }}
              disabled={decryptBusy}
            />
            <Btn
              variant="primary"
              label={t.lockScreen.unlock}
              onClick={() => void attemptDecrypt()}
              disabled={decryptBusy || encryptPassword === ""}
            />
          </>
        }
      >
        <div className="flex flex-col" style={{ gap: "var(--space-3)" }}>
          <p style={{ margin: 0, fontSize: "var(--text-sm)" }}>{t.settings.securityEncryptedImportLead}</p>
          <input
            type="password"
            className="glass-input"
            autoFocus
            value={encryptPassword}
            placeholder={t.settings.securityBackupPassword}
            aria-label={t.settings.securityBackupPassword}
            autoComplete="off"
            style={{ padding: "var(--space-2) var(--space-3)", fontSize: "var(--text-sm)", width: "100%" }}
            onChange={(e) => {
              setEncryptPassword(e.target.value);
              setDecryptFailed(false);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                void attemptDecrypt();
              }
            }}
          />
          {decryptFailed ? (
            <p className="t-danger" style={{ margin: 0, fontSize: "var(--text-xs)" }}>
              {t.settings.securityEncryptedImportFailed}
            </p>
          ) : null}
        </div>
      </Modal>

      {/* ---------------- Import files conflict dialog ---------------- */}
      <Modal
        open={filesImport !== null}
        onClose={() => setFilesImport(null)}
        title={t.dataTools.conflictsTitle}
        width="min(640px, calc(100vw - var(--space-6)))"
        footer={
          <>
            <Btn variant="ghost" label={t.common.cancel} onClick={() => setFilesImport(null)} disabled={importBusy} />
            <Btn
              variant="primary"
              icon={Check}
              label={t.dataTools.importNFiles(filesImport?.parsedCount ?? 0)}
              onClick={() => void applyFilesImport()}
              disabled={importBusy}
            />
          </>
        }
      >
        {filesImport ? (
          <div className="flex flex-col" style={{ gap: "var(--space-3)" }}>
            <CheckBox
              checked={filesImport.applyAll}
              onChange={(v) => setFilesImport((s) => (s ? { ...s, applyAll: v } : s))}
              label={t.common.applyToAll}
            />
            {filesImport.applyAll ? (
              <div className="glass-row flex items-center" style={{ gap: "var(--space-2)", padding: "var(--space-2) var(--space-3)" }}>
                <span className="flex-1" style={{ fontSize: "var(--text-sm)" }}>
                  {t.dataTools.forEveryConflict}
                </span>
                <ChoicePair
                  value={filesImport.globalChoice}
                  onChange={(c) => setFilesImport((s) => (s ? { ...s, globalChoice: c } : s))}
                />
              </div>
            ) : null}
            {[...conflictGroups.entries()].map(([fi, conflicts]) => (
              <div key={fi} className="flex flex-col" style={{ gap: "var(--space-1)" }}>
                <span className="t-muted flex items-center" style={{ gap: "var(--space-2)", fontSize: "var(--text-xs)" }}>
                  <Ix icon={FileText} size="sm" />
                  {filesImport.files[fi]?.name ?? t.dataTools.fileLabel(fi + 1)}
                </span>
                {conflicts.map((c, k) => (
                  <div
                    key={`${c.fileIndex}-${k}-${c.name}`}
                    className="glass-row flex flex-wrap items-center"
                    style={{ gap: "var(--space-2)", padding: "var(--space-2) var(--space-3)" }}
                  >
                    <span className="flex min-w-0 flex-1 flex-col" style={{ gap: "calc(var(--space-1) / 2)" }}>
                      <span className="truncate" style={{ fontSize: "var(--text-sm)", fontWeight: "var(--weight-medium)" }} dir="auto">
                        “{c.name}”
                      </span>
                      <span className="t-muted" style={{ fontSize: "var(--text-xs)" }}>
                        {c.reason === "key" ? t.dataTools.reasonKey : t.dataTools.reasonName} “{c.existingName}” ({c.kind})
                      </span>
                    </span>
                    {filesImport.applyAll ? (
                      <span className="t-muted" style={{ fontSize: "var(--text-xs)" }}>
                        {filesImport.globalChoice === "reuse" ? t.dataTools.reuse : t.dataTools.keepBoth}
                      </span>
                    ) : (
                      <ChoicePair
                        value={choiceFor(fi)}
                        onChange={(c2) =>
                          setFilesImport((s) =>
                            s ? { ...s, choices: { ...s.choices, [fi]: c2 } } : s
                          )
                        }
                      />
                    )}
                  </div>
                ))}
              </div>
            ))}
          </div>
        ) : null}
      </Modal>
    </>
  );
}
