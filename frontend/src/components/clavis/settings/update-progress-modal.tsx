/**
 * CLAVIS — the app-level update progress modal (UX Round 2 S4, U13): the
 * Manager-level listener on the existing `clavis:update-progress` seam.
 * Preparing → Downloading (a determinate bar) → Installing → the restart
 * beat ("Clavis restarts automatically"); a failure lands HERE with the
 * retry / open-release-page actions. The Settings card keeps its inline
 * status (the modal replaces the vagueness of the hand-off silence, not
 * the card) — the card's own failure toast is retired in favor of this
 * modal (one reporter per event).
 *
 * Mounted always (manager.tsx): it opens itself when progress events
 * arrive — including a failure after the user closed the modal mid-flow.
 * Windows-runtime honesty (the standing §143 limit): the stages and the
 * restart are the real Go emits; the console-free hand-off itself is
 * test-pinned on the Go side (spawn_flags.go) and live-verifies on the
 * owner's machine at the release session.
 */
"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, ExternalLink, RefreshCw } from "lucide-react";
import { platform } from "@/desktop/platform";
import { useStrings } from "@/lib/clavis/i18n";
import { Btn, Modal } from "../ui-bits";
import { Ix } from "../icons";

/* The failed state's release-page destination (a click target, not chrome
 * text — the SettingsView REPO_URL precedent). */
const RELEASES_URL = "https://github.com/assadigit/Clavis/releases";

type UpdateProgress = { stage: string; pct: number } | "failed" | null;

export function UpdateProgressModal() {
  const t = useStrings();
  const [progress, setProgress] = useState<UpdateProgress>(null);
  const [retrying, setRetrying] = useState(false);

  /* Go → JS: every stage event opens/updates the modal; "failed" swaps to
   * the failure panel (even if the user had closed the modal mid-flow —
   * an explicit update that fails deserves the report). */
  useEffect(() => {
    return platform.onUpdateProgress((p) => {
      if (p.stage === "failed") {
        setProgress("failed");
        setRetrying(false);
      } else {
        setProgress({ stage: p.stage, pct: p.pct });
      }
    });
  }, []);

  if (progress === null) return null;

  const failed = progress === "failed";
  const stage = failed ? null : progress;
  const installing = stage?.stage === "installing";
  /* Closable while preparing/downloading (the Settings card keeps its
   * inline status and the download continues in Go either way) and on
   * failure (the actions stay reachable); the installing beat is the
   * app's exit — no close affordance for the ~1s that remains. */
  const closable = !installing;

  async function retry() {
    if (retrying) return;
    setRetrying(true);
    const res = await platform.installUpdate();
    if (!res.ok) {
      /* An immediate refusal (already in progress / not Windows): back to
       * the failure panel — the events never came. */
      setProgress("failed");
      setRetrying(false);
      return;
    }
    /* Success: Go emits starting → downloading → …; the listener takes it
     * from here (retrying resets when the flow lands or fails). */
    setRetrying(false);
  }

  /* The stage line mirrors the Settings card's own mapping exactly — one
   * language for one flow (U12's green update verb colors the bar). */
  let line: string;
  if (failed) line = t.updater.failedToast;
  else if (stage?.stage === "downloading") line = t.updater.downloading(stage.pct);
  else if (installing) line = t.updater.installing;
  else line = t.updater.preparing;

  const pct = failed ? 0 : Math.max(0, Math.min(100, Math.round(stage?.pct ?? 0)));

  return (
    <Modal
      open
      onClose={() => {
        if (closable) setProgress(null);
      }}
      title={t.updater.modalTitle}
      width="min(440px, calc(100vw - var(--space-6)))"
      footer={
        failed ? (
          <>
            <Btn
              variant="ghost"
              icon={ExternalLink}
              label={t.updater.releasePage}
              onClick={() => void platform.openUrl(RELEASES_URL)}
              title={t.updater.releasePageTitle}
            />
            <Btn
              variant="success"
              icon={RefreshCw}
              label={retrying ? t.updater.checkingShort : t.updater.modalRetry}
              onClick={() => void retry()}
              disabled={retrying}
            />
          </>
        ) : undefined
      }
    >
      <div className="flex flex-col" style={{ gap: "var(--space-3)" }}>
        {failed ? (
          <p className="t-danger flex items-center" style={{ gap: "var(--space-2)", margin: 0, fontSize: "var(--text-sm)" }}>
            <Ix icon={AlertTriangle} size="sm" />
            {line}
          </p>
        ) : (
          <>
            <p className="t-muted" style={{ margin: 0, fontSize: "var(--text-sm)" }}>
              {line}
            </p>
            <div
              role="progressbar"
              aria-label={t.updater.progressAria}
              aria-valuenow={pct}
              aria-valuemin={0}
              aria-valuemax={100}
              className="glass-input"
              style={{ height: "var(--space-2)", overflow: "hidden", position: "relative" }}
            >
              <div
                style={{
                  /* U12 (S4): the update verb is green — the modal's bar and
                     the card's inline bar share the success fill. */
                  width: `${Math.max(2, Math.min(100, stage?.pct ?? 0))}%`,
                  height: "100%",
                  background: "var(--status-success-fill)",
                  transition: "width var(--motion-toast) var(--ease)",
                }}
              />
            </div>
            {installing ? (
              <p className="t-muted" style={{ margin: 0, fontSize: "var(--text-xs)" }}>
                {t.updater.restartLine}
              </p>
            ) : null}
          </>
        )}
      </div>
    </Modal>
  );
}
