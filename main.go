/**
 * CLAVIS — main: app setup, windows, tray, single instance, hotkey
 * (SPEC §3). Two windows are created up front and kept hidden so showing
 * the popup is instant (§3.1). Never create the popup on demand.
 */
package main

import (
	"embed"
	"fmt"
	"log"
	"os"
	"path/filepath"
	"strconv"
	"sync"
	"time"

	"clavis/internal/crashlog"
	"clavis/internal/service"
	"clavis/internal/store"
	"clavis/internal/system"
	"clavis/internal/traylog"
	"clavis/internal/updater"
	"clavis/internal/vaults"

	"github.com/wailsapp/wails/v3/pkg/application"
	"github.com/wailsapp/wails/v3/pkg/events"
)

//go:embed all:frontend/dist
var assets embed.FS

//go:embed build/appicon.ico
var appIcon []byte

//go:embed build/trayicon.ico
var trayIcon []byte

const (
	/* v1.9.0 compact palette (DECISIONS.md §49): 440 DIP wide (was 640) —
	   the frontend's popup.tsx and check-tokens.mjs allowlist mirror this
	   number, and app.go's positionPopup fallback uses the constant. */
	popupWidthDefault  = 440 // the window IS the panel (solid window, no pad)
	popupHeightDefault = 148 // compact chrome (search + footer + ~2 rows); the webview re-measures on show

	/* singleInstanceID (§132): the Wails single-instance UniqueID, named
	   here so the §132 hand-over relay (internal/system's mutex probe)
	   derives the same mutex name the framework's own acquire uses —
	   "wails-app-" + UniqueID + "-sim" (single_instance_windows.go). */
	singleInstanceID = "f7d3a9c2-Clavis-4e1b-9a7c-6b8e2f0d5a31"

	/* The tray-stability round (step 6): the boot-conflict retry cadence —
	   ~3 s apart for ~30 s (10 tries), the window a dying predecessor's
	   hotkey registration needs to expire. */
	shortcutRetryEvery = 3 * time.Second
	shortcutRetryTries = 10
)

/* v1.23.0 (the vault round): the boot-time vault state lives on the
 * Clavis shell (app_vaults.go reads and mutates it through the verbs) —
 * the active vault's id/name, the registry list, and the one-time
 * migration notice seam (the Manager toasts it once, on the boot that
 * migrated). Set at boot, before app.Run serves any call. */

/* v1.23.0 (the vault round): the helpers that carry vaults.Ensure's
 * result into the store's metadata (State carries id + name + list as
 * plain, never-redacted labels). */

// vaultNameOf is the active vault's registry name ("Main" after a
// migration or on a fresh install — renamable).
func vaultNameOf(res *vaults.Result) store.VaultMeta {
	for _, v := range res.Registry {
		if v.ID == res.ActiveID {
			return store.VaultMeta{ID: v.ID, Name: v.Name}
		}
	}
	return store.VaultMeta{ID: res.ActiveID, Name: res.ActiveID} // unreachable with a consistent registry
}

// vaultListMeta copies the registry into the store's metadata list.
func vaultListMeta(res *vaults.Result) []store.VaultMeta {
	out := make([]store.VaultMeta, len(res.Registry))
	for i, v := range res.Registry {
		out[i] = store.VaultMeta{ID: v.ID, Name: v.Name}
	}
	return out
}

func dataDir() string {
	base, err := os.UserConfigDir() // %APPDATA% on Windows
	if err != nil || base == "" {
		home, _ := os.UserHomeDir()
		base = filepath.Join(home, ".config")
	}
	return filepath.Join(base, "Clavis")
}

func hasHiddenFlag() bool {
	for _, arg := range os.Args[1:] {
		if arg == "--hidden" || arg == "-hidden" {
			return true
		}
	}
	return false
}

func main() {
	/* v1.33.0 (UX Round 3 §3.11 U32): the tray-lifecycle log, armed before
	   anything else so every later line (the relay wait, the boot, every
	   tray add/remove, the broadcasts, the hand-over) lands in ONE file,
	   %APPDATA%\Clavis\Clavis.log — privacy-safe (event names, handles,
	   sequence numbers and reasons only; item values never pass through
	   it), best-effort (a logging failure never blocks the app). */
	if err := traylog.Init(dataDir()); err != nil {
		log.Printf("tray log disabled: %v", err)
	}

	/* v1.54.4 (the crash-fix spec §5.3): the crash capture. The exe is
	   built with -H windowsgui and nothing else speaks for a dying
	   process — the auto-clear read's access violation took its stack
	   with it, and all the owner ever saw was the app vanishing and a
	   ghost tray icon. SetCrashOutput points the runtime's FATAL output
	   (unrecovered panics, signals) at Clavis-crash.log beside Clavis.log,
	   with all-goroutine tracebacks; the Wails PanicHandler (Options
	   below) adds the RECOVERED panics' stacks to the same folder.
	   PreviousRunUnclean reads the tray log's last session BEFORE this
	   run's boot line exists: a session with no quit marker died. */
	if err := crashlog.Setup(dataDir(), AppVersion); err != nil {
		log.Printf("crash log disabled: %v", err)
	}
	if crashlog.PreviousRunUnclean() {
		traylog.Event("boot: previous-run-unclean")
	}

	/* v1.30.3 (§132): the build hand-over's relay leg. A takeover spawn
	   (a running instance that met a newer/different build and quit in its
	   favor) arrives here carrying the takeover flag; it waits out the
	   predecessor's exit on the single-instance mutex BEFORE application.New
	   would classify this copy as a duplicate and exit it — without the
	   wait, the hand-over would race the dying instance's teardown and the
	   relay would die as a second copy, resurrecting the persistence loop.
	   The tray-stability round (the HANDOFF plan's step 5) made the
	   timeout ABORT the relay instead of proceeding: the old "degrade to
	   today's behavior" proceeded into application.New, which classified
	   the still-waiting relay as a duplicate second copy and re-notified
	   the DYING predecessor (a summon for a process that is quitting) —
	   and a predecessor wedged mid-death (the hung Explorer case) meant
	   the relay looped as a notify-spammer against it. An abort is the
	   honest answer: the predecessor never exited, so nobody takes over —
	   the next plain launch (the owner's double-click) retries the boot
	   on a clean field. A flagless launch never waits at all. */
	takeover := system.HasTakeoverFlag(os.Args[1:])
	if takeover {
		traylog.Event("takeover: relay", "uniqueID", singleInstanceID)
		if err := system.WaitForInstanceExit(singleInstanceID, 20*time.Second); err != nil {
			traylog.Event("takeover: relay-abort", "error", err.Error())
			log.Printf("takeover relay aborted: %v", err)
			return
		}
	}

	hidden := hasHiddenFlag()
	traylog.Event("boot", "version", AppVersion, "hidden", strconv.FormatBool(hidden), "takeover", strconv.FormatBool(takeover))

	/* v1.4.1 (DECISIONS.md §42): the single-instance check runs BEFORE
	   the data folder is opened. A second copy used to open the store
	   first — and Wails' mutex exit only happened later. Now a second
	   copy never touches the data at all: application.New exits it
	   inside (notifying this instance → ShowManager). The service shell
	   is created empty; its store is wired right after, once this
	   process is the only one standing. */
	svc := &Clavis{core: &service.Service{}}
	app := application.New(application.Options{
		Name:        "Clavis",
		Description: "Your keys, one shortcut away.",
		Icon:        appIcon,
		/* v1.54.4 (the crash-fix spec §5.3): a recovered panic's stack
		   lands in the crash log — the TIME and the STACK only; the
		   panic value can carry vault text and is never written
		   (crashlog.WritePanic's API has no way to carry it, by
		   construction). */
		PanicHandler: func(d *application.PanicDetails) {
			stack := d.StackTrace
			if stack == "" {
				stack = d.FullStackTrace
			}
			crashlog.WritePanic(stack)
		},
		Assets: application.AssetOptions{
			Handler: application.AssetFileServerFS(assets),
		},
		Services: []application.Service{
			application.NewService(svc),
		},
		SingleInstance: &application.SingleInstanceOptions{
			UniqueID: singleInstanceID,
			OnSecondInstanceLaunch: func(data application.SecondInstanceData) {
				// A second copy must not run: signal the first, open the
				// Manager (§3.1). One exception (§132): a launch from a
				// DIFFERENT build is a hand-over — the incoming exe takes
				// this instance's place, and the autostart entry finally
				// follows the build the owner runs.
				if svc.takeoverLaunch(data) {
					return
				}
				svc.ShowManager()
			},
		},
		Windows: application.WindowsOptions{
			DisableQuitOnLastWindowClosed: true, // the tray owns quitting
		},
	})

	/* Only the surviving instance opens the data folder (exclusive lock
	   inside store.New — a stale copy can never rewrite older data).
	   v1.23.0 (DECISIONS §67, docs/specs/multi-vault.md): the data root
	   becomes the VAULTS ROOT — vaults.Ensure resolves it to the ACTIVE
	   vault's folder (one-time legacy migration, or fresh-install creation,
	   or newest-lastOpenedAt lookup), then the store opens that folder
	   exactly as before. The store itself is unchanged. */
	vres, err := vaults.Ensure(dataDir(), time.Now())
	if err != nil {
		log.Fatal("Clavis could not prepare its vault folder: ", err)
		return
	}
	st, err := store.New(vres.Dir, AppVersion)
	if err != nil {
		log.Fatal("Clavis could not open its data folder: ", err)
		return
	}
	st.SetVaultMeta(vaultNameOf(vres), vaultListMeta(vres))
	/* The controller gets the REAL store here, through the parameter —
	   NOT through c.core, which is still the empty shell until two lines
	   below (the §210 root cause of the v1.54.x create-freeze: Boot read
	   c.core.Store before the wiring and booted the controller with a nil
	   store, poisoning its mutex at the first List). */
	svc.SetupVaults(dataDir(), st, vres.Migrated)
	core := &service.Service{Store: st}
	svc.core = core
	core.RegisterShortcut = svc.RegisterShortcut
	core.SyncAutostart = svc.syncAutostart
	/* The security protocol (docs/specs/security-protocol.md): the app
	   BOOTS LOCKED when the vault's lock is enabled — the runtime lock
	   state wires from the opened settings before any call is served. */
	core.SecurityBootLock()
	settings := st.State().Data.Settings

	// Manager bounds (§3.4: remembers its size and position).
	mgrW, mgrH := 1000, 680
	mgrX, mgrY := -1, -1
	if b := settings.ManagerBounds; b != nil && b.W >= 520 && b.H >= 360 {
		mgrW, mgrH, mgrX, mgrY = b.W, b.H, b.X, b.Y
	}

	// The Popup (§3.3b): frameless, always on top, no taskbar entry,
	// hidden until the shortcut/tray shows it. v1.10.0: the DWM frame
	// decorations stay ON (no DisableFramelessWindowDecorations) so the
	// Aero shadow stays. v1.16.0: the rounded corners are forced
	// explicitly on first show (DECISIONS §58) — the decorations alone do
	// not reliably round a frameless window.
	popup := app.Window.NewWithOptions(application.WebviewWindowOptions{
		Name:             "popup",
		Title:            "Clavis",
		Width:            popupWidthDefault,
		Height:           popupHeightDefault,
		MinWidth:         popupWidthDefault,
		Frameless:        true,
		Hidden:           true,
		AlwaysOnTop:      true,
		DisableResize:    true,
		URL:              "/popup.html",
		BackgroundType:   application.BackgroundTypeSolid,
		BackgroundColour: themePopupBackground(settings.SolidMode), /* the panel's own surface per theme (b.png: the Win11 corner wedges) */
		HideOnFocusLost:  true,                                     // §3.3b: hides when it loses focus
		Windows: application.WindowsWindow{
			HiddenOnTaskbar: true,       // no taskbar entry
			ExStyle:         0x00000080, // WS_EX_TOOLWINDOW — skip Alt-Tab
		},
	})
	popup.RegisterHook(events.Common.WindowClosing, func(e *application.WindowEvent) {
		popup.Hide()
		e.Cancel()
	})
	// v1.16.0 (DECISIONS §58): round this window's corners on Windows 11
	// (first show — see roundCornersOnFirstShow).
	popup.RegisterHook(events.Common.WindowShow, roundCornersOnFirstShow(popup))

	// The Manager (§3.4): normal resizable window, frameless with the app's
	// own title bar (the drag region — globals.css clavis-titlebar,
	// v1.16.0), remembers its bounds. v1.10.0: DWM frame decorations stay
	// ON (Aero shadow); v1.16.0 rounds the corners explicitly on first
	// show (DECISIONS §58; square on Windows 10, the OS standard there).
	managerOpts := application.WebviewWindowOptions{
		Name:             "manager",
		Title:            "Clavis",
		Width:            mgrW,
		Height:           mgrH,
		MinWidth:         800, /* >= 48rem: the 3-column desktop layout must always fit */
		MinHeight:        520,
		Frameless:        true,
		URL:              "/manager.html",
		BackgroundType:   application.BackgroundTypeSolid,
		BackgroundColour: themeManagerBackground(settings.SolidMode), /* --backdrop-base per theme (b.png) */
		Hidden:           hidden,                                     // --hidden (autostart): tray only (§3.1)
	}
	if mgrX >= 0 || mgrY >= 0 {
		managerOpts.X = mgrX
		managerOpts.Y = mgrY
	}
	manager := app.Window.NewWithOptions(managerOpts)
	manager.RegisterHook(events.Common.WindowClosing, func(e *application.WindowEvent) {
		// Closing the Manager hides it to the tray (§3.2).
		svc.HideManager()
		e.Cancel()
	})
	// v1.16.0 (DECISIONS §58): same rounding for the Manager.
	manager.RegisterHook(events.Common.WindowShow, roundCornersOnFirstShow(manager))

	// Tray (§3.2): left click → Popup; right click → the menu.
	tray := wireTray(app, svc)

	svc.SetRuntime(app, popup, manager, tray)
	/* v1.53.0 (the tray-stability round, step 1's belt-and-braces): the
	   OnShutdown backstop. QuitApp destroys the tray BEFORE app.Quit on
	   every quit path; this task covers the quits that bypass QuitApp
	   (the framework's own shutdown paths). It runs inside the
	   framework's shutdown sweep, on the still-pumping main thread — and
	   because the quitting flag is already set by any QuitApp-seamed
	   quit, it can never double-destroy. */
	app.OnShutdown(svc.quittingBackstop)
	/* b.png (the dark-edges report): record the boot theme as the one the
	   windows already carry (their creation colours came from the same
	   settings) — the Dispatch watcher now flips them on any change. */
	svc.ApplyThemeBackground(settings.SolidMode)

	/* v1.30.2 (§131, the boot round): the tray health watch — v1.33.0
	   (UX Round 3 §3.11 U32) rebuilt its answer: broadcasts still
	   deliver (logged), but the rebuild rides the ~5 s coalescer and
	   probes the icon's health first; the --hidden boot keeps its one
	   blind heal 30 s in as the backstop (§131's layer 2). */
	svc.WatchTrayHealth(hidden, func() *application.SystemTray {
		return wireTray(app, svc)
	})

	/* The clipboard history (docs/specs/clipboard-history.md): the per-PC
	   switch is read here; with it off (the default) no clipboard listener
	   is ever registered. */
	svc.SetupClipHistory(dataDir())

	// Shortcut changes re-register the hotkey through the core hook; on
	// success the tray tooltip must follow the new combo (§3.2).
	core.RegisterShortcut = func(combo string) error {
		if err := svc.RegisterShortcut(combo); err != nil {
			return err
		}
		svc.refreshTrayTooltip()
		return nil
	}

	// Self-update housekeeping (DECISIONS.md §34): clear any leftover swap
	// file from a previous portable update, then run the background check.
	if exe, err := os.Executable(); err == nil {
		updater.CleanupOld(exe)
	}
	go func() {
		time.Sleep(30 * time.Second) // let the UI settle first
		svc.AutoCheckIfDue()
	}()

	// Global shortcut (§3.3). A failure is surfaced to the Manager UI.
	// The tray-stability round (the HANDOFF plan's step 6) adds the
	// boot-conflict retry: an ERROR_HOTKEY_ALREADY_REGISTERED at boot is
	// usually a DYING predecessor (or another app's startup race) still
	// holding the combo — the owner's report was exactly that: the
	// shortcut "looked dead" for the whole session while the old
	// process's registration expired moments later, and nobody retried.
	// The retry loop pings the hook every ~3 s for ~30 s; the FIRST
	// success re-syncs the tray tooltip and the banner never shows. The
	// loop is a background goroutine — a combo held forever (a real
	// conflict with another app) gives up after the window, exactly as
	// today, with the banner already up.
	if err := svc.RegisterShortcut(settings.Shortcut); err != nil {
		log.Printf("shortcut registration failed: %v", err)
		app.Event.Emit("clavis:shortcut-conflict", shortcutTakenMessage)
		go func() {
			combo := settings.Shortcut
			for try := 1; try <= shortcutRetryTries; try++ {
				time.Sleep(shortcutRetryEvery)
				if err := svc.tryRegisterCombo(combo); err != nil {
					traylog.Event("shortcut: retry", "try", strconv.Itoa(try), "error", err.Error())
					continue
				}
				traylog.Event("shortcut: retry-won", "try", strconv.Itoa(try))
				svc.refreshTrayTooltip()
				app.Event.Emit("clavis:shortcut-recovered")
				return
			}
			traylog.Event("shortcut: retry-gave-up", "tries", strconv.Itoa(shortcutRetryTries))
		}()
	}

	// Start with Windows (§3.1): on by default after the first run; the
	// registry is synced to the setting on every launch.
	if err := svc.syncAutostart(settings.StartWithWindows); err != nil {
		log.Printf("autostart sync failed: %v", err)
	}

	if err := app.Run(); err != nil {
		log.Fatal(err)
	}
}

// wireTray builds the app's tray icon end to end (§3.2): icon, tooltip,
// click handler, menu. Called once at boot and again by every tray-health
// rebuild (§131) — a rebuild re-runs this exact wiring, so the heal can
// never leave a half-configured icon behind. The tooltip reads the store
// live (not the boot-time snapshot) so a rebuilt tray always advertises
// the current shortcut.
//
// v1.53.0 (the tray-stability round, step 2): a quitting app wires
// nothing — the quitting flag stops this factory too, so the teardown
// window cannot mint a fresh tray against a dying framework (the
// panic/auto-close family's missing half).
func wireTray(app *application.App, svc *Clavis) *application.SystemTray {
	if svc.quitting.Load() {
		traylog.Event("tray: add-skipped", "why", "quitting")
		return nil
	}
	seq := svc.nextTraySeq()
	tray := app.SystemTray.New()
	tray.SetIcon(trayIcon)
	tray.SetTooltip("Clavis — press " + svc.core.Store.State().Data.Settings.Shortcut + " for quick search")
	tray.OnClick(func() { svc.togglePopup() })
	tray.SetMenu(buildTrayMenu(app, svc))
	traylog.Event("tray: add", "handle", fmt.Sprintf("%p", tray), "seq", strconv.FormatUint(uint64(seq), 10))
	return tray
}

// roundCornersOnFirstShow applies the Windows 11 rounded corners (DECISIONS
// §58) on a window's first show. The native HWND exists only once app.Run()
// has processed the deferred window creation, so this cannot run at
// NewWithOptions time; Common.WindowShow (Wails' default mapping of the
// native show event) fires at first show and on every later show, and the
// once guard keeps it to a single DWM call.
func roundCornersOnFirstShow(w *application.WebviewWindow) func(*application.WindowEvent) {
	var once sync.Once
	return func(*application.WindowEvent) {
		once.Do(func() {
			if hwnd := w.NativeWindow(); hwnd != nil {
				system.RoundWindowCorners(hwnd)
			}
		})
	}
}

// buildTrayMenu creates the right-click menu (§3.2).
func buildTrayMenu(app *application.App, svc *Clavis) *application.Menu {
	menu := app.NewMenu()
	menu.Add("Open Clavis").OnClick(func(*application.Context) { svc.ShowManager() })
	menu.Add("Quick search").OnClick(func(*application.Context) { svc.showPopup() })
	menu.Add("Check for updates…").OnClick(func(*application.Context) {
		st := svc.CheckUpdate(true)
		if !st.Ok {
			svc.ShowManager()
			if svc.app != nil {
				svc.app.Event.Emit("clavis:update-progress", map[string]any{
					"stage": "failed",
					"error": st.Error,
				})
			}
			return
		}
		if st.Available {
			svc.ShowManager()
			if svc.app != nil {
				svc.app.Event.Emit("clavis:update-available", map[string]any{
					"current": st.Current,
					"latest":  st.Latest,
					"url":     st.URL,
					"notes":   st.Notes,
				})
			}
		} else if svc.app != nil {
			svc.app.Event.Emit("clavis:update-uptodate", map[string]any{
				"latest": st.Latest,
			})
		}
	})
	if svc.ShortcutPaused() {
		menu.Add("Resume shortcut").OnClick(func(*application.Context) {
			svc.ResumeShortcut()
			svc.tray.SetMenu(buildTrayMenu(app, svc))
		})
	} else {
		menu.Add("Pause shortcut").OnClick(func(*application.Context) {
			svc.PauseShortcut()
			svc.tray.SetMenu(buildTrayMenu(app, svc))
		})
	}
	menu.Add("Quit").OnClick(func(*application.Context) { svc.QuitApp() })
	return menu
}
