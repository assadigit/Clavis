/**
 * CLAVIS — the §88 icon through the STORE write verbs (mobile §88 parity).
 *
 * The mobile's canonical semantics (Clavis-mobile packages/core/src/store/
 * store.ts, applyItemPatch + UpdateGroup): create stores the icon VERBATIM
 * (`icon: input.icon || undefined` — never trimmed, "" stays absent) and
 * the patch keeps/clears exactly like every sibling string ("undefined
 * keeps; '' clears"). These tests pin the desktop to those rules for all
 * the write paths the dispatch verbs ride. Failure messages carry labels
 * and ids only — never values.
 */
package store

import (
	"strings"
	"testing"
)

// iconOfItem reads one item's icon under the store lock (test helper).
func iconOfItem(t *testing.T, s *Store, id string) string {
	t.Helper()
	s.mu.Lock()
	defer s.mu.Unlock()
	it := s.findItem(id)
	if it == nil {
		t.Fatalf("item %s vanished", id)
	}
	return it.Icon
}

// iconOfGroup reads one group's icon under the store lock (test helper).
func iconOfGroup(t *testing.T, s *Store, id string) string {
	t.Helper()
	s.mu.Lock()
	defer s.mu.Unlock()
	g := s.findGroup(id)
	if g == nil {
		t.Fatalf("group %s vanished", id)
	}
	return g.Icon
}

// TestCreateItemIconVerbatimNeverTrimmed: the create verbs store the icon
// exactly as given — CreateItem, CreateItemInGroup and the icon's emoji
// bytes (multi-byte UTF-8) round-trip untouched, and surrounding spaces
// (the mobile never trims an icon, unlike Name/Key).
func TestCreateItemIconVerbatimNeverTrimmed(t *testing.T) {
	f := newFixture(t)
	defer f.s.Close()
	it, err := f.s.CreateItem(NewItem{Name: "Prod token", Icon: " 🔑 ", Value: "v"})
	if err != nil {
		t.Fatalf("CreateItem: %v", err)
	}
	if got := iconOfItem(t, f.s, it.ID); got != " 🔑 " {
		t.Fatalf("CreateItem icon must stay verbatim: got %q", got)
	}
	g, err := f.s.CreateGroup(NewGroup{Name: "Deploy"})
	if err != nil {
		t.Fatalf("CreateGroup: %v", err)
	}
	in2, err := f.s.CreateItemInGroup(g.ID, NewItem{Name: "Quick add", Icon: "📦", Value: "v"})
	if err != nil {
		t.Fatalf("CreateItemInGroup: %v", err)
	}
	if got := iconOfItem(t, f.s, in2.ID); got != "📦" {
		t.Fatalf("CreateItemInGroup icon must stay verbatim: got %q", got)
	}
}

// TestCreateGroupIconsVerbatim: all three group-create verbs (CreateGroup,
// CreateGroupFromEnv, CreateGroupFromDoc) store the icon verbatim.
func TestCreateGroupIconsVerbatim(t *testing.T) {
	f := newFixture(t)
	defer f.s.Close()
	g1, err := f.s.CreateGroup(NewGroup{Name: "Plain", Icon: "🚀"})
	if err != nil {
		t.Fatalf("CreateGroup: %v", err)
	}
	if got := iconOfGroup(t, f.s, g1.ID); got != "🚀" {
		t.Fatalf("CreateGroup icon must stay verbatim: got %q", got)
	}
	g2, err := f.s.CreateGroupFromEnv(NewGroup{Name: "Env", Icon: "🛠️"}, "TOKEN=abc\nHOST=example.com")
	if err != nil {
		t.Fatalf("CreateGroupFromEnv: %v", err)
	}
	if got := iconOfGroup(t, f.s, g2.ID); got != "🛠️" {
		t.Fatalf("CreateGroupFromEnv icon must stay verbatim: got %q", got)
	}
	g3, err := f.s.CreateGroupFromDoc(NewGroup{Name: "Doc", Icon: "📄"}, "# notes\none doc")
	if err != nil {
		t.Fatalf("CreateGroupFromDoc: %v", err)
	}
	if got := iconOfGroup(t, f.s, g3.ID); got != "📄" {
		t.Fatalf("CreateGroupFromDoc icon must stay verbatim: got %q", got)
	}
}

// TestItemPatchIconNilKeeps: a patch with Icon == nil leaves the icon.
func TestItemPatchIconNilKeeps(t *testing.T) {
	f := newFixture(t)
	defer f.s.Close()
	it, err := f.s.CreateItem(NewItem{Name: "Keep me", Icon: "🔑", Value: "v"})
	if err != nil {
		t.Fatalf("CreateItem: %v", err)
	}
	if err := f.s.UpdateItem(it.ID, ItemPatch{Pinned: boolp(true)}); err != nil {
		t.Fatalf("UpdateItem: %v", err)
	}
	if got := iconOfItem(t, f.s, it.ID); got != "🔑" {
		t.Fatalf("nil icon patch must keep the icon: got %q", got)
	}
}

// TestItemPatchIconEmptyClears: a patch with Icon == "" (non-nil) clears the
// icon back to absent (omitempty keeps the key out of the file).
func TestItemPatchIconEmptyClears(t *testing.T) {
	f := newFixture(t)
	defer f.s.Close()
	it, err := f.s.CreateItem(NewItem{Name: "Clear me", Icon: "🔥", Value: "v"})
	if err != nil {
		t.Fatalf("CreateItem: %v", err)
	}
	empty := ""
	if err := f.s.UpdateItem(it.ID, ItemPatch{Icon: &empty}); err != nil {
		t.Fatalf("UpdateItem: %v", err)
	}
	if got := iconOfItem(t, f.s, it.ID); got != "" {
		t.Fatalf("empty icon patch must clear: got %q", got)
	}
}

// TestItemPatchIconValueSets: a patch with a non-empty icon replaces it.
func TestItemPatchIconValueSets(t *testing.T) {
	f := newFixture(t)
	defer f.s.Close()
	it, err := f.s.CreateItem(NewItem{Name: "Swap me", Icon: "One", Value: "v"})
	if err != nil {
		t.Fatalf("CreateItem: %v", err)
	}
	next := "🧲"
	if err := f.s.UpdateItem(it.ID, ItemPatch{Icon: &next}); err != nil {
		t.Fatalf("UpdateItem: %v", err)
	}
	if got := iconOfItem(t, f.s, it.ID); got != "🧲" {
		t.Fatalf("icon patch must set: got %q", got)
	}
	// SplitItemForGroup rides the same applyItemPatch — the copy carries it.
	splitTarget, err := f.s.CreateGroup(NewGroup{Name: "Split target"})
	if err != nil {
		t.Fatalf("CreateGroup: %v", err)
	}
	split, err := f.s.SplitItemForGroup(it.ID, splitTarget.ID, ItemPatch{Icon: strp("🧩")})
	if err != nil {
		t.Fatalf("SplitItemForGroup: %v", err)
	}
	if got := iconOfItem(t, f.s, split.ID); got != "🧩" {
		t.Fatalf("SplitItemForGroup icon patch must set: got %q", got)
	}
}

// TestGroupPatchIconNilKeeps: a group patch with Icon == nil keeps it.
func TestGroupPatchIconNilKeeps(t *testing.T) {
	f := newFixture(t)
	defer f.s.Close()
	g, err := f.s.CreateGroup(NewGroup{Name: "G", Icon: "🏷️"})
	if err != nil {
		t.Fatalf("CreateGroup: %v", err)
	}
	if err := f.s.UpdateGroup(g.ID, GroupPatch{Pinned: boolp(true)}); err != nil {
		t.Fatalf("UpdateGroup: %v", err)
	}
	if got := iconOfGroup(t, f.s, g.ID); got != "🏷️" {
		t.Fatalf("nil group icon patch must keep: got %q", got)
	}
}

// TestGroupPatchIconEmptyClears: a group patch with "" clears the icon.
func TestGroupPatchIconEmptyClears(t *testing.T) {
	f := newFixture(t)
	defer f.s.Close()
	g, err := f.s.CreateGroup(NewGroup{Name: "G", Icon: "🧭"})
	if err != nil {
		t.Fatalf("CreateGroup: %v", err)
	}
	empty := ""
	if err := f.s.UpdateGroup(g.ID, GroupPatch{Icon: &empty}); err != nil {
		t.Fatalf("UpdateGroup: %v", err)
	}
	if got := iconOfGroup(t, f.s, g.ID); got != "" {
		t.Fatalf("empty group icon patch must clear: got %q", got)
	}
}

// TestGroupPatchIconValueSets: a group patch with a non-empty icon replaces.
func TestGroupPatchIconValueSets(t *testing.T) {
	f := newFixture(t)
	defer f.s.Close()
	g, err := f.s.CreateGroup(NewGroup{Name: "G", Icon: "🪁"})
	if err != nil {
		t.Fatalf("CreateGroup: %v", err)
	}
	next := "🎲"
	if err := f.s.UpdateGroup(g.ID, GroupPatch{Icon: &next}); err != nil {
		t.Fatalf("UpdateGroup: %v", err)
	}
	if got := iconOfGroup(t, f.s, g.ID); got != "🎲" {
		t.Fatalf("group icon patch must set: got %q", got)
	}
}

// TestIconAbsentStaysAbsentInExportedJSON: omitempty — an icon-less item or
// group re-marshals WITHOUT the icon key, so icon-less vaults written by
// older builds stay byte-identical (the §88 parity rule with the phone).
func TestIconAbsentStaysAbsentInExportedJSON(t *testing.T) {
	f := newFixture(t)
	defer f.s.Close()
	if _, err := f.s.CreateItem(NewItem{Name: "No icon", Value: "v"}); err != nil {
		t.Fatalf("CreateItem: %v", err)
	}
	if _, err := f.s.CreateGroup(NewGroup{Name: "No icon"}); err != nil {
		t.Fatalf("CreateGroup: %v", err)
	}
	b, err := f.s.ReadVaultBytes()
	if err != nil {
		t.Fatalf("ReadVaultBytes: %v", err)
	}
	if strings.Contains(string(b), `"icon"`) {
		t.Fatalf("icon key must stay absent when no icon is set")
	}
}

// TestIconSaveLoadRoundTrip: a vault carrying icons on BOTH the item and the
// group loads back with the icon bytes intact (the house save/load fixture
// idiom — the phone-written vault case, byte-stable through this store).
func TestIconSaveLoadRoundTrip(t *testing.T) {
	dir := t.TempDir()
	s, err := New(dir, "1.0.0")
	if err != nil {
		t.Fatalf("New: %v", err)
	}
	it, err := s.CreateItem(NewItem{Name: "Phone item", Icon: "📮", Value: "4656757"})
	if err != nil {
		t.Fatalf("CreateItem: %v", err)
	}
	g, err := s.CreateGroup(NewGroup{Name: "Phone group", Icon: "🔑", ItemIDs: []string{it.ID}})
	if err != nil {
		t.Fatalf("CreateGroup: %v", err)
	}
	s.Close()

	s2, err := New(dir, "1.0.0")
	if err != nil {
		t.Fatalf("re-New: %v", err)
	}
	defer s2.Close()
	if got := iconOfItem(t, s2, it.ID); got != "📮" {
		t.Fatalf("item icon lost across save/load: got %q", got)
	}
	if got := iconOfGroup(t, s2, g.ID); got != "🔑" {
		t.Fatalf("group icon lost across save/load: got %q", got)
	}
}
