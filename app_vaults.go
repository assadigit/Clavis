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
	"runtime"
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

// vaultDeadlineAfter is how long the controller half of a vault verb may
// run before the verb answers an honest refusal instead of hanging the
// button forever (the v1.54.1 smoke test: "Creating…" never ended —
// the v1.54.0 report's dialog never re-enabled). By then the stuck
// trace at vaultStuckAfter has already photographed the blocked
// goroutine; a real create or switch takes well under a second, so
// 20 s is 2.5× the slow-note the owner already saw. A var for the pin.
var vaultDeadlineAfter = 20 * time.Second

// vaultTrace is the owner-side instrument for a vault verb that never
// answers — the v1.54.0 smoke-test report ("Create vault blue but not
// clickable": the dialog's busy state never cleared). The verb's OS half
// (hotkey re-registration, autostart, theme, the state read) runs code no
// sandbox can execute, so Clavis.log carries it: every step logs its
// duration and error CLASS (never a message — the controller's errors
// quote paths), and a verb that outlives vaultStuckAfter logs which step
// it stopped after — and, since v1.54.1's report showed `last=` empty
// (the hang is INSIDE the controller half, before any step), photographs
// every goroutine's stack into the Clavis.log sidecar, so the owner's
// next report names the exact blocked line instead of the step before
// it. Privacy-safe like the rest of the log: no names, no ids, no
// paths.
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
			kv := []string{"stuck", "true", "last", t.lastStep(), "ms", strconv.FormatInt(time.Since(t.start).Milliseconds(), 10)}
			if dumpGoroutines("vault: " + t.verb) {
				kv = append(kv, "stacks", traylog.DumpFileName)
			}
			traylog.Event("vault: "+t.verb, kv...)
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

// SetupVaults wires the controller after main()'s boot. The store is
// passed EXPLICITLY: main() creates the service shell EMPTY (main.go's
// "svc := &Clavis{core: &service.Service{}}" — the §42 single-instance
// rule) and wires the real store into c.core only AFTER this call, so
// reading c.core.Store here booted the controller with a NIL store —
// the v1.54.x create-freeze root cause (DECISIONS §210): ListVaults
// panicked on it inside the controller's mutex section at every boot,
// net/http recovered the panic (Wails' verb transport) and the mutex
// stayed locked forever, dead-ending every vault verb. The parameter
// makes the wiring independent of field-assignment order.
func (c *Clavis) SetupVaults(root string, st vaults.StoreHandle, migrated bool) {
	c.vaultCtl = &vaults.Controller{
		Root: root,
		Open: func(dir string) (vaults.StoreHandle, error) {
			return store.New(dir, AppVersion)
		},
	}
	c.vaultCtl.Boot(st, migrated)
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

// The deadline refusals — the verb that cannot finish answers honestly
// (surfaced verbatim by vaultFail → service.FailErr) instead of leaving
// the button busy forever. Nothing is lost: a create that half-landed
// shows up in the next list read, and the log carries the photograph.
var (
	errVaultCreateTimeout = errors.New("Creating the vault took too long — nothing was lost. Try again; if it keeps failing, send the Clavis.log file (and Clavis-stacks.txt beside it).")
	errVaultSwitchTimeout = errors.New("Switching vaults took too long — nothing changed, your items stay as they were. If it keeps failing, send the Clavis.log file (and Clavis-stacks.txt beside it).")
)

// runVaultCreate runs the controller's Create under the verb deadline.
// The v1.54.1 report proved the controller half can park indefinitely on
// the owner's machine (stuck with `last=` empty, twice, deterministic —
// a place no sandbox or CI runner reproduces); a deadline turns that
// into an honest refusal while the stuck trace photographs the blocked
// line. The result channel is buffered, so an abandoned run finishes
// and is dropped without leaking — its eventual completion, if any,
// is simply not applied (the next List read shows what landed on disk).
func (c *Clavis) runVaultCreate(name string) (vaults.StoreHandle, string, error) {
	type res struct {
		st  vaults.StoreHandle
		id  string
		err error
	}
	ch := make(chan res, 1)
	go func() {
		st, id, err := c.ctl().Create(name)
		ch <- res{st, id, err}
	}()
	select {
	case r := <-ch:
		return r.st, r.id, r.err
	case <-time.After(vaultDeadlineAfter):
		return nil, "", errVaultCreateTimeout
	}
}

// runVaultSwitch is Switch's twin of runVaultCreate, same contract.
func (c *Clavis) runVaultSwitch(id string) (vaults.StoreHandle, error) {
	type res struct {
		st  vaults.StoreHandle
		err error
	}
	ch := make(chan res, 1)
	go func() {
		st, err := c.ctl().Switch(id)
		ch <- res{st, err}
	}()
	select {
	case r := <-ch:
		return r.st, r.err
	case <-time.After(vaultDeadlineAfter):
		return nil, errVaultSwitchTimeout
	}
}

// dumpGoroutines photographs every goroutine's stack into the Clavis.log
// sidecar — called only from the stuck branch of a vault-verb trace, so
// the owner's next log names the exact blocked syscall instead of the
// step it stopped after. Privacy: runtime.Stack prints function names,
// files, line numbers and pointer-shaped hex — never string contents —
// so no vault data can ride along. maxStackBytes only guards a
// goroutine leak from growing the sidecar unbounded.
const maxStackBytes = 512 * 1024

func dumpGoroutines(label string) bool {
	buf := make([]byte, 64*1024)
	for {
		n := runtime.Stack(buf, true)
		if n < len(buf) {
			buf = buf[:n]
			break
		}
		if len(buf) >= maxStackBytes {
			buf = buf[:maxStackBytes]
			break
		}
		buf = make([]byte, len(buf)*2)
	}
	return traylog.Dump(label, string(buf))
}

// CreateVault makes a new vault and switches to it (the switch path
// includes the settings re-apply and the data-changed broadcast).
func (c *Clavis) CreateVault(name string) map[string]any {
	tr := newVaultTrace("create")
	t0 := time.Now()
	st, id, err := c.runVaultCreate(name)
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
	st, err := c.runVaultSwitch(id)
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
	/* D8 (docs/specs/clipboard-history.md): switching vault erases the
	   clipboard history — it must never show under another lock setting. */
	c.clipHistoryVaultSwitched()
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
