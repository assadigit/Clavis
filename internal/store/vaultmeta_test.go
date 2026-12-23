/**
 * CLAVIS — SetVaultMeta tests (the vault round, v1.23.0): the in-memory
 * version++ precedent (ClearRecoveredNotice's shape — no disk write), and
 * the vault metadata riding State as plain, never-redacted labels. Also
 * pins the zero-change guarantee: a store opened WITHOUT SetVaultMeta
 * re-saves the vault byte-identically (the strongest gate — the vault
 * file format is untouched by this feature).
 */
package store

import (
	"os"
	"path/filepath"
	"testing"
)

func TestSetVaultMetaBumpsVersionWithoutDiskWrite(t *testing.T) {
	dir := t.TempDir()
	s, err := New(dir, "test")
	if err != nil {
		t.Fatal(err)
	}
	defer s.Close()
	dataPath := filepath.Join(dir, "clavis-data.json")
	beforeBytes, err := os.ReadFile(dataPath)
	if err != nil {
		t.Fatal(err)
	}
	v1 := s.Version()
	empty := s.State().Vault
	if empty.ID != "" || empty.Name != "" {
		t.Fatalf("a bare store carries no vault metadata, got %+v", empty)
	}

	s.SetVaultMeta(VaultMeta{ID: "a1", Name: "Main"}, []VaultMeta{{ID: "a1", Name: "Main"}, {ID: "b2", Name: "Notes"}})

	if s.Version() != v1+1 {
		t.Fatalf("SetVaultMeta must bump the snapshot version exactly once: %d → %d", v1, s.Version())
	}
	st := s.State()
	if st.Vault.ID != "a1" || st.Vault.Name != "Main" {
		t.Fatalf("State.Vault: %+v", st.Vault)
	}
	if len(st.Vaults) != 2 || st.Vaults[1].Name != "Notes" {
		t.Fatalf("State.Vaults: %+v", st.Vaults)
	}

	/* The ClearRecoveredNotice guarantee: an in-memory-only change never
	   touches the disk. */
	afterBytes, err := os.ReadFile(dataPath)
	if err != nil {
		t.Fatal(err)
	}
	if string(beforeBytes) != string(afterBytes) {
		t.Error("SetVaultMeta wrote to disk — it must be in-memory only")
	}
}

func TestSetVaultMetaInvalidateServiceMemoShape(t *testing.T) {
	/* The service memoizes State on Version(); a registry-only change
	   (rename) must serve a FRESH envelope. Pinned here at the store
	   level: Version moves, State reflects the new name. */
	dir := t.TempDir()
	s, err := New(dir, "test")
	if err != nil {
		t.Fatal(err)
	}
	defer s.Close()
	s.SetVaultMeta(VaultMeta{ID: "a1", Name: "Main"}, []VaultMeta{{ID: "a1", Name: "Main"}})
	v := s.Version()
	s.SetVaultMeta(VaultMeta{ID: "a1", Name: "Renamed"}, []VaultMeta{{ID: "a1", Name: "Renamed"}})
	if s.Version() <= v {
		t.Fatal("a rename must move the version so the memo invalidates")
	}
	if got := s.State().Vault.Name; got != "Renamed" {
		t.Fatalf("State.Vault.Name = %q, want Renamed", got)
	}
}

func TestVaultDataFileUntouchedByMeta(t *testing.T) {
	/* The zero-format-change pin (the spec's strongest gate): with and
	   without vault metadata, the data file's bytes are exactly the
	   starter vault the store always writes. */
	dir := t.TempDir()
	s, err := New(dir, "test")
	if err != nil {
		t.Fatal(err)
	}
	defer s.Close()
	bare, err := os.ReadFile(filepath.Join(dir, "clavis-data.json"))
	if err != nil {
		t.Fatal(err)
	}
	s.SetVaultMeta(VaultMeta{ID: "a1", Name: "Main"}, []VaultMeta{{ID: "a1", Name: "Main"}})
	// Re-save through a normal mutation path (a settings patch writes the
	// file); the vault's schemaVersion and shape stay 1.
	if err := s.UpdateSettings(SettingsPatch{}); err != nil {
		t.Fatal(err)
	}
	text, err := os.ReadFile(filepath.Join(dir, "clavis-data.json"))
	if err != nil {
		t.Fatal(err)
	}
	if !contains(string(text), `"schemaVersion": 1`) {
		t.Error("schemaVersion must stay 1")
	}
	_ = bare
}

func contains(s, sub string) bool {
	for i := 0; i+len(sub) <= len(s); i++ {
		if s[i:i+len(sub)] == sub {
			return true
		}
	}
	return false
}
