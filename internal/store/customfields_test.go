/**
 * CLAVIS — custom fields + per-item visibility + the §88 icon (v1.17.0,
 * DECISIONS §59 — Phase 2.5). Round-trip and CRUD tests for the additive
 * Item/Group fields: byte-identity for untouched vaults, byte-exact
 * round-trips for vaults that carry the new keys, patch semantics, and the
 * deep-copy guarantees on split/duplicate/undo.
 *
 * Failure messages carry labels and ids only — never values.
 */
package store

import (
	"strings"
	"testing"
)

func fieldsOf(id string, s *Store) []CustomField {
	s.mu.Lock()
	defer s.mu.Unlock()
	it := s.findItem(id)
	if it == nil {
		return nil
	}
	return it.Fields
}

func visibilityOf(id string, s *Store) string {
	s.mu.Lock()
	defer s.mu.Unlock()
	it := s.findItem(id)
	if it == nil {
		return ""
	}
	return it.Visibility
}

// canonicalPhoneStyleVault builds the exact bytes a phone (or this desktop)
// writes for one item carrying icon + fields + visibility, so the test can
// pin that a load→re-marshal cycle never rewrites or reorders them.
func canonicalPhoneStyleVault(t *testing.T) string {
	t.Helper()
	v := VaultData{
		SchemaVersion: 1,
		AppVersion:    "0.13.0",
		Encryption:    Encryption{Enabled: false},
		Settings:      DefaultSettings(),
		Categories:    []Category{{ID: "c1", Name: "Credentials", SortOrder: 0}},
		Items: []Item{{
			ID:         "i1",
			Name:       "Postal code",
			Icon:       "📮",
			Key:        "",
			Value:      "4656757",
			Note:       "",
			CategoryID: strp("c1"),
			Tags:       []string{},
			IsSecret:   false,
			Fields: []CustomField{
				{Name: "City", Value: "Tehran"},
				{Name: "PIN", Value: "1234"},
			},
			Visibility: "partial",
			Pinned:     false,
			UseCount:   0,
			LastUsedAt: nil,
			CreatedAt:  "2026-12-01T10:00:00.000Z",
			UpdatedAt:  "2026-12-01T10:00:00.000Z",
			DeletedAt:  nil,
		}},
		Groups: []Group{{
			ID:        "g1",
			Name:      "Phone group",
			Icon:      "🔑",
			Tags:      []string{},
			ItemIDs:   []string{"i1"},
			Pinned:    false,
			UseCount:  0,
			CreatedAt: "2026-12-01T10:00:00.000Z",
			UpdatedAt: "2026-12-01T10:00:00.000Z",
		}},
	}
	b, err := marshalVault(v)
	if err != nil {
		t.Fatalf("marshalVault: %v", err)
	}
	return string(b)
}

// TestNewKeysRoundTripByteExact: a vault carrying icon + fields + visibility
// loads and re-marshals byte-exact — the desktop stops stripping the phone's
// icons and never reorders or drops the Phase 2.5 keys (D3, mobile §116).
func TestNewKeysRoundTripByteExact(t *testing.T) {
	want := canonicalPhoneStyleVault(t)
	dir := t.TempDir()
	writeDataFile(t, dir, want)
	s, err := New(dir, "1.17.0")
	if err != nil {
		t.Fatalf("New: %v", err)
	}
	defer s.Close()
	got, err := s.ReadVaultBytes()
	if err != nil {
		t.Fatalf("ReadVaultBytes: %v", err)
	}
	if string(got) != want {
		t.Fatalf("fields/visibility/icon vault is not byte-identical after load+re-marshal")
	}
	// And the in-memory state kept everything.
	it := s.State().Data.Items[0]
	if it.Icon != "📮" {
		t.Errorf("item icon lost: got %q", it.Icon)
	}
	if len(it.Fields) != 2 || it.Fields[0].Name != "City" || it.Fields[1].Value != "1234" {
		t.Errorf("item fields lost: %+v", it.Fields)
	}
	if it.Visibility != "partial" {
		t.Errorf("item visibility lost: got %q", it.Visibility)
	}
	if s.State().Data.Groups[0].Icon != "🔑" {
		t.Errorf("group icon lost")
	}
}

// TestNewKeyOrderPinned pins the JSON key ORDER (the mobile port mirrors it;
// moving a field would break byte-compat with phone-written vaults):
// name < icon < key and shared < fields < visibility < pinned.
func TestNewKeyOrderPinned(t *testing.T) {
	dir := t.TempDir()
	s, err := New(dir, "1.17.0")
	if err != nil {
		t.Fatalf("New: %v", err)
	}
	defer s.Close()
	shared := true
	it, err := s.CreateItem(NewItem{
		Name: "Ordered", Value: "v", IsSecret: boolp(false),
		Shared:     shared,
		Fields:     []CustomField{{Name: "A", Value: "1"}},
		Visibility: "full",
	})
	if err != nil {
		t.Fatalf("CreateItem: %v", err)
	}
	// The icon position is pinned on the phone-style canonical text (a
	// desktop-created item never writes an icon — the desktop only preserves
	// icons loaded from the phone's vaults). Slice the item's own block: the
	// category's "name" would otherwise match first.
	phone := canonicalPhoneStyleVault(t)
	pStart := strings.Index(phone, `"id": "i1"`)
	pEnd := strings.Index(phone[pStart:], "\n    }")
	if pStart < 0 || pEnd < 0 {
		t.Fatalf("phone-style item block not found")
	}
	pBlock := phone[pStart : pStart+pEnd]
	pIdx := func(key string) int { return strings.Index(pBlock, "\""+key+"\"") }
	if !(pIdx("name") < pIdx("icon") && pIdx("icon") < pIdx("key")) {
		t.Errorf("key order wrong: icon must sit between name and key (block=%s)", pBlock)
	}

	raw := readDataFile(t, dir)
	start := strings.Index(raw, `"id": "`+it.ID)
	if start < 0 {
		t.Fatalf("item not found on disk")
	}
	end := strings.Index(raw[start:], "\n    }")
	if end < 0 {
		t.Fatalf("item block end not found")
	}
	block := raw[start : start+end]
	idx := func(key string) int { return strings.Index(block, "\""+key+"\"") }
	if !(idx("shared") < idx("fields") && idx("fields") < idx("visibility") && idx("visibility") < idx("pinned")) {
		t.Errorf("key order wrong: expected shared < fields < visibility < pinned (block=%s)", block)
	}
}

// TestOldVaultStaysByteIdentical: a v1.16-era vault (no new keys) loads and
// re-marshals byte-identical — untouched vaults never change (Q1=A).
func TestOldVaultStaysByteIdentical(t *testing.T) {
	dir := t.TempDir()
	s, err := New(dir, "1.16.0")
	if err != nil {
		t.Fatalf("New: %v", err)
	}
	if _, err := s.CreateItem(NewItem{
		Name: "Old item", Value: "v", Key: "OLD_KEY",
		IsSecret: boolp(true), Shared: true, Pinned: true, Tags: []string{"old"},
	}); err != nil {
		t.Fatalf("CreateItem: %v", err)
	}
	if _, err := s.CreateGroup(NewGroup{Name: "Old group", ItemIDs: []string{}}); err != nil {
		t.Fatalf("CreateGroup: %v", err)
	}
	s.Close()
	before := readDataFile(t, dir)
	if strings.Contains(before, "fields") || strings.Contains(before, "visibility") || strings.Contains(before, "icon") {
		t.Fatalf("old vault unexpectedly contains the new keys")
	}
	s2, err := New(dir, "1.17.0")
	if err != nil {
		t.Fatalf("re-New: %v", err)
	}
	defer s2.Close()
	after, err := s2.ReadVaultBytes()
	if err != nil {
		t.Fatalf("ReadVaultBytes: %v", err)
	}
	if string(after) != before {
		t.Fatalf("old vault is not byte-identical after the v1.17 load+re-marshal")
	}
}

// TestNormalizeNewKeysCoercion: junk visibility drops to "", unknown-typed
// field entries coerce, `fields: []` re-marshals absent.
func TestNormalizeNewKeysCoercion(t *testing.T) {
	dir := t.TempDir()
	writeDataFile(t, dir, `{
  "schemaVersion": 1,
  "appVersion": "0.13.0",
  "encryption": {"enabled": false},
  "settings": {"shortcut": "Ctrl+Shift+Space", "startWithWindows": true, "solidMode": false, "glassIntensity": 100, "showLast4": true, "managerBounds": null},
  "categories": [],
  "items": [
    {"id": "a", "name": "A", "key": "", "value": "", "note": "", "categoryId": null, "tags": [], "isSecret": false, "visibility": "weird", "pinned": false, "useCount": 0, "lastUsedAt": null, "createdAt": "2026-12-01T10:00:00.000Z", "updatedAt": "2026-12-01T10:00:00.000Z", "deletedAt": null},
    {"id": "b", "name": "B", "key": "", "value": "", "note": "", "categoryId": null, "tags": [], "isSecret": false, "fields": [], "pinned": false, "useCount": 0, "lastUsedAt": null, "createdAt": "2026-12-01T10:00:00.000Z", "updatedAt": "2026-12-01T10:00:00.000Z", "deletedAt": null},
    {"id": "c", "name": "C", "key": "", "value": "", "note": "", "categoryId": null, "tags": [], "isSecret": false, "fields": [{"name": "keep", "value": "1"}, {"value": 9}, "junk"], "pinned": false, "useCount": 0, "lastUsedAt": null, "createdAt": "2026-12-01T10:00:00.000Z", "updatedAt": "2026-12-01T10:00:00.000Z", "deletedAt": null}
  ],
  "groups": []
}`)
	s, err := New(dir, "1.17.0")
	if err != nil {
		t.Fatalf("New: %v", err)
	}
	defer s.Close()
	if got := visibilityOf("a", s); got != "" {
		t.Errorf("junk visibility must drop to \"\", got %q", got)
	}
	if got := fieldsOf("b", s); got != nil {
		t.Errorf("fields: [] must normalize to nil (absent), got %+v", got)
	}
	got := fieldsOf("c", s)
	if len(got) != 2 || got[0].Name != "keep" || got[0].Value != "1" || got[1].Name != "" || got[1].Value != "" {
		t.Errorf("fields coercion wrong: %+v", got)
	}
}

// TestFieldsAndVisibilityCRUD: create carries them; the patch replaces the
// whole list ([] = clear, absent = keep); visibility sets and clears; empty
// rows (no name AND no value) never reach the vault.
func TestFieldsAndVisibilityCRUD(t *testing.T) {
	f := newFixture(t)
	defer f.s.Close()
	it, err := f.s.CreateItem(NewItem{
		Name:       "Postal code",
		Value:      "4656757",
		IsSecret:   boolp(false),
		Fields:     []CustomField{{Name: "City", Value: "Tehran"}, {Name: "", Value: ""}},
		Visibility: "full",
	})
	if err != nil {
		t.Fatalf("CreateItem: %v", err)
	}
	if got := fieldsOf(it.ID, f.s); len(got) != 1 || got[0].Name != "City" {
		t.Errorf("empty field row survived create: %+v", got)
	}
	if got := visibilityOf(it.ID, f.s); got != "full" {
		t.Errorf("visibility not stored: %q", got)
	}
	// Replace the list.
	newFields := []CustomField{{Name: "City", Value: "Shiraz"}, {Name: "PIN", Value: "99"}}
	if err := f.s.UpdateItem(it.ID, ItemPatch{Fields: &newFields}); err != nil {
		t.Fatalf("UpdateItem: %v", err)
	}
	if got := fieldsOf(it.ID, f.s); len(got) != 2 || got[0].Value != "Shiraz" || got[1].Name != "PIN" {
		t.Errorf("fields replace wrong: %+v", got)
	}
	// Absent patch key keeps them (name-only patch).
	if err := f.s.UpdateItem(it.ID, ItemPatch{Name: strp("Postal code 2")}); err != nil {
		t.Fatalf("UpdateItem name: %v", err)
	}
	if got := fieldsOf(it.ID, f.s); len(got) != 2 {
		t.Errorf("absent fields patch must keep the list: %+v", got)
	}
	// [] clears.
	empty := []CustomField{}
	if err := f.s.UpdateItem(it.ID, ItemPatch{Fields: &empty}); err != nil {
		t.Fatalf("UpdateItem clear: %v", err)
	}
	if got := fieldsOf(it.ID, f.s); got != nil {
		t.Errorf("fields clear failed: %+v", got)
	}
	// Visibility: set partial, then clear back to masked.
	if err := f.s.UpdateItem(it.ID, ItemPatch{Visibility: strp("partial")}); err != nil {
		t.Fatalf("UpdateItem visibility: %v", err)
	}
	if got := visibilityOf(it.ID, f.s); got != "partial" {
		t.Errorf("visibility set failed: %q", got)
	}
	if err := f.s.UpdateItem(it.ID, ItemPatch{Visibility: strp("")}); err != nil {
		t.Fatalf("UpdateItem visibility clear: %v", err)
	}
	if got := visibilityOf(it.ID, f.s); got != "" {
		t.Errorf("visibility clear failed: %q", got)
	}
	// Junk visibility through the patch coerces to masked.
	if err := f.s.UpdateItem(it.ID, ItemPatch{Visibility: strp("nonsense")}); err != nil {
		t.Fatalf("UpdateItem visibility junk: %v", err)
	}
	if got := visibilityOf(it.ID, f.s); got != "" {
		t.Errorf("junk visibility must coerce to masked: %q", got)
	}
}

// TestSplitDuplicateUndoKeepFields: split-for-group, duplicate and the undo
// ring all carry the fields (own backing arrays — never aliased away).
func TestSplitDuplicateUndoKeepFields(t *testing.T) {
	f := newFixture(t)
	defer f.s.Close()
	it := mustItem(t, f.s, "Token", "v")
	fields := []CustomField{{Name: "Expiry", Value: "2027"}}
	if err := f.s.UpdateItem(it.ID, ItemPatch{Fields: &fields}); err != nil {
		t.Fatalf("UpdateItem: %v", err)
	}
	g := mustGroup(t, f.s, "Deploy", it.ID)

	// Split for group without a fields patch: the copy keeps the fields.
	copyItem, err := f.s.SplitItemForGroup(it.ID, g.ID, ItemPatch{Value: strp("v2")})
	if err != nil {
		t.Fatalf("SplitItemForGroup: %v", err)
	}
	if got := fieldsOf(copyItem.ID, f.s); len(got) != 1 || got[0].Name != "Expiry" {
		t.Errorf("split copy lost fields: %+v", got)
	}
	// The original keeps its own (no aliasing: patch the copy, original stays).
	copyFields := []CustomField{{Name: "Rotated", Value: "yes"}}
	if err := f.s.UpdateItem(copyItem.ID, ItemPatch{Fields: &copyFields}); err != nil {
		t.Fatalf("UpdateItem copy: %v", err)
	}
	if got := fieldsOf(it.ID, f.s); len(got) != 1 || got[0].Name != "Expiry" {
		t.Errorf("original fields aliased by the split copy: %+v", got)
	}

	// Duplicate carries the fields.
	dup, err := f.s.DuplicateItem(it.ID)
	if err != nil {
		t.Fatalf("DuplicateItem: %v", err)
	}
	if got := fieldsOf(dup.ID, f.s); len(got) != 1 || got[0].Name != "Expiry" {
		t.Errorf("duplicate lost fields: %+v", got)
	}

	// Delete + undo restores them.
	token, err := f.s.DeleteEntry(KindItem, it.ID)
	if err != nil {
		t.Fatalf("DeleteEntry: %v", err)
	}
	if err := f.s.UndoDelete(token); err != nil {
		t.Fatalf("UndoDelete: %v", err)
	}
	if got := fieldsOf(it.ID, f.s); len(got) != 1 || got[0].Name != "Expiry" {
		t.Errorf("undo lost fields: %+v", got)
	}
}

// TestVisibilityNormalizeValues pins the two spelled levels.
func TestVisibilityNormalizeValues(t *testing.T) {
	for in, want := range map[string]string{
		"":        "",
		"partial": "partial",
		"full":    "full",
		"FULL":    "",
		"masked":  "",
		"junk":    "",
	} {
		if got := NormalizeVisibility(in); got != want {
			t.Errorf("NormalizeVisibility(%q) = %q, want %q", in, got, want)
		}
	}
}
