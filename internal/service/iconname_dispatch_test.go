/**
 * CLAVIS — the curated lucide iconName through the SERVICE dispatch verbs
 * (UX Round 2 §3.16/U21, v1.32.0): the same wire coverage as the §88 icon —
 * create carries it end-to-end, the update patch's nil-vs-empty distinction
 * holds at the dispatch layer, and omitempty keeps unset names out of the
 * state blob (old-build byte-identity). Failure messages carry labels only.
 */
package service

import (
	"fmt"
	"strings"
	"testing"
)

// iconNameOfEnvItem reads one item's iconName out of the state envelope (helper).
func iconNameOfEnvItem(t *testing.T, s *Service, id string) string {
	t.Helper()
	for _, it := range s.GetState().UIState.Items {
		if it.ID == id {
			return it.IconName
		}
	}
	t.Fatalf("item %s not in state", id)
	return ""
}

// iconNameOfEnvGroup reads one group's iconName out of the state envelope (helper).
func iconNameOfEnvGroup(t *testing.T, s *Service, id string) string {
	t.Helper()
	for _, g := range s.GetState().UIState.Groups {
		if g.ID == id {
			return g.IconName
		}
	}
	t.Fatalf("group %s not in state", id)
	return ""
}

// mustCreateItemWithIconName creates an item with an iconName, returns its id.
func mustCreateItemWithIconName(t *testing.T, s *Service, name, iconName string) string {
	t.Helper()
	res := dispatchJSON(t, s, "createItem",
		fmt.Sprintf(`{"input":{"name":%q,"iconName":%q,"value":"v"}}`, name, iconName))
	if res["ok"] != true {
		t.Fatalf("createItem %q failed: %v", name, res["error"])
	}
	id, _ := res["id"].(string)
	return id
}

// TestDispatchCreateItemIconNameEndToEnd: createItem carries the iconName
// verbatim through dispatch → store → state envelope — including a name that
// is NOT in the curated pack (a stray name rides verbatim; the frontend
// renders the type-glyph fallback, the vault never launders it away).
func TestDispatchCreateItemIconNameEndToEnd(t *testing.T) {
	s := newTestService(t)
	id := mustCreateItemWithIconName(t, s, "With icon name", "Utensils")
	if got := iconNameOfEnvItem(t, s, id); got != "Utensils" {
		t.Fatalf("createItem iconName must ride verbatim: got %q", got)
	}
	stray := mustCreateItemWithIconName(t, s, "Stray name", "NotALucideName")
	if got := iconNameOfEnvItem(t, s, stray); got != "NotALucideName" {
		t.Fatalf("a stray iconName must ride verbatim: got %q", got)
	}
}

// TestDispatchCreateGroupIconNameEndToEnd: all three group-create verbs carry
// the iconName end-to-end.
func TestDispatchCreateGroupIconNameEndToEnd(t *testing.T) {
	s := newTestService(t)
	res := dispatchJSON(t, s, "createGroup", `{"input":{"name":"Plain","iconName":"Rocket"}}`)
	if res["ok"] != true {
		t.Fatalf("createGroup failed: %v", res["error"])
	}
	if got := iconNameOfEnvGroup(t, s, res["id"].(string)); got != "Rocket" {
		t.Fatalf("createGroup iconName must ride verbatim: got %q", got)
	}
	env := dispatchJSON(t, s, "createGroupFromEnv",
		`{"input":{"name":"Env","iconName":"Wrench","text":"TOKEN=abc"}}`)
	if env["ok"] != true {
		t.Fatalf("createGroupFromEnv failed: %v", env["error"])
	}
	if got := iconNameOfEnvGroup(t, s, env["id"].(string)); got != "Wrench" {
		t.Fatalf("createGroupFromEnv iconName must ride verbatim: got %q", got)
	}
	doc := dispatchJSON(t, s, "createGroupFromDoc",
		`{"input":{"name":"Doc","iconName":"FileText","text":"# notes"}}`)
	if doc["ok"] != true {
		t.Fatalf("createGroupFromDoc failed: %v", doc["error"])
	}
	if got := iconNameOfEnvGroup(t, s, doc["id"].(string)); got != "FileText" {
		t.Fatalf("createGroupFromDoc iconName must ride verbatim: got %q", got)
	}
}

// TestDispatchUpdatePatchIconNameNilVsEmpty pins the patch rule at the
// dispatch layer: absent/null keeps, "" clears, a value replaces — for BOTH
// updateItem and updateGroup (the §88 strPtrOf semantics, IconName's twin).
func TestDispatchUpdatePatchIconNameNilVsEmpty(t *testing.T) {
	s := newTestService(t)
	it := mustCreateItemWithIconName(t, s, "Pinned item", "Key")
	g := dispatchJSON(t, s, "createGroup", `{"input":{"name":"G","iconName":"Tag"}}`)
	if g["ok"] != true {
		t.Fatalf("createGroup failed: %v", g["error"])
	}
	gid, _ := g["id"].(string)

	// Absent key: keep.
	if res := dispatchJSON(t, s, "updateItem", fmt.Sprintf(`{"id":%q,"patch":{"pinned":true}}`, it)); res["ok"] != true {
		t.Fatalf("updateItem absent failed: %v", res["error"])
	}
	if res := dispatchJSON(t, s, "updateGroup", fmt.Sprintf(`{"id":%q,"patch":{"pinned":true}}`, gid)); res["ok"] != true {
		t.Fatalf("updateGroup absent failed: %v", res["error"])
	}
	if got := iconNameOfEnvItem(t, s, it); got != "Key" {
		t.Fatalf("absent iconName must keep the item's: got %q", got)
	}
	if got := iconNameOfEnvGroup(t, s, gid); got != "Tag" {
		t.Fatalf("absent iconName must keep the group's: got %q", got)
	}

	// JSON null: keep.
	if res := dispatchJSON(t, s, "updateItem", fmt.Sprintf(`{"id":%q,"patch":{"iconName":null}}`, it)); res["ok"] != true {
		t.Fatalf("updateItem null failed: %v", res["error"])
	}
	if got := iconNameOfEnvItem(t, s, it); got != "Key" {
		t.Fatalf("null iconName must keep: got %q", got)
	}

	// Explicit "": clear.
	if res := dispatchJSON(t, s, "updateItem", fmt.Sprintf(`{"id":%q,"patch":{"iconName":""}}`, it)); res["ok"] != true {
		t.Fatalf("updateItem clear failed: %v", res["error"])
	}
	if res := dispatchJSON(t, s, "updateGroup", fmt.Sprintf(`{"id":%q,"patch":{"iconName":""}}`, gid)); res["ok"] != true {
		t.Fatalf("updateGroup clear failed: %v", res["error"])
	}
	if got := iconNameOfEnvItem(t, s, it); got != "" {
		t.Fatalf("empty iconName must clear the item's: got %q", got)
	}
	if got := iconNameOfEnvGroup(t, s, gid); got != "" {
		t.Fatalf("empty iconName must clear the group's: got %q", got)
	}

	// A value: replace.
	if res := dispatchJSON(t, s, "updateItem", fmt.Sprintf(`{"id":%q,"patch":{"iconName":"Star"}}`, it)); res["ok"] != true {
		t.Fatalf("updateItem set failed: %v", res["error"])
	}
	if res := dispatchJSON(t, s, "updateGroup", fmt.Sprintf(`{"id":%q,"patch":{"iconName":"Sparkles"}}`, gid)); res["ok"] != true {
		t.Fatalf("updateGroup set failed: %v", res["error"])
	}
	if got := iconNameOfEnvItem(t, s, it); got != "Star" {
		t.Fatalf("iconName value must set on the item: got %q", got)
	}
	if got := iconNameOfEnvGroup(t, s, gid); got != "Sparkles" {
		t.Fatalf("iconName value must set on the group: got %q", got)
	}
}

// TestDispatchCreateItemInGroupIconName: createItemInGroup carries it too.
func TestDispatchCreateItemInGroupIconName(t *testing.T) {
	s := newTestService(t)
	g := dispatchJSON(t, s, "createGroup", `{"input":{"name":"Holder"}}`)
	if g["ok"] != true {
		t.Fatalf("createGroup failed: %v", g["error"])
	}
	res := dispatchJSON(t, s, "createItemInGroup",
		fmt.Sprintf(`{"groupId":%q,"input":{"name":"Quick","iconName":"Carrot","value":"v"}}`, g["id"].(string)))
	if res["ok"] != true {
		t.Fatalf("createItemInGroup failed: %v", res["error"])
	}
	if got := iconNameOfEnvItem(t, s, res["id"].(string)); got != "Carrot" {
		t.Fatalf("createItemInGroup iconName must ride verbatim: got %q", got)
	}
}

// TestDispatchIconNameStateEnvelopeOmitEmpty: unset iconNames stay absent
// from the dispatched state blob, so an icon-name-less vault's state stays
// byte-identical to pre-U21 builds (the additive-only rule).
func TestDispatchIconNameStateEnvelopeOmitEmpty(t *testing.T) {
	s := newTestService(t)
	mustCreateItemWithIconName(t, s, "Plain", "")
	if res := dispatchJSON(t, s, "createGroup", `{"input":{"name":"Plain group"}}`); res["ok"] != true {
		t.Fatalf("createGroup failed: %v", res["error"])
	}
	blob := stateJSON(t, s)
	if strings.Contains(blob, `"iconName"`) {
		t.Fatalf("iconName key must stay absent in state when unset")
	}
}
