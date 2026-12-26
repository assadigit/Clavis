/**
 * CLAVIS — settings › about: the self-update card (GitHub self-update,
 * user-requested; DECISIONS.md §34). Moved from settings-view.tsx
 * (move-only).
 */
"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { AlertTriangle, Check, Download, ExternalLink, RefreshCw } from "lucide-react";
import { platform } from "@/desktop/platform";
import { useStrings } from "@/lib/clavis/i18n";
import { Btn } from "../ui-bits";
import { Ix } from "../icons";

interface UpdateStatus {
  ok: boolean;
  error?: string;
  current: string;
  latest: string;
  available: boolean;
  notes: string;
  url: string;
  mode: string;
  installable: boolean;
  checkedAt: string;
}

/** Release notes are markdown; the card shows a plain-text preview. */
function plainNotes(md: string, max = 460): string {
  const t = md
    .replace(/\r/g, "")
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/https?:\/\/\S+/g, "")
    .replace(/[#*_>`|]+/g, " ")
    .replace(/\s{2,}/g, " ")
    .trim();
  return t.length > max ? `${t.slice(0, max).trimEnd()}…` : t;
}

export function UpdateCard({
  currentVersion,
  after,
}: {
  currentVersion: string;
  /** Round 8 (the owner's ask): the GitHub-repo button rides THIS card's
   *  action row — "Check for updates" and "GitHub repo" next to each other. */
  after?: React.ReactNode;
}) {
  const [info, setInfo] = useState<UpdateStatus | null>(null);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [installing, setInstalling] = useState(false);
  const t = useStrings();
  const [progress, setProgress] = useState<{ stage: string; pct: number } | null>(null);

  /* Go → JS progress/notice events. U13 (UX Round 2 S4): the failure
   * report moved to the Manager-level UpdateProgressModal (one reporter
   * per event) — this card keeps only its inline state reset. */
  useEffect(() => {
    const offs = [
      platform.onUpdateProgress((p) => {
        if (p.stage === "failed") {
          setInstalling(false);
          setProgress(null);
        } else {
          setProgress({ stage: p.stage, pct: p.pct });
        }
      }),
      platform.onUpdateAvailable((a) => {
        toast(t.updater.availableToast(a.latest), {
          duration: 10000,
          action: {
            label: t.updater.updateNow,
            onClick: () => {
              void doInstall();
            },
          },
        });
      }),
    ];
    return () => offs.forEach((off) => off());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function doCheck() {
    if (checking || installing) return;
    setChecking(true);
    setError(null);
    const res = await platform.checkUpdate(true);
    if (res.ok) {
      setInfo(res);
    } else {
      setError(res.error ?? t.updater.checkFailed);
    }
    setChecking(false);
  }

  async function doInstall() {
    if (installing) return;
    setInstalling(true);
    setProgress({ stage: "starting", pct: 0 });
    const res = await platform.installUpdate();
    if (!res.ok) {
      setInstalling(false);
      setProgress(null);
      toast.error(res.error ?? t.updater.installFailed);
    }
    /* On success the app restarts into the new version; no else branch. */
  }

  const checked = info !== null;
  const busy = checking || installing;

  let status: React.ReactNode;
  if (checking) status = t.updater.checking;
  else if (installing)
    status =
      progress?.stage === "downloading"
        ? t.updater.downloading(progress.pct)
        : progress?.stage === "installing"
          ? t.updater.installing
          : t.updater.preparing;
  else if (info?.available)
    /* U12 (UX Round 2 S4): the update-available state reads SUCCESS GREEN
        (the status line + the Update-to button) — the accent blue was the
        pre-round state. The up-to-date check below keeps its own green. */
    status = (
      <span className="t-success flex items-center" style={{ gap: "var(--space-2)" }}>
        <Ix icon={Download} size="sm" />
        {t.updater.availableLine(info.latest)}
      </span>
    );
  else if (checked)
    /* D3: the up-to-date line adopts the contract's success-subtle
       surface (the quiet emerald wash, gated since D1) — the flow's
       terminal success state; the ✓ glyph + words carry the meaning. */
    status = (
      <span
        className="t-success flex items-center"
        style={{ gap: "var(--space-2)", padding: "var(--space-1) var(--space-2)", background: "var(--status-success-subtle-bg)", borderRadius: "var(--radius-chip)" }}
      >
        <Ix icon={Check} size="sm" />
        {t.updater.upToDate(info?.latest ?? currentVersion)}
      </span>
    );
  else status = t.updater.versionLine(currentVersion);

  return (
    <div className="flex flex-col" style={{ gap: "var(--space-2)", marginTop: "var(--space-2)" }}>
      <div className="flex flex-wrap items-center justify-between" style={{ gap: "var(--space-2)", minHeight: "var(--space-5)" }}>
        {/* F-002 (UI-audit round 1): the async status lives in a polite live
            region so screen-reader users hear the check/install result. */}
        <span role="status" style={{ fontSize: "var(--text-sm)" }}>{status}</span>
        <span className="flex items-center" style={{ gap: "var(--space-2)" }}>
          {info?.available && info.installable && !installing ? (
            <Btn
              variant="success"
              icon={Download}
              label={t.updater.updateTo(info.latest)}
              onClick={() => void doInstall()}
              ariaLabel={t.updater.installNow}
              title={t.updater.installTitle}
            />
          ) : null}
          {info?.available && !info.installable ? (
            <Btn
              variant="primary"
              icon={Download}
              label={t.updater.getInstaller}
              onClick={() => void platform.openReleasePage(info.url)}
              title={t.updater.getInstallerTitle}
            />
          ) : null}
          <Btn
            variant="glass"
            icon={RefreshCw}
            label={checking ? t.updater.checkingShort : t.updater.check}
            onClick={() => void doCheck()}
            disabled={busy}
            ariaLabel={t.updater.check}
            title={t.updater.checkTitle}
          />
          {after}
        </span>
      </div>

      {installing && progress ? (
        <div
          role="progressbar"
          aria-label={t.updater.progressAria}
          aria-valuenow={Math.max(0, Math.min(100, Math.round(progress.pct)))}
          aria-valuemin={0}
          aria-valuemax={100}
          className="glass-input"
          style={{ height: "var(--space-2)", overflow: "hidden", position: "relative" }}
        >
          <div
            style={{
              /* U12 (S4): the update verb is green — the card's inline bar
                 matches the modal's bar (one flow, one color). */
              width: `${Math.max(2, Math.min(100, progress.pct))}%`,
              height: "100%",
              background: "var(--status-success-fill)",
              /* F-024 (UI-audit round 1 Phase 7): the one hardcoded transition
                 goes through the motion tokens — the reduced-motion block
                 zeroes --motion-* and this stops animating accordingly. */
              transition: "width var(--motion-toast) var(--ease)",
            }}
          />
        </div>
      ) : null}

      {error ? (
        <p className="t-danger flex items-center" style={{ gap: "var(--space-2)", margin: 0, fontSize: "var(--text-xs)" }}>
          <Ix icon={AlertTriangle} size="sm" />
          {error}
        </p>
      ) : null}

      {info?.available ? (
        <div className="glass-row flex flex-col" style={{ gap: "var(--space-2)", padding: "var(--space-3)", marginTop: "var(--space-1)" }}>
          {info.notes ? (
            <p className="t-muted" style={{ margin: 0, fontSize: "var(--text-xs)", lineHeight: "var(--leading-normal)" }} dir="auto">
              {plainNotes(info.notes)}
            </p>
          ) : null}
          <div className="flex flex-wrap items-center" style={{ gap: "var(--space-2)" }}>
            {!info.installable ? (
              <Btn
                variant="glass"
                icon={Download}
                label={t.updater.downloadInstaller}
                onClick={() => void platform.openReleasePage(info.url)}
                title={t.updater.getInstallerTitle}
              />
            ) : null}
            <Btn
              variant="ghost"
              icon={ExternalLink}
              label={t.updater.releasePage}
              onClick={() => void platform.openReleasePage(info.url)}
              title={t.updater.releasePageTitle}
            />
          </div>
          <p className="t-muted" style={{ margin: 0, fontSize: "var(--text-xs)" }}>
            {info.mode === "installed"
              ? t.updater.updateNote
              : t.updater.updateNotePortable}{" "}
            {t.updater.updateDataNote}
          </p>
        </div>
      ) : null}
    </div>
  );
}
