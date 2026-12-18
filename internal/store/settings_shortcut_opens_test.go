/**
 * CLAVIS — the U20 (UX Round 2, S3) shortcut-opens setting tests: what
 * the global shortcut summons — "popup" (the DEFAULT, today's mini
 * palette) or "manager" (the full Manager window).
 *
 * The searchRedact file's discipline exactly (the settings_redact_test.go
 * precedent), in the visibility pair's STORED FORM: the field is "" =
 * the popup default (the zero value, NEVER written — vaults stay
 * byte-identical) and "manager" is the one additive value that persists.
 * The PATCH speaks the API spelling ("popup" | "manager"): popup maps to
 * the "" default (the key drops from the vault), manager persists, and
 * anything else is ignored.
 */
package store

import (
	"encoding/json"
	"strings"
	"testing"
)

func TestShortcutOpensDefaultPopup(t *testing.T) {
	f := newFixture(t)
	// The default is the STORED "" (the zero value) — which READS as the
	// popup: anything but "manager" is the popup at the consumer.
	if got := f.s.State().Data.Settings.ShortcutOpens; got != "" {
		t.Fatalf("ShortcutOpens default = %q, want the zero value \"\" (popup)", got)
	}
	// And the default never writes the key into the data file.
	if data := readDataFile(t, f.dir); strings.Contains(data, "shortcutOpens") {
		t.Fatalf("the popup default must not write shortcutOpens into the vault:\n%s", data)
	}
}

func TestShortcutOpensPatchRoundTrip(t *testing.T) {
	f := newFixture(t)
	// manager — the ShowLast4 pointer shape exactly.
	if err := f.s.UpdateSettings(SettingsPatch{ShortcutOpens: strp(ShortcutOpensManager)}); err != nil {
		t.Fatalf("UpdateSettings(manager): %v", err)
	}
	if got := f.s.State().Data.Settings.ShortcutOpens; got != ShortcutOpensManager {
		t.Fatalf("ShortcutOpens = %q after the manager patch", got)
	}
	data := readDataFile(t, f.dir)
	if !strings.Contains(data, `"shortcutOpens": "manager"`) {
		t.Fatalf("the manager choice must persist as the additive key:\n%s", data)
	}
	// The settings patch never touches the schema version (G3).
	if f.s.State().Data.SchemaVersion != CurrentSchemaVersion {
		t.Fatalf("schemaVersion = %d, want %d (never bumped)",
			f.s.State().Data.SchemaVersion, CurrentSchemaVersion)
	}

	// popup again: the API spelling maps to the "" default + omitempty →
	// the key disappears from the data file (byte-identical to a vault
	// written by an older version).
	if err := f.s.UpdateSettings(SettingsPatch{ShortcutOpens: strp(ShortcutOpensPopup)}); err != nil {
		t.Fatalf("UpdateSettings(popup): %v", err)
	}
	if got := f.s.State().Data.Settings.ShortcutOpens; got != "" {
		t.Fatalf("ShortcutOpens = %q after the popup patch, want \"\"", got)
	}
	if data := readDataFile(t, f.dir); strings.Contains(data, "shortcutOpens") {
		t.Fatalf("the popup choice must drop the key (omitempty — byte-identity):\n%s", data)
	}
}

func TestShortcutOpensPatchIgnoresUnspelledValues(t *testing.T) {
	f := newFixture(t)
	// A non-spelled value never lands — the setting keeps its current
	// choice (the patch's own normalize; the UI only sends the two).
	if err := f.s.UpdateSettings(SettingsPatch{ShortcutOpens: strp("side-panel")}); err != nil {
		t.Fatalf("UpdateSettings(garbage): %v", err)
	}
	if got := f.s.State().Data.Settings.ShortcutOpens; got != "" {
		t.Fatalf("garbage patch must leave the default untouched, got %q", got)
	}
	if err := f.s.UpdateSettings(SettingsPatch{ShortcutOpens: strp(ShortcutOpensManager)}); err != nil {
		t.Fatalf("UpdateSettings(manager): %v", err)
	}
	if err := f.s.UpdateSettings(SettingsPatch{ShortcutOpens: strp("maybe")}); err != nil {
		t.Fatalf("UpdateSettings(garbage 2): %v", err)
	}
	if got := f.s.State().Data.Settings.ShortcutOpens; got != ShortcutOpensManager {
		t.Fatalf("garbage patch must leave the manager choice untouched, got %q", got)
	}
}

func TestShortcutOpensNormalize(t *testing.T) {
	// Absent (a pre-S3 vault) → the popup default.
	legacy := `{
  "schemaVersion": 1, "appVersion": "1.31.0",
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
	if v.Settings.ShortcutOpens != "" {
		t.Fatalf("absent shortcutOpens must normalize to the \"\" popup default, got %q", v.Settings.ShortcutOpens)
	}
	// The "popup" API spelling also normalizes to the stored "" default.
	pop := strings.Replace(legacy, `"showLast4": true`, `"showLast4": true, "shortcutOpens": "popup"`, 1)
	if err := json.Unmarshal([]byte(pop), &parsed); err != nil {
		t.Fatalf("pop fixture JSON: %v", err)
	}
	v, ok = NormalizeVault(parsed, "test", "2026-01-01T00:00:00.000Z", NewUUID)
	if !ok || v.Settings.ShortcutOpens != "" {
		t.Fatalf("the popup spelling must normalize to the stored \"\" default (ok=%v, got %q)", ok, v.Settings.ShortcutOpens)
	}
	// "manager" round-trips through normalize (lenient load keeps the choice).
	on := strings.Replace(legacy, `"showLast4": true`, `"showLast4": true, "shortcutOpens": "manager"`, 1)
	if err := json.Unmarshal([]byte(on), &parsed); err != nil {
		t.Fatalf("on fixture JSON: %v", err)
	}
	v, ok = NormalizeVault(parsed, "test", "2026-01-01T00:00:00.000Z", NewUUID)
	if !ok || v.Settings.ShortcutOpens != ShortcutOpensManager {
		t.Fatalf("shortcutOpens manager must normalize through (ok=%v, got %q)", ok, v.Settings.ShortcutOpens)
	}
	// A hand-edited garbage value coerces to the popup default.
	bad := strings.Replace(legacy, `"showLast4": true`, `"showLast4": true, "shortcutOpens": "everything"`, 1)
	if err := json.Unmarshal([]byte(bad), &parsed); err != nil {
		t.Fatalf("bad fixture JSON: %v", err)
	}
	v, ok = NormalizeVault(parsed, "test", "2026-01-01T00:00:00.000Z", NewUUID)
	if !ok || v.Settings.ShortcutOpens != "" {
		t.Fatalf("garbage shortcutOpens must normalize to the \"\" popup default (ok=%v, got %q)", ok, v.Settings.ShortcutOpens)
	}
}
