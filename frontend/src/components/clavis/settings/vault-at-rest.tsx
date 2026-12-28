/**
 * CLAVIS — the at-rest vault encryption's owner flows (docs/specs/
 * at-rest-vault-encryption.md §4+§5, S2): the Security tab's THIRD card
 * — the active vault's seal state ("Plaintext" + the Seal CTA /
 * "Sealed — this Windows account" + the recovery re-export + the
 * unseal) — plus the seal choreography's two screens, the recovery-key
 * re-export, and the unseal confirm dialog.
 *
 * The choreography (the service owns the state, the shell owns the
 * dialogs — vault_seal.go's own header): vaultSeal {password|generate}
 * answers the recovery file (base64 — DECISIONS §201: binary never
 * rides a JSON string) plus the password ONCE (the generated case) for
 * the write-down screen; the recovery file is saved through the
 * SHELL's save dialog (SaveVaultRecoveryFile); only then does
 * vaultSealCommit prove the round-trip before the one-way door. A
 * cancel anywhere discards the pending seal; a save WRITE failure
 * aborts it. The re-export mirrors the flow minus the commit (a fresh
 * recovery file for the open sealed vault — rotate the password,
 * print a spare). The unseal is the owner's deliberate downgrade,
 * behind a confirm dialog.
 *
 * SECURITY: the password crosses arguments and the ONE vaultSeal
 * answer only — never a log, never a toast body, never local storage.
 */
"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Copy, FileKey, KeyRound, LockOpen, Save, ShieldCheck } from "lucide-react";
import type { CallFn } from "@/lib/clavis/client";
import type { ClavisState } from "@/lib/clavis/types";
import { platform } from "@/desktop/platform";
import { Ix } from "../icons";
import { Btn, FieldLabel, Modal } from "../ui-bits";
import { TextInput } from "../ui/inputs";
import { useStrings } from "@/lib/clavis/i18n";

/* ---------------- the third card ---------------- */

export function VaultAtRestCard({
  state,
  call,
  readOnly,
}: {
  state: ClavisState;
  call: CallFn;
  readOnly: boolean;
}) {
  const t = useStrings();
  const sealed = state.vaultSealed ?? false;
  const [sealOpen, setSealOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [unsealOpen, setUnsealOpen] = useState(false);

  return (
    <div className="clavis-settings-card">
      <div className="flex flex-col" style={{ gap: "var(--space-3)" }}>
        <div className="flex flex-col" style={{ gap: "var(--space-2)" }}>
          <h2 className="flex items-center" style={{ gap: "var(--space-2)", margin: 0, fontSize: "var(--text-md)", fontWeight: "var(--weight-semibold)" }}>
            <Ix icon={KeyRound} size="sm" />
            {t.settings.securityVaultTitle}
          </h2>
          <p className="t-muted" style={{ margin: 0, fontSize: "var(--text-sm)" }}>
            {sealed ? t.settings.securityVaultSealedNote : t.settings.securityVaultPlainNote}
          </p>
        </div>

        {/* The state line: the vault's own seal marker, file shape never
            secret. The sealed state names THIS Windows account — the
            daily experience (no password) and the escape hatch (the
            recovery file) both in one honest line. */}
        <div className="glass-row flex items-center" style={{ gap: "var(--space-2)", padding: "var(--space-2) var(--space-3)" }}>
          <Ix icon={sealed ? ShieldCheck : LockOpen} size="sm" />
          <span className={sealed ? "" : "t-muted"} style={{ fontSize: "var(--text-sm)", fontWeight: sealed ? "var(--weight-medium)" : undefined }}>
            {sealed ? t.settings.securityVaultSealed : t.settings.securityVaultPlaintext}
          </span>
        </div>

        <div className="flex flex-wrap" style={{ gap: "var(--space-2)" }}>
          {sealed ? (
            <>
              <Btn variant="glass" icon={FileKey} label={t.settings.securityVaultExportKey} onClick={() => setExportOpen(true)} disabled={readOnly} />
              <Btn variant="glass" icon={LockOpen} label={t.settings.securityVaultUnseal} onClick={() => setUnsealOpen(true)} disabled={readOnly} />
            </>
          ) : (
            <Btn variant="primary" icon={ShieldCheck} label={t.settings.securityVaultSeal} onClick={() => setSealOpen(true)} disabled={readOnly} />
          )}
        </div>
      </div>

      <SealVaultModal open={sealOpen} call={call} onClose={() => setSealOpen(false)} />
      <RecoveryKeyExportModal open={exportOpen} call={call} onClose={() => setExportOpen(false)} />
      <UnsealConfirmModal open={unsealOpen} call={call} onClose={() => setUnsealOpen(false)} />
    </div>
  );
}

/* ---------------- the write-down panel (shared) ---------------- */

/** The once-shown password: the generated case's ONLY crossing — a
 *  copy button and the "store it now" warning, exactly the Data tab's
 *  generated-password UX. Clavis keeps no copy. */
function PasswordOncePanel({ password }: { password: string }) {
  const t = useStrings();
  return (
    <div className="flex flex-col" style={{ gap: "var(--space-2)", background: "var(--status-warning-subtle-bg)", padding: "var(--space-3)", borderRadius: "var(--radius-row)" }}>
      <p className="t-warning" style={{ margin: 0, fontSize: "var(--text-sm)", fontWeight: "var(--weight-medium)" }}>
        {t.settings.securityVaultWritedownTitle}
      </p>
      <p className="t-warning" style={{ margin: 0, fontSize: "var(--text-xs)" }}>
        {t.settings.securityVaultWritedownBody}
      </p>
      <div className="flex flex-wrap items-center" style={{ gap: "var(--space-2)" }}>
        <code className="glass-row t-mono" style={{ padding: "var(--space-2) var(--space-3)", fontSize: "var(--text-sm)", wordBreak: "break-all", flex: "1 1 auto" }}>
          {password}
        </code>
        <Btn
          variant="glass"
          icon={Copy}
          label={t.settings.securityGeneratedCopied}
          onClick={() => {
            void navigator.clipboard.writeText(password);
            toast.success(t.settings.securityGeneratedCopied);
          }}
        />
      </div>
    </div>
  );
}

/** The recovery-file save step: the shell's save dialog writes the
 *  bytes (base64 over the boundary); the seal flow then commits. A
 *  user cancel keeps the flow retryable; a write failure aborts. */
function useRecoveryFileSave() {
  const [saveBusy, setSaveBusy] = useState(false);
  async function saveRecoveryFile(
    contentB64: string,
    onSaved: (fileName: string) => void,
    onWriteFailed: () => void,
  ): Promise<"saved" | "canceled" | "failed"> {
    setSaveBusy(true);
    try {
      const res = await platform.saveVaultRecoveryFile(contentB64);
      if (res.ok && res.savedPath) {
        onSaved(res.savedPath.split(/[\\/]/).pop() ?? "");
        return "saved";
      }
      if (res.ok === false && res.canceled) return "canceled";
      onWriteFailed();
      return "failed";
    } finally {
      setSaveBusy(false);
    }
  }
  return { saveBusy, saveRecoveryFile };
}

/* ---------------- the seal flow (two screens + the commit) ---------------- */

export function SealVaultModal({ open, call, onClose }: { open: boolean; call: CallFn; onClose: () => void }) {
  const t = useStrings();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<{ recoveryFile: string; password: string | null } | null>(null);
  const { saveBusy, saveRecoveryFile } = useRecoveryFileSave();

  function reset() {
    setPassword("");
    setConfirm("");
    setPending(null);
  }

  /** The choreography's discard: any close path cancels the pending
   *  seal — the vault stays plaintext, retryable at any time. */
  function close() {
    if (pending !== null) void call("vaultSealCancel", {});
    reset();
    onClose();
  }

  const canSealCustom = password !== "" && password === confirm;

  async function startSeal(generate: boolean) {
    if (busy || pending !== null) return;
    setBusy(true);
    const res = await call("vaultSeal", generate ? { generate: true } : { password });
    setBusy(false);
    if (res.ok && typeof res.recoveryFile === "string") {
      setPending({
        recoveryFile: res.recoveryFile,
        /* The generated password crosses exactly once — this answer —
           and lives only in this component until the modal closes. */
        password: typeof res.password === "string" ? res.password : null,
      });
    }
  }

  async function saveAndCommit() {
    if (pending === null || saveBusy) return;
    const outcome = await saveRecoveryFile(
      pending.recoveryFile,
      (fileName) => toast.success(t.settings.securityVaultSavedToast(fileName)),
      () => toast.error(t.settings.securityVaultSaveFile),
    );
    if (outcome === "canceled") return; // the dialog's Cancel: retryable
    if (outcome === "failed") {
      void call("vaultSealCancel", {}); // a save failure aborts the seal
      reset();
      onClose();
      return;
    }
    const res = await call("vaultSealCommit", { recoveryFile: pending.recoveryFile });
    reset();
    if (res.ok) {
      toast.success(t.settings.securityVaultSealedToast);
      onClose();
    }
  }

  return (
    <Modal open={open} onClose={close} title={t.settings.securityVaultSeal}>
      <div className="flex flex-col" style={{ gap: "var(--space-3)" }}>
        <p className="t-muted" style={{ margin: 0, fontSize: "var(--text-sm)" }}>
          {t.settings.securityVaultSealLead}
        </p>

        {pending === null ? (
          <>
            <div className="flex flex-col" style={{ gap: "var(--space-2)" }}>
              <FieldLabel>{t.settings.securityVaultCustom}</FieldLabel>
              <TextInput
                type="password"
                value={password}
                placeholder={t.settings.securityVaultPassword}
                aria-label={t.settings.securityVaultPassword}
                autoComplete="off"
                disabled={busy}
                onChange={(e) => setPassword(e.target.value)}
              />
              <TextInput
                type="password"
                value={confirm}
                placeholder={t.settings.securityVaultConfirm}
                aria-label={t.settings.securityVaultConfirm}
                autoComplete="off"
                disabled={busy}
                onChange={(e) => setConfirm(e.target.value)}
              />
              {password !== "" && confirm !== "" && password !== confirm ? (
                <p className="t-danger" style={{ margin: 0, fontSize: "var(--text-xs)" }}>
                  {t.settings.securityVaultMistmatch}
                </p>
              ) : null}
            </div>
            <div className="flex flex-wrap" style={{ gap: "var(--space-2)" }}>
              <Btn variant="primary" icon={ShieldCheck} label={t.settings.securityVaultSeal} onClick={() => void startSeal(false)} disabled={busy || !canSealCustom} />
              <Btn variant="glass" label={t.settings.securityVaultGenerate} onClick={() => void startSeal(true)} disabled={busy} />
            </div>
          </>
        ) : (
          <>
            {pending.password !== null ? <PasswordOncePanel password={pending.password} /> : (
              <div className="flex flex-col" style={{ gap: "var(--space-1)", background: "var(--status-warning-subtle-bg)", padding: "var(--space-3)", borderRadius: "var(--radius-row)" }}>
                <p className="t-warning" style={{ margin: 0, fontSize: "var(--text-sm)", fontWeight: "var(--weight-medium)" }}>
                  {t.settings.securityVaultWritedownCustomTitle}
                </p>
                <p className="t-warning" style={{ margin: 0, fontSize: "var(--text-xs)" }}>
                  {t.settings.securityVaultWritedownCustomBody}
                </p>
              </div>
            )}
            <div className="flex flex-wrap" style={{ gap: "var(--space-2)" }}>
              <Btn variant="primary" icon={Save} label={t.settings.securityVaultSaveFile} onClick={() => void saveAndCommit()} disabled={saveBusy} />
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}

/* ---------------- the recovery-key re-export ---------------- */

export function RecoveryKeyExportModal({ open, call, onClose }: { open: boolean; call: CallFn; onClose: () => void }) {
  const t = useStrings();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [generated, setGenerated] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<string | null>(null);
  const { saveBusy, saveRecoveryFile } = useRecoveryFileSave();

  function reset() {
    setPassword("");
    setConfirm("");
    setGenerated(null);
    setPending(null);
  }

  function close() {
    reset();
    onClose();
  }

  const chosenPassword = generated ?? password;
  const canExport = chosenPassword !== "" && (generated !== null || password === confirm);

  async function generatePassword() {
    if (busy || generated !== null) return;
    const res = await platform.generateEncryptedPassword();
    if (res.ok && res.password) {
      setGenerated(res.password);
      setPassword("");
      setConfirm("");
    }
  }

  async function exportKey() {
    if (busy || pending !== null) return;
    setBusy(true);
    const res = await call("vaultRecoveryKeyExport", { password: chosenPassword });
    setBusy(false);
    if (res.ok && typeof res.recoveryFile === "string") setPending(res.recoveryFile);
  }

  async function saveFile() {
    if (pending === null || saveBusy) return;
    const outcome = await saveRecoveryFile(
      pending,
      (fileName) => toast.success(t.settings.securityVaultSavedToast(fileName)),
      () => toast.error(t.settings.securityVaultSaveFile),
    );
    if (outcome === "saved") {
      reset();
      onClose();
    }
    /* canceled: stay retryable — the owner may re-run the dialog. */
  }

  return (
    <Modal open={open} onClose={close} title={t.settings.securityVaultExportKey}>
      <div className="flex flex-col" style={{ gap: "var(--space-3)" }}>
        <p className="t-muted" style={{ margin: 0, fontSize: "var(--text-sm)" }}>
          {t.settings.securityVaultSealedNote}
        </p>

        {pending === null ? (
          <>
            {generated === null ? (
              <div className="flex flex-col" style={{ gap: "var(--space-2)" }}>
                <FieldLabel>{t.settings.securityVaultCustom}</FieldLabel>
                <TextInput
                  type="password"
                  value={password}
                  placeholder={t.settings.securityVaultPassword}
                  aria-label={t.settings.securityVaultPassword}
                  autoComplete="off"
                  disabled={busy}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <TextInput
                  type="password"
                  value={confirm}
                  placeholder={t.settings.securityVaultConfirm}
                  aria-label={t.settings.securityVaultConfirm}
                  autoComplete="off"
                  disabled={busy}
                  onChange={(e) => setConfirm(e.target.value)}
                />
                {password !== "" && confirm !== "" && password !== confirm ? (
                  <p className="t-danger" style={{ margin: 0, fontSize: "var(--text-xs)" }}>
                    {t.settings.securityVaultMistmatch}
                  </p>
                ) : null}
              </div>
            ) : (
              /* The generated password shows ONCE the moment it exists
                 (the Data tab's card shape — never a blank wait between
                 the generate click and the export). */
              <PasswordOncePanel password={generated} />
            )}
            <div className="flex flex-wrap" style={{ gap: "var(--space-2)" }}>
              <Btn variant="primary" icon={FileKey} label={t.settings.securityVaultExportKey} onClick={() => void exportKey()} disabled={busy || !canExport} />
              {generated === null ? (
                <Btn variant="glass" label={t.settings.securityVaultGenerate} onClick={() => void generatePassword()} disabled={busy} />
              ) : null}
            </div>
          </>
        ) : (
          <>
            {generated !== null ? <PasswordOncePanel password={generated} /> : (
              <div className="flex flex-col" style={{ gap: "var(--space-1)", background: "var(--status-warning-subtle-bg)", padding: "var(--space-3)", borderRadius: "var(--radius-row)" }}>
                <p className="t-warning" style={{ margin: 0, fontSize: "var(--text-sm)", fontWeight: "var(--weight-medium)" }}>
                  {t.settings.securityVaultWritedownCustomTitle}
                </p>
                <p className="t-warning" style={{ margin: 0, fontSize: "var(--text-xs)" }}>
                  {t.settings.securityVaultWritedownCustomBody}
                </p>
              </div>
            )}
            <div className="flex flex-wrap" style={{ gap: "var(--space-2)" }}>
              <Btn variant="primary" icon={Save} label={t.settings.securityVaultSaveFile} onClick={() => void saveFile()} disabled={saveBusy} />
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}

/* ---------------- the unseal confirm dialog ---------------- */

export function UnsealConfirmModal({ open, call, onClose }: { open: boolean; call: CallFn; onClose: () => void }) {
  const t = useStrings();
  const [busy, setBusy] = useState(false);

  async function unseal() {
    if (busy) return;
    setBusy(true);
    const res = await call("vaultUnseal", {});
    setBusy(false);
    if (res.ok) {
      toast.success(t.settings.securityVaultUnsealedToast);
      onClose();
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t.settings.securityVaultUnsealTitle}
      footer={
        <>
          <Btn variant="ghost" label={t.common.cancel} onClick={onClose} disabled={busy} />
          <Btn variant="danger" icon={LockOpen} label={t.settings.securityVaultUnsealConfirm} onClick={() => void unseal()} disabled={busy} />
        </>
      }
    >
      <p className="t-muted" style={{ margin: 0, fontSize: "var(--text-sm)" }}>
        {t.settings.securityVaultUnsealBody}
      </p>
    </Modal>
  );
}
