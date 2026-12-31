/**
 * CLAVIS — manager entry (desktop).
 *
 * Runs inside the Manager window (§3.4): the app's own title bar, the
 * three-column body, banners (read-only / recovery / shortcut conflict),
 * the central delete+undo toast, and cross-window requests from the popup
 * (Ctrl+N / Ctrl+E). The window itself is a transparent, frameless native
 * window; this entry draws the floating glass frame with the shadow pad.
 *
 * v1.3.2 — cross-window sync: the popup is a SEPARATE webview whose copies
 * (useCount / lastUsedAt → the "Recent" view) never reached this window's
 * load-once snapshot. The snapshot now re-fetches when the Manager is
 * shown again (the clavis:manager-shown event + visibilitychange, which
 * also covers taskbar/Alt-Tab restores that bypass ShowManager) and on
 * every clavis:data-changed broadcast (any mutation, from either window).
 * Selection, filters, query and open editors are local state and survive
 * the re-fetch.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { Toaster, toast } from "sonner";
import { AlertTriangle, ShieldAlert, X } from "lucide-react";
import { apiCall, fetchState } from "@/lib/clavis/client";
import type { ApiResult } from "@/lib/clavis/client";
import type { ClavisState } from "@/lib/clavis/types";
import type { Creating, ListFilter, Selection } from "@/components/clavis/app-types";
import { applyTheme, applyUiScale, readStoredUiScale } from "@/components/clavis/glass";
import { Manager } from "@/components/clavis/manager";
import { Ix } from "@/components/clavis/icons";
import { LoadErrorPanel, useMaximized } from "@/components/clavis/ui-bits";
import { LockScreen } from "@/components/clavis/lock-screen";
import { KeyLossScreen } from "@/components/clavis/key-loss-screen";
import { platform } from "@/desktop/platform";
import { currentStrings, LocaleProvider, useStrings } from "@/lib/clavis/i18n";

import "@fontsource-variable/inter";
import "@fontsource/jetbrains-mono";
/* The Farsi half (§120): Vazirmatn behind --font-ui under html[lang="fa"]
   — English keeps Inter; the variable file carries every weight, the
   static 400 makes the plain "Vazirmatn" fallback name real. */
import "@fontsource-variable/vazirmatn";
import "@fontsource/vazirmatn";
import "@/globals.css";

function entryName(state: ClavisState, kind: "item" | "group", id: string): string {
  if (kind === "item") return state.data.items.find((i) => i.id === id)?.name ?? "item";
  return state.data.groups.find((g) => g.id === id)?.name ?? "group";
}

function FullMessage({ title, text }: { title: string; text: string }) {
  return (
    <div className="clavis-app-shell fixed inset-0 flex flex-col items-center justify-center" style={{ gap: "var(--space-3)", padding: "var(--space-5)", textAlign: "center" }}>
      <Ix icon={AlertTriangle} size="xl" style={{ color: "var(--brand-foreground)" }} />
      <h1 style={{ margin: 0, fontSize: "var(--text-xl)", fontWeight: "var(--weight-semibold)" }}>{title}</h1>
      <p className="t-muted" style={{ margin: 0, fontSize: "var(--text-sm)", maxWidth: "calc(var(--space-6) * 18)" }}>
        {text}
      </p>
    </div>
  );
}

function RecoveredBanner({ text, onDismiss }: { text: string; onDismiss: () => void }) {
  const t = useStrings();
  return (
    <div
      className="glass-panel fixed left-1/2 top-0 flex -translate-x-1/2 flex-wrap items-center justify-center"
      role="alert"
      /* D3: the standing recovered-data warning adopts the contract's
         warning-subtle surface (the quiet amber wash, gated since D1). */
      style={{ zIndex: 90, margin: "var(--space-3)", maxWidth: "calc(100vw - var(--space-6))", gap: "var(--space-2)", padding: "var(--space-2) var(--space-3)", background: "var(--status-warning-subtle-bg)" }}
    >
      <Ix icon={ShieldAlert} size="sm" style={{ color: "var(--status-warning-fg)" }} />
      <span className="t-warning" style={{ fontSize: "var(--text-sm)", fontWeight: "var(--weight-medium)" }}>
        {t.shell.recovered}
      </span>
      <span style={{ fontSize: "var(--text-sm)" }}>{text}</span>
      <button
        type="button"
        onClick={onDismiss}
        aria-label={t.shell.dismiss}
        className="clavis-btn clavis-btn-ghost"
        style={{ padding: "var(--space-1)" }}
      >
        <Ix icon={X} size="sm" />
      </button>
    </div>
  );
}

function ShortcutConflictBanner({ text, onDismiss }: { text: string; onDismiss: () => void }) {
  const t = useStrings();
  return (
    <div
      className="glass-panel fixed left-1/2 bottom-0 flex -translate-x-1/2 flex-wrap items-center justify-center"
      role="alert"
      /* D3: the shortcut-conflict warning — the same warning-subtle
         surface as the recovered banner (one standing-warning family). */
      style={{ zIndex: 90, margin: "var(--space-3)", maxWidth: "calc(100vw - var(--space-6))", gap: "var(--space-2)", padding: "var(--space-2) var(--space-3)", background: "var(--status-warning-subtle-bg)" }}
    >
      <Ix icon={AlertTriangle} size="sm" style={{ color: "var(--status-warning-fg)" }} />
      <span className="t-warning" style={{ fontSize: "var(--text-sm)", fontWeight: "var(--weight-medium)" }}>
        {t.shell.shortcut}
      </span>
      <span style={{ fontSize: "var(--text-sm)" }}>{text}</span>
      <button
        type="button"
        onClick={onDismiss}
        aria-label={t.shell.dismiss}
        className="clavis-btn clavis-btn-ghost"
        style={{ padding: "var(--space-1)" }}
      >
        <Ix icon={X} size="sm" />
      </button>
    </div>
  );
}

function ManagerRoot() {
  const [state, setState] = useState<ClavisState | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [shortcutConflict, setShortcutConflict] = useState<string | null>(null);
  const [filter, setFilter] = useState<ListFilter>({ view: "all" });
  const [query, setQuery] = useState("");
  const [selection, setSelection] = useState<Selection | null>(null);
  const [creating, setCreating] = useState<Creating | null>(null);

  const stateRef = useRef<ClavisState | null>(null);
  const aliveRef = useRef(true);
  const loadingRef = useRef(false);

  useEffect(
    () => () => {
      aliveRef.current = false;
    },
    [],
  );

  /* ---- load (retryable — the error panel re-runs this, F-001 fix) ----
     One in-flight request at a time: the reload is now also driven by
     events (data-changed / manager-shown), which can arrive in bursts. */
  const reload = useCallback(() => {
    if (loadingRef.current) return;
    loadingRef.current = true;
    fetchState()
      .then((s) => {
        if (!aliveRef.current) return;
        setState(s);
        setLoadError(null);
      })
      .catch((err: unknown) => {
        if (aliveRef.current)
          setLoadError(err instanceof Error ? err.message : currentStrings().load.failedShort);
      })
      .finally(() => {
        loadingRef.current = false;
      });
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  /* v1.23.0 (the vault round): the one-time migration notice — the boot
     that moved the legacy root into vaults\<id> toasts exactly once
     (ListVaults' migrated flag self-clears after this first read). */
  useEffect(() => {
    void platform.listVaults().then((res) => {
      if (res && res.ok && res.migrated) {
        toast(currentStrings().vault.migrated);
      }
    });
  }, []);

  /* ---- cross-window re-sync (v1.3.2) ----
     Pull: when the Manager comes back (tray / popup button go through
     ShowManager → the clavis:manager-shown event; taskbar and Alt-Tab
     restores surface as visibilitychange). Push: every mutation from
     either window broadcasts clavis:data-changed. */
  useEffect(() => {
    const offs = [platform.onManagerShown(reload), platform.onDataChanged(reload)];
    const onVisibility = () => {
      if (document.visibilityState === "visible") reload();
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      offs.forEach((off) => off());
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [reload]);

  /* ---- edge-to-edge when the native window is maximized (the shared
     useMaximized hook — F-027, one listener instead of two) ---- */
  const maximized = useMaximized();

  useEffect(() => {
    stateRef.current = state;
    if (state) {
      /* Dark mode is a pure user preference now — the flat Bitwarden theme
         needs no OS transparency, so osTransparency no longer forces it. */
      applyTheme(state.data.settings.solidMode);
      /* ui-scale (docs/specs/ui-scale.md): the per-device interface scale,
         read fresh here — the settings row's own apply handles later flips
         (this window is the writer; the popup re-reads at every show). */
      applyUiScale(readStoredUiScale());
    }
  }, [state]);

  /* ---- shortcut conflict notice (§3.3) ----
     Plus the tray-stability round's recovery half (step 6): a boot-time
     conflict is usually a dying predecessor still holding the combo, and
     Go now retries for ~30 s behind the banner — when a retry wins, this
     listener clears the banner (the conflict resolved itself). */
  useEffect(() => {
    const off = platform.onShortcutConflict((message) => setShortcutConflict(message));
    const offRecovered = platform.onShortcutRecovered(() => setShortcutConflict(null));
    return () => {
      off();
      offRecovered();
    };
  }, []);

  /* ---- cross-window requests from the popup (Ctrl+N / Ctrl+E) ---- */
  useEffect(() => {
    const offNew = platform.onManagerNewItem((prefill) => {
      setSelection(null);
      setCreating({ kind: "item", prefillName: prefill || undefined });
      setFilter((f) => (f.view === "settings" || f.view === "trash" ? { view: "all" } : f));
    });
    const offOpen = platform.onManagerOpenEntry((kind, id) => {
      if (kind === "item" || kind === "group") {
        setCreating(null);
        setSelection({ kind, id });
        setFilter((f) => (f.view === "settings" || f.view === "trash" ? { view: "all" } : f));
      }
    });
    return () => {
      offNew();
      offOpen();
    };
  }, []);

  /* ---- the security protocol's idle re-lock (docs/specs/security-
     protocol.md, scope item 3): the Manager window is the always-alive
     one, so it owns the timer. Any pointer/key activity in EITHER
     webview resets the window through the shared event seam (the popup
    's own wrapper calls securityLockNow on its verbs when idle, so the
     two windows can never disagree for long); after SecurityIdleMinutes
     of standby the Manager fires securityLockNow — Go flips the lock,
     emits clavis:locked, both windows cover, and the popup hides (Go's
     watcher). 0 (or the lock off) disarms the timer. ---- */
  useEffect(() => {
    const idleMinutes = state?.data.settings.securityIdleMinutes ?? 0;
    const lockOn = state?.lockEnabled ?? state?.locked ?? false;
    if (!lockOn || !idleMinutes || state?.locked) return;
    let timer = 0;
    const arm = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        void apiCall("securityLockNow", {});
      }, idleMinutes * 60_000);
    };
    arm();
    window.addEventListener("pointerdown", arm, true);
    window.addEventListener("keydown", arm, true);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("pointerdown", arm, true);
      window.removeEventListener("keydown", arm, true);
    };
  }, [state?.data.settings.securityIdleMinutes, state?.lockEnabled, state?.locked]);

  /* ---- Ctrl+N inside the Manager too ---- */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target;
      if (t instanceof Element && t.closest("[data-shortcut-capture]") !== null) return;
      if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === "n") {
        e.preventDefault();
        setSelection(null);
        setCreating({ kind: "item" });
        setFilter((f) => (f.view === "settings" || f.view === "trash" ? { view: "all" } : f));
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);

  /* ---- API wrapper (mirrors the web edition) ---- */
  const call = useCallback(async (action: string, payload: Record<string, unknown> = {}): Promise<ApiResult> => {
    const res = await apiCall(action, payload);
    if (res.ok) {
      if (res.state) setState(res.state);
      return res;
    }
    if (res.status === 409) {
      toast.error(res.error ?? currentStrings().shell.readOnlyToast);
      try {
        setState(await fetchState());
      } catch {
        /* keep the old snapshot */
      }
    } else {
      toast.error(res.error ?? currentStrings().shell.genericError);
    }
    return res;
  }, []);

  /* ---- central delete + undo toast (§5.7) ---- */
  const deleteEntry = useCallback(
    (kind: "item" | "group", id: string) => {
      const snap = stateRef.current;
      const name = snap ? entryName(snap, kind, id) : "entry";
      void call("deleteEntry", { kind, id }).then((res) => {
        if (res.ok && res.undoToken) {
          const t = currentStrings();
          /* UX Round 15 (the owner's delete rule): the toast carries UNDO
             + a close button + a shorter beat (8s was "too long" — 5s,
             the undo-snackbar convention). */
          toast(t.shell.deleteToast(name), {
            duration: 5000,
            closeButton: true,
            action: {
              label: t.undo.action,
              onClick: () => {
                void call("undoDelete", { undoToken: res.undoToken }).then((r) => {
                  if (r.ok) toast.success(t.trash.restored(name));
                });
              },
            },
          });
        }
      });
    },
    [call]
  );

  const dismissRecovered = useCallback(() => {
    void call("clearRecoveredNotice", {});
  }, [call]);

  let body: React.ReactNode;
  if (state === null) {
    body =
      loadError !== null ? (
        /* F-001 fix (UI-audit round 1, Phase 2): the same retry panel the
           popup has had all along — no more dead end. Esc intentionally does
           nothing here; the manager window hides to tray as always. */
        <LoadErrorPanel
          title={currentStrings().load.failed}
          body={currentStrings().load.body}
          onRetry={() => void reload()}
        />
      ) : (
        <FullMessage title={currentStrings().shell.appName} text={currentStrings().shell.loading} />
      );
  } else {
    body = (
      <>
        <Manager
          state={state}
          call={call}
          readOnly={state.readOnly}
          filter={filter}
          setFilter={setFilter}
          query={query}
          setQuery={setQuery}
          selection={selection}
          setSelection={setSelection}
          creating={creating}
          setCreating={setCreating}
          onHide={() => platform.hideManager()}
          deleteEntry={deleteEntry}
        />
        {state.recoveredNotice ? (
          <RecoveredBanner text={state.recoveredNotice} onDismiss={dismissRecovered} />
        ) : null}
        {shortcutConflict ? (
          <ShortcutConflictBanner text={shortcutConflict} onDismiss={() => setShortcutConflict(null)} />
        ) : null}
      </>
    );
  }

  return (
    <>
      {/* The app surface fills the frameless window edge to edge; since
          v1.10.0 the Windows 11 DWM rounds the window's corners and draws
          its shadow natively (main.go keeps the frame decorations on). */}
      <div className={maximized ? "clavis-desk-manager is-max" : "clavis-desk-manager"}>
        <div className="clavis-window-frame clavis-desk-frame">{body}</div>
      </div>
      {/* The at-rest round's key-loss gate (docs/specs/at-rest-vault-
          encryption.md §3, S2): the vaultKeyLost state renders its OWN
          screen — never the corruption banner — and the recovery flow
          (the recovery key file + its password → vaultRecover) rides the
          same call() seam; the fresh state lifts the gate. Rendered
          BEFORE the lock screen so the lock (a layer above, §200: the
          two never share a secret) covers it while both are on. */}
      {state?.vaultKeyLost ? <KeyLossScreen call={call} reason={state.keyLostReason} variant="manager" /> : null}
      {/* The security protocol's manager-side lock screen (docs/specs/
          security-protocol.md): the locked envelope carries no data, so
          the Manager renders the gate over whatever shell was there.
          Unlock rides securityVerifyPin; the fresh state flips the
          window back (the call() seam below). */}
      {state?.locked ? <LockScreen call={call} variant="manager" /> : null}
      <Toaster position="bottom-center" duration={4000} />
    </>
  );
}

/* Exported for tests (jsdom has no #root div, so the mount below is a
   no-op there; in the built app manager.html always provides it). */
export { ManagerRoot };

const mountPoint = document.getElementById("root");
if (mountPoint) {
  createRoot(mountPoint).render(
    /* The locale provider (§120): dir/lang on <html>, the dictionary
       seam, the per-device language — both entries wrap their roots. */
    <LocaleProvider>
      <ManagerRoot />
    </LocaleProvider>
  );
}
