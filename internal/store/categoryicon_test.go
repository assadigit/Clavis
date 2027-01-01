/**
 * CLAVIS — the FOLDER's icon pair through the STORE (UX Round 17 D5 —
 * "folders carry icons like every other kind"; the mobile's §194 ask 4
 * twin, so one vault means the same thing on both apps).
 *
 * Icon / IconName on Category follow Item's §88 + U21 semantics exactly:
 * create stores them VERBATIM (never trimmed, "" stays absent via
 * omitempty), the set verb writes the whole pair ("" clears), an old
 * vault without the keys re-saves byte-identical, and the pair survives
 * a save/load round-trip in the mobile's field order (after pinned).
 * Failure messages carry ids only — never values.
 */
package store

import (
	"encoding/json"
	"strings"
	"testing"
)

// categoryOf reads one category out of the store's state (test helper).
func categoryOf(t *testing.T, s *Store, id string) Category {
	t.Helper()
	for _, c := range s.State().Data.Categories {
		if c.ID == id {
			return c
		}
	}
	t.Fatalf("category %s vanished", id)
	return Category{}
}

// TestCreateCategoryWithIconVerbatim: the create carries the pair exactly
// as given — surrounding spaces ride too (the Icon rule: never trimmed).
func TestCreateCategoryWithIconVerbatim(t *testing.T) {
	f := newFixture(t)
	defer f.s.Close()
	cat, err := f.s.CreateCategoryWithIcon("Banks", nil, " 🏦 ", "iran:bank-melli")
	if err != nil {
		t.Fatalf("CreateCategoryWithIcon: %v", err)
	}
	got := categoryOf(t, f.s, cat.ID)
	if got.Icon != " 🏦 " {
		t.Fatalf("category icon must stay verbatim: got %q", got.Icon)
	}
	if got.IconName != "iran:bank-melli" {
		t.Fatalf("category iconName must stay verbatim: got %q", got.IconName)
	}
}

// TestCreateCategoryWithoutIconStaysAbsent: the legacy two-arg create (and
// the with-icon create given "") leaves BOTH keys out of the vault's JSON —
// every pre-round folder is byte-identical after a re-save.
func TestCreateCategoryWithoutIconStaysAbsent(t *testing.T) {
	f := newFixture(t)
	defer f.s.Close()
	if _, err := f.s.CreateCategory("Plain", nil); err != nil {
		t.Fatalf("CreateCategory: %v", err)
	}
	if _, err := f.s.CreateCategoryWithIcon("Also plain", nil, "", ""); err != nil {
		t.Fatalf("CreateCategoryWithIcon: %v", err)
	}
	b, err := f.s.ReadVaultBytes()
	if err != nil {
		t.Fatalf("ReadVaultBytes: %v", err)
	}
	if strings.Contains(string(b), `"icon"`) || strings.Contains(string(b), `"iconName"`) {
		t.Fatalf("icon keys must stay absent when no pick is set")
	}
}

// TestSetCategoryIconSetsAndClears: the verb writes the whole pair; a
// second call with "" clears both (the keys vanish again); an unknown id
// is a not-found.
func TestSetCategoryIconSetsAndClears(t *testing.T) {
	f := newFixture(t)
	defer f.s.Close()
	cat, err := f.s.CreateCategory("Work", nil)
	if err != nil {
		t.Fatalf("CreateCategory: %v", err)
	}
	if err := f.s.SetCategoryIcon(cat.ID, "", "brand:github"); err != nil {
		t.Fatalf("SetCategoryIcon: %v", err)
	}
	if got := categoryOf(t, f.s, cat.ID); got.Icon != "" || got.IconName != "brand:github" {
		t.Fatalf("SetCategoryIcon must write the pair verbatim: got %q / %q", got.Icon, got.IconName)
	}
	if err := f.s.SetCategoryIcon(cat.ID, "📁", ""); err != nil {
		t.Fatalf("SetCategoryIcon (emoji pick clears the name): %v", err)
	}
	if got := categoryOf(t, f.s, cat.ID); got.Icon != "📁" || got.IconName != "" {
		t.Fatalf("the pair is exclusive — an emoji pick clears the name: got %q / %q", got.Icon, got.IconName)
	}
	if err := f.s.SetCategoryIcon(cat.ID, "", ""); err != nil {
		t.Fatalf("SetCategoryIcon (clear): %v", err)
	}
	b, err := f.s.ReadVaultBytes()
	if err != nil {
		t.Fatalf("ReadVaultBytes: %v", err)
	}
	if strings.Contains(string(b), `"icon"`) {
		t.Fatalf("a cleared pair must vanish from the JSON (omitempty)")
	}
	if err := f.s.SetCategoryIcon("no-such-id", "x", "y"); err == nil {
		t.Fatalf("an unknown category id must be refused")
	}
}

// TestCategoryIconSaveLoadRoundTrip: a vault carrying a picked Iran mark on
// a folder loads back with the pair intact — and in the mobile's field
// order (after pinned), so a phone-written vault re-saved here stays
// byte-identical.
func TestCategoryIconSaveLoadRoundTrip(t *testing.T) {
	dir := t.TempDir()
	s, err := New(dir, "1.0.0")
	if err != nil {
		t.Fatalf("New: %v", err)
	}
	cat, err := s.CreateCategoryWithIcon("بانک‌ها", nil, "", "iran:bank-melli")
	if err != nil {
		t.Fatalf("CreateCategoryWithIcon: %v", err)
	}
	if err := s.SetCategoryPinned(cat.ID, true); err != nil {
		t.Fatalf("SetCategoryPinned: %v", err)
	}
	s.Close()

	s2, err := New(dir, "1.0.0")
	if err != nil {
		t.Fatalf("re-New: %v", err)
	}
	defer s2.Close()
	got := categoryOf(t, s2, cat.ID)
	if got.Icon != "" || got.IconName != "iran:bank-melli" || !got.Pinned {
		t.Fatalf("folder icon lost across save/load: got %q / %q / pinned %v", got.Icon, got.IconName, got.Pinned)
	}
	/* The wire order mirrors the mobile's model: …, pinned, icon, iconName. */
	raw, err := json.Marshal(got)
	if err != nil {
		t.Fatalf("Marshal: %v", err)
	}
	iPinned := strings.Index(string(raw), `"pinned":true`)
	iName := strings.Index(string(raw), `"iconName":"iran:bank-melli"`)
	if iPinned < 0 || iName < 0 || iPinned > iName {
		t.Fatalf("field order must be pinned then iconName (the mobile's model): %s", raw)
	}
}

// TestNormalizeVaultThreadsCategoryIcon: the lenient loader reads the pair
// from a raw vault (and leaves it "" when the keys are absent — the
// pre-round vault case).
func TestNormalizeVaultThreadsCategoryIcon(t *testing.T) {
	/* The realistic path: a phone-written vault's bytes → the lenient loader. */
	var parsed any
	err := json.Unmarshal([]byte(`{
		"schemaVersion": 1,
		"categories": [
			{"id": "c1", "name": "Picked", "sortOrder": 0, "icon": "🏦", "iconName": "iran:bank-melli"},
			{"id": "c2", "name": "Old", "sortOrder": 1}
		],
		"items": [],
		"groups": []
	}`), &parsed)
	if err != nil {
		t.Fatalf("Unmarshal: %v", err)
	}
	v, ok := NormalizeVault(parsed, "1.0.0", "2027-01-01T00:00:00Z", NewUUID)
	if !ok {
		t.Fatalf("NormalizeVault refused a valid vault")
	}
	if len(v.Categories) != 2 {
		t.Fatalf("want 2 categories, got %d", len(v.Categories))
	}
	if v.Categories[0].Icon != "🏦" || v.Categories[0].IconName != "iran:bank-melli" {
		t.Fatalf("the picked pair must ride the loader: got %q / %q", v.Categories[0].Icon, v.Categories[0].IconName)
	}
	if v.Categories[1].Icon != "" || v.Categories[1].IconName != "" {
		t.Fatalf("a pre-round folder must load with no pair: got %q / %q", v.Categories[1].Icon, v.Categories[1].IconName)
	}
}
