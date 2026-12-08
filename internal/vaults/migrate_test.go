/**
 * CLAVIS — migration tests (the vault round, v1.23.0; the spec's list):
 * legacy root → vaults\<id> with every moved file byte-identical, backups
 * intact, the registry written, the pre-migration backup present,
 * idempotent second run, rollback-on-failure restores the root, and the
 * store's own format gates stay untouched elsewhere (store package).
 */
package vaults

import (
	"os"
	"path/filepath"
	"testing"
	"time"
)

// legacyRoot builds the pre-v1.23.0 layout: clavis-data.json,
// deletions.json, backups\ with two dated backups + index.json.
func legacyRoot(t *testing.T) string {
	t.Helper()
	root := t.TempDir()
	if err := os.WriteFile(filepath.Join(root, "clavis-data.json"), []byte(`{"schemaVersion":1,"appVersion":"1.22.0"}`), 0o644); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(root, "deletions.json"), []byte(`{"version":1,"deleted":{"x":"2026-12-01T00:00:00.000Z"}}`), 0o644); err != nil {
		t.Fatal(err)
	}
	bdir := filepath.Join(root, "backups")
	if err := os.MkdirAll(bdir, 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(bdir, "clavis-data-20261201-090000.json"), []byte(`{"old":"backup1"}`), 0o644); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(bdir, "clavis-data-20261202-090000.json"), []byte(`{"old":"backup2"}`), 0o644); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(bdir, "index.json"), []byte(`{"clavis-data-20261201-090000.json":"daily"}`), 0o644); err != nil {
		t.Fatal(err)
	}
	return root
}

func readFile(t *testing.T, path string) string {
	t.Helper()
	b, err := os.ReadFile(path)
	if err != nil {
		t.Fatal(err)
	}
	return string(b)
}

func TestMigrateLegacyMovesEverythingByteIdentical(t *testing.T) {
	root := legacyRoot(t)
	dataBefore := readFile(t, filepath.Join(root, "clavis-data.json"))
	tombsBefore := readFile(t, filepath.Join(root, "deletions.json"))
	bk1Before := readFile(t, filepath.Join(root, "backups", "clavis-data-20261201-090000.json"))
	bk2Before := readFile(t, filepath.Join(root, "backups", "clavis-data-20261202-090000.json"))

	orig := NewID
	NewID = fixedID("migrated1")
	defer func() { NewID = orig }()

	res, err := MigrateLegacy(root, epoch)
	if err != nil {
		t.Fatalf("migrate: %v", err)
	}
	dest := VaultDir(root, "migrated1")
	if res.Dir != dest || !res.Migrated {
		t.Fatalf("result: %+v", res)
	}

	// Every moved file is byte-identical inside the vault folder.
	if got := readFile(t, filepath.Join(dest, "clavis-data.json")); got != dataBefore {
		t.Error("clavis-data.json changed bytes in the move")
	}
	if got := readFile(t, filepath.Join(dest, "deletions.json")); got != tombsBefore {
		t.Error("deletions.json changed bytes in the move")
	}
	if got := readFile(t, filepath.Join(dest, "backups", "clavis-data-20261201-090000.json")); got != bk1Before {
		t.Error("backup 1 changed bytes in the move")
	}
	if got := readFile(t, filepath.Join(dest, "backups", "clavis-data-20261202-090000.json")); got != bk2Before {
		t.Error("backup 2 changed bytes in the move")
	}
	/* index.json is the ONE file the migration legitimately edits: the
	   pre-migration backup's index entry is added (step 1, in the legacy
	   location, before any move) and the whole backups folder then rides
	   along. Its old entries must survive verbatim. */
	idx := readFile(t, filepath.Join(dest, "backups", "index.json"))
	if !contains(idx, `"clavis-data-20261201-090000.json": "daily"`) {
		t.Errorf("index.json lost its old entries in the move: %s", idx)
	}

	// The legacy root no longer holds the moved files.
	for _, name := range []string{"clavis-data.json", "deletions.json", "backups"} {
		if _, err := os.Stat(filepath.Join(root, name)); !os.IsNotExist(err) {
			t.Errorf("the legacy root still holds %s", name)
		}
	}

	// The registry: exactly one entry, "Main", lastOpenedAt stamped.
	reg, err := ReadRegistry(root)
	if err != nil || len(reg) != 1 {
		t.Fatalf("registry after migration: %+v %v", reg, err)
	}
	if reg[0].ID != "migrated1" || reg[0].Name != "Main" {
		t.Fatalf("registry entry: %+v", reg[0])
	}
	if reg[0].LastOpenedAt == "" || reg[0].CreatedAt == "" {
		t.Error("the migrated registry entry must carry timestamps")
	}
}

func TestMigrateLegacyTakesPreMigrationBackupFirst(t *testing.T) {
	root := legacyRoot(t)
	orig := NewID
	NewID = fixedID("migrated2")
	defer func() { NewID = orig }()

	if _, err := MigrateLegacy(root, epoch); err != nil {
		t.Fatalf("migrate: %v", err)
	}
	bdir := filepath.Join(VaultDir(root, "migrated2"), "backups")
	// The pre-migration backup rode along with the moved backups folder.
	entries, err := os.ReadDir(bdir)
	if err != nil {
		t.Fatal(err)
	}
	found := ""
	for _, e := range entries {
		if e.Name() == "clavis-data-20261208-102030.json" {
			found = e.Name()
		}
	}
	if found == "" {
		t.Fatalf("no pre-migration backup (2026-12-08 10:20:30) inside %s: %v", bdir, entries)
	}
	if got := readFile(t, filepath.Join(bdir, found)); got != `{"schemaVersion":1,"appVersion":"1.22.0"}` {
		t.Errorf("the pre-migration backup content: %s", got)
	}
	// The index records its kind — "pre-migration", the 30-day window.
	idx := readFile(t, filepath.Join(bdir, "index.json"))
	if !contains(idx, `"pre-migration"`) || !contains(idx, found) {
		t.Errorf("index.json does not record the pre-migration backup: %s", idx)
	}
}

func contains(s, sub string) bool {
	for i := 0; i+len(sub) <= len(s); i++ {
		if s[i:i+len(sub)] == sub {
			return true
		}
	}
	return false
}

func TestMigrateLegacyIdempotentSecondRun(t *testing.T) {
	root := legacyRoot(t)
	orig := NewID
	NewID = fixedID("migrated3")
	defer func() { NewID = orig }()

	if _, err := MigrateLegacy(root, epoch); err != nil {
		t.Fatalf("first migrate: %v", err)
	}
	/* The real idempotence lives in Ensure: a registry present → never
	   migrate. A direct second MigrateLegacy call would move nothing (the
	   legacy files are gone) but would still write a registry — so Ensure's
	   trigger is the gate under test here, exactly as the spec pins it. */
	res, err := Ensure(root, epoch.Add(time.Minute))
	if err != nil {
		t.Fatalf("second ensure: %v", err)
	}
	if res.Migrated {
		t.Error("a second boot must never re-migrate")
	}
	if res.ActiveID != "migrated3" {
		t.Fatalf("second boot active = %q, want migrated3", res.ActiveID)
	}
}

func TestMigrateLegacyRollbackOnFailure(t *testing.T) {
	root := legacyRoot(t)
	dataBefore := readFile(t, filepath.Join(root, "clavis-data.json"))
	tombsBefore := readFile(t, filepath.Join(root, "deletions.json"))

	orig := NewID
	NewID = fixedID("rollback1")
	defer func() { NewID = orig }()

	/* Force a mid-move failure: the vault folder is pre-created as a FILE
	   inside the root... rather, sabotage step 3 by making the registry
	   path a directory (WriteRegistry's rename fails). Everything moved
	   must come back to the root. */
	if err := os.Mkdir(RegistryPath(root), 0o755); err != nil {
		t.Fatal(err)
	}

	_, err := MigrateLegacy(root, epoch)
	if err == nil {
		t.Fatal("the registry write failure must surface")
	}

	// Rollback: the root files are back, byte-identical.
	if got := readFile(t, filepath.Join(root, "clavis-data.json")); got != dataBefore {
		t.Error("rollback did not restore clavis-data.json byte-identically")
	}
	if got := readFile(t, filepath.Join(root, "deletions.json")); got != tombsBefore {
		t.Error("rollback did not restore deletions.json byte-identically")
	}
	if _, err := os.Stat(filepath.Join(root, "backups", "clavis-data-20261201-090000.json")); err != nil {
		t.Error("rollback did not restore the backups folder")
	}
	// The sabotaged registry path is a directory — no vaults.json was
	// written (it could not be); the pre-migration backup exists in the
	// legacy backups folder (the last-resort restore path).
	if _, err := os.Stat(filepath.Join(root, "backups", "clavis-data-20261208-102030.json")); err != nil {
		t.Error("the pre-migration backup is missing from the legacy location")
	}
	// The vault folder was removed (empty rollback target) — no orphan.
	if _, err := os.Stat(VaultDir(root, "rollback1")); !os.IsNotExist(err) {
		t.Error("the failed vault folder was not cleaned up")
	}
}

func TestEnsureLegacyRootMigrates(t *testing.T) {
	root := legacyRoot(t)
	orig := NewID
	NewID = fixedID("migrated4")
	defer func() { NewID = orig }()

	res, err := Ensure(root, epoch)
	if err != nil {
		t.Fatalf("ensure: %v", err)
	}
	if !res.Migrated || res.Dir != VaultDir(root, "migrated4") {
		t.Fatalf("result: %+v", res)
	}
	// The migration notice is shown once (the frontend's toast) — the
	// Migrated flag is the seam the app layer reads.
}
