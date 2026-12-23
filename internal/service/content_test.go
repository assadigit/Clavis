/**
 * CLAVIS — the §71 W2 service-surface tests (v1.26.0), S3-extended
 * (UX Round 2, U18/U19) then S4-WIDENED (UX Round 3, U33, spec §3.12):
 * the "contentMatches" dispatch action (the seam the frontend's instant
 * engine rides) and the "searchRedact" settings patch (the showLast4
 * updateSettings shape).
 *
 * The envelope proof lives here, at the seam: the response map carries
 * EXACTLY {ok, ids, snippets} — the ids stay a plain string list, and
 * (the S4 widening, the owner's "I want exactly this") the snippets
 * object holds an entry for EVERY content hit — secret values, masked
 * items and group document bodies included, each bounded to the snippet
 * window (radius 32, first match, rune ranges). No state embed, no
 * value bytes BEYOND the bounded window. With "Redact content from
 * search" ON the service answers NOTHING on this seam (the S3
 * server-side gate — the frontend's never-calls rule was the W2 half;
 * this is the belt to its braces; re-pinned below for the widened
 * answer).
 *
 * The snippet assertions ride a JSON round-trip of the response — the
 * exact shape the webview receives (the tag names "text"/"ranges" are
 * the frontend's contract, pinned here).
 */
package service

import (
	"encoding/json"
	"sort"
	"strings"
	"testing"
)

// wireShape marshals a dispatch response and reads it back as generic
// JSON — the exact object the webview's call() seam receives.
func wireShape(t *testing.T, res map[string]any) map[string]any {
	t.Helper()
	b, err := json.Marshal(res)
	if err != nil {
		t.Fatalf("marshal: %v", err)
	}
	var out map[string]any
	if err := json.Unmarshal(b, &out); err != nil {
		t.Fatalf("unmarshal: %v", err)
	}
	return out
}

func TestContentMatchesDispatchEnvelope(t *testing.T) {
	s := newTestService(t)
	// Three live items whose values carry words that appear NOWHERE else:
	// a secret one, a masked non-secret one, and a displayable non-secret
	// one — the S3 split, all three content-matching the same word.
	idSecret := mustCreateItem(t, s, "Secret hit", "rotate the staging tokens every ninety days", true)
	idMasked := mustCreateItemWithFields(t, s, "Masked hit", "rotate the staging tokens every ninety days", false, `[]`, "")
	idOpen := mustCreateItemWithFields(t, s, "Open hit", "rotate the staging tokens every ninety days", false, `[]`, "full")

	res := wireShape(t, dispatchJSON(t, s, "contentMatches", `{"query":"ninety"}`))
	if res["ok"] != true {
		t.Fatalf("contentMatches failed: %v", res["error"])
	}
	rawIds, ok := res["ids"].([]any)
	if !ok {
		t.Fatalf("ids must stay a plain string list: %T", res["ids"])
	}
	found := map[string]bool{}
	for _, id := range rawIds {
		if id, _ := id.(string); id != "" {
			found[id] = true
		}
	}
	if !found[idSecret] || !found[idMasked] || !found[idOpen] {
		t.Fatalf("all three must content-match (ids never change with eligibility): %v", rawIds)
	}

	// The snippets object (the S4 WIDENING): an entry for EVERY content
	// hit — the secret item, the masked non-secret item, and the
	// displayable non-secret item alike, each bounded to the window.
	snips, ok := res["snippets"].(map[string]any)
	if !ok {
		t.Fatalf("snippets must be an object keyed by id: %T", res["snippets"])
	}
	if len(snips) != 3 {
		t.Fatalf("exactly three snippets (every content hit carries one — S4), got %d: %v", len(snips), snips)
	}
	for _, id := range []string{idSecret, idMasked, idOpen} {
		sn, ok := snips[id].(map[string]any)
		if !ok {
			t.Fatalf("the snippet for %s must be an object: %T", id, snips[id])
		}
		text, _ := sn["text"].(string)
		if !strings.Contains(text, "ninety") {
			t.Fatalf("the snippet for %s must carry the matched window: %q", id, text)
		}
		ranges, ok := sn["ranges"].([]any)
		if !ok || len(ranges) == 0 {
			t.Fatalf("the snippet for %s must carry highlight ranges: %v", id, sn["ranges"])
		}
		first, _ := ranges[0].(map[string]any)
		if first["start"] == nil || first["end"] == nil {
			t.Fatalf("a range must carry rune start/end: %v", first)
		}
	}

	// The §134/S3 envelope SHAPE, pinned at the payload: EXACTLY
	// {ok, ids, snippets} — no state, no value bytes BEYOND the bounded
	// window (every byte of value text that crosses sits inside a
	// snippet's window, bounded at radius 32 — snippet_s4_test.go pins
	// the bound itself).
	keys := make([]string, 0, len(res))
	for k := range res {
		keys = append(keys, k)
	}
	sort.Strings(keys)
	if len(keys) != 3 || keys[0] != "ids" || keys[1] != "ok" || keys[2] != "snippets" {
		t.Fatalf("response keys = %v, want exactly [ids ok snippets]", keys)
	}

	// A group document matches too (a document group carries the text) —
	// and (the S4 widening) its PLAIN-TEXT body carries the bounded
	// snippet beside the id.
	res = dispatchJSON(t, s, "createGroupFromDoc", `{"input":{"name":"Doc group","isSecret":true,"text":"rotate the staging tokens every ninety days"}}`)
	docID, _ := res["id"].(string)
	if res["ok"] != true || docID == "" {
		t.Fatalf("createGroupFromDoc failed: %v", res["error"])
	}
	res = wireShape(t, dispatchJSON(t, s, "contentMatches", `{"query":"staging"}`))
	rawIds, ok = res["ids"].([]any)
	if !ok {
		t.Fatalf("ids must be a plain string list: %T", res["ids"])
	}
	found = map[string]bool{}
	for _, id := range rawIds {
		if id, _ := id.(string); id != "" {
			found[id] = true
		}
	}
	if !found[docID] {
		t.Fatalf("the doc group must content-match: %v", rawIds)
	}
	snips, ok = res["snippets"].(map[string]any)
	if !ok {
		t.Fatalf("snippets must be an object keyed by id: %T", res["snippets"])
	}
	dsn, has := snips[docID].(map[string]any)
	if !has {
		t.Fatalf("the doc group's snippet must exist (S4 widening): %v", snips)
	}
	if text, _ := dsn["text"].(string); !strings.Contains(text, "staging") {
		t.Fatalf("the doc-group snippet must carry the matched window: %q", text)
	}

	// An unknown word matches nothing.
	res = wireShape(t, dispatchJSON(t, s, "contentMatches", `{"query":"zzz-no-such-word"}`))
	if ids := res["ids"].([]any); len(ids) != 0 {
		t.Fatalf("no-match query must return an empty id list")
	}
	if snips := res["snippets"].(map[string]any); len(snips) != 0 {
		t.Fatalf("no-match query must return no snippets")
	}
}

// TestContentMatchesRedactGate: with "Redact content from search" ON the
// service itself answers NOTHING — the S3 server-side half of the toggle
// (the frontend's never-calls rule is the W2 half). This is the "nothing
// when searchRedact is ON" envelope pin.
func TestContentMatchesRedactGate(t *testing.T) {
	s := newTestService(t)
	idOpen := mustCreateItemWithFields(t, s, "Open hit", "rotate the staging tokens every ninety days", false, `[]`, "full")

	// OFF (the default): the full answer.
	res := wireShape(t, dispatchJSON(t, s, "contentMatches", `{"query":"ninety"}`))
	if ids := res["ids"].([]any); len(ids) != 1 || ids[0] != idOpen {
		t.Fatalf("redact OFF must answer the ids: %v", ids)
	}

	// ON: NOTHING — no ids, no snippets.
	if res := dispatchJSON(t, s, "updateSettings", `{"patch":{"searchRedact":true}}`); res["ok"] != true {
		t.Fatalf("updateSettings(searchRedact on) failed: %v", res["error"])
	}
	res = wireShape(t, dispatchJSON(t, s, "contentMatches", `{"query":"ninety"}`))
	if ids := res["ids"].([]any); len(ids) != 0 {
		t.Fatalf("redact ON must answer no ids: %v", ids)
	}
	if snips, ok := res["snippets"].(map[string]any); !ok || len(snips) != 0 {
		t.Fatalf("redact ON must answer no snippets: %v", res["snippets"])
	}

	// And back OFF: the answer returns (live gate, no restart).
	if res := dispatchJSON(t, s, "updateSettings", `{"patch":{"searchRedact":false}}`); res["ok"] != true {
		t.Fatalf("updateSettings(searchRedact off) failed: %v", res["error"])
	}
	res = wireShape(t, dispatchJSON(t, s, "contentMatches", `{"query":"ninety"}`))
	if ids := res["ids"].([]any); len(ids) != 1 || ids[0] != idOpen {
		t.Fatalf("redact OFF again must answer the ids: %v", ids)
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
