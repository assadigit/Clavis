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

	"clavis/internal/service"
	"clavis/internal/store"
	"clavis/internal/vaults"
)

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
	st, id, err := c.ctl().Create(name)
	if err != nil {
		return vaultFail(err)
	}
	c.afterSwitch(st)
	return map[string]any{"ok": true, "id": id, "state": c.core.GetState()}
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
	st, err := c.ctl().Switch(id)
	if err != nil {
		return vaultFail(err)
	}
	c.afterSwitch(st)
	return map[string]any{"ok": true, "state": c.core.GetState()}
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
func (c *Clavis) afterSwitch(st vaults.StoreHandle) {
	if real, ok := st.(*store.Store); ok {
		c.core.Store = real
		c.reapplySettingsConsumers(real)
	}
	c.emitDataChanged()
}

// reapplySettingsConsumers re-runs the boot-time Settings consumers from
// the given vault's own settings (Finding 4): a fresh vault starts with
// the defaults (default shortcut, autostart on) and each vault remembers
// its own — the Obsidian parallel of per-vault workspace state.
func (c *Clavis) reapplySettingsConsumers(st *store.Store) {
	settings := st.State().Data.Settings
	if err := c.RegisterShortcut(settings.Shortcut); err != nil {
		if c.app != nil {
			c.app.Event.Emit("clavis:shortcut-conflict", shortcutTakenMessage)
		}
	}
	_ = c.syncAutostart(settings.StartWithWindows) // same tolerance as boot
	/* Each vault remembers its own theme: the native window backgrounds
	   follow the switched vault's SolidMode (b.png — the corner wedges
	   would otherwise keep the previous vault's theme). */
	c.ApplyThemeBackground(settings.SolidMode)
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
