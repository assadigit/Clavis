/**
 * CLAVIS — UX Round 13 (the owner's e34 report): the Recent view's Clear
 * verb's store-side pins. ClearRecents wipes every LIVE entry's recency
 * stamp (lastUsedAt → nil), DELIBERATELY keeps the lifetime useCount (a
 * per-entry fact, not a list), skips deleted entries, and no-ops on an
 * empty or read-only store.
 */
package store

import (
	"strings"
	"testing"
	"time"
)

func TestClearRecentsWipesStampsKeepsCounts(t *testing.T) {
	f := newFixture(t)
	a := mustItem(t, f.s, "A", "v")
	g := mustGroup(t, f.s, "Env", a.ID)
	for i := 0; i < 3; i++ {
		f.advance(time.Minute)
		if err := f.s.MarkUsed(KindItem, a.ID); err != nil {
			t.Fatalf("MarkUsed item: %v", err)
		}
	}
	f.advance(time.Minute)
	if err := f.s.MarkUsed(KindGroup, g.ID); err != nil {
		t.Fatalf("MarkUsed group: %v", err)
	}

	if err := f.s.ClearRecents(); err != nil {
		t.Fatalf("ClearRecents: %v", err)
	}
	st := f.s.State()
	for _, it := range st.Data.Items {
		if it.ID != a.ID {
			continue
		}
		if it.LastUsedAt != nil {
			t.Error("ClearRecents must wipe the item's lastUsedAt")
		}
		if it.UseCount != 3 {
			t.Errorf("ClearRecents must keep the item's useCount, got %d", it.UseCount)
		}
	}
	for _, gr := range st.Data.Groups {
		if gr.ID != g.ID {
			continue
		}
		if gr.LastUsedAt != nil {
			t.Error("ClearRecents must wipe the group's lastUsedAt")
		}
		if gr.UseCount != 1 {
			t.Errorf("ClearRecents must keep the group's useCount, got %d", gr.UseCount)
		}
	}
	/* The persisted vault carries the wipe too (the Recent view and the
	   sidebar count read it back on the next boot). */
	data := readDataFile(t, f.dir)
	if !strings.Contains(data, `"lastUsedAt": null`) {
		t.Errorf("the cleared vault must persist null stamps:\n%s", data)
	}
	if !strings.Contains(data, `"useCount": 3`) {
		t.Errorf("the lifetime useCount must persist through the clear:\n%s", data)
	}
}

func TestClearRecentsSparesDeletedAndNoopsEmpty(t *testing.T) {
	f := newFixture(t)
	a := mustItem(t, f.s, "A", "v")
	if err := f.s.MarkUsed(KindItem, a.ID); err != nil {
		t.Fatalf("MarkUsed: %v", err)
	}
	if _, err := f.s.DeleteEntry(KindItem, a.ID); err != nil {
		t.Fatalf("DeleteEntry: %v", err)
	}
	/* A deleted entry's stamp is untouched (invisible either way — the
	   tombstone owns it; ClearRecents only walks the live set). */
	if err := f.s.ClearRecents(); err != nil {
		t.Fatalf("ClearRecents with only deleted recents: %v", err)
	}
	st := f.s.State()
	for _, it := range st.Data.Items {
		if it.ID == a.ID && it.LastUsedAt == nil {
			t.Error("the deleted entry's stamp must stay (it dies with the tombstone)")
		}
	}
	/* An empty clear (nothing live stamped) is a no-op, never an error. */
	if err := f.s.ClearRecents(); err != nil {
		t.Fatalf("ClearRecents on an empty recents set: %v", err)
	}
}

func TestClearRecentsThenReuseRestamps(t *testing.T) {
	f := newFixture(t)
	a := mustItem(t, f.s, "A", "v")
	if err := f.s.MarkUsed(KindItem, a.ID); err != nil {
		t.Fatalf("MarkUsed: %v", err)
	}
	if err := f.s.ClearRecents(); err != nil {
		t.Fatalf("ClearRecents: %v", err)
	}
	/* The next copy re-stamps: the Recent view refills with use. */
	f.advance(time.Minute)
	if err := f.s.MarkUsed(KindItem, a.ID); err != nil {
		t.Fatalf("MarkUsed after clear: %v", err)
	}
	st := f.s.State()
	for _, it := range st.Data.Items {
		if it.ID == a.ID {
			if it.LastUsedAt == nil {
				t.Error("MarkUsed after ClearRecents must re-stamp lastUsedAt")
			}
			if it.UseCount != 2 {
				t.Errorf("useCount must keep accumulating across the clear, got %d", it.UseCount)
			}
		}
	}
}
