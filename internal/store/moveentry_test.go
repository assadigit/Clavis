/**
 * CLAVIS — MoveEntry tests (the entries' insert-between reorder, v1.21.0):
 * positioning within one folder, cross-folder moves with an index, the
 * never-ordered rank fallback, kind separation, clamping, and every guard.
 * Failure messages carry only labels and ids.
 */
package store

import "testing"

// entryFixture builds a store with two folders (A, B) and items x1..x3 in
// A plus one in B. The starter vault's seeded categories are cleared so
// the fixture's own world is the whole sibling space.
func entryFixture(t *testing.T) (*fixture, string, string, [4]string) {
	t.Helper()
	f := newFixture(t)
	for _, name := range []string{"Credentials", "Prompts", "Notes"} {
		if _, err := f.s.DeleteCategory(catID(t, f.s, name)); err != nil {
			t.Fatalf("DeleteCategory %s: %v", name, err)
		}
	}
	a, err := f.s.CreateCategory("A", nil)
	if err != nil {
		t.Fatalf("CreateCategory A: %v", err)
	}
	b, err := f.s.CreateCategory("B", nil)
	if err != nil {
		t.Fatalf("CreateCategory B: %v", err)
	}
	var ids [4]string
	for i, name := range []string{"x1", "x2", "x3"} {
		it, err := f.s.CreateItem(NewItem{Name: name, Value: "v", CategoryID: &a.ID})
		if err != nil {
			t.Fatalf("CreateItem %s: %v", name, err)
		}
		ids[i] = it.ID
	}
	y1, err := f.s.CreateItem(NewItem{Name: "y1", Value: "v", CategoryID: &b.ID})
	if err != nil {
		t.Fatalf("CreateItem y1: %v", err)
	}
	ids[3] = y1.ID
	return f, a.ID, b.ID, ids
}

func itemNamesIn(t *testing.T, f *fixture, catIDv *string) []string {
	t.Helper()
	var out []string
	for _, it := range f.s.State().Data.Items {
		if sameParent(it.CategoryID, catIDv) && it.DeletedAt == nil {
			out = append(out, it.Name)
		}
	}
	/* Display order: explicit sortOrder first, then the finding rank. */
	byID := map[string]Item{}
	for _, it := range f.s.State().Data.Items {
		byID[it.Name] = it
	}
	for i := 0; i < len(out); i++ {
		for j := i + 1; j < len(out); j++ {
			ia, ib := byID[out[i]], byID[out[j]]
			ea, eb := ia.SortOrder > 0, ib.SortOrder > 0
			if ea != eb {
				if eb {
					out[i], out[j] = out[j], out[i]
				}
				continue
			}
			if ea && ia.SortOrder != ib.SortOrder {
				if ib.SortOrder < ia.SortOrder {
					out[i], out[j] = out[j], out[i]
				}
				continue
			}
			if ib.UseCount > ia.UseCount {
				out[i], out[j] = out[j], out[i]
			}
		}
	}
	return out
}

func TestMoveEntryReorderSameFolder(t *testing.T) {
	f, aID, _, ids := entryFixture(t)
	/* x1, x2, x3 never ordered: rank order = creation order here (equal
	 * useCount/lastUsedAt/name rank by name — x1 < x2 < x3). Drag x3 to
	 * index 0 → x3, x1, x2 with explicit orders 1, 2, 3. */
	if err := f.s.MoveEntry(KindItem, ids[2], strp(aID), 0); err != nil {
		t.Fatalf("MoveEntry: %v", err)
	}
	got := itemNamesIn(t, f, strp(aID))
	want := []string{"x3", "x1", "x2"}
	if len(got) != len(want) {
		t.Fatalf("MoveEntry: got %v want %v", got, want)
	}
	for i := range want {
		if got[i] != want[i] {
			t.Fatalf("MoveEntry order: got %v want %v", got, want)
		}
	}
	/* Explicit orders are 1-based and contiguous. */
	for _, it := range f.s.State().Data.Items {
		if it.CategoryID != nil && *it.CategoryID == aID {
			if it.SortOrder < 1 || it.SortOrder > 3 {
				t.Fatalf("sortOrder out of range: %s=%d", it.Name, it.SortOrder)
			}
		}
	}
}

func TestMoveEntryCrossFolderWithIndex(t *testing.T) {
	f, aID, bID, ids := entryFixture(t)
	/* Move x1 (A's slot 0) into B at index 0 → B: x1, y1. */
	if err := f.s.MoveEntry(KindItem, ids[0], strp(bID), 0); err != nil {
		t.Fatalf("MoveEntry: %v", err)
	}
	gotB := itemNamesIn(t, f, strp(bID))
	if len(gotB) != 2 || gotB[0] != "x1" || gotB[1] != "y1" {
		t.Fatalf("MoveEntry cross-folder: B got %v", gotB)
	}
	gotA := itemNamesIn(t, f, strp(aID))
	if len(gotA) != 2 || gotA[0] != "x2" || gotA[1] != "x3" {
		t.Fatalf("MoveEntry cross-folder: A got %v", gotA)
	}
}

func TestMoveEntryToTopLevel(t *testing.T) {
	f, _, _, ids := entryFixture(t)
	if err := f.s.MoveEntry(KindItem, ids[1], nil, 0); err != nil {
		t.Fatalf("MoveEntry: %v", err)
	}
	got := itemNamesIn(t, f, nil)
	if len(got) != 1 || got[0] != "x2" {
		t.Fatalf("MoveEntry top level: got %v", got)
	}
	/* x2's categoryId is cleared (nil = top level). */
	for _, it := range f.s.State().Data.Items {
		if it.ID == ids[1] && it.CategoryID != nil {
			t.Fatalf("MoveEntry top level: categoryId not cleared")
		}
	}
}

func TestMoveEntryGroupSeparateTrack(t *testing.T) {
	f, aID, _, _ := entryFixture(t)
	g1, err := f.s.CreateGroup(NewGroup{Name: "g1", CategoryID: strp(aID)})
	if err != nil {
		t.Fatalf("CreateGroup g1: %v", err)
	}
	g2, err := f.s.CreateGroup(NewGroup{Name: "g2", CategoryID: strp(aID)})
	if err != nil {
		t.Fatalf("CreateGroup g2: %v", err)
	}
	/* Group reorder does not disturb the items' orders. */
	itemOrders := map[string]int{}
	for _, it := range f.s.State().Data.Items {
		itemOrders[it.Name] = it.SortOrder
	}
	if err := f.s.MoveEntry(KindGroup, g2.ID, strp(aID), 0); err != nil {
		t.Fatalf("MoveEntry group: %v", err)
	}
	for _, it := range f.s.State().Data.Items {
		if itemOrders[it.Name] != it.SortOrder {
			t.Fatalf("group reorder disturbed item %s", it.Name)
		}
	}
	/* g2 sits before g1 (explicit sortOrder: g2=1, g1=2). */
	var g1Order, g2Order int
	for _, gr := range f.s.State().Data.Groups {
		if gr.Name == "g1" {
			g1Order = gr.SortOrder
		}
		if gr.Name == "g2" {
			g2Order = gr.SortOrder
		}
	}
	if g1Order == 0 || g2Order == 0 || g2Order >= g1Order {
		t.Fatalf("group order: g1=%d g2=%d (want g2 before g1, both explicit)", g1Order, g2Order)
	}
	_ = g1.ID
}

func TestMoveEntryClampsIndex(t *testing.T) {
	f, aID, _, ids := entryFixture(t)
	/* Out-of-range index clamps to the end, not an error. */
	if err := f.s.MoveEntry(KindItem, ids[0], strp(aID), 99); err != nil {
		t.Fatalf("MoveEntry clamp: %v", err)
	}
	got := itemNamesIn(t, f, strp(aID))
	if len(got) != 3 || got[2] != "x1" {
		t.Fatalf("MoveEntry clamp: got %v", got)
	}
}

func TestMoveEntryGuards(t *testing.T) {
	f, aID, _, _ := entryFixture(t)
	if err := f.s.MoveEntry(KindItem, "nope", strp(aID), 0); err == nil {
		t.Fatalf("unknown item id must refuse")
	}
	if err := f.s.MoveEntry(KindGroup, "nope", strp(aID), 0); err == nil {
		t.Fatalf("unknown group id must refuse")
	}
	if err := f.s.MoveEntry(KindItem, "x", strp("missing"), 0); err == nil {
		t.Fatalf("unknown parent must refuse")
	}
	/* Read-only store refuses. */
	f2, aID2, _, ids2 := entryFixture(t)
	f2.s.readOnly = true
	if err := f2.s.MoveEntry(KindItem, ids2[0], strp(aID2), 0); err == nil {
		t.Fatalf("read-only must refuse")
	}
}
