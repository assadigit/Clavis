/**
 * CLAVIS — the Settings → Security tab (docs/specs/security-protocol.md,
 * scope items 1+4): the app-lock card (enable/change/remove the PIN,
 * the idle re-lock window) and the encrypted-backup card (export a
 * CLAVIS-ENC1 .cvx under a custom or generated password).
 *
 * The verbs ride the call() seam (Dispatch): securitySetPin /
 * securityLockNow for the lock, and the shell's platform bridges for
 * the dialogs (exportEncrypted / generateEncryptedPassword — the
 * password crosses arguments only, never a log or toast). The Go side
 * owns the rules (the old-PIN requirement, the min length, the
 * settings-key stripping); this card renders the errors verbatim.
 */
"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Copy, FileKey, Lock, LockOpen, RotateCcw, Save, ShieldCheck } from "lucide-react";
import type { CallFn } from "@/lib/clavis/client";
import { platform } from "@/desktop/platform";
import type { ClavisState } from "@/lib/clavis/types";
import { Ix } from "../icons";
import { Btn, FieldLabel } from "../ui-bits";
import { TextInput } from "../ui/inputs";
import { useStrings } from "@/lib/clavis/i18n";
import { VaultAtRestCard } from "./vault-at-rest";

const IDLE_CHOICES = [0, 1, 5, 15, 30, 60] as const;

export function SecurityTab({ state, call, readOnly }: { state: ClavisState; call: CallFn; readOnly: boolean }) {
  const t = useStrings();
  const enabled = state.data.settings.securityLockEnabled ?? false;
  const idleMinutes = state.data.settings.securityIdleMinutes ?? 0;

  /* ---- the lock card's local form state ---- */
  const [pin, setPin] = useState("");
  const [confirm, setConfirm] = useState("");
  const [oldPin, setOldPin] = useState("");
  const [busy, setBusy] = useState(false);

  /* ---- the encrypted-backup card ---- */
  const [customPassword, setCustomPassword] = useState("");
  const [customConfirm, setCustomConfirm] = useState("");
  const [generated, setGenerated] = useState<string | null>(null);
  const [backupBusy, setBackupBusy] = useState(false);

  async function enableLock() {
    if (busy) return;
    setBusy(true);
    const res = await call("securitySetPin", { pin, confirm, idleMinutes });
    setBusy(false);
    if (res.ok) {
      setPin("");
      setConfirm("");
      toast.success(t.settings.securitySetPin);
    }
  }

  async function changePin() {
    if (busy) return;
    setBusy(true);
    const res = await call("securitySetPin", { oldPin, pin, confirm });
    setBusy(false);
    if (res.ok) {
      setOldPin("");
      setPin("");
      setConfirm("");
      toast.success(t.settings.securityChangePin);
    }
  }

  async function removeLock() {
    if (busy) return;
    setBusy(true);
    const res = await call("securitySetPin", { oldPin, disable: true });
    setBusy(false);
    if (res.ok) {
      setOldPin("");
      toast.success(t.settings.securityRemovePin);
    }
  }

  async function lockNow() {
    await call("securityLockNow", {});
    toast(t.settings.securityLockedToast);
  }

  async function setIdle(minutes: number) {
    // The idle window is a settings patch on the lock's OWN field — the
    // Go side accepts it only through securitySetPin's flow, so an
    // idle-only change re-derives nothing but needs the current PIN
    // when the lock is live. Simplest correct path: the radio rides the
    // lock's own verb with the unchanged PIN field when disabled, and
    // demands the old PIN when enabled.
    if (!enabled) {
      await call("securitySetPin", { pin, confirm, idleMinutes: minutes });
      return;
    }
    if (oldPin === "") return; // the enabled lock's idle change needs the current PIN
    await call("securitySetPin", { oldPin, pin, confirm, idleMinutes: minutes });
  }

  async function exportEncrypted() {
    if (backupBusy) return;
    setBackupBusy(true);
    try {
      let password = customPassword;
      if (generated !== null) {
        password = generated;
      } else if (customPassword === "" || customPassword !== customConfirm) {
        if (customPassword !== customConfirm && customConfirm !== "") {
          toast.error(t.settings.securityBackupMistmatch);
        }
        setBackupBusy(false);
        return;
      }
      const res = await platform.exportEncrypted(password);
      if (res.ok && res.savedPath) {
        toast.success(t.settings.securityBackupDone(res.savedPath.split(/[\\/]/).pop() ?? ""));
      }
      // The generated one shown ONCE: this export consumed it.
      setGenerated(null);
      setCustomPassword("");
      setCustomConfirm("");
    } finally {
      setBackupBusy(false);
    }
  }

  async function generatePassword() {
    const res = await platform.generateEncryptedPassword();
    if (res.ok && res.password) {
      setGenerated(res.password);
      setCustomPassword("");
      setCustomConfirm("");
    }
  }

  const canEnable = pin.length >= 4 && pin === confirm;
  const canChange = oldPin !== "" && pin.length >= 4 && pin === confirm;

  return (
    <>
      {/* ---------------- The app lock ---------------- */}
      <div className="clavis-settings-card">
        <div className="flex flex-col" style={{ gap: "var(--space-3)" }}>
          <div className="flex flex-col" style={{ gap: "var(--space-2)" }}>
            <h2 className="flex items-center" style={{ gap: "var(--space-2)", margin: 0, fontSize: "var(--text-md)", fontWeight: "var(--weight-semibold)" }}>
              <Ix icon={enabled ? Lock : LockOpen} size="sm" />
              {t.settings.securityTitle}
            </h2>
            <p className="t-muted" style={{ margin: 0, fontSize: "var(--text-sm)" }}>
              {t.settings.securityNote}
            </p>
          </div>

          {enabled ? (
            <>
              {/* The idle re-lock row + the lock-now button + the change/remove flows. */}
              <div className="flex flex-col" style={{ gap: "var(--space-1)" }}>
                <FieldLabel>{t.settings.securityIdleLabel}</FieldLabel>
                <div className="flex flex-wrap" role="group" aria-label={t.settings.securityIdleLabel} style={{ gap: "var(--space-2)" }}>
                  {IDLE_CHOICES.map((m) => (
                    <button
                      key={m}
                      type="button"
                      aria-pressed={idleMinutes === m}
                      className={`clavis-btn clavis-focusable ${idleMinutes === m ? "clavis-btn-active" : "clavis-btn-glass"}`}
                      disabled={readOnly || busy}
                      style={{ padding: "var(--space-1) var(--space-3)", fontSize: "var(--text-sm)", cursor: "pointer" }}
                      onClick={() => void setIdle(m)}
                    >
                      {m === 0 ? t.settings.securityIdleNever : String(m)}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex flex-wrap" style={{ gap: "var(--space-2)" }}>
                <Btn variant="glass" icon={Lock} label={t.settings.securityLockedToast.replace(/\.$/, "")} onClick={() => void lockNow()} disabled={readOnly} />
              </div>
              <div className="flex flex-col" style={{ gap: "var(--space-2)", borderTop: "1px solid var(--border-default)", paddingInlineStart: 0, paddingTop: "var(--space-3)" }}>
                <FieldLabel>{t.settings.securityOldPinLabel}</FieldLabel>
                <TextInput
                  type="password"
                  value={oldPin}
                  placeholder={t.settings.securityPinPlaceholder}
                  aria-label={t.settings.securityOldPinLabel}
                  autoComplete="off"
                  disabled={readOnly || busy}
                  onChange={(e) => setOldPin(e.target.value)}
                />
                <FieldLabel>{t.settings.securityPinLabel}</FieldLabel>
                <TextInput
                  type="password"
                  value={pin}
                  placeholder={t.settings.securityPinPlaceholder}
                  aria-label={t.settings.securityPinLabel}
                  autoComplete="off"
                  disabled={readOnly || busy}
                  onChange={(e) => setPin(e.target.value)}
                />
                <FieldLabel>{t.settings.securityConfirmLabel}</FieldLabel>
                <TextInput
                  type="password"
                  value={confirm}
                  placeholder={t.settings.securityPinPlaceholder}
                  aria-label={t.settings.securityConfirmLabel}
                  autoComplete="off"
                  disabled={readOnly || busy}
                  onChange={(e) => setConfirm(e.target.value)}
                />
                <div className="flex flex-wrap" style={{ gap: "var(--space-2)" }}>
                  <Btn variant="primary" icon={ShieldCheck} label={t.settings.securityChangePin} onClick={() => void changePin()} disabled={readOnly || busy || !canChange} />
                  <Btn variant="danger" icon={RotateCcw} label={t.settings.securityRemovePin} onClick={() => void removeLock()} disabled={readOnly || busy || oldPin === ""} />
                </div>
              </div>
            </>
          ) : (
            <>
              <FieldLabel>{t.settings.securityPinLabel}</FieldLabel>
              <TextInput
                type="password"
                value={pin}
                placeholder={t.settings.securityPinPlaceholder}
                aria-label={t.settings.securityPinLabel}
                autoComplete="off"
                disabled={readOnly || busy}
                onChange={(e) => setPin(e.target.value)}
              />
              <FieldLabel>{t.settings.securityConfirmLabel}</FieldLabel>
              <TextInput
                type="password"
                value={confirm}
                placeholder={t.settings.securityPinPlaceholder}
                aria-label={t.settings.securityConfirmLabel}
                autoComplete="off"
                disabled={readOnly || busy}
                onChange={(e) => setConfirm(e.target.value)}
              />
              <div className="flex flex-wrap" style={{ gap: "var(--space-2)" }}>
                <Btn variant="primary" icon={ShieldCheck} label={t.settings.securitySetPin} onClick={() => void enableLock()} disabled={readOnly || busy || !canEnable} />
              </div>
            </>
          )}
        </div>
      </div>

      {/* ---------------- The encrypted backups ---------------- */}
      <div className="clavis-settings-card">
        <div className="flex flex-col" style={{ gap: "var(--space-3)" }}>
          <div className="flex flex-col" style={{ gap: "var(--space-2)" }}>
            <h2 className="flex items-center" style={{ gap: "var(--space-2)", margin: 0, fontSize: "var(--text-md)", fontWeight: "var(--weight-semibold)" }}>
              <Ix icon={FileKey} size="sm" />
              {t.settings.securityBackupTitle}
            </h2>
            <p className="t-muted" style={{ margin: 0, fontSize: "var(--text-sm)" }}>
              {t.settings.securityBackupNote}
            </p>
          </div>

          {/* The custom-password flow. */}
          <div className="flex flex-col" style={{ gap: "var(--space-2)" }}>
            <FieldLabel>{t.settings.securityBackupCustom}</FieldLabel>
            <TextInput
              type="password"
              value={customPassword}
              placeholder={t.settings.securityBackupPassword}
              aria-label={t.settings.securityBackupPassword}
              autoComplete="off"
              disabled={backupBusy || generated !== null}
              onChange={(e) => setCustomPassword(e.target.value)}
            />
            <TextInput
              type="password"
              value={customConfirm}
              placeholder={t.settings.securityBackupConfirm}
              aria-label={t.settings.securityBackupConfirm}
              autoComplete="off"
              disabled={backupBusy || generated !== null}
              onChange={(e) => setCustomConfirm(e.target.value)}
            />
            <div className="flex flex-wrap" style={{ gap: "var(--space-2)" }}>
              <Btn variant="primary" icon={Save} label={t.settings.securityBackupExport} onClick={() => void exportEncrypted()} disabled={backupBusy || generated !== null || customPassword === "" || customPassword !== customConfirm} />
              <Btn variant="glass" label={t.settings.securityBackupGenerate} onClick={() => void generatePassword()} disabled={backupBusy || generated !== null} />
            </div>
          </div>

          {/* The generated password, shown ONCE with its warning. */}
          {generated !== null ? (
            <div className="flex flex-col" style={{ gap: "var(--space-2)", background: "var(--status-warning-subtle-bg)", padding: "var(--space-3)", borderRadius: "var(--radius-row)" }}>
              <p className="t-warning" style={{ margin: 0, fontSize: "var(--text-sm)", fontWeight: "var(--weight-medium)" }}>
                {t.settings.securityGeneratedOnceTitle}
              </p>
              <p className="t-warning" style={{ margin: 0, fontSize: "var(--text-xs)" }}>
                {t.settings.securityGeneratedOnceBody}
              </p>
              <div className="flex flex-wrap items-center" style={{ gap: "var(--space-2)" }}>
                <code className="glass-row t-mono" style={{ padding: "var(--space-2) var(--space-3)", fontSize: "var(--text-sm)", wordBreak: "break-all", flex: "1 1 auto" }}>
                  {generated}
                </code>
                <Btn
                  variant="glass"
                  icon={Copy}
                  label={t.settings.securityGeneratedCopied}
                  onClick={() => {
                    void navigator.clipboard.writeText(generated);
                    toast.success(t.settings.securityGeneratedCopied);
                  }}
                />
                <Btn variant="primary" icon={Save} label={t.settings.securityBackupExport} onClick={() => void exportEncrypted()} disabled={backupBusy} />
              </div>
            </div>
          ) : null}
        </div>
      </div>

      {/* ---------------- The vault at rest (the at-rest round's third card) ---------------- */}
      <VaultAtRestCard state={state} call={call} readOnly={readOnly} />
    </>
  );
}
