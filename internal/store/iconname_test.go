/**
 * CLAVIS — the curated lucide iconName through the STORE write verbs
 * (UX Round 2 §3.16/U21, v1.32.0).
 *
 * IconName follows Icon's §88 semantics exactly: create stores it
 * VERBATIM (never trimmed, "" stays absent via omitempty) and the patch
 * keeps/clears like every sibling string ("undefined keeps; '' clears").
 * The store deliberately does NOT validate the name against the curated
 * pack — the frontend renders unknown names as the type glyph (old
 * vaults with stray names never break), so the vault's bytes are the
 * owner's choice, preserved byte-exact. Failure messages carry names and
 * ids only — never values.
 */
package store

import (
	"strings"
	"testing"
)

// iconNameOfItem reads one item's iconName under the store lock (test helper).
func iconNameOfItem(t *testing.T, s *Store, id string) string {
	t.Helper()
	s.mu.Lock()
	defer s.mu.Unlock()
	it := s.findItem(id)
	if it == nil {
		t.Fatalf("item %s vanished", id)
	}
	return it.IconName
}

// iconNameOfGroup reads one group's iconName under the store lock (test helper).
func iconNameOfGroup(t *testing.T, s *Store, id string) string {
	t.Helper()
	s.mu.Lock()
	defer s.mu.Unlock()
	g := s.findGroup(id)
	if g == nil {
		t.Fatalf("group %s vanished", id)
	}
	return g.IconName
}

// TestCreateItemIconNameVerbatimNeverTrimmed: the create verbs store the
// iconName exactly as given — surrounding spaces ride too (the Icon rule:
// an icon glyph is never trimmed, unlike Name/Key).
func TestCreateItemIconNameVerbatimNeverTrimmed(t *testing.T) {
	f := newFixture(t)
	defer f.s.Close()
	it, err := f.s.CreateItem(NewItem{Name: "Prod token", IconName: "Utensils", Value: "v"})
	if err != nil {
		t.Fatalf("CreateItem: %v", err)
	}
	if got := iconNameOfItem(t, f.s, it.ID); got != "Utensils" {
		t.Fatalf("CreateItem iconName must stay verbatim: got %q", got)
	}
	g, err := f.s.CreateGroup(NewGroup{Name: "Deploy"})
	if err != nil {
		t.Fatalf("CreateGroup: %v", err)
	}
	in2, err := f.s.CreateItemInGroup(g.ID, NewItem{Name: "Quick add", IconName: "Carrot", Value: "v"})
	if err != nil {
		t.Fatalf("CreateItemInGroup: %v", err)
	}
	if got := iconNameOfItem(t, f.s, in2.ID); got != "Carrot" {
		t.Fatalf("CreateItemInGroup iconName must stay verbatim: got %q", got)
	}
}

// TestCreateGroupIconNamesVerbatim: all three group-create verbs store the
// iconName verbatim.
func TestCreateGroupIconNamesVerbatim(t *testing.T) {
	f := newFixture(t)
	defer f.s.Close()
	g1, err := f.s.CreateGroup(NewGroup{Name: "Plain", IconName: "Rocket"})
	if err != nil {
		t.Fatalf("CreateGroup: %v", err)
	}
	if got := iconNameOfGroup(t, f.s, g1.ID); got != "Rocket" {
		t.Fatalf("CreateGroup iconName must stay verbatim: got %q", got)
	}
	g2, err := f.s.CreateGroupFromEnv(NewGroup{Name: "Env", IconName: "Wrench"}, "TOKEN=abc\nHOST=example.com")
	if err != nil {
		t.Fatalf("CreateGroupFromEnv: %v", err)
	}
	if got := iconNameOfGroup(t, f.s, g2.ID); got != "Wrench" {
		t.Fatalf("CreateGroupFromEnv iconName must stay verbatim: got %q", got)
	}
	g3, err := f.s.CreateGroupFromDoc(NewGroup{Name: "Doc", IconName: "FileText"}, "# notes\none doc")
	if err != nil {
		t.Fatalf("CreateGroupFromDoc: %v", err)
	}
	if got := iconNameOfGroup(t, f.s, g3.ID); got != "FileText" {
		t.Fatalf("CreateGroupFromDoc iconName must stay verbatim: got %q", got)
	}
}

// TestItemPatchIconNameNilKeeps: a patch with IconName == nil leaves it.
func TestItemPatchIconNameNilKeeps(t *testing.T) {
	f := newFixture(t)
	defer f.s.Close()
	it, err := f.s.CreateItem(NewItem{Name: "Keep me", IconName: "Key", Value: "v"})
	if err != nil {
		t.Fatalf("CreateItem: %v", err)
	}
	if err := f.s.UpdateItem(it.ID, ItemPatch{Pinned: boolp(true)}); err != nil {
		t.Fatalf("UpdateItem: %v", err)
	}
	if got := iconNameOfItem(t, f.s, it.ID); got != "Key" {
		t.Fatalf("nil iconName patch must keep it: got %q", got)
	}
}

// TestItemPatchIconNameEmptyClears: a patch with "" (non-nil) clears the
// iconName back to absent.
func TestItemPatchIconNameEmptyClears(t *testing.T) {
	f := newFixture(t)
	defer f.s.Close()
	it, err := f.s.CreateItem(NewItem{Name: "Clear me", IconName: "Flame", Value: "v"})
	if err != nil {
		t.Fatalf("CreateItem: %v", err)
	}
	empty := ""
	if err := f.s.UpdateItem(it.ID, ItemPatch{IconName: &empty}); err != nil {
		t.Fatalf("UpdateItem: %v", err)
	}
	if got := iconNameOfItem(t, f.s, it.ID); got != "" {
		t.Fatalf("empty iconName patch must clear: got %q", got)
	}
}

// TestItemPatchIconNameValueSets: a patch with a non-empty iconName replaces
// it; SplitItemForGroup rides the same applyItemPatch.
func TestItemPatchIconNameValueSets(t *testing.T) {
	f := newFixture(t)
	defer f.s.Close()
	it, err := f.s.CreateItem(NewItem{Name: "Swap me", IconName: "One", Value: "v"})
	if err != nil {
		t.Fatalf("CreateItem: %v", err)
	}
	next := "Magnet"
	if err := f.s.UpdateItem(it.ID, ItemPatch{IconName: &next}); err != nil {
		t.Fatalf("UpdateItem: %v", err)
	}
	if got := iconNameOfItem(t, f.s, it.ID); got != "Magnet" {
		t.Fatalf("iconName patch must set: got %q", got)
	}
	splitTarget, err := f.s.CreateGroup(NewGroup{Name: "Split target"})
	if err != nil {
		t.Fatalf("CreateGroup: %v", err)
	}
	split, err := f.s.SplitItemForGroup(it.ID, splitTarget.ID, ItemPatch{IconName: strp("Puzzle")})
	if err != nil {
		t.Fatalf("SplitItemForGroup: %v", err)
	}
	if got := iconNameOfItem(t, f.s, split.ID); got != "Puzzle" {
		t.Fatalf("SplitItemForGroup iconName patch must set: got %q", got)
	}
}

// TestGroupPatchIconNameRules: the group patch keeps on nil, clears on "",
// sets on a value — the Icon rule, mirrored.
func TestGroupPatchIconNameRules(t *testing.T) {
	f := newFixture(t)
	defer f.s.Close()
	g, err := f.s.CreateGroup(NewGroup{Name: "G", IconName: "Tag"})
	if err != nil {
		t.Fatalf("CreateGroup: %v", err)
	}
	if err := f.s.UpdateGroup(g.ID, GroupPatch{Pinned: boolp(true)}); err != nil {
		t.Fatalf("UpdateGroup nil: %v", err)
	}
	if got := iconNameOfGroup(t, f.s, g.ID); got != "Tag" {
		t.Fatalf("nil group iconName patch must keep: got %q", got)
	}
	next := "Dice5"
	if err := f.s.UpdateGroup(g.ID, GroupPatch{IconName: &next}); err != nil {
		t.Fatalf("UpdateGroup set: %v", err)
	}
	if got := iconNameOfGroup(t, f.s, g.ID); got != "Dice5" {
		t.Fatalf("group iconName patch must set: got %q", got)
	}
	empty := ""
	if err := f.s.UpdateGroup(g.ID, GroupPatch{IconName: &empty}); err != nil {
		t.Fatalf("UpdateGroup clear: %v", err)
	}
	if got := iconNameOfGroup(t, f.s, g.ID); got != "" {
		t.Fatalf("empty group iconName patch must clear: got %q", got)
	}
}

// TestIconNameAbsentStaysAbsentInExportedJSON: omitempty — an
// iconName-less item or group re-marshals WITHOUT the key, so icon-name-less
// vaults written by older builds stay byte-identical (the additive-only rule).
func TestIconNameAbsentStaysAbsentInExportedJSON(t *testing.T) {
	f := newFixture(t)
	defer f.s.Close()
	if _, err := f.s.CreateItem(NewItem{Name: "No icon name", Value: "v"}); err != nil {
		t.Fatalf("CreateItem: %v", err)
	}
	if _, err := f.s.CreateGroup(NewGroup{Name: "No icon name"}); err != nil {
		t.Fatalf("CreateGroup: %v", err)
	}
	b, err := f.s.ReadVaultBytes()
	if err != nil {
		t.Fatalf("ReadVaultBytes: %v", err)
	}
	if strings.Contains(string(b), `"iconName"`) {
		t.Fatalf("iconName key must stay absent when none is set")
	}
}

// TestIconNameSaveLoadRoundTripStrayNamesRideVerbatim: a vault carrying
// iconNames on BOTH the item and the group loads back with the names intact —
// including a STRAY name that is not in the curated pack: the store never
// validates (the frontend renders the type-glyph fallback), so the vault's
// bytes are preserved byte-exact exactly like the §88 emoji.
func TestIconNameSaveLoadRoundTripStrayNamesRideVerbatim(t *testing.T) {
	dir := t.TempDir()
	s, err := New(dir, "1.0.0")
	if err != nil {
		t.Fatalf("New: %v", err)
	}
	it, err := s.CreateItem(NewItem{Name: "Desktop item", IconName: "NotALucideName", Value: "4656757"})
	if err != nil {
		t.Fatalf("CreateItem: %v", err)
	}
	g, err := s.CreateGroup(NewGroup{Name: "Desktop group", IconName: "Utensils", ItemIDs: []string{it.ID}})
	if err != nil {
		t.Fatalf("CreateGroup: %v", err)
	}
	s.Close()

	s2, err := New(dir, "1.0.0")
	if err != nil {
		t.Fatalf("re-New: %v", err)
	}
	defer s2.Close()
	if got := iconNameOfItem(t, s2, it.ID); got != "NotALucideName" {
		t.Fatalf("item iconName lost across save/load: got %q", got)
	}
	if got := iconNameOfGroup(t, s2, g.ID); got != "Utensils" {
		t.Fatalf("group iconName lost across save/load: got %q", got)
	}
	// A patch that does not mention iconName keeps the stray name too —
	// an unrelated edit never launders the field away.
	if err := s2.UpdateItem(it.ID, ItemPatch{Pinned: boolp(true)}); err != nil {
		t.Fatalf("UpdateItem: %v", err)
	}
	if got := iconNameOfItem(t, s2, it.ID); got != "NotALucideName" {
		t.Fatalf("unrelated patch must keep the stray iconName: got %q", got)
	}
}

// TestDuplicateItemCarriesIconName: the duplicate verb copies the whole
// struct — the iconName rides to the copy without its own verb plumbing.
func TestDuplicateItemCarriesIconName(t *testing.T) {
	f := newFixture(t)
	defer f.s.Close()
	it, err := f.s.CreateItem(NewItem{Name: "Original", IconName: "Copy", Value: "v"})
	if err != nil {
		t.Fatalf("CreateItem: %v", err)
	}
	dup, err := f.s.DuplicateItem(it.ID)
	if err != nil {
		t.Fatalf("DuplicateItem: %v", err)
	}
	if got := iconNameOfItem(t, f.s, dup.ID); got != "Copy" {
		t.Fatalf("DuplicateItem must carry the iconName: got %q", got)
	}
}
