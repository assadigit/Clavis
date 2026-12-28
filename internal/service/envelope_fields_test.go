/**
 * CLAVIS — the v1.17.0 envelope tests (DECISIONS §59, Phase 2.5): custom
 * field values are secret-class (state carries names + fieldsCount only),
 * and the one owner-chosen exception — visibility-full items carry their
 * value in state. Failure messages carry labels only — never values.
 */
package service

import (
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"clavis/internal/store"
)

func mustCreateItemWithFields(t *testing.T, s *Service, name, value string, isSecret bool, fieldsJSON, visibility string) string {
	t.Helper()
	payload := fmt.Sprintf(`{"input":{"name":%q,"value":%q,"isSecret":%v,"fields":%s,"visibility":%q}}`,
		name, value, isSecret, fieldsJSON, visibility)
	res := dispatchJSON(t, s, "createItem", payload)
	id, _ := res["id"].(string)
	if res["ok"] != true || id == "" {
		t.Fatalf("createItem %q failed: %v", name, res["error"])
	}
	return id
}

// TestFieldsNeverCrossInState: the state snapshot carries the field NAMES and
// fieldsCount, never the field values — the names-only shadow.
func TestFieldsNeverCrossInState(t *testing.T) {
	s := newTestService(t)
	mustCreateItemWithFields(t, s, "Postal code", "4656757", false,
		`[{"name":"City","value":"Tehran"},{"name":"PIN","value":"pin1234code"}]`, "")

	blob := stateJSON(t, s)
	/* LETTER-ANCHORED needles ("pin1234code", not bare "1234"): the state
	   legitimately carries variable digit streams (timestamps, backup-name
	   HHMMSS, t.TempDir()'s random suffix) and a bare-digit needle
	   false-positives on them — the windows-latest CI flake this session
	   reproduced locally at volume. */
	for _, leaked := range []string{"Tehran", "pin1234code"} {
		if strings.Contains(blob, leaked) {
			t.Fatalf("GetState leaked a field value to the UI")
		}
	}
	if !strings.Contains(blob, `"fields":[{"name":"City"},{"name":"PIN"}]`) {
		t.Fatalf("state must carry the name-only fields view, got: %s", clipState(blob))
	}
	if !strings.Contains(blob, `"fieldsCount":2`) {
		t.Fatalf("state must carry fieldsCount, got: %s", clipState(blob))
	}

	env := s.GetState()
	it := env.UIState.Items[0]
	if len(it.Fields) != 2 || it.Fields[0].Name != "City" || it.Fields[1].Name != "PIN" {
		t.Fatalf("name-only fields view wrong: %+v", it.Fields)
	}
	if it.FieldsCount != 2 {
		t.Fatalf("fieldsCount wrong: %d", it.FieldsCount)
	}
}

// clipState keeps failure output small (and value-free by construction —
// values never cross, so the blob cannot contain them anyway).
func clipState(blob string) string {
	if len(blob) > 400 {
		return blob[:400] + "…"
	}
	return blob
}

// TestVisibilityEnvelopeLevels pins the three levels in the envelope:
// masked/partial carry "" (+ the gated last4 rule), full carries the value.
func TestVisibilityEnvelopeLevels(t *testing.T) {
	s := newTestService(t)
	masked := mustCreateItemWithFields(t, s, "Masked", "ghp_maskedsecret00", true, `[]`, "")
	partial := mustCreateItemWithFields(t, s, "Partial", "ghp_partialhint99", true, `[]`, "partial")
	full := mustCreateItemWithFields(t, s, "Full", "ghp_fullvisible77", true, `[]`, "full")

	env := s.GetState()
	for _, it := range env.UIState.Items {
		switch it.ID {
		case masked:
			if it.Value != "" || it.ValueLast4 != "et00" {
				t.Fatalf("masked item must keep today's rule (empty value, gated hint), got value-empty=%v last4=%q", it.Value == "", it.ValueLast4)
			}
		case partial:
			if it.Value != "" || it.ValueLast4 != "nt99" {
				t.Fatalf("partial item must carry the hint not the value, got value-empty=%v last4=%q", it.Value == "", it.ValueLast4)
			}
		case full:
			if it.Value != "ghp_fullvisible77" || it.ValueLast4 != "" {
				t.Fatalf("full item must carry its value in state (the §59 exception), got value-empty=%v last4=%q", it.Value == "", it.ValueLast4)
			}
		}
	}

	// showLast4 off → no hints anywhere; full keeps its value (the exception
	// is not gated by the master gate — the gate governs HINTS only).
	if res := dispatchJSON(t, s, "updateSettings", `{"patch":{"showLast4":false}}`); res["ok"] != true {
		t.Fatalf("updateSettings failed: %v", res["error"])
	}
	env = s.GetState()
	for _, it := range env.UIState.Items {
		if it.ValueLast4 != "" {
			t.Fatalf("showLast4=false must clear every hint")
		}
		if it.ID == full && it.Value == "" {
			t.Fatalf("full-visibility value must survive showLast4=false")
		}
	}
}

// TestEnvelopeInvariantAllResponses: every mutation response embeds state —
// walk it and assert the invariant: values are "" OR the item is
// visibility-full; the fields view is names-only.
func TestEnvelopeInvariantAllResponses(t *testing.T) {
	s := newTestService(t)
	mustCreateItemWithFields(t, s, "A", "value-a-long-enough", true,
		`[{"name":"Keep","value":"field-secret-a"}]`, "")
	mustCreateItemWithFields(t, s, "B", "value-b-long-enough", true, `[]`, "full")
	mustCreateItemWithFields(t, s, "C", "value-c-long-enough", true, `[]`, "partial")

	res := dispatchJSON(t, s, "updateItem", `{"id":"`+s.Store.State().Data.Items[0].ID+`","patch":{"name":"A2"}}`)
	blob, _ := json.Marshal(res)
	var env struct {
		State struct {
			Data struct {
				Items []struct {
					Value      string `json:"value"`
					Visibility string `json:"visibility"`
					Fields     []struct {
						Value string `json:"value"`
					} `json:"fields"`
				} `json:"items"`
			} `json:"data"`
		} `json:"state"`
	}
	if err := json.Unmarshal(blob, &env); err != nil {
		t.Fatal(err)
	}
	if len(env.State.Data.Items) != 3 {
		t.Fatalf("expected 3 items in the response state, got %d", len(env.State.Data.Items))
	}
	for _, it := range env.State.Data.Items {
		if it.Value != "" && it.Visibility != "full" {
			t.Fatalf("envelope invariant broken: a non-full item carries a value")
		}
		for _, f := range it.Fields {
			if f.Value != "" {
				t.Fatalf("envelope invariant broken: a field value crossed in state")
			}
		}
	}
	if strings.Contains(string(blob), "field-secret-a") {
		t.Fatalf("a field value leaked inside a dispatch response")
	}
}

// TestGetValueReturnsValueAndFields: the editor's once-per-mount read grows
// to return the item's value AND its fields (name + value pairs).
func TestGetValueReturnsValueAndFields(t *testing.T) {
	s := newTestService(t)
	id := mustCreateItemWithFields(t, s, "Postal code", "4656757", false,
		`[{"name":"City","value":"Tehran"}]`, "partial")

	res := dispatchJSON(t, s, "getValue", `{"id":"`+id+`"}`)
	if res["ok"] != true {
		t.Fatalf("getValue failed: %v", res["error"])
	}
	if res["value"] != "4656757" {
		t.Fatalf("getValue value wrong")
	}
	fields, ok := res["fields"].([]store.CustomField)
	if !ok || len(fields) != 1 || fields[0].Name != "City" || fields[0].Value != "Tehran" {
		t.Fatalf("getValue fields wrong: %#v", res["fields"])
	}
}

// TestDispatchPatchFieldsAndVisibility: the patch convention through the
// dispatcher — fields present = replace ([] = clear), absent = keep;
// visibility present = set ("" = clear).
func TestDispatchPatchFieldsAndVisibility(t *testing.T) {
	s := newTestService(t)
	id := mustCreateItemWithFields(t, s, "Item", "v", false,
		`[{"name":"A","value":"1"}]`, "partial")

	// Absent keys keep both.
	if res := dispatchJSON(t, s, "updateItem", `{"id":"`+id+`","patch":{"name":"Item 2"}}`); res["ok"] != true {
		t.Fatalf("updateItem failed: %v", res["error"])
	}
	st := s.Store.State()
	if len(st.Data.Items[0].Fields) != 1 || st.Data.Items[0].Visibility != "partial" {
		t.Fatalf("absent patch keys must keep fields/visibility")
	}

	// Replace the fields; clear the visibility.
	if res := dispatchJSON(t, s, "updateItem",
		`{"id":"`+id+`","patch":{"fields":[{"name":"B","value":"2"}],"visibility":""}}`); res["ok"] != true {
		t.Fatalf("updateItem replace failed: %v", res["error"])
	}
	st = s.Store.State()
	if len(st.Data.Items[0].Fields) != 1 || st.Data.Items[0].Fields[0].Name != "B" {
		t.Fatalf("fields replace through the dispatcher failed: %+v", st.Data.Items[0].Fields)
	}
	if st.Data.Items[0].Visibility != "" {
		t.Fatalf("visibility clear through the dispatcher failed: %q", st.Data.Items[0].Visibility)
	}

	// [] clears the fields.
	if res := dispatchJSON(t, s, "updateItem", `{"id":"`+id+`","patch":{"fields":[]}}`); res["ok"] != true {
		t.Fatalf("updateItem clear failed: %v", res["error"])
	}
	st = s.Store.State()
	if st.Data.Items[0].Fields != nil {
		t.Fatalf("fields clear through the dispatcher failed: %+v", st.Data.Items[0].Fields)
	}
}

// TestIconCrossesInState: the §88 icon from a phone-written vault is carried
// into the state envelope unredacted (the desktop stops stripping the
// phone's icons; it never writes one — no picker on this side).
func TestIconCrossesInState(t *testing.T) {
	dir := t.TempDir()
	phoneVault := `{"schemaVersion":1,"appVersion":"0.13.0","encryption":{"enabled":false},"settings":{"shortcut":"Ctrl+Shift+Space","startWithWindows":true,"solidMode":false,"glassIntensity":100,"showLast4":true,"managerBounds":null},"categories":[],"items":[{"id":"pi","name":"Phone item","icon":"🔐","key":"","value":"v","note":"","categoryId":null,"tags":[],"isSecret":false,"pinned":false,"useCount":0,"lastUsedAt":null,"createdAt":"2026-12-01T10:00:00.000Z","updatedAt":"2026-12-01T10:00:00.000Z","deletedAt":null}],"groups":[{"id":"pg","name":"Phone group","icon":"🗂️","categoryId":null,"tags":[],"itemIds":[],"pinned":false,"useCount":0,"lastUsedAt":null,"createdAt":"2026-12-01T10:00:00.000Z","updatedAt":"2026-12-01T10:00:00.000Z","deletedAt":null}]}`
	if err := os.WriteFile(filepath.Join(dir, "clavis-data.json"), []byte(phoneVault), 0o644); err != nil {
		t.Fatal(err)
	}
	st, err := store.New(dir, "1.17.0")
	if err != nil {
		t.Fatal(err)
	}
	s := &Service{Store: st}
	env := s.GetState()
	if env.UIState.Items[0].Icon != "🔐" {
		t.Fatalf("item icon did not cross into the state envelope: %q", env.UIState.Items[0].Icon)
	}
	if env.UIState.Groups[0].Icon != "🗂️" {
		t.Fatalf("group icon did not cross into the state envelope: %q", env.UIState.Groups[0].Icon)
	}
	blob := stateJSON(t, s)
	if !strings.Contains(blob, "🔐") || !strings.Contains(blob, "🗂️") {
		t.Fatalf("icons missing from the serialized state")
	}
}
