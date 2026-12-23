/**
 * CLAVIS — entry reorder (the drag-and-drop "insert between two entries"
 * move, v1.21.0). MoveEntry is MoveCategory's entry twin: it re-parents an
 * item or group AND places it at an explicit index among its new siblings
 * (the same folder's other same-kind entries, or the top level's),
 * renumbering that sibling group's sortOrder 0..n-1 so the drop position
 * is exactly what the user saw. Groups and items order independently
 * within one folder — the tree renders each kind as its own segment, so a
 * group's index counts only groups and an item's index counts only items.
 * Parent, order and timestamps land in ONE save (atomic).
 */
package store

import (
	"sort"
	"time"
)

// MoveEntry re-parents an item or group and inserts it at `index` among
// the new folder's same-kind entries (0 = first; out-of-range clamps to
// the end). The destination siblings are renumbered 0..n-1 in their new
// order, so the (explicitOrder → rank) display order matches the drop
// position deterministically. Absent sortOrder (= 0) means "never
// ordered": those entries keep the finding rank (pinned → useCount →
// lastUsedAt → name) behind every explicitly ordered one, so pre-reorder
// vaults keep today's rendering until the user's first drag.
func (s *Store) MoveEntry(kind EntryKind, id string, categoryID *string, index int) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	if err := s.assertWritable(); err != nil {
		return err
	}
	if kind != KindItem && kind != KindGroup {
		return badRequest("kind must be \"item\" or \"group\"")
	}
	parent, err := s.resolveParentLocked(categoryID)
	if err != nil {
		return err
	}
	if kind == KindItem {
		item := s.findItem(id)
		if item == nil {
			return notFound("Item", id)
		}
		siblings := s.entrySiblingsLocked(KindItem, parent, id)
		if index < 0 || index > len(siblings) {
			index = len(siblings)
		}
		order := make([]string, 0, len(siblings)+1)
		order = append(order, siblings[:index]...)
		order = append(order, id)
		order = append(order, siblings[index:]...)
		for pos, eid := range order {
			if e := s.findItem(eid); e != nil {
				e.SortOrder = pos + 1 // 1-based: 0 stays "never ordered"
			}
		}
		item.CategoryID = parent
		item.UpdatedAt = NowISO(s.now())
		return s.saveLocked(kindDaily)
	}
	group := s.findGroup(id)
	if group == nil {
		return notFound("Group", id)
	}
	siblings := s.entrySiblingsLocked(KindGroup, parent, id)
	if index < 0 || index > len(siblings) {
		index = len(siblings)
	}
	order := make([]string, 0, len(siblings)+1)
	order = append(order, siblings[:index]...)
	order = append(order, id)
	order = append(order, siblings[index:]...)
	for pos, eid := range order {
		if e := s.findGroup(eid); e != nil {
			e.SortOrder = pos + 1 // 1-based: 0 stays "never ordered"
		}
	}
	group.CategoryID = parent
	group.UpdatedAt = NowISO(s.now())
	return s.saveLocked(kindDaily)
}

// entrySiblingsLocked returns the ids of parentID's same-kind live entries
// in display order (explicit sortOrder first, then the finding rank for
// entries that never carried an order), excluding exceptID. Caller holds
// s.mu.
func (s *Store) entrySiblingsLocked(kind EntryKind, parentID *string, exceptID string) []string {
	type sibling struct {
		id    string
		order int
		pin   bool
		use   int
		used  int64
		name  string
	}
	kids := []sibling{}
	collect := func(id string, catID *string, deleted *string, order int, pin bool, use int, lastUsed *string, name string) {
		if id == exceptID || deleted != nil || !sameParent(catID, parentID) {
			return
		}
		var used int64
		if lastUsed != nil {
			if t, err := time.Parse(time.RFC3339Nano, *lastUsed); err == nil {
				used = t.Unix()
			}
		}
		kids = append(kids, sibling{id: id, order: order, pin: pin, use: use, used: used, name: name})
	}
	if kind == KindItem {
		for i := range s.data.Items {
			it := &s.data.Items[i]
			collect(it.ID, it.CategoryID, it.DeletedAt, it.SortOrder, it.Pinned, it.UseCount, it.LastUsedAt, it.Name)
		}
	} else {
		for i := range s.data.Groups {
			gr := &s.data.Groups[i]
			collect(gr.ID, gr.CategoryID, gr.DeletedAt, gr.SortOrder, gr.Pinned, gr.UseCount, gr.LastUsedAt, gr.Name)
		}
	}
	sort.SliceStable(kids, func(a, b int) bool {
		ea, eb := kids[a].order > 0, kids[b].order > 0
		if ea != eb {
			return ea // explicitly ordered entries before never-ordered ones
		}
		if ea && kids[a].order != kids[b].order {
			return kids[a].order < kids[b].order
		}
		/* Both never ordered (or equal explicit): the finding rank —
		 * pinned → useCount → lastUsedAt → name (search.ts's
		 * compareEntries, the flat list's own order). */
		if kids[a].pin != kids[b].pin {
			return kids[a].pin
		}
		if kids[a].use != kids[b].use {
			return kids[a].use > kids[b].use
		}
		if kids[a].used != kids[b].used {
			return kids[a].used > kids[b].used
		}
		return kids[a].name < kids[b].name
	})
	out := make([]string, len(kids))
	for i, k := range kids {
		out[i] = k.id
	}
	return out
}

// sameParent reports whether two category pointers name the same folder
// (both nil = the top level).
func sameParent(a, b *string) bool {
	if a == nil || b == nil {
		return a == b
	}
	return *a == *b
}
