/**
 * CLAVIS — settings view (SPEC §5.9): shortcut capture, toggles, glass
 * intensity + solid mode, data import/export with conflict resolution,
 * backups with Restore, about. The self-update card and the import-choice
 * buttons live in settings/ (split move-only).
 *
 * UX Round 2 S4 (U17): the one long column became TABS — General (shortcut
 * incl. the S3 presets + shortcutOpens pair, appearance incl. language),
 * Data (export/import/backups/erase), About (version, update, GitHub).
 * role=tablist a11y pattern (roving tabindex, arrow-key traversal —
 * direction-aware for the fa/RTL mirror, Home/End), the last tab
 * remembered PER DEVICE through localStorage (the clavis.locale rule:
 * never vault state). Every pre-tab card moved wholesale; nothing was
 * deleted. The section cards ride the low-key outlined
 * .clavis-settings-card recipe (globals.css).
 */
"use client";

import { useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import {
  AlertTriangle,
  Check,
  Download,
  Eye,
  Files,
  FolderOpen,
  Github,
  HardDrive,
  Info,
  Keyboard,
  MoonStar,
  Palette,
  RotateCcw,
  Save,
  SearchX,
} from "lucide-react";
import type { CallFn } from "@/lib/clavis/client";
import { downloadExport } from "@/lib/clavis/client";
import { platform } from "@/desktop/platform";
import type { ClavisState } from "@/lib/clavis/types";
import { applyTheme, applyUiScale, readStoredUiScale, writeStoredUiScale, UI_SCALE_ORDER, type UiScale } from "./glass";
import {
  activeModifiers,
  displayKey,
  isBrowserReservedShortcut,
  isModifierKey,
  SHORTCUT_PRESETS,
} from "./hotkey";
import { Ix } from "./icons";
import { Btn, FieldLabel, SectionHeader, Toggle } from "./ui-bits";
import { formatDateTime } from "./derive";
import { useLocale, useStrings, LOCALE_ORDER } from "@/lib/clavis/i18n";
import { ShieldCheck } from "lucide-react";
import { UpdateCard } from "./settings/update-card";
import { ImportFlows } from "./settings/import-flows";
import { StartFromScratchCard } from "./settings/reset-data";
import { SecurityTab } from "./settings/security-tab";
import { ClipboardHistoryCard } from "./settings/clipboard-history-card";

export interface SettingsViewProps {
  state: ClavisState;
  call: CallFn;
  readOnly: boolean;
}

/* U11 (UX Round 2 S4): the About tab's repo link — a click target, not
 * chrome text (the SHORTCUT_PRESETS hardware-string precedent; the
 * displayed label/title live in the dictionaries). */
const REPO_URL = "https://github.com/assadigit/Clavis";

/* formatBytes moved to the dictionary (§120): settings.bytes formats
 * Farsi digits in fa mode; the component reads it through useStrings. */

/* ── U17 (UX Round 2 S4): the tabs ─────────────────────────────────────
 * The four tabs and their per-device memory. The stored value is the tab
 * id; anything unknown (old/absent/corrupt) reads as General. The
 * Security tab is the security protocol's 4th (docs/specs/security-
 * protocol.md — the app lock + the encrypted backups). */
type SettingsTab = "general" | "data" | "security" | "about";
const SETTINGS_TAB_ORDER: ReadonlyArray<SettingsTab> = ["general", "data", "security", "about"];
const SETTINGS_TAB_STORAGE = "clavis.settingsTab";

function readStoredTab(): SettingsTab {
  try {
    const v = window.localStorage.getItem(SETTINGS_TAB_STORAGE);
    return SETTINGS_TAB_ORDER.includes(v as SettingsTab) ? (v as SettingsTab) : "general";
  } catch {
    return "general"; /* private mode / storage disabled */
  }
}

function storeTab(tab: SettingsTab): void {
  try {
    window.localStorage.setItem(SETTINGS_TAB_STORAGE, tab);
  } catch {
    /* private mode / storage disabled — remembering is best-effort */
  }
}

/** The tabbed Settings' section card (the .clavis-settings-card recipe,
 *  class kept in one place; children are the moved-wholesale sections). */
function SectionCard({ children }: { children: ReactNode }) {
  return <div className="clavis-settings-card">{children}</div>;
}

export function SettingsView({ state, call, readOnly }: SettingsViewProps) {
  const t = useStrings();
  const { locale, setLocale } = useLocale();
  const settings = state.data.settings;

  /* ---- ui-scale (docs/specs/ui-scale.md, S1): the "Interface size" row ----
     The choice is a per-device display preference (clavis.uiScale
     localStorage — the language row's §120 rule), NEVER the vault's
     Settings struct, so it stays operable even on a read-only vault. The
     pick applies the zoom to THIS webview instantly and persists; the
     popup window follows at its next show (its root re-reads then). */
  const [uiScale, setUiScale] = useState<UiScale>(readStoredUiScale);
  const uiScaleLabels: Record<UiScale, string> = {
    small: t.settings.uiScaleSmall,
    normal: t.settings.uiScaleNormal,
    large: t.settings.uiScaleLarge,
  };
  function pickUiScale(next: UiScale): void {
    setUiScale(next);
    writeStoredUiScale(next);
    applyUiScale(next);
  }

  /* ---- U17: the active tab, remembered per device ---- */
  const [tab, setTab] = useState<SettingsTab>(readStoredTab);
  const tabRefs = useRef<Record<SettingsTab, HTMLButtonElement | null>>({
    general: null,
    data: null,
    security: null,
    about: null,
  });

  function switchTab(next: SettingsTab, focus = true) {
    setTab(next);
    storeTab(next);
    if (focus) tabRefs.current[next]?.focus();
  }

  /* The WAI-ARIA tabs keyboard pattern: Left/Right walk the tabs (wrapping,
     automatic activation), Home/End jump — and in the fa/RTL mirror the
     arrow DIRECTION reverses (the visual order mirrors, §120). */
  function onTabsKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    const rtl = typeof document !== "undefined" && document.documentElement.dir === "rtl";
    const i = SETTINGS_TAB_ORDER.indexOf(tab);
    let next: SettingsTab | null = null;
    if (e.key === "ArrowRight") {
      next = SETTINGS_TAB_ORDER[(i + (rtl ? -1 : 1) + SETTINGS_TAB_ORDER.length) % SETTINGS_TAB_ORDER.length];
    } else if (e.key === "ArrowLeft") {
      next = SETTINGS_TAB_ORDER[(i + (rtl ? 1 : -1) + SETTINGS_TAB_ORDER.length) % SETTINGS_TAB_ORDER.length];
    } else if (e.key === "Home") {
      next = SETTINGS_TAB_ORDER[0];
    } else if (e.key === "End") {
      next = SETTINGS_TAB_ORDER[SETTINGS_TAB_ORDER.length - 1];
    }
    if (next) {
      e.preventDefault();
      switchTab(next);
    }
  }

  const tabDefs: ReadonlyArray<{ id: SettingsTab; label: string; icon: typeof Info }> = [
    { id: "general", label: t.settings.tabGeneral, icon: Keyboard },
    { id: "data", label: t.settings.tabData, icon: HardDrive },
    { id: "security", label: t.settings.tabSecurity, icon: ShieldCheck },
    { id: "about", label: t.settings.tabAbout, icon: Info },
  ];

  /* ---- Shortcut capture ---- */
  const [capturing, setCapturing] = useState(false);
  const [draftShortcut, setDraftShortcut] = useState<string | null>(null);
  const [shortcutError, setShortcutError] = useState<string | null>(null);
  const [savingShortcut, setSavingShortcut] = useState(false);

  /* §71 W4 (v1.28.0): the backups disclosure — the list starts at the 3
     most recent; Show-all expands the full set inline. Session-only
     state, exactly like the shortcut capture fields above it. */
  const [showAllBackups, setShowAllBackups] = useState(false);

  function onCaptureKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    if (!capturing) {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        setCapturing(true);
      }
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    if (e.key === "Escape") {
      setCapturing(false);
      return;
    }
    if (isModifierKey(e)) return;
    const mods = activeModifiers(e);
    if (mods.length === 0) {
      setShortcutError(t.settings.modifierError);
      return;
    }
    const key = displayKey(e);
    if (isBrowserReservedShortcut(mods, key)) {
      setShortcutError(t.settings.reservedError);
      return;
    }
    setDraftShortcut([...mods, key].join("+"));
    setShortcutError(null);
    setCapturing(false);
  }

  async function saveShortcut() {
    if (!draftShortcut || savingShortcut) return;
    setSavingShortcut(true);
    const res = await call("updateSettings", { patch: { shortcut: draftShortcut } });
    if (res.ok) {
      toast.success(t.settings.savedToast(draftShortcut));
      setDraftShortcut(null);
    }
    setSavingShortcut(false);
  }

  /* UX Round 2 S3 (U9): the preset chips apply IMMEDIATELY — one click,
   * through the SAME updateSettings → RegisterShortcut path as a saved
   * capture (the backend rolls the setting back and answers the busy
   * message on a taken combination; that error lands in shortcutError —
   * no silent failures, exactly the spec's rule). */
  async function applyPreset(combo: string) {
    if (readOnly || savingShortcut || combo === settings.shortcut) return;
    setSavingShortcut(true);
    setShortcutError(null);
    const res = await call("updateSettings", { patch: { shortcut: combo } });
    if (res.ok) {
      toast.success(t.settings.savedToast(combo));
      setDraftShortcut(null);
    } else {
      setShortcutError(res.error ?? t.settings.reservedError);
    }
    setSavingShortcut(false);
  }

  async function onExportAllMarkdown() {
    const res = await platform.exportAllMarkdown();
    if (res.ok && res.count) {
      toast.success(t.export.markdownCount(res.count));
    } else if (res.error) {
      toast.error(res.error);
    }
  }

  async function restoreBackup(name: string) {
    const res = await call("restoreBackup", { name });
    if (res.ok) toast.success(t.dataTools.restored(name));
  }

  /* §71 W4 (v1.28.0): the manual verb — the "Backup made." toast rides
     the call() seam exactly like the restore toast above it. */
  async function backupNow() {
    const res = await call("backupNow");
    if (res.ok) toast.success(t.settings.backupNowToast);
  }

  return (
    <section
      aria-label={t.settings.ariaLabel}
      className="clavis-col clavis-scroll flex flex-col"
      style={{ flex: 1, minWidth: 0, overflowY: "auto", padding: "var(--space-5)", gap: "var(--space-4)", borderInlineStart: "1px solid var(--border-default)"   /* logical (§120) */, background: "var(--surface-list)" }}
    >
      {/* ---------------- U17: the tab strip ---------------- */}
      <div
        role="tablist"
        aria-label={t.settings.tabsAria}
        className="flex flex-wrap"
        style={{ gap: "var(--space-2)" }}
        onKeyDown={onTabsKeyDown}
      >
        {tabDefs.map(({ id, label, icon }) => {
          const active = tab === id;
          return (
            <button
              key={id}
              ref={(el) => {
                tabRefs.current[id] = el;
              }}
              type="button"
              role="tab"
              id={`clavis-settings-tab-${id}`}
              aria-selected={active}
              aria-controls={`clavis-settings-panel-${id}`}
              tabIndex={active ? 0 : -1}
              className={`clavis-btn clavis-focusable ${active ? "clavis-btn-active" : "clavis-btn-glass"}`}
              style={{ padding: "var(--space-1) var(--space-4)", cursor: "pointer" }}
              onClick={() => switchTab(id, false)}
            >
              <Ix icon={icon} size="sm" />
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      {/* ---------------- the active tab's panel ---------------- */}
      <div
        role="tabpanel"
        id={`clavis-settings-panel-${tab}`}
        aria-labelledby={`clavis-settings-tab-${tab}`}
        tabIndex={0}
        className="clavis-focusable flex flex-col"
        style={{ gap: "var(--space-4)" }}
      >
        {tab === "general" ? (
          <>
            {/* ---------------- Shortcut (S3's presets + U20 pair carried) ---------------- */}
            <SectionCard>
              <div className="flex flex-col" style={{ gap: "var(--space-2)" }}>
                <SectionHeader icon={Keyboard} title={t.settings.shortcut} />
                <div
                  tabIndex={0}
                  data-shortcut-capture="true"
                  aria-label={t.settings.captureAria}
                  onKeyDown={onCaptureKeyDown}
                  onClick={() => {
                    if (!readOnly) setCapturing(true);
                  }}
                  className="glass-input clavis-focusable flex items-center justify-between"
                  style={{ padding: "var(--space-2) var(--space-3)", gap: "var(--space-2)", cursor: readOnly ? "not-allowed" : "pointer" }}
                >
                  <span style={{ fontSize: "var(--text-sm)" }}>
                    {capturing ? (
                      <span className="t-accent">{t.settings.captureHint}</span>
                    ) : (
                      draftShortcut ?? settings.shortcut
                    )}
                  </span>
                  <Btn
                    variant="ghost"
                    label={capturing ? t.settings.stop : t.settings.change}
                    onClick={() => setCapturing((c) => !c)}
                    disabled={readOnly}
                    ariaLabel={t.settings.changeAria}
                  />
                </div>
                {shortcutError ? (
                  <p className="t-danger flex items-center" style={{ gap: "var(--space-2)", margin: 0, fontSize: "var(--text-xs)" }}>
                    <Ix icon={AlertTriangle} size="sm" />
                    {shortcutError}
                  </p>
                ) : null}
                <div className="flex items-center" style={{ gap: "var(--space-2)" }}>
                  <Btn
                    variant="success"
                    icon={Check}
                    label={t.settings.save}
                    onClick={() => void saveShortcut()}
                    disabled={readOnly || !draftShortcut || draftShortcut === settings.shortcut || savingShortcut}
                  />
                </div>
                {/* UX Round 2 S3 (U9): the one-click preset chips — the spec's four
                    Windows-valid combos (Alt+Space stays away: the Windows
                    system-menu combo). The ACTIVE combo (the current setting) reads
                    as the primary chip; every apply rides applyPreset's validation
                    path. The combo strings are key names (hardware, like an icon
                    glyph) carried by the SHORTCUT_PRESETS constant. */}
                <div
                  role="group"
                  aria-label={t.settings.presetsAria}
                  className="flex flex-wrap items-center"
                  style={{ gap: "var(--space-2)" }}
                >
                  {SHORTCUT_PRESETS.map((combo) => (
                    <button
                      key={combo}
                      type="button"
                      aria-pressed={settings.shortcut === combo}
                      aria-label={t.settings.presetApplyAria(combo)}
                      disabled={readOnly || savingShortcut}
                      className={`clavis-btn clavis-focusable ${settings.shortcut === combo ? "clavis-btn-active" : "clavis-btn-glass"}`}
                      style={{ padding: "var(--space-1) var(--space-3)", fontSize: "var(--text-xs)", cursor: "pointer" }}
                      onClick={() => void applyPreset(combo)}
                    >
                      {combo}
                    </button>
                  ))}
                </div>
                {/* UX Round 2 S3 (U20): what the global shortcut opens — the mini
                    popup (the default) or the full Manager window. The radiogroup
                    is the editor's visibility pattern (§59); the patch rides the
                    same updateSettings verb, and the Go hotkey handler routes by
                    it (app.go onHotkey). S4 carried both controls into the
                    General tab wholesale. */}
                <div className="flex flex-col" style={{ gap: "var(--space-1)" }}>
                  <FieldLabel>{t.settings.shortcutOpens}</FieldLabel>
                  <div
                    role="radiogroup"
                    aria-label={t.settings.shortcutOpens}
                    className="flex flex-wrap"
                    style={{ gap: "var(--space-2)" }}
                  >
                    {([
                      { level: "popup", label: t.settings.shortcutOpensPopup },
                      { level: "manager", label: t.settings.shortcutOpensManager },
                    ] as const).map((opt) => (
                      <button
                        key={opt.level}
                        type="button"
                        role="radio"
                        aria-checked={(settings.shortcutOpens ?? "popup") === opt.level}
                        className={`clavis-btn clavis-focusable ${(settings.shortcutOpens ?? "popup") === opt.level ? "clavis-btn-active" : "clavis-btn-glass"}`}
                        disabled={readOnly}
                        style={{
                          padding: "var(--space-1) var(--space-3)",
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "var(--space-1)",
                          cursor: "pointer",
                          flex: "1 1 auto",
                          justifyContent: "center",
                          minWidth: "calc(var(--space-6) * 4)",
                        }}
                        onClick={() => {
                          if (!readOnly) void call("updateSettings", { patch: { shortcutOpens: opt.level } });
                        }}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
                <p className="t-muted" style={{ margin: 0, fontSize: "var(--text-xs)" }}>
                  {t.settings.shortcutNote}
                </p>
              </div>
            </SectionCard>

            {/* ---------------- Appearance ---------------- */}
            <SectionCard>
              <div className="flex flex-col" style={{ gap: "var(--space-3)" }}>
                <SectionHeader icon={Palette} title={t.settings.appearance} />
                <Toggle
                  checked={settings.solidMode}
                  onChange={(v) => {
                    applyTheme(v);
                    if (!readOnly) void call("updateSettings", { patch: { solidMode: v } });
                  }}
                  label={<span className="flex items-center" style={{ gap: "var(--space-2)" }}><Ix icon={MoonStar} size="sm" /> {t.settings.darkMode}</span>}
                  note={t.settings.darkModeNote}
                  disabled={readOnly}
                />
                {/* ui-scale S1: "Interface size" — the Dark mode row's
                    neighbor, the WhatsApp-Desktop reference. The
                    shortcutOpens radiogroup recipe (§59): FieldLabel +
                    role=radiogroup + role=radio/aria-checked buttons; the
                    choice applies and persists the moment it is picked. */}
                <div className="flex flex-col" style={{ gap: "var(--space-1)" }}>
                  <FieldLabel>{t.settings.uiScale}</FieldLabel>
                  <div
                    role="radiogroup"
                    aria-label={t.settings.uiScale}
                    className="flex flex-wrap"
                    style={{ gap: "var(--space-2)" }}
                  >
                    {UI_SCALE_ORDER.map((step) => {
                      const active = uiScale === step;
                      return (
                        <button
                          key={step}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          className={`clavis-btn clavis-focusable ${active ? "clavis-btn-active" : "clavis-btn-glass"}`}
                          onClick={() => pickUiScale(step)}
                          style={{
                            padding: "var(--space-1) var(--space-3)",
                            fontSize: "var(--text-sm)",
                            cursor: "pointer",
                          }}
                        >
                          {uiScaleLabels[step]}
                        </button>
                      );
                    })}
                  </div>
                  <p className="t-muted" style={{ margin: 0, fontSize: "var(--text-xs)" }}>
                    {t.settings.uiScaleNote}
                  </p>
                </div>
                <Toggle
                  checked={settings.showLast4}
                  onChange={(v) => {
                    if (!readOnly) void call("updateSettings", { patch: { showLast4: v } });
                  }}
                  label={<span className="flex items-center" style={{ gap: "var(--space-2)" }}><Ix icon={Eye} size="sm" /> {t.settings.showLast4}</span>}
                  note={t.settings.showLast4Note}
                  disabled={readOnly}
                />
                {/* §71 W2 (v1.26.0, the §59 amendment's setting): "Redact content
                    from search" — the ShowLast4 row's neighbor. DEFAULT OFF
                    (absent = false: the Go field is omitempty) = nothing redacted
                    = the full-content search (item values, custom-field values and
                    group documents all match); ON restores today's §59
                    metadata-only index — the frontend then never asks Go for
                    content ids. The flip is LIVE: every search surface re-reads
                    the fresh state and re-merges (no restart); the hint under both
                    search boxes says which scope is active. */}
                <Toggle
                  checked={settings.searchRedact ?? false}
                  onChange={(v) => {
                    if (!readOnly) void call("updateSettings", { patch: { searchRedact: v } });
                  }}
                  label={<span className="flex items-center" style={{ gap: "var(--space-2)" }}><Ix icon={SearchX} size="sm" /> {t.settings.searchRedact}</span>}
                  note={t.settings.searchRedactNote}
                  disabled={readOnly}
                />
                <Toggle
                  checked={settings.startWithWindows}
                  onChange={(v) => {
                    if (!readOnly) void call("updateSettings", { patch: { startWithWindows: v } });
                  }}
                  label={<span className="flex items-center" style={{ gap: "var(--space-2)" }}><Ix icon={MoonStar} size="sm" /> {t.settings.startWithWindows}</span>}
                  note={t.settings.startWithWindowsNote}
                  disabled={readOnly}
                />

                {/* §120: the Language row — a per-device display choice persisted
                    in localStorage (clavis.locale), exactly like the theme; it
                    never enters the vault's Settings struct. The webview applies
                    dir/lang live (no restart, §120 §5 "the restart rule"). */}
                <div className="flex flex-col" style={{ gap: "var(--space-1)" }}>
                  <FieldLabel>{t.settings.language}</FieldLabel>
                  <div className="flex flex-wrap" role="group" aria-label={t.settings.language} style={{ gap: "var(--space-2)" }}>
                    {LOCALE_ORDER.map((code) => {
                      const active = locale === code;
                      return (
                        <button
                          key={code}
                          type="button"
                          className={`clavis-btn clavis-focusable ${active ? "clavis-btn-active" : "clavis-btn-glass"}`}
                          aria-pressed={active}
                          onClick={() => setLocale(code)}
                          style={{
                            padding: "var(--space-1) var(--space-3)",
                            fontSize: "var(--text-sm)",
                            cursor: "pointer",
                          }}
                        >
                          {code === "en" ? "English" : "فارسی"}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </SectionCard>

            {/* ---------------- Clipboard history (docs/specs/clipboard-history.md) ----------------
                A per-PC switch, never the vault's Settings struct — the card
                owns its verbs, so it ignores readOnly by design (the spec). */}
            <SectionCard>
              <ClipboardHistoryCard call={call} />
            </SectionCard>
          </>
        ) : tab === "data" ? (
          <>
            {/* ---------------- Data ---------------- */}
            <SectionCard>
              <div className="flex flex-col" style={{ gap: "var(--space-2)" }}>
                <SectionHeader icon={HardDrive} title={t.settings.data} />
                <div className="flex flex-wrap items-center" style={{ gap: "var(--space-2)" }}>
                  <Btn variant="primary" icon={Download} label={t.settings.exportEverything} onClick={() => void downloadExport("backup")} title={t.settings.exportEverythingTitle} />
                  {/* UI-audit round 1 Phase 11 (F-026): the import flows moved
                      move-only to settings/import-flows.tsx (buttons, hidden inputs
                      and both dialogs — same DOM order, same behavior). */}
                  <ImportFlows state={state} call={call} readOnly={readOnly} />
                  <Btn variant="glass" icon={Files} label={t.settings.exportMarkdown} onClick={() => void onExportAllMarkdown()} title={t.settings.exportMarkdownTitle} />
                </div>
                {/* D3: the plaintext-export warning adopts the contract's
                    warning-subtle surface (the quiet amber wash, gated
                    since D1); icon + label carry the meaning. */}
                <p className="t-warning flex items-center" style={{ gap: "var(--space-2)", margin: 0, fontSize: "var(--text-xs)", padding: "var(--space-2) var(--space-3)", background: "var(--status-warning-subtle-bg)", borderRadius: "var(--radius-row)" }}>
                  <Ix icon={AlertTriangle} size="sm" />
                  {t.export.plaintextWarning}
                </p>

                <div className="flex flex-col" style={{ gap: "var(--space-1)", marginTop: "var(--space-2)" }}>
                  <FieldLabel>{t.settings.dataFolder}</FieldLabel>
                  <div className="flex flex-wrap items-center" style={{ gap: "var(--space-2)" }}>
                    <p className="t-mono t-muted flex min-w-0 flex-1 items-center" style={{ gap: "var(--space-2)", margin: 0, fontSize: "var(--text-xs)", wordBreak: "break-all" }}>
                      <Ix icon={HardDrive} size="sm" />
                      {state.dataDir}
                    </p>
                    <Btn variant="glass" icon={FolderOpen} label={t.settings.openDataFolder} onClick={() => void platform.openDataFolder()} title={t.settings.openDataFolderTitle} />
                  </div>
                </div>

                <div className="flex flex-col" style={{ gap: "var(--space-1)", marginTop: "var(--space-2)" }}>
                  <FieldLabel>{t.settings.backupsCount(state.backups.length)}</FieldLabel>
                  {/* §71 W4 (v1.28.0 — the owner's "manual backup option"): the
                      Back-up-now row sits ABOVE the list; a manual backup is
                      written through the same store path (its own retention
                      slice, newest 20 beside the 10 dailies — the 30 cap). */}
                  <div className="flex flex-wrap items-center" style={{ gap: "var(--space-2)" }}>
                    <Btn
                      variant="primary"
                      icon={Save}
                      label={t.settings.backupNow}
                      onClick={() => void backupNow()}
                      disabled={readOnly}
                      title={t.settings.backupNowTitle}
                    />
                  </div>
                  {state.backups.length === 0 ? (
                    <span className="t-muted" style={{ fontSize: "var(--text-sm)" }}>
                      {t.settings.noBackups}
                    </span>
                  ) : (
                    <>
                      {/* §71 W4 (v1.28.0 — the owner's "3 recent ones, but a button
                          that shows all backups"): the list shows the 3 most
                          recent; the Show-all disclosure expands the full set
                          (≤ 30) inline; restore per-row unchanged. */}
                      <div className="clavis-scroll flex flex-col" style={{ gap: "var(--space-1)", maxHeight: "calc(var(--space-6) * 9)", overflowY: "auto", paddingInlineEnd: "var(--space-1)"   /* logical (§120): scrollbar gutter */ }}>
                        {(showAllBackups ? state.backups : state.backups.slice(-3)).map((b) => (
                          <div key={b.name} className="glass-row flex items-center" style={{ gap: "var(--space-2)", padding: "var(--space-2) var(--space-3)" }}>
                            <span className="flex min-w-0 flex-1 flex-col" style={{ gap: "calc(var(--space-1) / 2)" }}>
                              <span className="t-mono truncate" style={{ fontSize: "var(--text-xs)" }}>
                                {b.name}
                              </span>
                              <span className="t-muted" style={{ fontSize: "var(--text-xs)" }}>
                                {formatDateTime(b.takenAt)} · {t.settings.bytes(b.sizeBytes)}
                              </span>
                            </span>
                            <Btn
                              variant="glass"
                              icon={RotateCcw}
                              label={t.common.restore}
                              onClick={() => void restoreBackup(b.name)}
                              disabled={readOnly}
                              ariaLabel={t.settings.restoreTitle(b.name)}
                              title={t.settings.restoreName(b.name)}
                            />
                          </div>
                        ))}
                      </div>
                      {state.backups.length > 3 ? (
                        <button
                          type="button"
                          className="clavis-btn clavis-btn-ghost clavis-focusable"
                          aria-expanded={showAllBackups}
                          onClick={() => setShowAllBackups((v) => !v)}
                          style={{ alignSelf: "flex-start", cursor: "pointer" }}
                        >
                          {showAllBackups
                            ? t.settings.hideAllBackups
                            : t.settings.showAllBackups(state.backups.length)}
                        </button>
                      ) : null}
                    </>
                  )}
                </div>
              </div>
            </SectionCard>

            {/* ---------------- Start from scratch (v1.7.0, DECISIONS §47) ---------------- */}
            <SectionCard>
              <StartFromScratchCard state={state} call={call} readOnly={readOnly} />
            </SectionCard>
          </>
        ) : tab === "security" ? (
          <SecurityTab state={state} call={call} readOnly={readOnly} />
        ) : (
          <>
            {/* ---------------- About ---------------- */}
            <SectionCard>
              <div className="flex flex-col" style={{ gap: "var(--space-2)" }}>
                <SectionHeader icon={Info} title={t.settings.about} />
                <p className="t-muted" style={{ margin: 0, fontSize: "var(--text-sm)" }}>
                  {t.settings.aboutLine}
                </p>
                <p className="t-muted" style={{ margin: 0, fontSize: "var(--text-xs)" }}>
                  {t.settings.versionLine(state.appVersion, state.dataDir)}
                </p>
                {/* Round 8 (the owner's ask): the GitHub button rides the
                    UpdateCard's OWN action row — "Check for updates" and
                    "GitHub repo" sit NEXT TO each other (the GitHub Btn
                    passes through the card's after slot). U11 (UX Round 2
                    S4): the lucide GitHub mark + label, through the §40
                    external-open seam (http/https only, validated on the
                    Go side too). */}
                <UpdateCard
                  currentVersion={state.appVersion}
                  after={
                    <Btn
                      variant="glass"
                      icon={Github}
                      label={t.settings.githubRepo}
                      onClick={() => platform.openUrl(REPO_URL)}
                      title={t.settings.githubRepoTitle}
                      ariaLabel={t.settings.githubRepoTitle}
                    />
                  }
                />
              </div>
            </SectionCard>
          </>
        )}
      </div>
    </section>
  );
}
