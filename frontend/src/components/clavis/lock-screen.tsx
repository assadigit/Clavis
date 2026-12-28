/**
 * CLAVIS — the lock screen (docs/specs/security-protocol.md, scope item
 * 3): the full-window gate BOTH windows render while the app lock is
 * engaged — the Manager and the quick-search popup alike. The screen is
 * the only thing a locked envelope can render: Go crosses NO vault data
 * while locked (service.lockedState), so there is nothing behind this
 * cover — the boundary is the Go refusal gate, and this component is its
 * visible face, not its enforcement.
 *
 * The unlock rides the securityVerifyPin verb through the call() seam;
 * a wrong PIN shakes (the input's own class, CSS keyframes in
 * globals.css) and stays; the right one swaps the window back through
 * the caller's onUnlock (the state's locked flag flipping on the fresh
 * snapshot Go's answer carries).
 */
"use client";

import { useState } from "react";
import { Lock, ShieldCheck } from "lucide-react";
import type { CallFn } from "@/lib/clavis/client";
import { Ix } from "./icons";
import { Btn } from "./ui-bits";
import { TextInput } from "./ui/inputs";
import { useStrings } from "@/lib/clavis/i18n";

export function LockScreen({ call, variant }: { call: CallFn; variant: "manager" | "popup" }) {
  const t = useStrings();
  const [pin, setPin] = useState("");
  const [shake, setShake] = useState(false);
  const [busy, setBusy] = useState(false);

  async function attempt() {
    const candidate = pin;
    if (candidate === "" || busy) return;
    setBusy(true);
    const res = await call("securityVerifyPin", { pin: candidate });
    setBusy(false);
    if (res.ok) {
      setPin(""); // the answer's state renders the app; nothing lingers here
      return;
    }
    setPin("");
    setShake(true);
    window.setTimeout(() => setShake(false), 500);
  }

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
          <Ix icon={Lock} size="xl" style={{ color: "var(--brand-foreground)" }} />
          <h1 style={{ margin: 0, fontSize: "var(--text-xl)", fontWeight: "var(--weight-semibold)" }}>
            {t.shell.appName}
          </h1>
          <p className="t-muted" style={{ margin: 0, fontSize: "var(--text-sm)" }}>
            {t.lockScreen.lead}
          </p>
        </div>
        <div className={shake ? "clavis-shake" : undefined}>
          <TextInput
            /* eslint-disable-next-line jsx-a11y/no-autofocus -- the lock screen is keyboard-first: the box is the only focusable thing on it */
            autoFocus
            type="password"
            value={pin}
            placeholder={t.lockScreen.placeholder}
            aria-label={t.lockScreen.placeholder}
            autoComplete="off"
            disabled={busy}
            style={{ font: "var(--font-value)" }}
            onChange={(e) => setPin(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                void attempt();
              }
            }}
          />
        </div>
        {shake ? (
          <p className="t-danger" style={{ margin: 0, fontSize: "var(--text-xs)", textAlign: "center" }}>
            {t.lockScreen.wrong}
          </p>
        ) : null}
        <div className="flex items-center justify-center" style={{ gap: "var(--space-2)" }}>
          <Btn
            variant="primary"
            icon={ShieldCheck}
            label={busy ? t.lockScreen.checking : t.lockScreen.unlock}
            onClick={() => void attempt()}
            disabled={busy || pin === ""}
          />
        </div>
      </div>
    </div>
  );
}

/* The popup's idle note (never rendered by the fake-data harness; the
   popup mounts LockScreen itself when its snapshot says locked). */
export function LockedFallbackNote() {
  const t = useStrings();
  return (
    <div className="clavis-app-shell fixed inset-0 z-[200] flex flex-col items-center justify-center" style={{ padding: "var(--space-5)", textAlign: "center", background: "var(--backdrop-base)" }}>
      <p className="t-muted" style={{ margin: 0, fontSize: "var(--text-sm)" }}>{t.lockScreen.note}</p>
    </div>
  );
}
