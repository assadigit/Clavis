/**
 * CLAVIS — category reorder (the drag-and-drop "insert between two folders"
 * move). MoveCategory is SetCategoryParent's positional sibling: it
 * re-parents a category AND places it at an explicit index among its new
 * siblings, renumbering that sibling group's sortOrder so the drop position
 * is exactly what the user saw. Same guards as SetCategoryParent (self,
 * cycles, MaxCategoryDepth); a same-parent call is a pure reorder.
 */
package store

import (
	"sort"
	"strconv"
)

// MoveCategory re-parents a category and inserts it at `index` among the
// new parent's children (0 = first child; out-of-range clamps to the end).
// The destination siblings are renumbered 0..n-1 in their new order, so the
// (sortOrder, name) display order matches the drop position deterministically.
// sortOrder is only ever compared within one sibling group, so renumbering
// one group never disturbs another folder's ordering.
func (s *Store) MoveCategory(id string, parentID *string, index int) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	if err := s.assertWritable(); err != nil {
		return err
	}
	idx := -1
	for i := range s.data.Categories {
		if s.data.Categories[i].ID == id {
			idx = i
			break
		}
	}
	if idx < 0 {
		return notFound("Category", id)
	}
	parent, err := s.resolveParentLocked(parentID)
	if err != nil {
		return err
	}
	if parent != nil {
		if *parent == id {
			return badRequest("a category cannot be its own parent")
		}
		// The new parent must not live inside the moved subtree.
		cur := parent
		for cur != nil {
			if *cur == id {
				return badRequest("cannot move a category under one of its own subcategories")
			}
			cur = s.data.categoryByID(*cur).ParentID
		}
		// Same depth rule as SetCategoryParent: depth(parent)+height(moved).
		if s.categoryDepthLocked(*parent)+s.categoryHeightLocked(id) > MaxCategoryDepth {
			return badRequest("categories cannot nest more than " + strconv.Itoa(MaxCategoryDepth) + " levels deep")
		}
	}
	// The destination siblings in display order, without the moved category;
	// clamp the requested index into [0, len(siblings)].
	siblings := s.siblingIDsLocked(parent, id)
	if index < 0 || index > len(siblings) {
		index = len(siblings)
	}
	order := make([]string, 0, len(siblings)+1)
	order = append(order, siblings[:index]...)
	order = append(order, id)
	order = append(order, siblings[index:]...)
	for pos, cid := range order {
		if c := s.data.categoryByID(cid); c != nil {
			c.SortOrder = pos
		}
	}
	s.data.Categories[idx].ParentID = parent
	return s.saveLocked(kindDaily)
}

// siblingIDsLocked returns the ids of parentID's children in display order
// (sortOrder, then name), excluding exceptID. Caller holds s.mu.
func (s *Store) siblingIDsLocked(parentID *string, exceptID string) []string {
	kids := []*Category{}
	for i := range s.data.Categories {
		c := &s.data.Categories[i]
		if c.ID == exceptID {
			continue
		}
		if (parentID == nil && c.ParentID == nil) ||
			(parentID != nil && c.ParentID != nil && *c.ParentID == *parentID) {
			kids = append(kids, c)
		}
	}
	sort.Slice(kids, func(a, b int) bool {
		if kids[a].SortOrder != kids[b].SortOrder {
			return kids[a].SortOrder < kids[b].SortOrder
		}
		return kids[a].Name < kids[b].Name
	})
	out := make([]string, len(kids))
	for i, c := range kids {
		out[i] = c.ID
	}
	return out
}
