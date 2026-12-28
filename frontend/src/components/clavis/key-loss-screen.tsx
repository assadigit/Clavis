/**
 * CLAVIS — the key-loss screen (docs/specs/at-rest-vault-encryption.md §3,
 * S2): the vaultKeyLost state's OWN full-window gate, rendered by BOTH
 * windows like the lock screen — never the corruption banner. A sealed
 * vault whose DPAPI blob this Windows account could not unwrap is not
 * damage: the envelope is intact on disk and the RECOVERY KEY is the
 * way in — so the screen IS the recovery flow: pick the recovery key
 * file, type its password, vaultRecover re-wraps the same envelope key
 * with THIS machine's DPAPI and the fresh state lifts the gate.
 *
 * The recovery file is read as BINARY (the §201/§202 discipline): a
 * .cvx file's ciphertext never survives a text decode, so the bytes are
 * sniffed for the CLAVIS-ENC1 magic and cross to Go as BASE64, exactly
 * like every other .cvx read in the app.
 *
 * Go's refusals render verbatim (the Go-parity rule): a wrong password,
 * another vault's key, a key that does not open this vault.
 */
"use client";

import { useRef, useState } from "react";
import { KeyRound, Upload } from "lucide-react";
import type { CallFn } from "@/lib/clavis/client";
import { hasClavisEnc1Magic, bytesToBase64, readFileBytes } from "@/lib/clavis/binary";
import { Ix } from "./icons";
import { Btn } from "./ui-bits";
import { TextInput } from "./ui/inputs";
import { useStrings } from "@/lib/clavis/i18n";

export function KeyLossScreen({
  call,
  reason,
  variant,
}: {
  call: CallFn;
  /** Go's keyLostReason — the human-readable sentence (rendered
   *  verbatim; the localized lead is the fallback for states that
   *  carry no reason, e.g. fake-data harnesses). */
  reason?: string | null;
  variant: "manager" | "popup";
}) {
  const t = useStrings();
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [fileB64, setFileB64] = useState<string | null>(null);
  const [password, setPassword] = useState("");
  const [failed, setFailed] = useState<string | null>(null);
  const [shake, setShake] = useState(false);
  const [busy, setBusy] = useState(false);

  async function onFileChosen(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0] ?? null;
    e.target.value = "";
    if (!f) return;
    setFailed(null);
    const bytes = await readFileBytes(f);
    if (!hasClavisEnc1Magic(bytes)) {
      /* Not a recovery key file at all — name it plainly; nothing was
       * consumed and the flow stays open. */
      setFileB64(null);
      setFileName(null);
      setFailed(t.keyLoss.notKey);
      return;
    }
    setFileB64(bytesToBase64(bytes));
    setFileName(f.name);
  }

  async function attempt() {
    if (busy || fileB64 === null || password === "") return;
    setBusy(true);
    const res = await call("vaultRecover", { recoveryFile: fileB64, password });
    setBusy(false);
    if (res.ok) {
      /* The fresh state lifts the gate (the call wrapper setStates);
         nothing lingers here. */
      return;
    }
    setPassword("");
    setFailed(res.error ?? t.settings.securityEncryptedImportFailed);
    setShake(true);
    window.setTimeout(() => setShake(false), 500);
  }

  const canOpen = fileB64 !== null && password !== "";

  return (
    <div
      className="clavis-app-shell fixed inset-0 z-[200] flex flex-col items-center justify-center"
      style={{ padding: "var(--space-5)", background: "var(--backdrop-base)" }}
    >
      <div
        className="glass-panel flex flex-col"
        style={{
          gap: "var(--space-3)",
          padding: "var(--space-6)",
          width: variant === "popup" ? "min(92vw, calc(var(--space-6) * 15))" : "min(92vw, calc(var(--space-6) * 17.5))",
          maxWidth: "100%",
        }}
      >
        <div className="flex flex-col items-center" style={{ gap: "var(--space-2)", textAlign: "center" }}>
          <Ix icon={KeyRound} size="xl" style={{ color: "var(--brand-foreground)" }} />
          <h1 style={{ margin: 0, fontSize: "var(--text-xl)", fontWeight: "var(--weight-semibold)" }}>
            {t.shell.appName}
          </h1>
          <p className="t-muted" style={{ margin: 0, fontSize: "var(--text-sm)" }}>
            {reason ?? t.keyLoss.lead}
          </p>
        </div>

        <div className="flex flex-col" style={{ gap: "var(--space-2)" }}>
          <Btn
            variant="glass"
            icon={Upload}
            label={fileName ?? t.keyLoss.fileButton}
            onClick={() => fileRef.current?.click()}
            disabled={busy}
            title={t.keyLoss.fileLabel}
          />
          <input ref={fileRef} type="file" accept=".cvx" hidden tabIndex={-1} aria-hidden onChange={(e) => void onFileChosen(e)} />
          <div className={shake ? "clavis-shake" : undefined}>
            <TextInput
              type="password"
              value={password}
              placeholder={t.keyLoss.passwordLabel}
              aria-label={t.keyLoss.passwordLabel}
              autoComplete="off"
              disabled={busy}
              onChange={(e) => {
                setPassword(e.target.value);
                setFailed(null);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  void attempt();
                }
              }}
            />
          </div>
          {failed ? (
            <p className="t-danger" style={{ margin: 0, fontSize: "var(--text-xs)" }}>
              {failed}
            </p>
          ) : null}
          <div className="flex items-center justify-center" style={{ gap: "var(--space-2)" }}>
            <Btn
              variant="primary"
              icon={KeyRound}
              label={busy ? t.keyLoss.checking : t.keyLoss.open}
              onClick={() => void attempt()}
              disabled={busy || !canOpen}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
