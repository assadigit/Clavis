/**
 * CLAVIS — the §71 W2 search-scope setting tests (v1.26.0): the
 * "Redact content from search" toggle — DEFAULT OFF (nothing redacted =
 * the full-content search), ON = today's §59 metadata-only index.
 *
 * The showLast4 shape exactly (a bool in the settings block, patched
 * through SettingsPatch), plus the new-field discipline: omitempty keeps
 * vaults written by older versions byte-identical, so a searchRedact that
 * is false (the default) NEVER appears in the saved data file — G3's
 * "vault line shape unchanged" proof — and a true choice persists as the
 * one additive key (lenient loading: older builds simply ignore it).
 */
package store

import (
	"encoding/json"
	"strings"
	"testing"
)

func TestSearchRedactDefaultOff(t *testing.T) {
	f := newFixture(t)
	// The default is OFF — the full-content search is the owner-chosen default.
	if f.s.State().Data.Settings.SearchRedact {
		t.Fatalf("SearchRedact default = true, want false (DEFAULT OFF)")
	}
	// And the default never writes the key into the data file.
	if data := readDataFile(t, f.dir); strings.Contains(data, "searchRedact") {
		t.Fatalf("the OFF default must not write searchRedact into the vault:\n%s", data)
	}
}

func TestSearchRedactPatchRoundTrip(t *testing.T) {
	f := newFixture(t)
	// ON — the ShowLast4 pointer shape exactly.
	if err := f.s.UpdateSettings(SettingsPatch{SearchRedact: boolp(true)}); err != nil {
		t.Fatalf("UpdateSettings(on): %v", err)
	}
	if !f.s.State().Data.Settings.SearchRedact {
		t.Fatalf("SearchRedact = false after ON patch")
	}
	data := readDataFile(t, f.dir)
	if !strings.Contains(data, `"searchRedact": true`) {
		t.Fatalf("the ON choice must persist as the additive key:\n%s", data)
	}
	// The settings patch never touches the schema version (G3).
	if f.s.State().Data.SchemaVersion != CurrentSchemaVersion {
		t.Fatalf("schemaVersion = %d, want %d (never bumped)",
			f.s.State().Data.SchemaVersion, CurrentSchemaVersion)
	}

	// OFF again: false + omitempty → the key disappears from the data file
	// (byte-identical to a vault written by an older version — G3).
	if err := f.s.UpdateSettings(SettingsPatch{SearchRedact: boolp(false)}); err != nil {
		t.Fatalf("UpdateSettings(off): %v", err)
	}
	if f.s.State().Data.Settings.SearchRedact {
		t.Fatalf("SearchRedact = true after OFF patch")
	}
	if data := readDataFile(t, f.dir); strings.Contains(data, "searchRedact") {
		t.Fatalf("the OFF choice must drop the key (omitempty — byte-identity):\n%s", data)
	}
}

func TestSearchRedactShowLast4Untouched(t *testing.T) {
	f := newFixture(t)
	// The neighbor stays as it was: patching the new toggle never moves
	// showLast4 (the patch is partial — nil = leave unchanged).
	if err := f.s.UpdateSettings(SettingsPatch{SearchRedact: boolp(true)}); err != nil {
		t.Fatalf("UpdateSettings: %v", err)
	}
	if !f.s.State().Data.Settings.ShowLast4 {
		t.Fatalf("ShowLast4 default = false, want true (untouched by the new patch)")
	}
}

func TestSearchRedactNormalize(t *testing.T) {
	// Absent (a pre-v1.26.0 vault) → false, the default OFF.
	legacy := `{
  "schemaVersion": 1, "appVersion": "1.25.0",
  "encryption": {"enabled": false},
  "settings": {"shortcut": "Ctrl+Shift+Space", "startWithWindows": true,
		"solidMode": false, "glassIntensity": 100, "showLast4": true},
  "categories": [{"id": "c1", "name": "Credentials", "sortOrder": 0}],
  "items": [], "groups": []
}`
	raw := json.RawMessage(legacy)
	var parsed any
	if err := json.Unmarshal(raw, &parsed); err != nil {
		t.Fatalf("legacy fixture JSON: %v", err)
	}
	v, ok := NormalizeVault(parsed, "test", "2026-01-01T00:00:00.000Z", NewUUID)
	if !ok {
		t.Fatalf("legacy vault failed to normalize")
	}
	if v.Settings.SearchRedact {
		t.Fatalf("absent searchRedact must normalize to false (the default OFF)")
	}
	// true round-trips through normalize (lenient load keeps the choice).
	on := strings.Replace(legacy, `"showLast4": true`, `"showLast4": true, "searchRedact": true`, 1)
	if err := json.Unmarshal([]byte(on), &parsed); err != nil {
		t.Fatalf("on fixture JSON: %v", err)
	}
	v, ok = NormalizeVault(parsed, "test", "2026-01-01T00:00:00.000Z", NewUUID)
	if !ok || !v.Settings.SearchRedact {
		t.Fatalf("searchRedact: true must normalize to true (ok=%v)", ok)
	}
	// A hand-edited garbage value coerces to the default OFF.
	bad := strings.Replace(legacy, `"showLast4": true`, `"showLast4": true, "searchRedact": "maybe"`, 1)
	if err := json.Unmarshal([]byte(bad), &parsed); err != nil {
		t.Fatalf("bad fixture JSON: %v", err)
	}
	v, ok = NormalizeVault(parsed, "test", "2026-01-01T00:00:00.000Z", NewUUID)
	if !ok || v.Settings.SearchRedact {
		t.Fatalf("garbage searchRedact must normalize to false (ok=%v)", ok)
	}
}
