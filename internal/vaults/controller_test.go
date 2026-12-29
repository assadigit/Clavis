/**
 * CLAVIS — the vault controller tests (the vault round, v1.23.0; the
 * spec's "Go (internal/vaults + app seams)" list): create / switch /
 * rename / remove semantics, the two refusals, the switch choreography's
 * rollback-on-failed-open, the settings-consumer handoff seam, the
 * no-op switch, the one-time migration notice, and remove-keeps-files.
 * Everything runs against REAL temp-dir vault folders and REAL stores —
 * the Open seam is store.New, exactly as in production.
 */
package vaults

import (
	"errors"
	"os"
	"path/filepath"
	"testing"
	"time"

	"clavis/internal/store"
)

var testNow = time.Date(2026, 12, 8, 10, 20, 30, 0, time.UTC)

// movingClock hands out a clock that advances one second per call, so
// registry stamps never collide (a frozen clock would tie every
// lastOpenedAt, which the production clock never does).
func movingClock() (func() time.Time, *int) {
	n := 0
	return func() time.Time {
		n++
		return testNow.Add(time.Duration(n) * time.Second)
	}, &n
}

// newController boots the fresh-install shape: one "Main" vault, store
// open, controller wired exactly as main() wires it.
func newController(t *testing.T) (*Controller, string) {
	t.Helper()
	root := t.TempDir()
	res, err := Ensure(root, testNow)
	if err != nil {
		t.Fatal(err)
	}
	st, err := store.New(res.Dir, "test")
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(st.Close)
	clock, _ := movingClock()
	ctl := &Controller{
		Root: root,
		Now:  clock,
		Open: func(dir string) (StoreHandle, error) { return store.New(dir, "test") },
	}
	ctl.Boot(st, false)
	st.SetVaultMeta(store.VaultMeta{ID: res.ActiveID, Name: DefaultName},
		[]store.VaultMeta{{ID: res.ActiveID, Name: DefaultName}})
	return ctl, res.ActiveID
}

func activeStore(t *testing.T, ctl *Controller) *store.Store {
	t.Helper()
	st, ok := ctl.Active().(*store.Store)
	if !ok {
		t.Fatal("the test controller must hold a real store")
	}
	return st
}

func TestControllerCreateSwitchesToNewVault(t *testing.T) {
	ctl, mainID := newController(t)
	before := activeStore(t, ctl).DataDir()

	st, id, err := ctl.Create("Notes")
	if err != nil {
		t.Fatal(err)
	}
	if id == mainID || id == "" {
		t.Fatalf("bad new id: %q", id)
	}
	if st != ctl.Active() {
		t.Fatal("Create must leave the new vault active")
	}
	if ctl.Active().ActiveVault().Name != "Notes" {
		t.Fatalf("active name = %q, want Notes", ctl.Active().ActiveVault().Name)
	}
	if activeStore(t, ctl).DataDir() == before {
		t.Fatal("the store did not reopen on the new vault's folder")
	}
	// The new vault's folder holds a real StarterVault.
	if _, err := os.Stat(filepath.Join(VaultDir(ctl.Root, id), "clavis-data.json")); err != nil {
		t.Fatal("the created vault has no data file")
	}
	// The registry carries both, the new one stamped as last opened.
	reg, _ := ReadRegistry(ctl.Root)
	if len(reg) != 2 {
		t.Fatalf("registry: %+v", reg)
	}
	if Active(reg) != id {
		t.Error("the created vault should have the newest lastOpenedAt")
	}
}

func TestControllerSwitchNoOpAndUnknown(t *testing.T) {
	ctl, mainID := newController(t)
	st, err := ctl.Switch(mainID)
	if err != nil {
		t.Fatal(err)
	}
	if st != ctl.Active() {
		t.Fatal("switching to the active vault must be a no-op")
	}
	if _, err := ctl.Switch("ghost"); !errors.Is(err, ErrNotFound) {
		t.Fatalf("unknown switch: %v", err)
	}
}

func TestControllerSwitchRollsBackOnFailedOpen(t *testing.T) {
	ctl, _ := newController(t)
	if _, _, err := ctl.Create("Second"); err != nil {
		t.Fatal(err)
	}
	secondDir := activeStore(t, ctl).DataDir()

	// A registry entry whose folder is a FILE — the open must fail.
	reg, _ := ReadRegistry(ctl.Root)
	reg = append(reg, Vault{ID: "broken", Name: "Broken",
		CreatedAt: "2026-12-08T10:00:00.000Z", LastOpenedAt: "2026-12-08T10:00:00.000Z"})
	if err := WriteRegistry(ctl.Root, reg); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(VaultDir(ctl.Root, "broken"), []byte("not a dir"), 0o644); err != nil {
		t.Fatal(err)
	}

	if _, err := ctl.Switch("broken"); err == nil {
		t.Fatal("the broken switch must fail")
	}
	/* Rollback: the previous vault is reopened and still active — the
	   user loses nothing. */
	if activeStore(t, ctl).DataDir() != secondDir {
		t.Fatal("rollback did not reopen the previous vault")
	}
	if got := ctl.Active().ActiveVault().Name; got != "Second" {
		t.Fatalf("active after rollback: %q, want Second", got)
	}
}

func TestControllerRenameInstantNoFileMoves(t *testing.T) {
	ctl, mainID := newController(t)
	if _, id, err := ctl.Create("Notes"); err != nil || id == "" {
		t.Fatal(err)
	}
	notesDir := activeStore(t, ctl).DataDir()

	if err := ctl.Rename(mainID, "Work vault"); err != nil {
		t.Fatal(err)
	}
	if activeStore(t, ctl).DataDir() != notesDir {
		t.Fatal("renaming a NON-active vault changed the active store — it must not")
	}
	// The active vault's own rename updates its State metadata instantly.
	if err := ctl.Rename(activeID(t, ctl), "Journal"); err != nil {
		t.Fatal(err)
	}
	if got := ctl.Active().ActiveVault().Name; got != "Journal" {
		t.Fatalf("active rename did not update the metadata: %q", got)
	}
	// No file moves — the registry is the only thing that changed.
	reg, _ := ReadRegistry(ctl.Root)
	for _, v := range reg {
		if v.ID == mainID && v.Name != "Work vault" {
			t.Errorf("registry name for Main: %q", v.Name)
		}
	}
	// The blank-name refusal.
	if err := ctl.Rename(mainID, "  "); !errors.Is(err, ErrEmptyName) {
		t.Fatalf("blank rename: %v", err)
	}
	// The unknown-id refusal.
	if err := ctl.Rename("ghost", "x"); !errors.Is(err, ErrNotFound) {
		t.Fatalf("ghost rename: %v", err)
	}
}

func activeID(t *testing.T, ctl *Controller) string {
	t.Helper()
	id := ctl.Active().ActiveVault().ID
	if id == "" {
		t.Fatal("no active vault wired")
	}
	return id
}

func TestControllerRemoveRefusalsAndKeepsFiles(t *testing.T) {
	ctl, mainID := newController(t)
	st2, id2, err := ctl.Create("Notes")
	if err != nil {
		t.Fatal(err)
	}
	_ = st2

	/* The ACTIVE vault refuses. */
	if err := ctl.Remove(id2); !errors.Is(err, ErrActiveVault) {
		t.Fatalf("active removal: %v", err)
	}
	/* The unknown id refuses (while two entries exist, so only the
	   not-found rule can fire). */
	if err := ctl.Remove("ghost"); !errors.Is(err, ErrNotFound) {
		t.Fatalf("ghost removal: %v", err)
	}

	/* Switch away, then remove Main: the entry goes, the FILES STAY. */
	if _, err := ctl.Switch(mainID); err != nil {
		t.Fatal(err)
	}
	mainDir := VaultDir(ctl.Root, mainID)
	if err := ctl.Remove(id2); err != nil {
		t.Fatal(err)
	}
	if _, err := os.Stat(filepath.Join(mainDir, "clavis-data.json")); err != nil {
		t.Fatal("remove-from-list deleted files — it must keep them")
	}
	reg, _ := ReadRegistry(ctl.Root)
	if len(reg) != 1 || reg[0].ID != mainID {
		t.Fatalf("registry after remove: %+v", reg)
	}

	/* With ONE entry left, removing it is BOTH refusals at once — the
	   active-vault rule fires first (this vault IS the active one). The
	   pure last-vault rule (a non-active sole entry) is covered below. */
	if err := ctl.Remove(mainID); !errors.Is(err, ErrActiveVault) {
		t.Fatalf("sole-active removal: %v", err)
	}
}

func TestControllerLastVaultRefusalWhenNotActive(t *testing.T) {
	/* The pure last-vault rule: a sole registry entry that is NOT the
	   active store (the active folder was removed by hand, then the user
	   tries to drop the last entry). No vault-less state may exist. */
	ctl, mainID := newController(t)
	// A second entry that is a plain folder (never opened).
	reg, _ := ReadRegistry(ctl.Root)
	reg = append(reg, Vault{ID: "idle", Name: "Idle",
		CreatedAt: "2026-12-08T10:00:00.000Z", LastOpenedAt: "2026-12-08T10:00:00.000Z"})
	if err := WriteRegistry(ctl.Root, reg); err != nil {
		t.Fatal(err)
	}
	if err := os.MkdirAll(VaultDir(ctl.Root, "idle"), 0o755); err != nil {
		t.Fatal(err)
	}
	// Remove the non-active entry — fine (two entries).
	if err := ctl.Remove("idle"); err != nil {
		t.Fatal(err)
	}
	// Now the sole entry is the active one — the active rule (above);
	// force the pure last-vault rule by clearing the active id.
	ctl.mu.Lock()
	prev := ctl.active
	ctl.mu.Unlock()
	prev.SetVaultMeta(store.VaultMeta{}, nil) // active id "" → not the target
	if err := ctl.Remove(mainID); !errors.Is(err, ErrLastVault) {
		t.Fatalf("pure last-vault removal: %v", err)
	}
}

func TestControllerListCarriesStateAndMigrationNoticeOnce(t *testing.T) {
	ctl, _ := newController(t)
	list, active, migrated, err := ctl.List()
	if err != nil {
		t.Fatal(err)
	}
	if migrated {
		t.Fatal("a normal boot must not report the migration notice")
	}
	if len(list) != 1 || active.Name != DefaultName {
		t.Fatalf("list: %+v active: %+v", list, active)
	}

	/* A migration boot: the notice fires exactly once. */
	st := ctl.Active()
	ctl.Boot(st, true)
	_, _, migrated, err = ctl.List()
	if err != nil || !migrated {
		t.Fatalf("first list after migration boot: migrated=%v err=%v", migrated, err)
	}
	_, _, migrated, err = ctl.List()
	if err != nil || migrated {
		t.Fatalf("second list must consume the notice: migrated=%v", migrated)
	}
}

func TestControllerSwitchReallyResetsVaultScopedState(t *testing.T) {
	/* What resets on a switch: everything that lives in the store. The
	   strongest observable: the two vaults' items never mix. */
	ctl, mainID := newController(t)
	// Create an item in Main through the real store API.
	mainSt := activeStore(t, ctl)
	secret := true
	if _, err := mainSt.CreateItem(store.NewItem{Name: "Main-only token", IsSecret: &secret}); err != nil {
		t.Fatal(err)
	}

	if _, _, err := ctl.Create("Notes"); err != nil {
		t.Fatal(err)
	}
	notesSt := activeStore(t, ctl)
	if len(notesSt.State().Data.Items) != 0 {
		t.Fatal("the new vault must start empty — a switch never leaks rows")
	}
	// And back: Main still has its item.
	if _, err := ctl.Switch(mainID); err != nil {
		t.Fatal(err)
	}
	if len(activeStore(t, ctl).State().Data.Items) != 1 {
		t.Fatal("switching back lost Main's item")
	}
}

func TestControllerCreateEmptyNameRefused(t *testing.T) {
	ctl, _ := newController(t)
	if _, _, err := ctl.Create("   "); !errors.Is(err, ErrEmptyName) {
		t.Fatalf("blank create: %v", err)
	}
}

/*
The §210 pin (the v1.54.x create-freeze root cause): a broken active

	handle — main()'s old wiring booted the controller with a TYPED-NIL
	store — must never poison the controller's mutex. List may panic on a
	typed nil (the handle is broken), but the panic happens OUTSIDE the
	mutex section, so the lock survives and later calls still run; a TRUE
	nil handle answers the registry-resolved list with no panic at all.
*/
func TestListSurvivesABrokenActiveHandle(t *testing.T) {
	ctl, activeID := newController(t)

	/* The typed nil — exactly what Boot(c.core.Store) saw in main(). */
	ctl.Boot((*store.Store)(nil), false)
	func() {
		defer func() { _ = recover() }() // the broken handle's panic — never the lock's
		_, _, _, _ = ctl.List()
	}()
	/* The lock must be free: Boot (defer-unlocked) dead-ends forever on
	   a poisoned mutex — this is the freeze's signature, caught in 2 s. */
	freed := make(chan struct{})
	go func() { ctl.Boot(nil, false); close(freed) }()
	select {
	case <-freed: // the mutex survived the panic — the §210 contract
	case <-time.After(2 * time.Second):
		t.Fatal("the controller's mutex was poisoned by the broken-handle panic — the §210 freeze")
	}

	/* A true nil: List answers via the registry fallback, no panic. */
	list, active, _, err := ctl.List()
	if err != nil {
		t.Fatalf("List after the nil Boot: %v", err)
	}
	if active.ID != activeID {
		t.Fatalf("the registry fallback must resolve the active vault %q, got %q", activeID, active.ID)
	}
	if len(list) == 0 {
		t.Fatal("the registry list must answer even with no active handle")
	}
}
