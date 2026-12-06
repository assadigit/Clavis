/**
 * CLAVIS — MoveCategory tests (the insert-between reorder): positioning,
 * re-parenting with an index, same-parent reorder, clamping, and every
 * guard SetCategoryParent already enforces. Failure messages carry only
 * labels and ids.
 */
package store

import "testing"

func reorderFixture(t *testing.T) (*fixture, [4]string) {
	t.Helper()
	f := newFixture(t)
	// The first-run store seeds the starter vault's three categories
	// (model.go StarterVault: Credentials, Prompts, Notes); clear them so
	// the fixture's own A/B/C/A1 are the whole world — the reorder
	// expectations below count sibling slots from zero.
	for _, name := range []string{"Credentials", "Prompts", "Notes"} {
		if err := f.s.DeleteCategory(catID(t, f.s, name)); err != nil {
				t.Fatalf("DeleteCategory %s: %v", name, err)
		}
	}
	// Top-level A, B, C (sortOrder 0, 1, 2) plus a child "A1" under A.
	var ids [4]string
	for i, name := range []string{"A", "B", "C"} {
		c, err := f.s.CreateCategory(name, nil)
		if err != nil {
				t.Fatalf("CreateCategory %s: %v", name, err)
		}
		ids[i] = c.ID
	}
	a1, err := f.s.CreateCategory("A1", strp(ids[0]))
	if err != nil {
		t.Fatalf("CreateCategory A1: %v", err)
	}
	ids[3] = a1.ID
	return f, ids
}

func sortOrderOf(t *testing.T, f *fixture, id string) int {
	t.Helper()
	for _, c := range f.s.State().Data.Categories {
		if c.ID == id {
				return c.SortOrder
		}
	}
	t.Fatalf("category %s not found", id)
	return -1
}

func topOrder(t *testing.T, f *fixture) []string {
	t.Helper()
	var out []string
	for _, c := range f.s.State().Data.Categories {
		if c.ParentID == nil {
			out = append(out, c.Name)
		}
	}
	// Display order: sortOrder, then name.
	ranked := map[string]int{}
	for _, c := range f.s.State().Data.Categories {
		if c.ParentID == nil {
			ranked[c.Name] = c.SortOrder
		}
	}
	for i := 0; i < len(out); i++ {
		for j := i + 1; j < len(out); j++ {
			if ranked[out[j]] < ranked[out[i]] {
				out[i], out[j] = out[j], out[i]
			}
		}
	}
	return out
}

func TestMoveCategoryInsertBetween(t *testing.T) {
	f, ids := reorderFixture(t)
	// Move C between A and B: index 1 → A, C, B.
	if err := f.s.MoveCategory(ids[2], nil, 1); err != nil {
		t.Fatalf("MoveCategory: %v", err)
	}
	if got := topOrder(t, f); len(got) != 3 || got[0] != "A" || got[1] != "C" || got[2] != "B" {
		t.Fatalf("top order after insert = %v, want [A C B]", got)
	}
}

func TestMoveCategoryFirstAndClamp(t *testing.T) {
	f, ids := reorderFixture(t)
	// index 0 → first; a past-the-end index clamps to the end.
	if err := f.s.MoveCategory(ids[2], nil, 0); err != nil {
		t.Fatalf("MoveCategory(0): %v", err)
	}
	if got := topOrder(t, f); got[0] != "C" {
		t.Fatalf("top order after index 0 = %v, want C first", got)
	}
	if err := f.s.MoveCategory(ids[2], nil, 99); err != nil {
		t.Fatalf("MoveCategory(99): %v", err)
	}
	if got := topOrder(t, f); got[len(got)-1] != "C" {
		t.Fatalf("top order after clamp = %v, want C last", got)
	}
	if err := f.s.MoveCategory(ids[2], nil, -3); err != nil {
		t.Fatalf("MoveCategory(-3): %v", err)
	}
	if got := topOrder(t, f); got[len(got)-1] != "C" {
		t.Fatalf("top order after negative clamp = %v, want C last", got)
	}
}

func TestMoveCategoryReParentWithIndex(t *testing.T) {
	f, ids := reorderFixture(t)
	// Move B under A at index 0 → A1 slides to 1; B rides at 0.
	if err := f.s.MoveCategory(ids[1], strp(ids[0]), 0); err != nil {
		t.Fatalf("MoveCategory under A: %v", err)
	}
	if sortOrderOf(t, f, ids[1]) != 0 {
		t.Fatalf("B sortOrder = %d, want 0", sortOrderOf(t, f, ids[1]))
	}
	if sortOrderOf(t, f, ids[3]) != 1 {
		t.Fatalf("A1 sortOrder = %d, want 1", sortOrderOf(t, f, ids[3]))
	}
	// The top level renumbers around the departed B without gaps mattering,
	// but the moved folder must no longer be top-level.
	for _, c := range f.s.State().Data.Categories {
		if c.ID == ids[1] && c.ParentID == nil {
			t.Fatal("B should live under A after the move")
		}
	}
}

func TestMoveCategorySameParentNoOpPosition(t *testing.T) {
	f, ids := reorderFixture(t)
	// Dropping right before itself: index 2 (C's own slot) keeps [A B C].
	if err := f.s.MoveCategory(ids[2], nil, 2); err != nil {
		t.Fatalf("MoveCategory self slot: %v", err)
	}
	if got := topOrder(t, f); len(got) != 3 || got[0] != "A" || got[1] != "B" || got[2] != "C" {
		t.Fatalf("top order after self-slot move = %v, want [A B C]", got)
	}
}

func TestMoveCategoryGuards(t *testing.T) {
	f, ids := reorderFixture(t)
	if err := f.s.MoveCategory("missing", nil, 0); err == nil {
		t.Fatal("unknown id must fail")
	}
	if err := f.s.MoveCategory(ids[0], strp(ids[0]), 0); err == nil {
		t.Fatal("self-parent must fail")
	}
	// A under its own child A1 — a cycle.
	if err := f.s.MoveCategory(ids[0], strp(ids[3]), 0); err == nil {
		t.Fatal("cycle move must fail")
	}
	// Depth: build a chain of 8 under B, then move the chain's root under
	// the deepest node — the result would exceed MaxCategoryDepth.
	chain := ids[1]
	for i := 0; i < MaxCategoryDepth-1; i++ {
		c, err := f.s.CreateCategory("chain", strp(chain))
		if err != nil {
			t.Fatalf("chain create: %v", err)
		}
		chain = c.ID
	}
	deepest := chain
	if err := f.s.MoveCategory(ids[1], strp(deepest), 0); err == nil {
		t.Fatal("depth-exceeding move must fail")
	}
}
