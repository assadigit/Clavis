/**
 * CLAVIS — the vault controller (the vault round, v1.23.0; DECISIONS §67 /
 * docs/specs/multi-vault.md). The pure, Wails-free core behind the five
 * app verbs — the same architecture as internal/service ("the whole
 * action surface stays testable without Windows").
 *
 * The switch choreography lives HERE (spec "The verbs and the state
 * envelope"): no-op if the id is active; Close() the store; store.New the
 * target folder — on failure reopen the previous vault (rollback) and
 * surface the error; on success stamp lastOpenedAt (the Obsidian rule),
 * SetVaultMeta (the version++ that re-seeds both windows through the
 * service memo + the data-changed broadcast), and hand the new store back
 * so the shell can re-apply its Settings consumers (hotkey + tray
 * tooltip, autostart) and emit clavis:data-changed.
 *
 * The shell (app_vaults.go) owns everything OS-facing: Wails events, the
 * shortcut/autostart hooks, the toast wording. This core owns the rules:
 * the refusals (active vault, last vault), registry-only renames (Q2 = A),
 * remove-keeps-files, and the one-time migration notice.
 */
package vaults

import (
	"errors"
	"fmt"
	"os"
	"strings"
	"sync"
	"time"

	"clavis/internal/store"
)

// The refusal rules, as sentinel errors (the shell maps them to the exact
// spec wording the UI toasts).
var (
	// ErrActiveVault — the active vault cannot be removed from the list.
	ErrActiveVault = errors.New("the active vault cannot be removed")
	// ErrLastVault — at least one vault must stay in the list.
	ErrLastVault = errors.New("at least one vault must stay in the list")
	// ErrEmptyName — a create/rename with a blank name.
	ErrEmptyName = errors.New("a vault name cannot be empty")
	// ErrNotFound — the id is not in the registry.
	ErrNotFound = errors.New("this vault is not in the list")
)

// StoreHandle is the store seam the controller drives — satisfied by
// *store.Store (Close/ActiveVault/SetVaultMeta; State and DataDir come
// along on the concrete type for the shell's settings re-apply).
type StoreHandle interface {
	Close()
	ActiveVault() store.VaultMeta
	SetVaultMeta(active store.VaultMeta, list []store.VaultMeta)
}

// Controller owns the active vault store and the registry rules. The
// shell constructs it at boot (Boot) and delegates every verb to it.
type Controller struct {
	Root string
	Now  func() time.Time
	// Open opens (or creates) the vault folder's store — store.New in
	// production; a seam in tests. Required.
	Open func(dir string) (StoreHandle, error)

	mu           sync.Mutex
	active       StoreHandle
	bootMigrated bool
	toastShown   bool
}

// Boot wires the boot-time state: the store main() opened through
// vaults.Ensure, and whether that boot ran the one-time migration (the
// notice fires exactly once — the first List after a migration boot).
func (c *Controller) Boot(st StoreHandle, migrated bool) {
	c.mu.Lock()
	defer c.mu.Unlock()
	c.active = st
	c.bootMigrated = migrated
}

// Active returns the current store handle (never nil after Boot).
func (c *Controller) Active() StoreHandle {
	c.mu.Lock()
	defer c.mu.Unlock()
	return c.active
}

// List returns the registry as State metadata plus the one-time migration
// notice flag (true exactly once after a migration boot).
func (c *Controller) List() (list []store.VaultMeta, active store.VaultMeta, migratedNotice bool, err error) {
	c.mu.Lock()
	root := c.Root
	migrated := c.bootMigrated
	if migrated && c.toastShown {
		migrated = false
	} else if migrated {
		c.toastShown = true // this List is the notice's data source
	}
	st := c.active
	c.mu.Unlock()
	/* The handle's method runs OUTSIDE the mutex (§210): a panic on a
	   broken handle must kill this one call, never hold the lock — the
	   v1.54.x create-freeze was exactly a panic between Lock and Unlock
	   poisoning every later verb. A nil handle (a bare boot) falls to
	   the registry resolution below, which the bare-boot path already
	   handles. */
	if st != nil {
		active = st.ActiveVault()
	}

	reg, err := ReadRegistry(root)
	if err != nil {
		return nil, active, false, err
	}
	list = metaList(reg)
	if active.ID == "" {
		// A bare boot (no SetVaultMeta yet): resolve by the registry.
		if id := Active(reg); id != "" {
			active = metaOf(reg, id)
		}
	}
	return list, active, migrated, nil
}

// Create makes a new vault (trimmed non-empty name): mkdir vaults\<newid>;
// the Open seam writes the StarterVault (store.New); registry append;
// then the SWITCH choreography lands on it. Returns the new active store
// and the new vault's id.
func (c *Controller) Create(name string) (StoreHandle, string, error) {
	name = strings.TrimSpace(name)
	if name == "" {
		return nil, "", ErrEmptyName
	}
	c.mu.Lock()
	root := c.Root
	c.mu.Unlock()

	reg, err := ReadRegistry(root)
	if err != nil {
		return nil, "", err
	}
	id := NewID()
	dir := VaultDir(root, id)
	if err := mkdirAll(dir); err != nil {
		return nil, "", fmt.Errorf("cannot create the vault folder: %w", err)
	}
	/* Open BEFORE the registry append: a failed create leaves the registry
	   untouched (the empty folder holds no data — removeVault never touched
	   it, the user sweeps it by hand if it ever matters). */
	st, err := c.Open(dir)
	if err != nil {
		return nil, "", err
	}
	/* Close again immediately: the switch must run its OWN choreography
	   (Close old → Open target) so exactly one store is ever live and the
	   rollback path stays the single code path. */
	st.Close()

	stamp := store.NowISO(c.now())
	reg = append(reg, Vault{ID: id, Name: name, CreatedAt: stamp, LastOpenedAt: stamp})
	if err := WriteRegistry(root, reg); err != nil {
		return nil, "", err
	}
	next, err := c.switchLocked(root, reg, id)
	if err != nil {
		return nil, "", err
	}
	return next, id, nil
}

// Rename edits the registry entry (instant — no file moves; Q2 = A) and
// re-seeds both windows through SetVaultMeta's version++ (registry-only
// change, no disk write to any vault). Renaming the active vault updates
// its State metadata so the sidebar row, the title bar and the tray-free
// chrome re-render immediately.
func (c *Controller) Rename(id, name string) error {
	name = strings.TrimSpace(name)
	if name == "" {
		return ErrEmptyName
	}
	c.mu.Lock()
	root := c.Root
	c.mu.Unlock()

	reg, err := ReadRegistry(root)
	if err != nil {
		return err
	}
	renamed := false
	for i := range reg {
		if reg[i].ID == id {
			reg[i].Name = name
			renamed = true
			break
		}
	}
	if !renamed {
		return ErrNotFound
	}
	if err := WriteRegistry(root, reg); err != nil {
		return err
	}
	c.applyMeta(reg, "")
	return nil
}

// Switch runs the switch choreography (the file header) and returns the
// new active store. On failure the previous vault is reopened (rollback)
// and the error surfaces — the user loses nothing.
func (c *Controller) Switch(id string) (StoreHandle, error) {
	c.mu.Lock()
	root := c.Root
	c.mu.Unlock()

	reg, err := ReadRegistry(root)
	if err != nil {
		return nil, err
	}
	if metaOf(reg, id).ID == "" {
		return nil, ErrNotFound
	}
	return c.switchLocked(root, reg, id)
}

// switchLocked: no-op if active; Close → Open(target) with rollback →
// lastOpenedAt stamp → SetVaultMeta. Caller has already read a fresh
// registry.
func (c *Controller) switchLocked(root string, reg []Vault, id string) (StoreHandle, error) {
	c.mu.Lock()
	prev := c.active
	c.mu.Unlock()
	prevMeta := prev.ActiveVault() // outside the mutex (§210): a panic on a broken handle kills this switch, never the controller

	if id == prevMeta.ID {
		return prev, nil // the no-op: already active
	}

	prev.Close()
	st, err := c.Open(VaultDir(root, id))
	if err != nil {
		/* Rollback: reopen the previous vault — the switch failed, the
		   user keeps exactly what they had. */
		if rb, rbErr := c.Open(VaultDir(root, prevMeta.ID)); rbErr == nil {
			c.mu.Lock()
			c.active = rb
			c.mu.Unlock()
			c.applyMeta(reg, prevMeta.ID)
			return nil, fmt.Errorf("cannot open that vault: %w (rolled back to %q)", err, prevMeta.Name)
		} else {
			return nil, fmt.Errorf("cannot open that vault: %w (rollback also failed: %v)", err, rbErr)
		}
	}

	/* Success: stamp lastOpenedAt (the Obsidian rule — reopen the last
	   vault), swap the handle, mirror the registry into State. A registry
	   write failure does NOT lose the switch: the vault is open and
	   healthy; the next boot resolves by the stale stamp instead. */
	now := store.NowISO(c.now())
	for i := range reg {
		if reg[i].ID == id {
			reg[i].LastOpenedAt = now
			break
		}
	}
	_ = WriteRegistry(root, reg)
	c.mu.Lock()
	c.active = st
	c.mu.Unlock()
	c.applyMeta(reg, id)
	return st, nil
}

// Remove removes the registry entry ONLY — the folder and files stay on
// disk (the Obsidian wording; the modal shows the folder path). Two
// refusals: the ACTIVE vault (switch away first) and the LAST vault (no
// vault-less state exists).
func (c *Controller) Remove(id string) error {
	c.mu.Lock()
	root := c.Root
	st := c.active
	c.mu.Unlock()
	/* ActiveVault outside the mutex (§210); a nil handle yields "" and
	   the not-active refusal path below decides by the registry. */
	activeID := ""
	if st != nil {
		activeID = st.ActiveVault().ID
	}

	reg, err := ReadRegistry(root)
	if err != nil {
		return err
	}
	if id == activeID {
		return ErrActiveVault
	}
	if len(reg) <= 1 {
		return ErrLastVault
	}
	out := make([]Vault, 0, len(reg)-1)
	for _, v := range reg {
		if v.ID != id {
			out = append(out, v)
		}
	}
	if len(out) == len(reg) {
		return ErrNotFound
	}
	if err := WriteRegistry(root, out); err != nil {
		return err
	}
	c.applyMeta(out, "")
	return nil
}

/* ------------------------- helpers ------------------------- */

// applyMeta mirrors the registry into the CURRENT store's State metadata
// (SetVaultMeta — the version++ that invalidates the service memo so the
// data-changed broadcast re-seeds both windows with no disk write). The
// active id is passed EXPLICITLY by the switch (the switch knows its
// target; a registry re-resolution could tie-break differently under a
// frozen or colliding clock); "" resolves from the store, then registry.
func (c *Controller) applyMeta(reg []Vault, activeID string) {
	c.mu.Lock()
	st := c.active
	c.mu.Unlock()
	if st == nil {
		return
	}
	if activeID == "" {
		activeID = st.ActiveVault().ID
	}
	if activeID == "" {
		activeID = Active(reg)
	}
	name := nameOf(reg, activeID)
	if activeID == "" {
		activeID, name = st.ActiveVault().ID, st.ActiveVault().Name
	}
	st.SetVaultMeta(store.VaultMeta{ID: activeID, Name: name}, metaList(reg))
}

func (c *Controller) now() time.Time {
	if c.Now != nil {
		return c.Now()
	}
	return time.Now()
}

func metaList(reg []Vault) []store.VaultMeta {
	out := make([]store.VaultMeta, len(reg))
	for i, v := range reg {
		out[i] = store.VaultMeta{ID: v.ID, Name: v.Name}
	}
	return out
}

func metaOf(reg []Vault, id string) store.VaultMeta {
	for _, v := range reg {
		if v.ID == id {
			return store.VaultMeta{ID: v.ID, Name: v.Name}
		}
	}
	return store.VaultMeta{}
}

func nameOf(reg []Vault, id string) string {
	for _, v := range reg {
		if v.ID == id {
			return v.Name
		}
	}
	return id
}

// mkdirAll is os.MkdirAll behind a name that reads at the call site.
func mkdirAll(dir string) error { return os.MkdirAll(dir, 0o755) }
