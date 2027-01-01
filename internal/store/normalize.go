/**
 * CLAVIS — lenient loading (mirrors the reference normalizeVault).
 *
 * Arbitrary parsed JSON is coerced into a valid VaultData; anything that does
 * not even look like a vault returns ok=false (corrupt-file path, §4.4).
 * SECURITY: values pass through; they are never logged here.
 */
package store

import (
	"strings"

	"github.com/google/uuid"
)

func normStr(v any) string {
	if s, ok := v.(string); ok {
		return s
	}
	return ""
}

func normBool(v any, def bool) bool {
	if b, ok := v.(bool); ok {
		return b
	}
	return def
}

func normStrPtr(v any) *string {
	if s, ok := v.(string); ok {
		return &s
	}
	return nil
}

func normStrArr(v any) []string {
	arr, ok := v.([]any)
	if !ok {
		return []string{}
	}
	out := make([]string, 0, len(arr))
	for _, x := range arr {
		if s, ok := x.(string); ok {
			out = append(out, s)
		}
	}
	return out
}

// normCustomFields coerces an item's `fields` array (v1.17.0 §59): each
// entry keeps its name/value strings (non-strings become ""), order is
// preserved, duplicates are allowed. A missing or non-array value yields
// nil — the omitempty key stays absent, so old vaults re-save byte-exact.
func normCustomFields(v any) []CustomField {
	arr, ok := v.([]any)
	if !ok {
		return nil
	}
	out := make([]CustomField, 0, len(arr))
	for _, x := range arr {
		m, ok := x.(map[string]any)
		if !ok {
			continue
		}
		// The custom-fields round: the per-field emoji (§88 verbatim).
		out = append(out, CustomField{Name: normStr(m["name"]), Value: normStr(m["value"]), Icon: normStr(m["icon"])})
	}
	if len(out) == 0 {
		return nil
	}
	return out
}

// NormalizeVault coerces arbitrary parsed JSON into a valid VaultData.
func NormalizeVault(parsed any, appVersion string, nowISO string, newID func() string) (VaultData, bool) {
	raw, ok := parsed.(map[string]any)
	if !ok {
		return VaultData{}, false
	}
	sv, ok := raw["schemaVersion"].(float64)
	if !ok {
		return VaultData{}, false
	}
	if _, ok := raw["items"].([]any); !ok {
		return VaultData{}, false
	}
	if _, ok := raw["groups"].([]any); !ok {
		return VaultData{}, false
	}
	if _, ok := raw["categories"].([]any); !ok {
		return VaultData{}, false
	}

	settings := DefaultSettings()
	if sm, ok := raw["settings"].(map[string]any); ok {
		if s := normStr(sm["shortcut"]); strings.TrimSpace(s) != "" {
			settings.Shortcut = s
		}
		settings.StartWithWindows = normBool(sm["startWithWindows"], settings.StartWithWindows)
		settings.SolidMode = normBool(sm["solidMode"], settings.SolidMode)
		if gi, ok := sm["glassIntensity"].(float64); ok {
			g := int(gi)
			if g < 0 {
				g = 0
			}
			if g > 100 {
				g = 100
			}
			settings.GlassIntensity = g
		}
		settings.ShowLast4 = normBool(sm["showLast4"], settings.ShowLast4)
		// §71 W2 (v1.26.0): the search-scope toggle — absent/false = the
		// full-content search (the default); true = today's §59
		// metadata-only index. The showLast4 normBool shape exactly.
		settings.SearchRedact = normBool(sm["searchRedact"], settings.SearchRedact)
		// UX Round 2 S3 (U20): what the global shortcut opens — "manager"
		// stays, everything else (absent, "", "popup", garbage) is the ""
		// default = the popup (old vaults load clean; the key drops on the
		// next save unless the choice is manager).
		if sv, ok := sm["shortcutOpens"].(string); ok {
			settings.ShortcutOpens = NormalizeShortcutOpens(sv)
		}
		// UX Round 3 S3 (U25): the Manager's column widths — clamped into
		// range on load (a hand-edited vault cannot smuggle a degenerate
		// layout in); absent/<=0 stays 0, the omitempty default that the
		// frontend's normalizer turns into today's token-math widths. Old
		// vaults (no keys) load clean and stay byte-identical.
		if sv, ok := sm["sidebarWidth"].(float64); ok {
			settings.SidebarWidth = ClampSidebarWidth(int(sv))
		}
		if lv, ok := sm["listWidth"].(float64); ok {
			settings.ListWidth = ClampListWidth(int(lv))
		}
		// The security protocol's app-lock block (docs/specs/security-
		// protocol.md): the enabled flag, the verifier (a string — never
		// validated here beyond shape, the verify path rejects malformed
		// verifiers by answering false), and the clamped idle window. A
		// vault written without the keys (every pre-lock vault) keeps the
		// zero values — the lock off, byte-identical load.
		settings.SecurityLockEnabled = normBool(sm["securityLockEnabled"], settings.SecurityLockEnabled)
		if hv, ok := sm["securityPinHash"].(string); ok {
			settings.SecurityPinHash = hv
		}
		if im, ok := sm["securityIdleMinutes"].(float64); ok {
			settings.SecurityIdleMinutes = ClampSecurityIdleMinutes(int(im))
		}
		if mb, ok := sm["managerBounds"].(map[string]any); ok {
			x, _ := mb["x"].(float64)
			y, _ := mb["y"].(float64)
			w, _ := mb["w"].(float64)
			h, _ := mb["h"].(float64)
			settings.ManagerBounds = &ManagerBounds{X: int(x), Y: int(y), W: int(w), H: int(h)}
		} else {
			settings.ManagerBounds = nil
		}
	}

	num := func(v any) int {
		if f, ok := v.(float64); ok {
			return int(f)
		}
		return 0
	}

	items := []Item{}
	for _, it := range raw["items"].([]any) {
		i, ok := it.(map[string]any)
		if !ok {
			continue
		}
		id := normStr(i["id"])
		if id == "" {
			id = newID()
		}
		items = append(items, Item{
			ID:         id,
			Name:       normStr(i["name"]),
			Icon:       normStr(i["icon"]),     // §88, learned v1.17.0 §59
			IconName:   normStr(i["iconName"]), // U21, learned v1.32.0 (stray names ride verbatim — the frontend falls back)
			Key:        normStr(i["key"]),
			Value:      normStr(i["value"]),
			Note:       normStr(i["note"]),
			CategoryID: normStrPtr(i["categoryId"]),
			Tags:       normStrArr(i["tags"]),
			IsSecret:   normBool(i["isSecret"], true),
			Shared:     normBool(i["shared"], false),
			Fields:     normCustomFields(i["fields"]),                 // v1.17.0 §59
			Visibility: NormalizeVisibility(normStr(i["visibility"])), // v1.17.0 §59
			Pinned:     normBool(i["pinned"], false),
			UseCount:   num(i["useCount"]),
			LastUsedAt: normStrPtr(i["lastUsedAt"]),
			CreatedAt:  orNow(normStr(i["createdAt"]), nowISO),
			UpdatedAt:  orNow(normStr(i["updatedAt"]), nowISO),
			DeletedAt:  normStrPtr(i["deletedAt"]),
			SortOrder:  num(i["sortOrder"]), // v1.21.0 manual order
		})
	}

	groups := []Group{}
	for _, g := range raw["groups"].([]any) {
		gr, ok := g.(map[string]any)
		if !ok {
			continue
		}
		id := normStr(gr["id"])
		if id == "" {
			id = newID()
		}
		// Mode (v1.5.0 §40): only the exact "document" value switches a
		// group to whole-document mode; everything else — missing, "" or a
		// hand-edited value — is a classic items group. The document text
		// itself passes through untouched (byte-exact, no trimming).
		mode := normStr(gr["mode"])
		if mode != GroupModeDocument {
			mode = ""
		}
		groups = append(groups, Group{
			ID:         id,
			Name:       normStr(gr["name"]),
			Icon:       normStr(gr["icon"]),     // §88, learned v1.17.0 §59
			IconName:   normStr(gr["iconName"]), // U21, learned v1.32.0
			CategoryID: normStrPtr(gr["categoryId"]),
			Tags:       normStrArr(gr["tags"]),
			ItemIDs:    normStrArr(gr["itemIds"]),
			Mode:       mode,
			Document:   normStr(gr["document"]),
			IsSecret:   normBool(gr["isSecret"], false),
			Pinned:     normBool(gr["pinned"], false),
			UseCount:   num(gr["useCount"]),
			LastUsedAt: normStrPtr(gr["lastUsedAt"]),
			CreatedAt:  orNow(normStr(gr["createdAt"]), nowISO),
			UpdatedAt:  orNow(normStr(gr["updatedAt"]), nowISO),
			DeletedAt:  normStrPtr(gr["deletedAt"]),
			SortOrder:  num(gr["sortOrder"]), // v1.21.0 manual order
		})
	}

	categories := []Category{}
	for _, c := range raw["categories"].([]any) {
		cat, ok := c.(map[string]any)
		if !ok {
			continue
		}
		id := normStr(cat["id"])
		if id == "" {
			id = newID()
		}
		categories = append(categories, Category{
			ID:        id,
			Name:      normStr(cat["name"]),
			SortOrder: num(cat["sortOrder"]),
			ParentID:  normStrPtr(cat["parentId"]),
			Pinned:    normBool(cat["pinned"], false),
			Icon:      normStr(cat["icon"]),     // UX Round 17 D5, learned 2027-01-01 (§88 verbatim)
			IconName:  normStr(cat["iconName"]), // UX Round 17 D5 (stray names ride verbatim — the frontend falls back)
		})
	}
	sanitizeCategoryTree(categories)

	return VaultData{
		SchemaVersion: int(sv),
		AppVersion:    orNow(normStr(raw["appVersion"]), appVersion),
		Encryption:    Encryption{Enabled: false},
		Settings:      settings,
		Categories:    categories,
		Items:         items,
		Groups:        groups,
	}, true
}

func orNow(s, fallback string) string {
	if s == "" {
		return fallback
	}
	return s
}

// sanitizeCategoryTree repairs broken nesting that could only come from a
// hand-edited or third-party file (v1.4.0, DECISIONS.md §41): dangling
// parent ids, self-parents, cycles, and chains deeper than MaxCategoryDepth
// all drop to the closest surviving ancestor (or top level). It runs in
// place on the slice loaded by NormalizeVault, before anything else sees it.
func sanitizeCategoryTree(cats []Category) {
	byID := make(map[string]int, len(cats))
	for i := range cats {
		byID[cats[i].ID] = i
	}
	// resolved reports whether cat's parent chain is sound, memoized via
	// a tri-state map so each node is walked at most once per outcome.
	const (
		unknown = 0
		broken  = 1
		sound   = 2
	)
	state := make(map[string]int, len(cats))
	var resolve func(i int, seen map[string]bool) int
	resolve = func(i int, seen map[string]bool) int {
		switch state[cats[i].ID] {
		case sound:
			return sound
		case broken:
			return broken
		}
		if seen[cats[i].ID] {
			return broken // cycle
		}
		seen[cats[i].ID] = true
		if cats[i].ParentID == nil {
			state[cats[i].ID] = sound
			return sound
		}
		p, ok := byID[*cats[i].ParentID]
		if !ok || p == i {
			state[cats[i].ID] = broken
			return broken
		}
		if resolve(p, seen) == broken {
			state[cats[i].ID] = broken
			return broken
		}
		state[cats[i].ID] = sound
		return sound
	}
	for i := range cats {
		if resolve(i, map[string]bool{}) == broken {
			cats[i].ParentID = nil
		}
	}
	// Depth pass: sound chains can still be deeper than the cap (e.g. a
	// long hand-written chain). Every over-deep category lifts one level
	// per pass (to its grandparent); repeat until stable — total depth
	// strictly decreases, so this terminates. Cycles/dangles are already
	// gone, so the upward walks are safe.
	for changed := true; changed; {
		changed = false
		for i := range cats {
			if cats[i].ParentID == nil {
				continue
			}
			d, cur := 1, i
			for cats[cur].ParentID != nil && d <= MaxCategoryDepth+1 {
				cur = byID[*cats[cur].ParentID]
				d++
			}
			if d > MaxCategoryDepth {
				// lift one level: parent := grandparent
				pid := *cats[i].ParentID
				cats[i].ParentID = cats[byID[pid]].ParentID
				changed = true
			}
		}
	}
}

// NewUUID is the ID generator (UUID v4).
func NewUUID() string { return uuid.NewString() }
