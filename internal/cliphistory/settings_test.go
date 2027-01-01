/**
 * CLAVIS — the per-PC switch file's tests (docs/specs/clipboard-history.md,
 * D5). Every case runs against a temporary data root.
 */
package cliphistory

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestSettingsMissingFileIsOff(t *testing.T) {
	root := t.TempDir()
	if s := LoadSettings(root); s.Enabled {
		t.Fatal("a missing switch file must read as off (new and upgraded installs)")
	}
}

func TestSettingsRoundTrip(t *testing.T) {
	root := filepath.Join(t.TempDir(), "Clavis") // created by the save
	if err := SaveSettings(root, true); err != nil {
		t.Fatalf("SaveSettings(true): %v", err)
	}
	if s := LoadSettings(root); !s.Enabled {
		t.Fatal("the switch must read back on")
	}
	if err := SaveSettings(root, false); err != nil {
		t.Fatalf("SaveSettings(false): %v", err)
	}
	if s := LoadSettings(root); s.Enabled {
		t.Fatal("the switch must read back off")
	}
}

func TestSettingsFileHoldsOneBooleanOnly(t *testing.T) {
	root := t.TempDir()
	if err := SaveSettings(root, true); err != nil {
		t.Fatal(err)
	}
	text, err := os.ReadFile(SettingsPath(root))
	if err != nil {
		t.Fatal(err)
	}
	if string(text) != "{\n  \"enabled\": true\n}\n" {
		t.Fatalf("the switch file must hold exactly the one boolean, got %q", text)
	}
	entries, _ := os.ReadDir(root)
	if len(entries) != 1 || entries[0].Name() != SettingsFile {
		t.Fatalf("only the switch file may remain (no tmp), got %v", entries)
	}
}

func TestSettingsDamagedFileIsOff(t *testing.T) {
	root := t.TempDir()
	for _, text := range []string{"", "{", "null", "[]", "{\"enabled\":\"yes\"}", "\x00\x01"} {
		if err := os.WriteFile(SettingsPath(root), []byte(text), 0o644); err != nil {
			t.Fatal(err)
		}
		if s := LoadSettings(root); s.Enabled {
			t.Fatalf("a damaged file (%q) must read as off", text)
		}
	}
	// The next change overwrites the damage.
	if err := SaveSettings(root, true); err != nil {
		t.Fatalf("SaveSettings after damage: %v", err)
	}
	if !LoadSettings(root).Enabled {
		t.Fatal("the repaired file must read on")
	}
}

func TestSettingsStayOutOfVaultFolders(t *testing.T) {
	// The switch sits in the data root, never inside a vault's folder —
	// the backup and export paths never see it.
	root := t.TempDir()
	if err := SaveSettings(root, true); err != nil {
		t.Fatal(err)
	}
	path := SettingsPath(root)
	if filepath.Dir(path) != root || strings.Contains(path, "vaults") {
		t.Fatalf("the switch must live directly in the data root, got %s", path)
	}
}
