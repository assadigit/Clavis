/**
 * CLAVIS — the clipboard history on the app shell (docs/specs/
 * clipboard-history.md, S1 M3).
 *
 * Four actions ride the single Dispatch entry point like the vault verbs
 * (the frontend's call() seam):
 *
 *   clipHistoryGet                  → { ok, enabled, items: [ {id, preview,
 *                                      private, at} … ] } — previews and
 *                                      ids only; the text never crosses
 *   clipHistoryCopy{id}             → writes the entry back to the
 *                                      clipboard, byte for byte, and moves
 *                                      it to the top; { ok, copied }
 *   clipHistoryClear                → empties the list (never the Windows
 *                                      clipboard); { ok }
 *   clipHistorySetEnabled{on}       → the per-PC switch; { ok, enabled }
 *
 * and one event, clavis:cliphistory-changed ({ enabled }), tells every
 * window to re-fetch — so a list left open updates live. The event never
 * carries text.
 *
 * The rules the shell owns on top of the engine:
 *   D5  the switch is the per-PC file (internal/cliphistory/settings.go)
 *       — importing a backup or switching vault cannot touch it;
 *   D6  turning it off stops the watcher and erases the list; while it is
 *       off no listener exists at all;
 *   D7  recording CONTINUES while the app is locked (the lost item is
 *       still there afterwards), but all four actions refuse with the
 *       lock gate's own 423 until unlock — nothing can be listed, copied,
 *       cleared or switched behind the lock screen;
 *   D8  switching vault erases the list (app_vaults.go's afterSwitch).
 *
 * PRIVACY: nothing from the clipboard is written to disk or logs here.
 * The tray log records lifecycle events only (on/off, a watcher that
 * could not start) — event names and error classes, never content.
 */
package main

import (
	"encoding/json"
	"strconv"
	"sync"
	"sync/atomic"

	"clavis/internal/clipboard"
	"clavis/internal/cliphistory"
	"clavis/internal/service"
	"clavis/internal/traylog"
)

// clipHistoryEvent is the Wails event name every window listens to.
const clipHistoryEvent = "clavis:cliphistory-changed"

// clipHistoryLockedMsg is the lock gate's sentence — the service gate's
// exact wording, so one refusal reads the same everywhere.
const clipHistoryLockedMsg = "Clavis is locked. Unlock it first."

// clipWatch is the watcher's lifecycle as the shell needs it.
// *cliphistory.Watch satisfies it; so does a test's fake.
type clipWatch interface{ Stop() }

// clipHistory is the feature's state on the shell. It is created by
// SetupClipHistory (main, at boot); a shell without it answers the four
// actions with "not available" — the zero-value shell of the tray tests.
type clipHistory struct {
	root   string
	engine *cliphistory.Engine
	// enabled mirrors "the watcher is really running" — what the UI's
	// switch must show. Atomic: the reader goroutine's event reads it.
	enabled atomic.Bool

	/* Seams (nil = production): the watcher start, the restore write and
	   the event emit. The root tests drive fakes through them on any
	   platform. */
	startWatch   func(onCopy func(text string, private bool)) (clipWatch, error)
	restoreWrite func(text string, private bool) bool
	emit         func(payload map[string]any)

	// mu serializes the watcher's lifecycle (start, stop, switch).
	mu    sync.Mutex
	watch clipWatch
}

// SetupClipHistory wires the clipboard history at boot: the per-PC
// switch is read and, when it is on, the watcher starts. With the switch
// off (a new or upgraded install) nothing is started and no clipboard
// listener exists.
func (c *Clavis) SetupClipHistory(root string) {
	h := &clipHistory{root: root, engine: cliphistory.New()}
	/* c.app is set once by SetRuntime before this line and never
	   changes, so the reader goroutine may read it without a lock. */
	h.emit = func(payload map[string]any) {
		if c.app != nil {
			c.app.Event.Emit(clipHistoryEvent, payload)
		}
	}
	c.clipHist = h
	h.boot()
}

// boot applies the per-PC switch: off (or missing) starts nothing; on
// starts the watcher. The seams are read at start time, so a test may
// install its fakes before calling it.
func (h *clipHistory) boot() {
	if !cliphistory.LoadSettings(h.root).Enabled {
		return
	}
	h.engine.SetEnabled(true) // ready to record before the first copy can arrive
	h.mu.Lock()
	err := h.startLocked()
	h.mu.Unlock()
	if err != nil {
		/* The owner's choice stays in the file for the next boot; in
		   memory the feature is honestly OFF until it really runs. */
		h.engine.SetEnabled(false)
		traylog.Event("cliphistory: watch-failed", "error", err.Error())
		return
	}
	h.enabled.Store(true)
	traylog.Event("cliphistory: on", "path", "boot")
}

// startLocked starts the watcher (the caller holds mu).
func (h *clipHistory) startLocked() error {
	start := h.startWatch
	if start == nil {
		start = func(onCopy func(text string, private bool)) (clipWatch, error) {
			return cliphistory.StartWatcher(onCopy)
		}
	}
	w, err := start(h.onCopy)
	if err != nil {
		return err
	}
	h.watch = w
	return nil
}

// stopLocked removes the watcher and waits for it (the caller holds mu).
func (h *clipHistory) stopLocked() {
	if h.watch != nil {
		h.watch.Stop()
		h.watch = nil
	}
}

// onCopy runs on the watcher's reader goroutine for every recordable
// copy. It takes no clipHistory lock (a stop waiting for the reader must
// never deadlock on it): the engine is thread-safe on its own.
func (h *clipHistory) onCopy(text string, private bool) {
	if h.engine.Add(text, private) {
		h.changed()
	}
}

// changed tells the windows to re-fetch. The payload is the switch's
// state only.
func (h *clipHistory) changed() {
	if h.emit != nil {
		h.emit(map[string]any{"enabled": h.enabled.Load()})
	}
}

// list answers the previews, newest first.
func (h *clipHistory) list() []cliphistory.Preview { return h.engine.List() }

// restore writes one entry back to the clipboard and moves it to the
// top. found says the id is live; copied says the clipboard write took.
func (h *clipHistory) restore(id string) (found, copied bool) {
	en, ok := h.engine.Get(id)
	if !ok {
		return false, false
	}
	write := h.restoreWrite
	if write == nil {
		write = clipboard.RestoreText
	}
	copied = write(en.Text, en.Private)
	if copied {
		h.engine.Touch(id)
	}
	return true, copied
}

// clear empties the list. The Windows clipboard is not touched (D11).
func (h *clipHistory) clear() { h.engine.Clear() }

// setEnabled is the switch. The file is written FIRST: if it cannot be,
// nothing changes. Off stops the watcher (the listener is gone) and the
// engine erases the list (D6). On starts the watcher; if it cannot start,
// the change is rolled back so the switch only ever shows what runs.
func (h *clipHistory) setEnabled(on bool) error {
	h.mu.Lock()
	defer h.mu.Unlock()
	if h.enabled.Load() == on {
		return nil
	}
	if err := cliphistory.SaveSettings(h.root, on); err != nil {
		return err
	}
	h.engine.SetEnabled(on)
	if on {
		if err := h.startLocked(); err != nil {
			_ = cliphistory.SaveSettings(h.root, false)
			h.engine.SetEnabled(false)
			return err
		}
	} else {
		h.stopLocked()
	}
	h.enabled.Store(on)
	traylog.Event("cliphistory: changed", "on", strconv.FormatBool(on))
	return nil
}

// vaultSwitched erases the list (D8): it must never show under another
// vault's lock setting.
func (h *clipHistory) vaultSwitched() {
	h.engine.Clear()
	h.changed()
}

// quit stops the watcher at the quit seam and forgets the list. Safe on
// a shell without the feature.
func (h *clipHistory) quit() {
	if h == nil {
		return
	}
	h.mu.Lock()
	defer h.mu.Unlock()
	h.stopLocked()
	h.engine.Clear()
}

// clipHistoryQuit is QuitApp's seam (nil-safe like the other seams).
func (c *Clavis) clipHistoryQuit() { c.clipHist.quit() }

// clipHistoryVaultSwitched is afterSwitch's seam (app_vaults.go).
func (c *Clavis) clipHistoryVaultSwitched() {
	if c.clipHist != nil {
		c.clipHist.vaultSwitched()
	}
}

// dispatchClipHistory serves the four actions behind the lock gate.
func (c *Clavis) dispatchClipHistory(action, payloadJSON string) map[string]any {
	h := c.clipHist
	if h == nil {
		return service.Fail("Clipboard history is not available.", 500)
	}
	/* D7: recording continues while locked, but nothing can be read,
	   copied, cleared or switched until unlock — the gate runs BEFORE
	   the engine is touched, like the service's own refusal gate. */
	if c.core != nil && c.core.IsLocked() {
		return service.Fail(clipHistoryLockedMsg, 423)
	}
	switch action {
	case "clipHistoryGet":
		return map[string]any{"ok": true, "enabled": h.enabled.Load(), "items": h.list()}
	case "clipHistoryCopy":
		var p struct {
			ID string `json:"id"`
		}
		if json.Unmarshal([]byte(payloadJSON), &p) != nil || p.ID == "" {
			return service.Fail("Invalid request body.", 400)
		}
		found, copied := h.restore(p.ID)
		if !found {
			return service.Fail("That copy is no longer in the list.", 404)
		}
		if copied {
			h.changed()
		}
		return map[string]any{"ok": true, "copied": copied}
	case "clipHistoryClear":
		h.clear()
		h.changed()
		return map[string]any{"ok": true}
	case "clipHistorySetEnabled":
		var p struct {
			On bool `json:"on"`
		}
		if json.Unmarshal([]byte(payloadJSON), &p) != nil {
			return service.Fail("Invalid request body.", 400)
		}
		if err := h.setEnabled(p.On); err != nil {
			traylog.Event("cliphistory: set-failed", "error", err.Error())
			return service.Fail("Clavis could not change the clipboard history setting.", 500)
		}
		h.changed()
		return map[string]any{"ok": true, "enabled": h.enabled.Load()}
	}
	return service.Fail("Unknown action: "+action, 400)
}
