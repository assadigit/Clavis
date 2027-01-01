/**
 * CLAVIS — the clipboard history's per-PC on/off switch
 * (docs/specs/clipboard-history.md, D5).
 *
 * The switch lives in its own small file in the data root
 * (%APPDATA%\Clavis\clipboard-history.json), NOT in a vault's settings:
 * vault settings travel with backups and differ per vault, and importing
 * a backup or switching vault must never turn recording on. The file is
 * device-local — never exported, never backed up, never synced — and
 * holds one boolean and nothing else.
 *
 * Off by default: a missing file (a new or upgraded install) or a damaged
 * file reads as OFF — the safe direction — and the next change overwrites
 * it. Writes are atomic (tmp + rename, the vault registry's discipline):
 * a half-written file must never exist.
 */
package cliphistory

import (
	"encoding/json"
	"os"
	"path/filepath"
)

// SettingsFile is the switch's name in the data root.
const SettingsFile = "clipboard-history.json"

// Settings is the whole content of the file.
type Settings struct {
	Enabled bool `json:"enabled"`
}

// SettingsPath is the switch file's path inside the data root.
func SettingsPath(root string) string { return filepath.Join(root, SettingsFile) }

// LoadSettings reads the switch. A missing or damaged file is OFF; the
// boot never fails on it.
func LoadSettings(root string) Settings {
	text, err := os.ReadFile(SettingsPath(root))
	if err != nil {
		return Settings{}
	}
	var s Settings
	if json.Unmarshal(text, &s) != nil {
		return Settings{}
	}
	return s
}

// SaveSettings writes the switch atomically, creating the root folder if
// it does not exist yet.
func SaveSettings(root string, enabled bool) error {
	if err := os.MkdirAll(root, 0o755); err != nil {
		return err
	}
	text, err := json.MarshalIndent(Settings{Enabled: enabled}, "", "  ")
	if err != nil {
		return err
	}
	path := SettingsPath(root)
	tmp := path + ".tmp"
	if err := os.WriteFile(tmp, append(text, '\n'), 0o644); err != nil {
		return err
	}
	return os.Rename(tmp, path)
}
