/**
 * CLAVIS — the Wails shell (SPEC §3, §5): windows, tray, hotkey,
 * dialogs and self-update. The pure action dispatcher lives in
 * internal/service and is delegated to (GetState/Dispatch).
 *
 * Exposes the store to the frontend through Call.ByName("main.Clavis.*"):
 *   GetState()                         → full snapshot (+ osTransparency)
 *   Dispatch(action, payloadJSON)      → the action dispatcher (mirrors the
 *                                         reference API one-to-one)
 *   CopyText(text, secret)             → clipboard with privacy formats (U46;
 *                                         the header's old WriteClipboard line,
 *                                         which never had code behind it, is
 *                                         folded into this real binding)
 *   ExportSave/ExportAllMarkdown/
 *   PickImportFolder/OpenDataFolder    → dialogs (app_exports.go)
 *   HidePopup/ShowManager/…            → window controls
 *   PauseShortcut/ResumeShortcut       → tray parity
 *   CheckUpdate/InstallUpdate          → self-update (DECISIONS.md §34)
 *   Dispatch("clipHistory…")           → the clipboard history (app_cliphistory.go)
 * SECURITY: item values are never logged; dialogs carry file names only.
 */
package main

import (
	"encoding/json"
	"fmt"
	"log"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"sync"
	"sync/atomic"
	"time"

	"clavis/internal/clipboard"
	"clavis/internal/popupmath"
	"clavis/internal/search"
	"clavis/internal/service"
	"clavis/internal/store"
	"clavis/internal/system"
	"clavis/internal/traylog"
	"clavis/internal/updater"
	"clavis/internal/vaults"

	"github.com/wailsapp/wails/v3/pkg/application"
	"github.com/wailsapp/wails/v3/pkg/events"
)

// AppVersion is embedded in the exe and written into the data file.
const AppVersion = "1.59.1"

// shortcutTakenMessage is the §3.3 conflict message.
const shortcutTakenMessage = "This shortcut is used by another app. Choose a different one."

// stateEnvelope is the state snapshot plus the OS transparency flag (§5.9).
type stateEnvelope struct {
	store.State
	OSTransparency bool `json:"osTransparency"`
}

// Clavis is the bound service. Runtime pieces are wired by main().
type Clavis struct {
	app     *application.App
	core    *service.Service
	popup   *application.WebviewWindow
	manager *application.WebviewWindow
	tray    *application.SystemTray

	/* v1.23.0 (the vault round, DECISIONS §67): the vault registry
	   controller the verbs in app_vaults.go delegate to (SetupVaults
	   wires it from main; the package-level vaultsCtl is the nil-guard
	   fallback for the shell tests). */
	vaultCtl *vaults.Controller

	/* The clipboard history (docs/specs/clipboard-history.md; created by
	   SetupClipHistory in app_cliphistory.go — nil on a shell that never
	   booted it, which every seam treats as "not available"). */
	clipHist *clipHistory

	hkMu         sync.Mutex
	hkPaused     bool
	currentCombo string

	popupMu   sync.Mutex
	popupSize [2]int

	upMu       sync.Mutex
	upStatus   *updater.Status
	upBusy     bool
	upLastAt   time.Time
	upLastOK   bool
	upNextAuto time.Time

	/* winSolid is the theme the windows' native backgrounds currently
	   carry (app_theme.go, the b.png dark-edges fix). The Dispatch
	   watcher compares against the store's SolidMode and repaints on a
	   flip through any path — toggle, import, restore, reset. */
	winSolid atomic.Bool

	/* v1.30.2 (§131, the boot round): the tray health seam — rebuilds
	   are serialized here, and the shell's tray reference is swapped
	   (never touched unlocked beyond the pre-existing read paths).
	   v1.33.0 (UX Round 3 §3.11 U32): the seam grew the tray's sequence
	   counter (the Nth wireTray — the probe's uid), the tray factory
	   (the hand-over's restore path), and the broadcast coalescer. */
	trayMu sync.Mutex
	/* seqMu is deliberately NOT trayMu: RebuildTray holds trayMu
	   across the newTray() call, and wireTray (the factory) takes a
	   sequence number inside it — a nested trayMu.Lock would
	   deadlock every rebuild. The counter owns its own lock. */
	seqMu       sync.Mutex
	traySeq     uint32
	trayFactory func() *application.SystemTray
	coalescer   *system.Coalescer

	/* v1.53.0 (the tray-stability round, HANDOFF's 7-step plan, step 2):
	   the quitting flag. Set at the TOP of QuitApp — before any teardown
	   begins — and read by every rebuild/wire path (RebuildTray,
	   WatchTrayHealth's coalesced and blind timers, the hand-over's
	   restore). Once set, no new tray is ever created and no rebuild
	   runs: a timer firing mid-teardown used to rebuild against a
	   half-torn-down app (the §131/§132 machinery's nil-map panic — the
	   auto-close report's prime suspect: a Go panic in a timer goroutine
	   kills the whole process silently, leaving the ghost icon the
	   owner photographed). Atomic: the flag is read on timer goroutines
	   and the tray path, and set on the quit path — the mutexes are
	   held for the trays themselves, not the lifecycle state. */
	quitting atomic.Bool
}

// SetRuntime wires the Wails objects (called from main before Run).
func (c *Clavis) SetRuntime(app *application.App, popup, manager *application.WebviewWindow, tray *application.SystemTray) {
	c.app = app
	c.popup = popup
	c.manager = manager
	c.tray = tray
}

/* ------------------------- dispatcher (pure core) ------------------------- */

// GetState returns the full snapshot for the frontend (delegates to the
// pure core so the whole action surface stays testable without Windows).
func (c *Clavis) GetState() service.StateEnvelope {
	return c.core.GetState()
}

// ContentMatches — v1.26.0 (§71 W2, the §59 amendment, SEARCH-ONLY) +
// UX Round 2 S3 (U18/U19, spec §3.15) + UX Round 3 S4 (U33, spec §3.12,
// the owner-ordered widening): the full-content scope's Wails binding.
// The store's decrypted vault is matched IN GO (item values, custom-
// field values, group documents); the ids cross to the webview, and —
// since S4, for EVERY content hit (secret values, masked items and
// group document bodies included) — a bounded, server-derived snippet
// with them (search.ContentMatch: ~64 runes around the first match,
// rune-range highlights — snippet_s4_test.go pins the widened envelope;
// the state snapshot stays redacted, only this per-query answer widens).
// With "Redact content from search" ON the frontend never calls this,
// and the service answers nothing on this seam either. The same answer
// rides the "contentMatches" dispatch action (the call() seam the dev
// harness and the tests speak).
// The app lock holds on this seam too (DECISIONS §216): the service
// method answers nothing while locked, exactly like the gated
// "contentMatches" dispatch action — a direct caller finds no second
// door around the gate.
func (c *Clavis) ContentMatches(query string) []search.ContentMatch {
	return c.core.ContentMatches(query)
}

// BackupNow — §71 W4 (v1.28.0, the owner's "manual backup option"): the
// manual verb's Wails binding. The store writes a `manual` kind backup
// through the same backupLocked path (the same index, the same
// retention) and returns the fresh backups list. The frontend speaks the
// "backupNow" dispatch action (the call() seam the dev harness and the
// tests share) — this binding exists for the same one-line-over-the-core
// shape as ContentMatches.
func (c *Clavis) BackupNow() []store.BackupInfo {
	backups, _ := c.core.Store.BackupNow()
	return backups
}

// CopyText — UX Round 4 S4 (U46/U48, spec §3.13/§3.15): the editor's
// draft-string copy verb's Wails binding, the ContentMatches/BackupNow
// one-line-over-the-core shape. The frontend speaks the "copyText"
// dispatch action through its call() seam (Dispatch below); this binding
// exists for the same seam-shape. The write routes through the service's
// writeToClipboard — the SAME §5.2 privacy formats + 60 s auto-clear the
// entry copy applies (internal/clipboard) — never a raw webview clipboard
// write; the secret verdict is the caller's (the item's IsSecret for a
// field value; a name is never secret-class).
func (c *Clavis) CopyText(text string, secret bool) map[string]any {
	payload, _ := json.Marshal(map[string]any{"text": text, "secret": secret})
	return c.core.Dispatch("copyText", string(payload))
}

// Dispatch is the single frontend entry point: action + JSON payload.
func (c *Clavis) Dispatch(action, payloadJSON string) map[string]any {
	/* v1.23.0 (the vault round): the vault verbs ride the same single
	   entry point as every other action (the frontend's call() seam), so
	   the dev harness's fake verbs and the real app share one path. The
	   methods stay exported too (platform.ts's listVaults). */
	switch action {
	case "vaultList":
		return c.ListVaults()
	case "createVault", "renameVault", "switchVault", "removeVault":
		var p map[string]any
		if json.Unmarshal([]byte(payloadJSON), &p) != nil {
			p = map[string]any{}
		}
		get := func(k string) string { v, _ := p[k].(string); return v }
		switch action {
		case "createVault":
			return c.CreateVault(get("name"))
		case "renameVault":
			return c.RenameVault(get("id"), get("name"))
		case "switchVault":
			return c.SwitchVault(get("id"))
		default:
			return c.RemoveVault(get("id"))
		}
	case "clipHistoryGet", "clipHistoryCopy", "clipHistoryClear", "clipHistorySetEnabled":
		// The clipboard history's four verbs (app_cliphistory.go) — shell
		// verbs like the vault ones: the per-PC switch and the watcher
		// live here, not in the vault's dispatcher.
		return c.dispatchClipHistory(action, payloadJSON)
	}
	before := c.core.Store.Version()
	wasLocked := c.core.IsLocked()
	res := c.core.Dispatch(action, payloadJSON)
	/* The security protocol's cross-window half (docs/specs/security-
	   protocol.md): a lock-state flip through ANY path — the unlock, the
	   idle re-lock, the manual lock — broadcasts the pair so every
	   window's webview swaps its lock screen in the same beat. The
	   popup HIDES ITSELF on lock (the spec: the hotkey opens the lock
	   screen, never the palette). */
	if c.core.IsLocked() != wasLocked {
		if c.core.IsLocked() {
			c.app.Event.Emit("clavis:locked")
			c.hidePopup()
		} else {
			c.app.Event.Emit("clavis:unlocked")
		}
	}
	/* Cross-window sync (v1.3.2): the Manager and the popup are separate
	   webviews, each with its own snapshot. A delete made in the Manager
	   used to keep showing up in the popup's "Recent" / "Pinned & frequent"
	   sections, and popup copies never refreshed the Manager's Recent view —
	   each window only updated from its own actions. Any successful action
	   that moved the store's snapshot generation now broadcasts
	   clavis:data-changed so every window (hidden ones included — their
	   webviews stay alive) can re-fetch. Read-only actions (getValue, …)
	   don't move the version and emit nothing. */
	if ok, _ := res["ok"].(bool); ok && c.core.Store.Version() != before && c.app != nil {
		c.app.Event.Emit("clavis:data-changed")
		/* b.png (the dark-edges report): a SolidMode flip through ANY
		   path — the Appearance toggle, an imported/restored backup,
		   a reset — must repaint the native window backgrounds; the
		   Win11 corner wedges otherwise keep the old theme's colour.
		   The comparison is a cheap locked bool read (Store.SolidMode),
		   never the full state snapshot. */
		if solid := c.core.Store.SolidMode(); solid != c.winSolid.Load() {
			c.ApplyThemeBackground(solid)
		}
	}
	return res
}

/* ------------------------- windows ------------------------- */

// HidePopup hides the popup window.
func (c *Clavis) HidePopup() {
	c.hidePopup()
}

// SetPopupSize is driven by the popup content (the window IS the panel;
// height grows with rows, §3.3b). v1.10.0: the palette is centered on the
// work area, so a height change must RE-CENTER the window while it is
// visible — otherwise the panel grows downward from its old origin and the
// "middle" drifts every time rows come and go. (The hidden window is
// positioned fresh on every show anyway.)
func (c *Clavis) SetPopupSize(w, h int) {
	c.popupMu.Lock()
	c.popupSize = [2]int{w, h}
	c.popupMu.Unlock()
	if c.popup == nil {
		return
	}
	c.popup.SetSize(w, h)
	if c.popup.IsVisible() {
		c.positionPopup()
	}
}

// ShowManager shows + focuses the Manager.
func (c *Clavis) ShowManager() {
	if c.manager != nil {
		c.manager.Show()
		c.manager.Focus()
	}
	traylog.Event("manager: show")
	/* Mirrors clavis:popup-shown (v1.3.2): the Manager webview re-fetches
	   its snapshot when it comes back, so changes made through the popup
	   while it was hidden (copies → Recent/use counters) are visible. */
	if c.app != nil {
		c.app.Event.Emit("clavis:manager-shown")
	}
}

// HideManager hides the Manager to the tray (§3.2).
func (c *Clavis) HideManager() {
	c.saveManagerBounds()
	if c.manager != nil {
		c.manager.Hide()
	}
	traylog.Event("manager: hide")
}

// MinimiseManager minimizes the Manager.
func (c *Clavis) MinimiseManager() {
	c.saveManagerBounds()
	if c.manager != nil {
		c.manager.Minimise()
	}
}

// ToggleMaximiseManager toggles maximize/restore.
func (c *Clavis) ToggleMaximiseManager() {
	if c.manager != nil {
		c.manager.ToggleMaximise()
	}
}

// SaveManagerBounds persists the Manager geometry now.
func (c *Clavis) SaveManagerBounds() {
	c.saveManagerBounds()
}

func (c *Clavis) saveManagerBounds() {
	if c.manager == nil || c.core == nil {
		return
	}
	if c.manager.IsMaximised() {
		return // keep the last normal bounds
	}
	x, y := c.manager.Position()
	w, h := c.manager.Size()
	if w <= 0 || h <= 0 {
		return
	}
	bounds := &store.ManagerBounds{X: x, Y: y, W: w, H: h}
	_ = c.core.Store.UpdateSettings(store.SettingsPatch{ManagerBounds: bounds, ManagerBoundsSet: true})
}

/* ------------------------- hotkey ------------------------- */

// RegisterShortcut swaps the global shortcut (§3.3).
func (c *Clavis) RegisterShortcut(combo string) error {
	c.hkMu.Lock()
	defer c.hkMu.Unlock()
	return c.swapShortcutLocked(combo)
}

func (c *Clavis) tryRegisterCombo(combo string) error {
	c.hkMu.Lock()
	defer c.hkMu.Unlock()
	return c.swapShortcutLocked(combo)
}

func (c *Clavis) swapShortcutLocked(combo string) error {
	if c.app == nil {
		return nil
	}
	combo = strings.TrimSpace(combo)
	if combo == "" {
		return fmt.Errorf("empty shortcut")
	}
	if c.hkPaused {
		// Paused: remember it, register nothing.
		c.currentCombo = combo
		return nil
	}
	if c.currentCombo != "" {
		_ = c.app.GlobalShortcut.Unregister(c.currentCombo)
		c.currentCombo = ""
	}
	if err := c.app.GlobalShortcut.Register(combo, c.onHotkey); err != nil {
		return err
	}
	c.currentCombo = combo
	return nil
}

// PauseShortcut unregisters the combo (tray parity, §3.2).
func (c *Clavis) PauseShortcut() {
	c.hkMu.Lock()
	defer c.hkMu.Unlock()
	if c.currentCombo != "" && c.app != nil {
		_ = c.app.GlobalShortcut.Unregister(c.currentCombo)
	}
	c.hkPaused = true
}

// ResumeShortcut re-registers the combo.
func (c *Clavis) ResumeShortcut() {
	c.hkMu.Lock()
	defer c.hkMu.Unlock()
	c.hkPaused = false
	if c.currentCombo != "" && c.app != nil {
		c.app.GlobalShortcut.Register(c.currentCombo, c.onHotkey)
	}
}

// ShortcutPaused reports the pause state.
func (c *Clavis) ShortcutPaused() bool {
	c.hkMu.Lock()
	defer c.hkMu.Unlock()
	return c.hkPaused
}

// onHotkey routes the global shortcut per U20 (UX Round 2, S3): the
// shortcutOpens setting chooses WHICH window the combo summons — "popup"
// (the default, today's toggle behavior: show/hide the mini palette) or
// "manager" (show + focus the full Manager; an already-open Manager just
// refocuses — a global combo Hiding the main window would feel like a
// trap, unlike the popup's transient toggle). The Windows runtime rides
// CI + the owner's machine (the standing §143 sandbox note); the routing
// rule itself is the store's tested one-liner.
func (c *Clavis) onHotkey() {
	if c.core != nil && c.core.Store.State().Data.Settings.ShortcutOpens == store.ShortcutOpensManager {
		c.ShowManager()
		return
	}
	c.togglePopup()
}

/* ------------------------- popup ------------------------- */

func (c *Clavis) togglePopup() {
	if c.popup == nil {
		return
	}
	if c.popup.IsVisible() {
		c.hidePopup()
	} else {
		c.showPopup()
	}
}

func (c *Clavis) showPopup() {
	if c.popup == nil {
		return
	}
	c.positionPopup()
	c.popup.Show()
	c.popup.Focus()
	/* Wails' Focus() is a plain SetForegroundWindow, which Windows silently
	   denies when Clavis is not the foreground process (the usual case after
	   a tray click) — the popup would show but never receive keystrokes.
	   Force it with the AttachThreadInput recipe so the search box is live. */
	if hwnd := c.popup.NativeWindow(); hwnd != nil {
		system.ForceForeground(hwnd)
	}
	if c.app != nil {
		c.app.Event.Emit("clavis:popup-shown")
	}
}

func (c *Clavis) hidePopup() {
	if c.popup == nil || !c.popup.IsVisible() {
		return
	}
	c.popup.Hide()
	if c.app != nil {
		c.app.Event.Emit("clavis:popup-hidden")
	}
}

// positionPopup centers the panel on the screen the mouse cursor is on,
// BOTH axes (v1.10.0: "center and middle aligned, horizontal and vertical"
// — the Spotlight look; was the upper third). All coordinates are converted
// explicitly: the screen pick compares the PHYSICAL cursor point against
// PhysicalBounds, and the final origin is DIP — the unit SetPosition expects.
func (c *Clavis) positionPopup() {
	if c.app == nil {
		return
	}
	cx, cy := system.CursorPoint() // physical
	screens := c.app.Screen.GetAll()
	if len(screens) == 0 {
		return
	}
	target := screens[0]
	for _, sc := range screens {
		pb := sc.PhysicalBounds
		if cx >= pb.X && cx < pb.X+pb.Width && cy >= pb.Y && cy < pb.Y+pb.Height {
			target = sc
			break
		}
	}
	/* Wails beta.33 fills WorkArea in PHYSICAL pixels on Windows (identical
	   to PhysicalWorkArea — DPI scaling is not applied there yet), while
	   SetPosition/SetSize and the panel size reported by the webview are
	   DIP. The old math mixed the two spaces, which only lined up at 100%
	   scaling; popupmath.Origin converts the one physical input. */
	wa := target.PhysicalWorkArea
	c.popupMu.Lock()
	pw, ph := c.popupSize[0], c.popupSize[1]
	c.popupMu.Unlock()
	if pw <= 0 {
		pw = popupWidthDefault // the window IS the panel (solid window, no pad; v1.9.0 compact width)
	}
	if ph <= 0 {
		ph = popupHeightDefault // F-022 (UI-audit round 1 Phase 10): one constant, was a 200 drift
	}
	x, y := popupmath.Origin(wa.X, wa.Y, wa.Width, wa.Height, float64(target.ScaleFactor), pw, ph)
	c.popup.SetPosition(x, y)
}

// refreshTrayTooltip syncs the tray tooltip with the current shortcut
// setting (§3.2). It used to be set once at startup, so changing the
// shortcut left the tray advertising the old combo forever.
func (c *Clavis) refreshTrayTooltip() {
	if c.tray == nil || c.core == nil {
		return
	}
	shortcut := c.core.Store.State().Data.Settings.Shortcut
	c.tray.SetTooltip("Clavis — press " + shortcut + " for quick search")
}

/* ------------------- tray health (v1.30.2 §131; v1.33.0 U32) ------------------- */

// setTray swaps the shell's tray reference (the health rebuild). The
// pre-existing read paths (refreshTrayTooltip, the pause/resume menu
// closures) read the field lazily, so a swap is visible to them by
// construction.
func (c *Clavis) setTray(t *application.SystemTray) {
	c.tray = t
}

// nextTraySeq hands out the tray's 1-based sequence number — wireTray
// calls it once per tray it builds. The framework mirrors this counter
// in the notification icon's uid (see internal/system/trayprobe_windows.go
// for the derivation), so the probe can ask about tray N by number.
func (c *Clavis) nextTraySeq() uint32 {
	c.seqMu.Lock()
	defer c.seqMu.Unlock()
	c.traySeq++
	return c.traySeq
}

// currentTraySeq reports the wired tray's sequence number (0 before the
// first wireTray).
func (c *Clavis) currentTraySeq() uint32 {
	c.seqMu.Lock()
	defer c.seqMu.Unlock()
	return c.traySeq
}

// destroyTrayLocked tears the current tray's registration down — the
// caller holds trayMu. The destroy rides the MAIN thread (§132's
// InvokeSync rule: DestroyWindow fails from any thread but the creator)
// and its NIM_DELETE also clears whatever Explorer is still drawing of
// the icon — including a ghost. Every lifecycle step lands in the log
// (UX Round 3 §3.11 U32) with the tray object's handle, so the owner's
// machine can tell add/remove pairs apart after the fact.
//
// v1.53.0 (the tray-stability round, step 1's belt-and-braces): when
// the app is quitting the InvokeSync is skipped — app.Quit tears the
// main loop down, and a sync call into a dead pump would hang the quit
// path (the destroy already ran on the QuitApp seam; this is only the
// framework's own shutdown sweep). The NIM_DELETE guarantee stays: it
// happened BEFORE app.Quit by QuitApp itself.
func (c *Clavis) destroyTrayLocked(reason string) {
	old := c.tray
	c.tray = nil // tray-addressing paths pause for the swap
	if old != nil {
		traylog.Event("tray: remove", "handle", fmt.Sprintf("%p", old), "reason", reason)
		if !c.quitting.Load() {
			application.InvokeSync(old.Destroy)
		}
	}
}

// destroyTray is the single-step form (the hand-over's first move): tear
// the tray down without wiring a replacement.
func (c *Clavis) destroyTray(reason string) {
	c.trayMu.Lock()
	defer c.trayMu.Unlock()
	if c.app == nil {
		return
	}
	c.destroyTrayLocked(reason)
}

// RebuildTray replaces the tray icon end to end: the old registration is
// torn down first (destroyTrayLocked — its NIM_DELETE also clears
// whatever Explorer is still drawing of it, including a ghost), then
// newTray — main.go's wiring factory, the exact same code path that
// built the boot tray — builds the replacement. Rebuilds are serialized
// (trayMu): a TaskbarCreated burst must never interleave Destroy/New
// pairs.
//
// §132: the destroy is dispatched to the MAIN thread (InvokeSync) — the
// §131 shape leaked every old tray's message window by destroying it
// from the timer goroutine. v1.33.0 (U32): every rebuild carries its
// REASON into the lifecycle log ("broadcast" the coalesced broadcast
// path, "blind-hidden-boot" §131's layer 2, "handover-restore" the
// failed-spawn recovery).
//
// v1.53.0 (the tray-stability round, step 2): a quitting app never
// rebuilds — the flag is set at the top of QuitApp, so the coalesced
// broadcast timer, the blind hidden-boot timer and any in-flight
// hand-over restore all stop HERE instead of touching a torn-down app
// (the nil-map panic family: a rebuild that fires after the framework's
// shutdown sweep nils its tray map kills the process — the auto-close
// report).
func (c *Clavis) RebuildTray(newTray func() *application.SystemTray, reason string) {
	if c.quitting.Load() {
		traylog.Event("tray: rebuild-skipped", "reason", reason, "why", "quitting")
		return
	}
	c.trayMu.Lock()
	defer c.trayMu.Unlock()
	if c.app == nil || newTray == nil {
		return
	}
	oldHandle := fmt.Sprintf("%p", c.tray)
	c.destroyTrayLocked(reason)
	newHandle := ""
	if t := newTray(); t != nil {
		c.tray = t
		newHandle = fmt.Sprintf("%p", t)
	}
	traylog.Event("tray: rebuild", "reason", reason, "from", oldHandle, "to", newHandle)
}

/* WatchTrayHealth arms the §131 boot heal, the answer to the owner's
 * report ("after every Windows restart Clavis goes out of the taskbar, a
 * faded ghost remains, the exe has to be run again — autostart on, previous
 * versions fine"): the logon race between an app's Shell_NotifyIcon add and
 * Explorer's taskbar creation can orphan the icon — the process lives, the
 * icon is a fading ghost, and with a --hidden boot there is nothing else to
 * see or click. Two layers, both cheap:
 *
 *   1. every TaskbarCreated broadcast rebuilds the tray. The framework's
 *      own handler debounces (one re-add per second), so the second
 *      broadcast of a logon burst — the one that matters when the desktop
 *      settles through a rebuild — is dropped; our watch
 *      (internal/system/traywatch_windows.go) has no debounce.
 *   2. an autostart boot (--hidden) adds one blind rebuild 30 s in: if the
 *      icon is healthy this is an invisible refresh; if any broadcast
 *      slipped past every layer, this is the icon coming back.
 *
 * The watch is installed 15 s after ApplicationStarted — never before the
 * app loop has pumped the boot tray's deferred creation, so a
 * broadcast-triggered rebuild can never race a second tray into existence
 * (two icons).
 *
 * v1.33.0 (U32) refines the two §131 layers with the audit's findings:
 *   1. the broadcast path no longer rebuilds per broadcast — every
 *      TaskbarCreated still DELIVERS (the no-debounce watch stands, and
 *      now LOGS), but the rebuild itself rides the coalescer: one
 *      rebuild per ~5 s window, fired after the burst settles. The §131
 *      shape's N destroy+create pairs per logon burst were themselves an
 *      orphan factory (the audit's mechanism 1 — destroy/create pairs
 *      interleaving Explorer's own re-add leave fading ghosts behind).
 *   2. the coalesced rebuild probes the icon first: a PRESENT icon skips
 *      the rebuild entirely; a missing or UNKNOWN one rebuilds (the safe
 *      direction — a probe that cannot answer must never disable the
 *      heal). See internal/system/trayprobe_windows.go.
 *   3. the --hidden boot's blind 30 s rebuild stays — but the
 *      tray-stability round (step 4) PROBE-GATES it: it fires only when
 *      the probe says the tray is actually gone (Missing/Unknown). The
 *      old blind form was itself an orphan factory — it destroyed a
 *      HEALTHY icon (its NIM_DELETE) and minted a fresh one 30 s into
 *      every hidden boot, exactly the churn the audit's mechanism 1
 *      names. The gate keeps the heal for the case it exists for (the
 *      boot race that lost the icon and NO broadcast will fix) while a
 *      healthy icon never touches it. The probe can only false-MISS
 *      toward the rebuild — the safe direction, never a stranded icon.
 */
func (c *Clavis) WatchTrayHealth(bootHidden bool, newTray func() *application.SystemTray) {
	if c.app == nil {
		return
	}
	c.trayFactory = newTray // the hand-over's restore path re-wires through it
	c.coalescer = system.NewCoalescer(func() {
		if c.quitting.Load() {
			return // the quitting flag owns teardown; no broadcast rebuilds after it
		}
		seq := c.currentTraySeq()
		probe := system.ProbeTrayIcon(seq)
		traylog.Event("probe", "answer", probe.String(), "seq", strconv.FormatUint(uint64(seq), 10))
		if probe.ShouldRebuild() {
			c.RebuildTray(c.trayFactory, "broadcast")
		} else {
			traylog.Event("tray: keep", "reason", "probe-present")
		}
	})
	c.app.Event.OnApplicationEvent(events.Windows.ApplicationStarted, func(*application.ApplicationEvent) {
		time.AfterFunc(15*time.Second, func() {
			if err := system.WatchTaskbarCreated(func() {
				traylog.Event("taskbar: broadcast")
				c.coalescer.Request()
			}); err != nil {
				traylog.Event("watch: failed", "error", err.Error())
				log.Printf("taskbar watch: %v", err)
			} else {
				traylog.Event("watch: armed", "seq", strconv.FormatUint(uint64(c.currentTraySeq()), 10))
			}
		})
		if bootHidden {
			/* The tray-stability round (step 4): the 30 s --hidden heal
			   is probe-gated, not blind — the old form destroyed a
			   healthy icon on every hidden boot. The gate answers the
			   same question the broadcast path asks, at the one moment
			   the §131 boot race could have lost the icon with no
			   broadcast following. */
			time.AfterFunc(30*time.Second, func() {
				if c.quitting.Load() {
					return
				}
				seq := c.currentTraySeq()
				probe := system.ProbeTrayIcon(seq)
				traylog.Event("probe", "answer", probe.String(), "seq", strconv.FormatUint(uint64(seq), 10), "path", "hidden-boot")
				if probe.ShouldRebuild() {
					c.RebuildTray(c.trayFactory, "hidden-boot")
				} else {
					traylog.Event("tray: keep", "reason", "probe-present", "path", "hidden-boot")
				}
			})
		}
	})
}

/* ------------------- build hand-over (v1.30.3, §132) ------------------- */

/* The §132 persistence loop, and its break. A second launch while an old
 * instance runs exits inside application.New — BEFORE main() ever reaches
 * syncAutostart — so the Run key keeps pointing at whichever exe booted
 * first, forever. The owner's report was exactly this loop: a new portable
 * download run beside the hidden autostarted copy summoned the OLD app
 * (the new process exited as a duplicate), the autostart entry never
 * followed the new build, and every reboot booted the old one — tray ghost
 * and all — while the owner believed they had upgraded. takeoverLaunch
 * breaks the loop: when the incoming launch is a DIFFERENT build (a real
 * executable file at another path), the running instance spawns it with
 * the takeover flag (the relay leg waits out this process's exit on the
 * single-instance mutex) and quits. The survivor boots first in line, its
 * main() syncs the autostart entry to its own path, and the next reboot
 * finally follows the build the owner actually runs. A same-path launch
 * (the everyday summon: a desktop shortcut, a second double-click) keeps
 * today's behavior exactly — the Manager appears. */

// takeoverLaunch reports whether a second-instance launch came from a
// different executable and was handed over to (this instance quits; the
// incoming build takes its place). false means "not a hand-over" — the
// caller falls back to the summon path.
func (c *Clavis) takeoverLaunch(data application.SecondInstanceData) bool {
	if c.app == nil || len(data.Args) == 0 {
		return false
	}
	mine, err := os.Executable()
	if err != nil || mine == "" {
		return false
	}
	incoming := data.Args[0]
	// The protocol carries the second process's argv and working directory;
	// argv[0] is the full module path on Windows, but a relative form is
	// resolved against the launcher's working directory before comparing.
	if !filepath.IsAbs(incoming) && data.WorkingDir != "" {
		if abs, err := filepath.Abs(filepath.Join(data.WorkingDir, incoming)); err == nil {
			incoming = abs
		}
	}
	if system.SameExecutablePath(mine, incoming) {
		return false // the same build — the summon path stands
	}
	if fi, err := os.Stat(incoming); err != nil || fi.IsDir() || fi.Size() == 0 {
		return false // not a real executable — never hand over to it
	}
	// The hand-over, in U32's ORDER (internal/system/handover.go, pinned):
	// this instance's tray dies FIRST — its NIM_DELETE clears whatever
	// Explorer still draws of the old icon — so the survivor's first icon
	// add is the only live one (the §132 two-icon window closed). A
	// failed spawn RESTORES the tray before the summon-path fallback: the
	// dying instance must never be left iconless. The spawned copy runs
	// without --hidden, so the new build's Manager shows — the owner sees
	// the build they launched, not a zombie summons.
	if err := system.Handover(
		func() { c.destroyTray("handover") },
		func() error {
			traylog.Event("handover: spawn", "incoming", incoming)
			return updater.SpawnDetached(incoming, system.TakeoverFlag)
		},
		func() { c.RebuildTray(c.trayFactory, "handover-restore") },
		func() {
			traylog.Event("handover: quit", "incoming", incoming)
			log.Printf("hand-over: %s takes over; this instance quits", incoming)
			c.QuitApp()
		},
	); err != nil {
		traylog.Event("handover: spawn-failed", "error", err.Error())
		log.Printf("hand-over spawn failed (%v) — falling back to the summon path", err)
		return false
	}
	return true
}

/* ------------------------- autostart ------------------------- */

func (c *Clavis) syncAutostart(enabled bool) error {
	if c.app == nil {
		return nil
	}
	if enabled {
		return c.app.Autostart.EnableWithOptions(application.AutostartOptions{
			Identifier: "Clavis",
			Arguments:  []string{"--hidden"},
		})
	}
	return c.app.Autostart.Disable()
}

/* ------------------------- quit ------------------------- */

/* QuitApp exits Clavis (tray Quit, §3.2) — and since the tray-stability
 * round (HANDOFF's 7-step plan, steps 1+2) it is the seam that owns the
 * icon's death. Every quit path funnels here (the tray menu's Quit, the
 * build hand-over, the update restart), and the order is load-bearing:
 *
 *   1. the quitting flag FIRST — from this line on, no rebuild or wire
 *      runs (RebuildTray and the timers check it), so the teardown below
 *      can never race a fresh tray into existence against a dying app.
 *   2. a synchronous, logged NIM_DELETE of the tray BEFORE app.Quit —
 *      the quit path was the one lifecycle path that never destroyed the
 *      tray, so a kill/quit left Explorer drawing a ghost of a process
 *      that would never send NIM_DELETE. The destroy rides the main
 *      thread while the pump is still alive (§132's InvokeSync rule).
 *   3. app.Quit — the framework's shutdown sweep then runs its own tray
 *      destroy (a no-op now) and tears the windows down.
 *
 * The OnShutdown backstop (main.go) covers the quits that bypass this
 * seam (the OS close path): the flag set here is what makes the
 * backstop's own destroy a skip, not a double NIM_DELETE.
 */
func (c *Clavis) QuitApp() {
	c.quitting.Store(true)
	clipboard.DisarmAutoClear()
	c.clipHistoryQuit() // the watcher stops and the in-memory list is forgotten
	c.saveManagerBounds()
	c.destroyTray("quit")
	// The 60 s clipboard auto-clear must never fire after the app is gone
	// (internal/clipboard/autoclear.go — the mobile D19 clear dies with its
	// process; here the window is cancelled at the quit seam instead).
	if c.app != nil {
		c.app.Quit()
	}
}

/* quittingBackstop is the OnShutdown task (main.go registers it): the
 * belt-and-braces NIM_DELETE for quits that never crossed QuitApp — the
 * framework's own shutdown paths (a WM_QUIT from the OS close path,
 * DisableQuitOnLastWindowClosed notwithstanding). By the time it runs
 * the main thread is still pumping (InvokeSync works inside shutdown
 * tasks — the framework runs them through InvokeSync itself), so the
 * delete is real, not best-effort. If QuitApp already ran, the flag is
 * set and the destroy is a logged no-op (the tray is already gone). */
func (c *Clavis) quittingBackstop() {
	if !c.quitting.Swap(true) {
		traylog.Event("tray: remove", "reason", "onshutdown-backstop", "handle", "n/a")
		c.destroyTray("onshutdown-backstop")
	} else {
		traylog.Event("tray: remove", "reason", "onshutdown-backstop", "why", "already-destroyed")
	}
}

// ManagerNewItem tells the Manager to open the new-item form, optionally
// prefilled (Ctrl+N from the popup, §5.2).
func (c *Clavis) ManagerNewItem(prefill string) {
	if c.app != nil {
		c.app.Event.Emit("clavis:manager-new-item", prefill)
	}
	c.ShowManager()
}

// ManagerOpenEntry tells the Manager to open a specific row (Ctrl+E from
// the popup, §5.2).
func (c *Clavis) ManagerOpenEntry(kind, id string) {
	if c.app != nil {
		c.app.Event.Emit("clavis:manager-open-entry", map[string]string{"kind": kind, "id": id})
	}
	c.ShowManager()
}
