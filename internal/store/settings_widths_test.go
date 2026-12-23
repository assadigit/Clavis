/**
 * CLAVIS — the U25 (UX Round 3, S3) column-width setting tests: the
 * Manager's remembered sidebar/list widths (DIP), the ManagerBounds
 * precedent's additive per-device shape.
 *
 * The shortcutOpens file's discipline exactly (the
 * settings_shortcut_opens_test.go precedent), in the omitempty stored
 * form: the fields are 0 = the DEFAULT (today's token-math widths,
 * NEVER written — vaults stay byte-identical) and a clamped pixel count
 * persists as the additive key. The PATCH clamps into range on write;
 * <= 0 (the double-click reset's shape) clears to the omitempty default
 * so the keys drop from the vault.
 */
package store

import (
	"encoding/json"
	"strconv"
	"strings"
	"testing"
)

func TestColumnWidthsDefaultZero(t *testing.T) {
	f := newFixture(t)
	// The default is the STORED 0 — which the frontend's normalizer
	// reads as today's token-math widths (224/416, column-sizes.ts).
	if got := f.s.State().Data.Settings.SidebarWidth; got != 0 {
		t.Fatalf("SidebarWidth default = %d, want the zero value", got)
	}
	if got := f.s.State().Data.Settings.ListWidth; got != 0 {
		t.Fatalf("ListWidth default = %d, want the zero value", got)
	}
	// And the defaults never write the keys into the data file.
	if data := readDataFile(t, f.dir); strings.Contains(data, "sidebarWidth") || strings.Contains(data, "listWidth") {
		t.Fatalf("the width defaults must not write the keys into the vault:\n%s", data)
	}
}

func TestColumnWidthsPatchRoundTrip(t *testing.T) {
	f := newFixture(t)
	sw, lw := 224, 416
	if err := f.s.UpdateSettings(SettingsPatch{SidebarWidth: &sw, ListWidth: &lw}); err != nil {
		t.Fatalf("UpdateSettings(224/416): %v", err)
	}
	if got := f.s.State().Data.Settings.SidebarWidth; got != 224 {
		t.Fatalf("SidebarWidth = %d after the patch, want 224", got)
	}
	if got := f.s.State().Data.Settings.ListWidth; got != 416 {
		t.Fatalf("ListWidth = %d after the patch, want 416", got)
	}
	data := readDataFile(t, f.dir)
	if !strings.Contains(data, `"sidebarWidth": 224`) || !strings.Contains(data, `"listWidth": 416`) {
		t.Fatalf("the widths must persist as the additive keys:\n%s", data)
	}
	// The settings patch never touches the schema version (G3).
	if f.s.State().Data.SchemaVersion != CurrentSchemaVersion {
		t.Fatalf("schemaVersion = %d, want %d (never bumped)",
			f.s.State().Data.SchemaVersion, CurrentSchemaVersion)
	}

	// Out-of-range values clamp INTO range on write (a hand-edited or
	// buggy caller can never smuggle a degenerate layout in).
	over := 999
	if err := f.s.UpdateSettings(SettingsPatch{SidebarWidth: &over}); err != nil {
		t.Fatalf("UpdateSettings(999): %v", err)
	}
	if got := f.s.State().Data.Settings.SidebarWidth; got != SidebarWidthMax {
		t.Fatalf("SidebarWidth = %d after the 999 patch, want the %d clamp", got, SidebarWidthMax)
	}
	under := 10
	if err := f.s.UpdateSettings(SettingsPatch{ListWidth: &under}); err != nil {
		t.Fatalf("UpdateSettings(10): %v", err)
	}
	if got := f.s.State().Data.Settings.ListWidth; got != ListWidthMin {
		t.Fatalf("ListWidth = %d after the 10 patch, want the %d clamp", got, ListWidthMin)
	}

	// The reset: <= 0 clears to the omitempty default — the keys drop
	// from the data file (byte-identical to a vault written by an older
	// version; the frontend renders the defaults).
	zero := 0
	if err := f.s.UpdateSettings(SettingsPatch{SidebarWidth: &zero, ListWidth: &zero}); err != nil {
		t.Fatalf("UpdateSettings(0/0): %v", err)
	}
	if got := f.s.State().Data.Settings.SidebarWidth; got != 0 {
		t.Fatalf("SidebarWidth = %d after the reset patch, want 0", got)
	}
	if got := f.s.State().Data.Settings.ListWidth; got != 0 {
		t.Fatalf("ListWidth = %d after the reset patch, want 0", got)
	}
	if data := readDataFile(t, f.dir); strings.Contains(data, "sidebarWidth") || strings.Contains(data, "listWidth") {
		t.Fatalf("the reset must drop both keys (omitempty — byte-identity):\n%s", data)
	}
}

func TestColumnWidthsNormalize(t *testing.T) {
	// Absent (a pre-S3 vault) → the 0 default; old vaults load clean.
	legacy := `{
  "schemaVersion": 1, "appVersion": "1.32.0",
  "encryption": {"enabled": false},
  "settings": {"shortcut": "Ctrl+Shift+Space", "startWithWindows": true,
                "solidMode": false, "glassIntensity": 100, "showLast4": true},
  "categories": [{"id": "c1", "name": "Credentials", "sortOrder": 0}],
  "items": [], "groups": []
}`
	var parsed any
	if err := json.Unmarshal([]byte(legacy), &parsed); err != nil {
		t.Fatalf("legacy fixture JSON: %v", err)
	}
	v, ok := NormalizeVault(parsed, "test", "2026-01-01T00:00:00.000Z", NewUUID)
	if !ok || v.Settings.SidebarWidth != 0 || v.Settings.ListWidth != 0 {
		t.Fatalf("absent widths must normalize to the 0 default (ok=%v, got %d/%d)",
			ok, v.Settings.SidebarWidth, v.Settings.ListWidth)
	}
	// In-range values ride through; out-of-range values clamp on load.
	for _, tc := range []struct{ in, want int }{{224, 224}, {280, 280}, {300, 280}, {100, 140}, {-5, 0}} {
		raw := strings.Replace(legacy, `"showLast4": true`,
			`"showLast4": true, "sidebarWidth": `+strconv.Itoa(tc.in), 1)
		if err := json.Unmarshal([]byte(raw), &parsed); err != nil {
			t.Fatalf("fixture JSON (%d): %v", tc.in, err)
		}
		v, ok = NormalizeVault(parsed, "test", "2026-01-01T00:00:00.000Z", NewUUID)
		if !ok || v.Settings.SidebarWidth != tc.want {
			t.Fatalf("sidebarWidth %d must normalize to %d (ok=%v, got %d)",
				tc.in, tc.want, ok, v.Settings.SidebarWidth)
		}
	}
	for _, tc := range []struct{ in, want int }{{416, 416}, {560, 560}, {700, 560}, {200, 240}, {-1, 0}} {
		raw := strings.Replace(legacy, `"showLast4": true`,
			`"showLast4": true, "listWidth": `+strconv.Itoa(tc.in), 1)
		if err := json.Unmarshal([]byte(raw), &parsed); err != nil {
			t.Fatalf("fixture JSON (%d): %v", tc.in, err)
		}
		v, ok = NormalizeVault(parsed, "test", "2026-01-01T00:00:00.000Z", NewUUID)
		if !ok || v.Settings.ListWidth != tc.want {
			t.Fatalf("listWidth %d must normalize to %d (ok=%v, got %d)",
				tc.in, tc.want, ok, v.Settings.ListWidth)
		}
	}
}
