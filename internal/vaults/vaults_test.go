/**
 * CLAVIS — vault registry tests (the vault round, v1.23.0; the spec's
 * "Testing and gates" list): registry parse/write/defensive parse; the
 * reserved path field round-trips (tolerated, ignored); active resolution
 * by lastOpenedAt; the scan rebuild; rename/remove semantics live in the
 * app-layer tests (M2) where the verbs are.
 */
package vaults

import (
	"os"
	"path/filepath"
	"testing"
	"time"
)

var epoch = time.Date(2026, 12, 8, 10, 20, 30, 0, time.UTC)

func fixedID(s string) func() string { return func() string { return s } }

func TestParseRegistryRoundTrip(t *testing.T) {
	text := []byte(`[
  {"id":"9f2c6ab4e1d34f7c","name":"Main","createdAt":"2026-12-08T10:20:30.000Z","lastOpenedAt":"2026-12-08T11:00:00.000Z"}
]`)
	reg, err := ParseRegistry(text)
	if err != nil {
		t.Fatalf("parse: %v", err)
	}
	if len(reg) != 1 || reg[0].ID != "9f2c6ab4e1d34f7c" || reg[0].Name != "Main" {
		t.Fatalf("wrong entry: %+v", reg)
	}
}

func TestParseRegistryReservedPathTolerated(t *testing.T) {
	/* The reserved `path` field (the any-folder-on-disk v2) is parsed,
	   ignored by every v1 resolver, and preserved on round-trip. */
	reg, err := ParseRegistry([]byte(`[
  {"id":"a","name":"A","createdAt":"2026-12-08T10:20:30.000Z","lastOpenedAt":"2026-12-08T10:20:30.000Z","path":"D:\\MyVaults\\A"}
]`))
	if err != nil {
		t.Fatalf("a reserved path must parse: %v", err)
	}
	if reg[0].Path != `D:\MyVaults\A` {
		t.Fatalf("path not preserved: %q", reg[0].Path)
	}
}

func TestParseRegistryDefensive(t *testing.T) {
	bad := []string{
		`{"id":"a"}`,                                    // not an array
		`[{"id":"","name":"A"}]`,                        // empty id
		`[{"id":"a","name":""}]`,                        // empty name
		`[{"id":"a","name":"A"},{"id":"a","name":"B"}]`, // duplicate id
		`[{"id":"a","name":"A","createdAt":"not-a-date"}]`,
		`[{"id":"a","name":"A","lastOpenedAt":"yesterday"}]`,
		`[{"id":1,"name":"A"}]`, // wrong type
	}
	for _, text := range bad {
		if _, err := ParseRegistry([]byte(text)); err != ErrCorruptRegistry {
			t.Errorf("expected ErrCorruptRegistry for %s, got %v", text, err)
		}
	}
	// An empty array is a valid (empty) registry, not corruption.
	reg, err := ParseRegistry([]byte(`[]`))
	if err != nil || len(reg) != 0 {
		t.Errorf("empty array must parse to an empty registry, got %v %v", reg, err)
	}
}

func TestWriteRegistryAtomic(t *testing.T) {
	root := t.TempDir()
	reg := []Vault{{ID: "v1", Name: "Main", CreatedAt: "2026-12-08T10:20:30.000Z", LastOpenedAt: "2026-12-08T10:20:30.000Z"}}
	if err := WriteRegistry(root, reg); err != nil {
		t.Fatalf("write: %v", err)
	}
	// No tmp file survives the write.
	if _, err := os.Stat(RegistryPath(root) + ".tmp"); !os.IsNotExist(err) {
		t.Error("a tmp registry file survived the atomic write")
	}
	back, err := ReadRegistry(root)
	if err != nil || len(back) != 1 || back[0].ID != "v1" {
		t.Fatalf("round-trip: %+v %v", back, err)
	}
}

func TestActiveResolvesByNewestLastOpenedAt(t *testing.T) {
	reg := []Vault{
		{ID: "old", Name: "Old", LastOpenedAt: "2026-12-08T09:00:00.000Z", CreatedAt: "2026-12-01T09:00:00.000Z"},
		{ID: "newest", Name: "Newest", LastOpenedAt: "2026-12-08T11:00:00.000Z", CreatedAt: "2026-12-01T09:00:00.000Z"},
		{ID: "middle", Name: "Middle", LastOpenedAt: "2026-12-08T10:00:00.000Z", CreatedAt: "2026-12-01T09:00:00.000Z"},
	}
	if got := Active(reg); got != "newest" {
		t.Fatalf("active = %q, want newest", got)
	}
	// Zero lastOpenedAt everywhere: the newest creation wins (a fresh vault
	// becomes active), and an all-zero registry falls back to the first.
	reg = []Vault{
		{ID: "a", Name: "A"},
		{ID: "b", Name: "B", CreatedAt: "2026-12-08T10:00:00.000Z"},
	}
	if got := Active(reg); got != "b" {
		t.Fatalf("tie on lastOpenedAt should pick the newest creation, got %q", got)
	}
	if got := Active(nil); got != "" {
		t.Fatalf("empty registry: active = %q, want \"\"", got)
	}
}

func TestScanRebuild(t *testing.T) {
	root := t.TempDir()
	// Two real vault folders, one junk folder (no data file), one loose file.
	for _, id := range []string{"vault-a", "vault-b"} {
		dir := VaultDir(root, id)
		if err := os.MkdirAll(dir, 0o755); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(filepath.Join(dir, "clavis-data.json"), []byte("{}"), 0o644); err != nil {
			t.Fatal(err)
		}
	}
	if err := os.MkdirAll(VaultDir(root, "junk"), 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(VaultsRoot(root), "notes.txt"), []byte("x"), 0o644); err != nil {
		t.Fatal(err)
	}
	reg, err := ScanRebuild(root, epoch)
	if err != nil {
		t.Fatalf("scan: %v", err)
	}
	if len(reg) != 2 {
		t.Fatalf("scan found %d vaults, want 2: %+v", len(reg), reg)
	}
	for _, v := range reg {
		if v.Name != v.ID {
			t.Errorf("rebuild name should fall back to the id, got %q", v.Name)
		}
	}
}

func TestScanRebuildEmptyRoot(t *testing.T) {
	root := t.TempDir() // no vaults\ at all
	reg, err := ScanRebuild(root, epoch)
	if err != nil || len(reg) != 0 {
		t.Fatalf("empty scan: %+v %v", reg, err)
	}
}

func TestEnsureFreshInstallCreatesVaultFolder(t *testing.T) {
	root := t.TempDir()
	orig := NewID
	NewID = fixedID("freshid")
	defer func() { NewID = orig }()

	res, err := Ensure(root, epoch)
	if err != nil {
		t.Fatalf("ensure: %v", err)
	}
	if !res.Created || res.Migrated {
		t.Fatalf("fresh install: Created=%v Migrated=%v", res.Created, res.Migrated)
	}
	if res.Dir != VaultDir(root, "freshid") {
		t.Fatalf("dir = %q", res.Dir)
	}
	if fi, err := os.Stat(res.Dir); err != nil || !fi.IsDir() {
		t.Fatalf("the fresh vault folder must exist: %v", err)
	}
	// The legacy root layout is NEVER written on a fresh install.
	if legacyDataExists(root) {
		t.Error("a fresh install must not write a root clavis-data.json")
	}
	back, _ := ReadRegistry(root)
	if len(back) != 1 || back[0].Name != DefaultName {
		t.Fatalf("fresh registry: %+v", back)
	}
}

func TestEnsureResolvesRegistryWithoutMigrating(t *testing.T) {
	root := t.TempDir()
	// A pre-existing v1.23.0-style layout: registry + one vault folder.
	vdir := VaultDir(root, "live")
	if err := os.MkdirAll(vdir, 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(vdir, "clavis-data.json"), []byte("{}"), 0o644); err != nil {
		t.Fatal(err)
	}
	if err := WriteRegistry(root, []Vault{
		{ID: "ghost", Name: "Ghost", LastOpenedAt: "2026-12-08T11:00:00.000Z", CreatedAt: "2026-12-08T10:00:00.000Z"},
		{ID: "live", Name: "Live", LastOpenedAt: "2026-12-08T10:00:00.000Z", CreatedAt: "2026-12-08T10:00:00.000Z"},
	}); err != nil {
		t.Fatal(err)
	}
	res, err := Ensure(root, epoch)
	if err != nil {
		t.Fatalf("ensure: %v", err)
	}
	/* The registry's newest-opened entry (ghost) has no folder — the
	   resolver skips it and lands on the newest LIVE entry, never errors. */
	if res.ActiveID != "live" || res.Dir != vdir {
		t.Fatalf("ghost entry: ActiveID=%q Dir=%q", res.ActiveID, res.Dir)
	}
	if res.Migrated || res.Created || res.Rebuilt {
		t.Error("a healthy registry must not trigger any write path")
	}
}

func TestEnsureDamagedRegistryRebuildsByScan(t *testing.T) {
	root := t.TempDir()
	for _, id := range []string{"vault-a", "vault-b"} {
		dir := VaultDir(root, id)
		if err := os.MkdirAll(dir, 0o755); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(filepath.Join(dir, "clavis-data.json"), []byte("{}"), 0o644); err != nil {
			t.Fatal(err)
		}
	}
	if err := os.WriteFile(RegistryPath(root), []byte("{ damaged"), 0o644); err != nil {
		t.Fatal(err)
	}
	res, err := Ensure(root, epoch)
	if err != nil {
		t.Fatalf("ensure: %v", err)
	}
	if !res.Rebuilt {
		t.Fatal("a damaged registry must be reported as rebuilt")
	}
	if len(res.Registry) != 2 {
		t.Fatalf("rebuild found %d vaults, want 2", len(res.Registry))
	}
	// Folders are never deleted because the registry was broken.
	if _, err := os.Stat(VaultDir(root, "vault-a")); err != nil {
		t.Error("rebuild deleted a vault folder")
	}
	// The rebuilt registry is persisted so the next boot is clean.
	back, err := ReadRegistry(root)
	if err != nil || len(back) != 2 {
		t.Fatalf("the rebuilt registry was not written: %v", err)
	}
}
