/**
 * CLAVIS — the vault verbs (the vault round, v1.23.0; DECISIONS §67 /
 * docs/specs/multi-vault.md). Five exported methods on the Clavis shell,
 * like every other app method, called through Call.ByName:
 *
 *   ListVaults()            → the vault list + the one-time migration notice
 *   CreateVault(name)       → mkdir + StarterVault + registry + switch
 *   RenameVault(id, name)   → registry edit + SetVaultMeta (instant, Q2 = A)
 *   SwitchVault(id)         → the switch choreography (controller.go)
 *   RemoveVault(id)         → registry entry removed ONLY (files stay)
 *
 * The rules live in internal/vaults.Controller (Wails-free, fully
 * testable); this shell owns the OS half: the exact refusal toasts (the
 * spec's wording), the Settings-consumer re-apply after a switch (the
 * hotkey + tray tooltip through RegisterShortcut, the autostart sync —
 * Finding 4), and the clavis:data-changed broadcast that re-seeds BOTH
 * windows (the §40 seam — the popup always follows the active vault).
 *
 * SECURITY: vault names are labels (never values); errors carry no
 * secrets; the registry is device-local, never exported.
 */
package main

import (
	"errors"
	"strconv"
	"sync"
	"sync/atomic"
	"time"

	"clavis/internal/service"
	"clavis/internal/store"
	"clavis/internal/traylog"
	"clavis/internal/vaults"
)

/* ------------------------- the verb trace ------------------------- */

// vaultStuckAfter is how long a vault verb may run before its trace logs
// one "stuck" event naming the last completed step (a var for the pin).
var vaultStuckAfter = 8 * time.Second

// vaultTrace is the owner-side instrument for a vault verb that never
// answers — the v1.54.0 smoke-test report ("Create vault blue but not
// clickable": the dialog's busy state never cleared). The verb's OS half
// (hotkey re-registration, autostart, theme, the state read) runs code no
// sandbox can execute, so Clavis.log carries it: every step logs its
// duration and error CLASS (never a message — the controller's errors
// quote paths), and a verb that outlives vaultStuckAfter logs which step
// it stopped after. Privacy-safe like the rest of the log: no names, no
// ids, no paths.
type vaultTrace struct {
	verb  string
	start time.Time
	last  atomic.Value // string — the last completed step
	done  chan struct{}
	once  sync.Once
}

func newVaultTrace(verb string) *vaultTrace {
	t := &vaultTrace{verb: verb, start: time.Now(), done: make(chan struct{})}
	t.last.Store("")
	go func() {
		select {
		case <-t.done:
		case <-time.After(vaultStuckAfter):
			traylog.Event("vault: "+t.verb, "stuck", "true", "last", t.lastStep(), "ms", strconv.FormatInt(time.Since(t.start).Milliseconds(), 10))
		}
	}()
	return t
}

func (t *vaultTrace) step(name string, from time.Time, err error) {
	t.last.Store(name)
	kv := []string{"step", name, "ms", strconv.FormatInt(time.Since(from).Milliseconds(), 10), "ok", strconv.FormatBool(err == nil)}
	if err != nil {
		kv = append(kv, "class", vaultErrorClass(err))
	}
	traylog.Event("vault: "+t.verb, kv...)
}

func (t *vaultTrace) finish(ok bool) {
	t.once.Do(func() {
		close(t.done)
		traylog.Event("vault: "+t.verb, "done", strconv.FormatBool(ok), "ms", strconv.FormatInt(time.Since(t.start).Milliseconds(), 10))
	})
}

func (t *vaultTrace) lastStep() string {
	v, _ := t.last.Load().(string)
	return v
}

// vaultErrorClass maps a verb error to a loggable class — the sentinel
// refusals by name, everything else "other" (the toast the owner sees
// carries the full sentence; the log never quotes a path).
func vaultErrorClass(err error) string {
	switch {
	case errors.Is(err, vaults.ErrEmptyName):
		return "empty-name"
	case errors.Is(err, vaults.ErrNotFound):
		return "not-found"
	case errors.Is(err, vaults.ErrActiveVault):
		return "active-vault"
	case errors.Is(err, vaults.ErrLastVault):
		return "last-vault"
	}
	return "other"
}

/*
The refusal messages — the spec's exact wording (the frontend toasts

	res.error verbatim; the two rules live in the controller).
*/
const (
	vaultRefuseActive = "Switch to another vault first."
	vaultRefuseLast   = "At least one vault must stay in the list."
)

// SetupVaults wires the controller after main()'s boot (the store is
// already open on the active vault's folder). Called from main() before
// app.Run, so every verb call finds it in place.
func (c *Clavis) SetupVaults(root string, migrated bool) {
	c.vaultCtl = &vaults.Controller{
		Root: root,
		Open: func(dir string) (vaults.StoreHandle, error) {
			return store.New(dir, AppVersion)
		},
	}
	c.vaultCtl.Boot(c.core.Store, migrated)
}

// ctl returns the controller (main() always wires it through SetupVaults
// before app.Run serves a call; a missing controller is a programming
// error that panics loudly, like a nil store would).
func (c *Clavis) ctl() *vaults.Controller {
	return c.vaultCtl
}

// ListVaults returns the registry list, the active vault, and the one-time
// migration notice flag (true exactly once — the boot that migrated).
func (c *Clavis) ListVaults() map[string]any {
	list, active, migrated, err := c.ctl().List()
	if err != nil {
		return service.FailErr(err)
	}
	return map[string]any{
		"ok":         true,
		"vaults":     list,
		"activeId":   active.ID,
		"activeName": active.Name,
		"migrated":   migrated,
	}
}

// CreateVault makes a new vault and switches to it (the switch path
// includes the settings re-apply and the data-changed broadcast).
func (c *Clavis) CreateVault(name string) map[string]any {
	tr := newVaultTrace("create")
	t0 := time.Now()
	st, id, err := c.ctl().Create(name)
	tr.step("controller", t0, err)
	if err != nil {
		tr.finish(false)
		return vaultFail(err)
	}
	c.afterSwitch(st, tr)
	t1 := time.Now()
	state := c.core.GetState()
	tr.step("state", t1, nil)
	tr.finish(true)
	return map[string]any{"ok": true, "id": id, "state": state}
}

// RenameVault edits the registry (instant — no file moves; Q2 = A) and
// re-seeds both windows (SetVaultMeta's version++ + the broadcast).
func (c *Clavis) RenameVault(id, name string) map[string]any {
	if err := c.ctl().Rename(id, name); err != nil {
		return vaultFail(err)
	}
	c.emitDataChanged()
	return map[string]any{"ok": true, "state": c.core.GetState()}
}

// SwitchVault switches the active vault. The frontend guards dirty
// editors FIRST (the §53 pattern) — by the time this runs, the user has
// confirmed.
func (c *Clavis) SwitchVault(id string) map[string]any {
	tr := newVaultTrace("switch")
	t0 := time.Now()
	st, err := c.ctl().Switch(id)
	tr.step("controller", t0, err)
	if err != nil {
		tr.finish(false)
		return vaultFail(err)
	}
	c.afterSwitch(st, tr)
	t1 := time.Now()
	state := c.core.GetState()
	tr.step("state", t1, nil)
	tr.finish(true)
	return map[string]any{"ok": true, "state": state}
}

// RemoveVault removes the registry entry ONLY — the folder and files stay
// on disk (the Obsidian wording; the modal shows the folder path).
func (c *Clavis) RemoveVault(id string) map[string]any {
	if err := c.ctl().Remove(id); err != nil {
		return vaultFail(err)
	}
	c.emitDataChanged()
	return map[string]any{"ok": true, "state": c.core.GetState()}
}

/* ------------------------- the OS half ------------------------- */

// afterSwitch runs everything OS-facing a successful open needs: the NEW
// vault's Settings consumers (the hotkey — whose shell hook also
// refreshes the tray tooltip — and the autostart sync; bounds apply at
// the next window show, as at boot), the store swap on the service, and
// the clavis:data-changed broadcast that re-seeds both windows.
func (c *Clavis) afterSwitch(st vaults.StoreHandle, tr *vaultTrace) {
	if real, ok := st.(*store.Store); ok {
		c.core.Store = real
		c.reapplySettingsConsumers(real, tr)
	}
	t := time.Now()
	c.emitDataChanged()
	tr.step("broadcast", t, nil)
}

// reapplySettingsConsumers re-runs the boot-time Settings consumers from
// the given vault's own settings (Finding 4): a fresh vault starts with
// the defaults (default shortcut, autostart on) and each vault remembers
// its own — the Obsidian parallel of per-vault workspace state. Each
// consumer is one traced step (the Wails hotkey calls park the calling
// goroutine on the main thread — the one place a verb can wait).
func (c *Clavis) reapplySettingsConsumers(st *store.Store, tr *vaultTrace) {
	settings := st.State().Data.Settings
	t := time.Now()
	err := c.RegisterShortcut(settings.Shortcut)
	tr.step("shortcut", t, err)
	if err != nil {
		if c.app != nil {
			c.app.Event.Emit("clavis:shortcut-conflict", shortcutTakenMessage)
		}
	}
	t = time.Now()
	err = c.syncAutostart(settings.StartWithWindows) // same tolerance as boot
	tr.step("autostart", t, err)
	/* Each vault remembers its own theme: the native window backgrounds
	   follow the switched vault's SolidMode (b.png — the corner wedges
	   would otherwise keep the previous vault's theme). */
	t = time.Now()
	c.ApplyThemeBackground(settings.SolidMode)
	tr.step("theme", t, nil)
}

// emitDataChanged broadcasts the §40 seam — both windows re-fetch, so the
// popup can never show the previous vault's rows.
func (c *Clavis) emitDataChanged() {
	if c.app != nil {
		c.app.Event.Emit("clavis:data-changed")
	}
}

// vaultFail maps the controller's sentinel errors to the spec's exact
// refusal wording; everything else surfaces as-is (no ids, no values in
// the messages).
func vaultFail(err error) map[string]any {
	switch {
	case errors.Is(err, vaults.ErrActiveVault):
		return service.Fail(vaultRefuseActive, 400)
	case errors.Is(err, vaults.ErrLastVault):
		return service.Fail(vaultRefuseLast, 400)
	case errors.Is(err, vaults.ErrEmptyName):
		return service.Fail("Enter a name for the vault.", 400)
	case errors.Is(err, vaults.ErrNotFound):
		return service.Fail("This vault is not in the list.", 404)
	}
	return service.FailErr(err)
}
