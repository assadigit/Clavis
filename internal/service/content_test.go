/**
 * CLAVIS — the §71 W2 service-surface tests (v1.26.0): the
 * "contentMatches" dispatch action (the ids-only seam the frontend's
 * instant engine rides) and the "searchRedact" settings patch (the
 * showLast4 updateSettings shape).
 *
 * The ids-not-snippets proof lives here: the response map carries EXACTLY
 * {ok, ids} — never a value, never the matched text, never a state embed
 * (read-only actions emit nothing) — so nothing about the vault's content
 * can cross to the webview through this path (§59 search-only amendment).
 */
package service

import (
	"sort"
	"testing"
)

func TestContentMatchesDispatchIdsOnly(t *testing.T) {
	s := newTestService(t)
	// Two live items whose values carry words that appear NOWHERE else.
	idA := mustCreateItem(t, s, "Unrelated name", "postgres://prod-db-7.example.internal", true)
	idB := mustCreateItem(t, s, "Also unrelated", "rotate the staging tokens every ninety days", true)

	res := dispatchJSON(t, s, "contentMatches", `{"query":"prod-db-7"}`)
	if res["ok"] != true {
		t.Fatalf("contentMatches failed: %v", res["error"])
	}
	rawIds, ok := res["ids"].([]string)
	if !ok {
		t.Fatalf("ids must be a plain string list (ids only): %T", res["ids"])
	}
	if len(rawIds) != 1 || rawIds[0] != idA {
		t.Fatalf("ids = %v, want [%s]", rawIds, idA)
	}

	// The §59 envelope: the response carries EXACTLY {ok, ids} — no value,
	// no matched text, no state. This is the payload-shape proof.
	keys := make([]string, 0, len(res))
	for k := range res {
		keys = append(keys, k)
	}
	sort.Strings(keys)
	if len(keys) != 2 || keys[0] != "ids" || keys[1] != "ok" {
		t.Fatalf("response keys = %v, want exactly [ids ok]", keys)
	}

	// A group document matches too (a document group carries the text).
	res = dispatchJSON(t, s, "createGroupFromDoc", `{"input":{"name":"Doc group","isSecret":true,"text":"rotate the staging tokens every ninety days"}}`)
	docID, _ := res["id"].(string)
	if res["ok"] != true || docID == "" {
		t.Fatalf("createGroupFromDoc failed: %v", res["error"])
	}
	res = dispatchJSON(t, s, "contentMatches", `{"query":"ninety"}`)
	rawIds, ok = res["ids"].([]string)
	if !ok {
		t.Fatalf("ids must be a plain string list: %T", res["ids"])
	}
	found := map[string]bool{}
	for _, id := range rawIds {
		found[id] = true
	}
	if !found[idB] || !found[docID] {
		t.Fatalf("ninety must content-match the item %s and the doc group %s, got %v", idB, docID, rawIds)
	}

	// An unknown word matches nothing.
	if res := dispatchJSON(t, s, "contentMatches", `{"query":"zzz-no-such-word"}`); len(res["ids"].([]string)) != 0 {
		t.Fatalf("no-match query must return an empty id list")
	}
}

func TestUpdateSettingsSearchRedactPatch(t *testing.T) {
	s := newTestService(t)
	// DEFAULT OFF — the owner-chosen default.
	if s.GetState().UIState.Settings.SearchRedact {
		t.Fatalf("searchRedact default = true, want false")
	}
	// The flip ON rides the showLast4 updateSettings shape.
	if res := dispatchJSON(t, s, "updateSettings", `{"patch":{"searchRedact":true}}`); res["ok"] != true {
		t.Fatalf("updateSettings(searchRedact on) failed: %v", res["error"])
	}
	if !s.GetState().UIState.Settings.SearchRedact {
		t.Fatalf("searchRedact = false after the ON patch")
	}
	// The flip OFF restores the default.
	if res := dispatchJSON(t, s, "updateSettings", `{"patch":{"searchRedact":false}}`); res["ok"] != true {
		t.Fatalf("updateSettings(searchRedact off) failed: %v", res["error"])
	}
	if s.GetState().UIState.Settings.SearchRedact {
		t.Fatalf("searchRedact = true after the OFF patch")
	}
}
