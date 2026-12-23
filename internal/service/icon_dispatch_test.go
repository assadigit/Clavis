/**
 * CLAVIS — the §88 icon through the SERVICE dispatch verbs (mobile §88
 * parity): all eight write verbs carry icon end-to-end through the real
 * service + real store, and the update patch's nil-vs-empty distinction
 * is pinned at the dispatch layer exactly as the mobile's service.ts pins
 * it (strPtrOf(getStr(...), jsonPresent(...)) — absent/null keeps, "" clears).
 * Failure messages carry labels only — never values.
 */
package service

import (
	"fmt"
	"strings"
	"testing"
)

// iconOfEnv reads one item's icon out of the state envelope (helper).
func iconOfEnvItem(t *testing.T, s *Service, id string) string {
	t.Helper()
	for _, it := range s.GetState().UIState.Items {
		if it.ID == id {
			return it.Icon
		}
	}
	t.Fatalf("item %s not in state", id)
	return ""
}

// iconOfEnvGroup reads one group's icon out of the state envelope (helper).
func iconOfEnvGroup(t *testing.T, s *Service, id string) string {
	t.Helper()
	for _, g := range s.GetState().UIState.Groups {
		if g.ID == id {
			return g.Icon
		}
	}
	t.Fatalf("group %s not in state", id)
	return ""
}

// mustCreateItemWithIcon creates an item with an icon and returns its id.
func mustCreateItemWithIcon(t *testing.T, s *Service, name, icon string) string {
	t.Helper()
	res := dispatchJSON(t, s, "createItem",
		fmt.Sprintf(`{"input":{"name":%q,"icon":%q,"value":"v"}}`, name, icon))
	if res["ok"] != true {
		t.Fatalf("createItem %q failed: %v", name, res["error"])
	}
	id, _ := res["id"].(string)
	return id
}

// mustCreateGroupWithIcon creates a group with an icon and returns its id.
func mustCreateGroupWithIcon(t *testing.T, s *Service, name, icon string) string {
	t.Helper()
	res := dispatchJSON(t, s, "createGroup",
		fmt.Sprintf(`{"input":{"name":%q,"icon":%q}}`, name, icon))
	if res["ok"] != true {
		t.Fatalf("createGroup %q failed: %v", name, res["error"])
	}
	id, _ := res["id"].(string)
	return id
}

// TestDispatchCreateItemIconEndToEnd: createItem carries the icon verbatim
// through dispatch → store → state envelope (multi-byte emoji intact, and
// the payload's spaces survive — the mobile's never-trim rule).
func TestDispatchCreateItemIconEndToEnd(t *testing.T) {
	s := newTestService(t)
	id := mustCreateItemWithIcon(t, s, "With icon", " 🔑 ")
	if got := iconOfEnvItem(t, s, id); got != " 🔑 " {
		t.Fatalf("createItem icon must ride verbatim: got %q", got)
	}
}

// TestDispatchCreateGroupIconEndToEnd: createGroup carries the icon.
func TestDispatchCreateGroupIconEndToEnd(t *testing.T) {
	s := newTestService(t)
	id := mustCreateGroupWithIcon(t, s, "Group with icon", "🚀")
	if got := iconOfEnvGroup(t, s, id); got != "🚀" {
		t.Fatalf("createGroup icon must ride verbatim: got %q", got)
	}
}

// TestDispatchCreateGroupFromEnvAndDocIcon: createGroupFromEnv and
// createGroupFromDoc both carry the icon end-to-end.
func TestDispatchCreateGroupFromEnvAndDocIcon(t *testing.T) {
	s := newTestService(t)
	env := dispatchJSON(t, s, "createGroupFromEnv",
		`{"input":{"name":"Env group","icon":"🛠️","text":"TOKEN=abc\nHOST=example.com"}}`)
	if env["ok"] != true {
		t.Fatalf("createGroupFromEnv failed: %v", env["error"])
	}
	if got := iconOfEnvGroup(t, s, env["id"].(string)); got != "🛠️" {
		t.Fatalf("createGroupFromEnv icon must ride verbatim: got %q", got)
	}
	doc := dispatchJSON(t, s, "createGroupFromDoc",
		`{"input":{"name":"Doc group","icon":"📄","text":"# notes"}}`)
	if doc["ok"] != true {
		t.Fatalf("createGroupFromDoc failed: %v", doc["error"])
	}
	if got := iconOfEnvGroup(t, s, doc["id"].(string)); got != "📄" {
		t.Fatalf("createGroupFromDoc icon must ride verbatim: got %q", got)
	}
}

// TestDispatchCreateItemInGroupIcon: createItemInGroup carries the icon.
func TestDispatchCreateItemInGroupIcon(t *testing.T) {
	s := newTestService(t)
	g := mustCreateGroupWithIcon(t, s, "Holder", "")
	res := dispatchJSON(t, s, "createItemInGroup",
		fmt.Sprintf(`{"groupId":%q,"input":{"name":"Quick","icon":"📦","value":"v"}}`, g))
	if res["ok"] != true {
		t.Fatalf("createItemInGroup failed: %v", res["error"])
	}
	if got := iconOfEnvItem(t, s, res["id"].(string)); got != "📦" {
		t.Fatalf("createItemInGroup icon must ride verbatim: got %q", got)
	}
}

// TestDispatchSplitItemForGroupIcon: splitItemForGroup's patch carries the
// icon onto the split copy.
func TestDispatchSplitItemForGroupIcon(t *testing.T) {
	s := newTestService(t)
	id := mustCreateItemWithIcon(t, s, "Original", "🧩")
	g := mustCreateGroupWithIcon(t, s, "Splitter", "")
	res := dispatchJSON(t, s, "splitItemForGroup",
		fmt.Sprintf(`{"id":%q,"groupId":%q,"patch":{"icon":"🎯"}}`, id, g))
	if res["ok"] != true {
		t.Fatalf("splitItemForGroup failed: %v", res["error"])
	}
	if got := iconOfEnvItem(t, s, res["id"].(string)); got != "🎯" {
		t.Fatalf("splitItemForGroup icon must set on the copy: got %q", got)
	}
	// The original keeps its own icon (nil-vs-value distinction).
	if got := iconOfEnvItem(t, s, id); got != "🧩" {
		t.Fatalf("the original's icon must be untouched: got %q", got)
	}
}

// TestDispatchUpdatePatchIconNilVsEmpty pins THE rule at the dispatch layer:
// an absent/null icon key keeps the icon; an explicit "" clears it; a value
// replaces it — for BOTH updateItem and updateGroup (the mobile service.ts
// strPtrOf(getStr, jsonPresent) semantics, service.go's twin).
func TestDispatchUpdatePatchIconNilVsEmpty(t *testing.T) {
	s := newTestService(t)
	it := mustCreateItemWithIcon(t, s, "Pinned item", "🔒")
	g := mustCreateGroupWithIcon(t, s, "Pinned group", "🔐")

	// Absent key: keep.
	if res := dispatchJSON(t, s, "updateItem", fmt.Sprintf(`{"id":%q,"patch":{"pinned":true}}`, it)); res["ok"] != true {
		t.Fatalf("updateItem absent-icon failed: %v", res["error"])
	}
	if res := dispatchJSON(t, s, "updateGroup", fmt.Sprintf(`{"id":%q,"patch":{"pinned":true}}`, g)); res["ok"] != true {
		t.Fatalf("updateGroup absent-icon failed: %v", res["error"])
	}
	if got := iconOfEnvItem(t, s, it); got != "🔒" {
		t.Fatalf("absent icon key must keep the item icon: got %q", got)
	}
	if got := iconOfEnvGroup(t, s, g); got != "🔐" {
		t.Fatalf("absent icon key must keep the group icon: got %q", got)
	}

	// JSON null: keep (the mobile's jsonPresent treats null as present only
	// for the value getter — strPtrOf("", false) → nil → keep).
	if res := dispatchJSON(t, s, "updateItem", fmt.Sprintf(`{"id":%q,"patch":{"icon":null}}`, it)); res["ok"] != true {
		t.Fatalf("updateItem null-icon failed: %v", res["error"])
	}
	if got := iconOfEnvItem(t, s, it); got != "🔒" {
		t.Fatalf("null icon must keep the item icon: got %q", got)
	}

	// Explicit "": clear.
	if res := dispatchJSON(t, s, "updateItem", fmt.Sprintf(`{"id":%q,"patch":{"icon":""}}`, it)); res["ok"] != true {
		t.Fatalf("updateItem clear-icon failed: %v", res["error"])
	}
	if res := dispatchJSON(t, s, "updateGroup", fmt.Sprintf(`{"id":%q,"patch":{"icon":""}}`, g)); res["ok"] != true {
		t.Fatalf("updateGroup clear-icon failed: %v", res["error"])
	}
	if got := iconOfEnvItem(t, s, it); got != "" {
		t.Fatalf("empty icon must clear the item icon: got %q", got)
	}
	if got := iconOfEnvGroup(t, s, g); got != "" {
		t.Fatalf("empty icon must clear the group icon: got %q", got)
	}

	// A value: replace.
	if res := dispatchJSON(t, s, "updateItem", fmt.Sprintf(`{"id":%q,"patch":{"icon":"🌟"}}`, it)); res["ok"] != true {
		t.Fatalf("updateItem set-icon failed: %v", res["error"])
	}
	if res := dispatchJSON(t, s, "updateGroup", fmt.Sprintf(`{"id":%q,"patch":{"icon":"✨"}}`, g)); res["ok"] != true {
		t.Fatalf("updateGroup set-icon failed: %v", res["error"])
	}
	if got := iconOfEnvItem(t, s, it); got != "🌟" {
		t.Fatalf("icon value must set on the item: got %q", got)
	}
	if got := iconOfEnvGroup(t, s, g); got != "✨" {
		t.Fatalf("icon value must set on the group: got %q", got)
	}
}

// TestDispatchIconStateEnvelopeOmitEmpty: icons absent from the store stay
// absent in the dispatched state blob (omitempty), so an icon-less vault's
// state stays byte-identical to pre-icon builds.
func TestDispatchIconStateEnvelopeOmitEmpty(t *testing.T) {
	s := newTestService(t)
	mustCreateItemWithIcon(t, s, "Plain", "")
	mustCreateGroupWithIcon(t, s, "Plain group", "")
	blob := stateJSON(t, s)
	if strings.Contains(blob, `"icon"`) {
		t.Fatalf("icon key must stay absent in state when unset")
	}
}
