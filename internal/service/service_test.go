/**
 * CLAVIS — dispatcher characterization tests.
 *
 * These pin the moved dispatch surface (internal/service) right after the
 * extraction from app.go, so the move is provably behavior-neutral. The
 * copy contract is then changed deliberately in the backend-copy commit,
 * which updates these tests red → green.
 */
package service

import (
	"encoding/json"
	"fmt"
	"reflect"
	"strings"
	"testing"
	"time"

	"clavis/internal/store"
)

func newTestService(t *testing.T) *Service {
	t.Helper()
	st, err := store.New(t.TempDir(), "test")
	if err != nil {
		t.Fatal(err)
	}
	return &Service{Store: st}
}

func dispatchJSON(t *testing.T, s *Service, action, payload string) map[string]any {
	t.Helper()
	res := s.Dispatch(action, payload)
	if res == nil {
		t.Fatalf("dispatch %q returned nil", action)
	}
	return res
}

func mustCreateItem(t *testing.T, s *Service, name, value string, isSecret bool) string {
	t.Helper()
	payload := fmt.Sprintf(`{"input":{"name":%q,"value":%q,"isSecret":%v}}`, name, value, isSecret)
	res := dispatchJSON(t, s, "createItem", payload)
	id, _ := res["id"].(string)
	if res["ok"] != true || id == "" {
		t.Fatalf("createItem %q failed: %v", name, res["error"])
	}
	return id
}

func mustCreateGroup(t *testing.T, s *Service, name string, itemIDs ...string) string {
	t.Helper()
	ids := strings.Join(itemIDs, `","`)
	payload := fmt.Sprintf(`{"input":{"name":%q,"itemIds":["%s"]}}`, name, ids)
	res := dispatchJSON(t, s, "createGroup", payload)
	id, _ := res["id"].(string)
	if res["ok"] != true || id == "" {
		t.Fatalf("createGroup %q failed: %v", name, res["error"])
	}
	return id
}

func TestDispatchInvalidPayload(t *testing.T) {
	s := newTestService(t)
	if res := dispatchJSON(t, s, "copy", "{not json"); res["ok"] != false {
		t.Fatalf("invalid JSON must fail, got %v", res)
	}
	if res := dispatchJSON(t, s, "noSuchAction", `{}`); res["ok"] != false {
		t.Fatalf("unknown action must fail, got %v", res)
	}
}

// TestDispatchPassthroughActions pins the dispatcher's store wiring for the
// main CRUD path (create → update → delete → undo).
func TestDispatchPassthroughActions(t *testing.T) {
	s := newTestService(t)
	id := mustCreateItem(t, s, "GitHub token", "v1", true)

	res := dispatchJSON(t, s, "updateItem", `{"id":"`+id+`","patch":{"value":"v2"}}`)
	if res["ok"] != true {
		t.Fatalf("updateItem failed: %v", res["error"])
	}
	st := s.Store.State()
	if got := st.Data.Items[0].Value; got != "v2" {
		t.Fatalf("updateItem did not apply: value = %q", got)
	}

	res = dispatchJSON(t, s, "deleteEntry", `{"kind":"item","id":"`+id+`"}`)
	token, _ := res["undoToken"].(string)
	if res["ok"] != true || token == "" {
		t.Fatalf("deleteEntry failed: %v", res["error"])
	}
	if s.Store.State().Data.Items[0].DeletedAt == nil {
		t.Fatal("deleteEntry did not soft-delete")
	}

	res = dispatchJSON(t, s, "undoDelete", `{"undoToken":"`+token+`"}`)
	if res["ok"] != true {
		t.Fatalf("undoDelete failed: %v", res["error"])
	}
	if s.Store.State().Data.Items[0].DeletedAt != nil {
		t.Fatal("undoDelete did not restore")
	}

	// UX Round 15 (the owner's delete rule): the CATEGORY delete carries
	// an undoToken through the same seam — the folder restores exactly.
	catRes := dispatchJSON(t, s, "createCategory", `{"name":"Projects"}`)
	catID, _ := catRes["id"].(string)
	if catID == "" {
		t.Fatalf("createCategory failed: %v", catRes["error"])
	}
	catDel := dispatchJSON(t, s, "deleteCategory", `{"id":"`+catID+`"}`)
	catToken, _ := catDel["undoToken"].(string)
	if catDel["ok"] != true || catToken == "" {
		t.Fatalf("deleteCategory did not carry an undoToken: %v", catDel["error"])
	}
	catUndo := dispatchJSON(t, s, "undoDelete", `{"undoToken":"`+catToken+`"}`)
	if catUndo["ok"] != true {
		t.Fatalf("category undoDelete failed: %v", catUndo["error"])
	}
	for _, c := range s.Store.State().Data.Categories {
		if c.ID == catID {
			goto restored
		}
	}
	t.Fatal("category undoDelete did not restore")
restored:

	// The state envelope (GetState) carries the store snapshot + flag.
	env := s.GetState()
	if env.UIState.Items[0].Name != "GitHub token" || env.AppVersion != "test" {
		t.Fatalf("GetState envelope wrong: %+v", env.UIState.Items[0])
	}
}

// clipboardCall records one write through the seam.
type clipboardCall struct {
	text   string
	secret bool
}

// recordingService returns a Service whose clipboard writes are recorded
// and succeed; fail writes when fail=true.
func recordingService(t *testing.T, fail bool) (*Service, *[]clipboardCall) {
	t.Helper()
	st, err := store.New(t.TempDir(), "test")
	if err != nil {
		t.Fatal(err)
	}
	calls := &[]clipboardCall{}
	return &Service{
		Store: st,
		writeClipboard: func(text string, secret bool) bool {
			*calls = append(*calls, clipboardCall{text: text, secret: secret})
			return !fail
		},
	}, calls
}

// TestCopyActionWritesClipboardInBackend pins the NEW copy contract
// (SPEC §5.2): the backend writes the clipboard itself with the store's
// privacy verdict, and the response carries metadata only — the value must
// never cross to the UI.
func TestCopyActionWritesClipboardInBackend(t *testing.T) {
	s, calls := recordingService(t, false)
	secretID := mustCreateItem(t, s, "GitHub token", "ghp_supersecret", true)
	plainID := mustCreateItem(t, s, "Greeting", "hello world", false)

	res := dispatchJSON(t, s, "copy", `{"kind":"item","id":"`+secretID+`"}`)
	if res["ok"] != true || res["copied"] != true {
		t.Fatalf("secret item copy failed: ok=%v copied=%v err=%v", res["ok"], res["copied"], res["error"])
	}
	if res["containsSecret"] != true {
		t.Fatalf("secret item: containsSecret = %v, want true", res["containsSecret"])
	}
	if _, leaked := res["text"]; leaked {
		t.Fatal("copy response must not carry the value to the UI")
	}
	if len(*calls) != 1 || (*calls)[0].text != "ghp_supersecret" || !(*calls)[0].secret {
		t.Fatalf("clipboard write = %+v, want ghp_supersecret with privacy flag", *calls)
	}

	res = dispatchJSON(t, s, "copy", `{"kind":"item","id":"`+plainID+`"}`)
	if res["copied"] != true || res["containsSecret"] != false {
		t.Fatalf("plain item copy: copied=%v containsSecret=%v", res["copied"], res["containsSecret"])
	}
	if len(*calls) != 2 || (*calls)[1].secret {
		t.Fatalf("plain item must not set privacy formats: %+v", *calls)
	}
}

// TestCopyActionGroupCarriesPrivacyWhenAnyMemberSecret pins §5.2 for
// groups: the KEY=value block is excluded from clipboard history whenever
// ANY member is a secret — the rule the group editor used to miss.
func TestCopyActionGroupCarriesPrivacyWhenAnyMemberSecret(t *testing.T) {
	s, calls := recordingService(t, false)
	secretID := mustCreateItem(t, s, "GitHub token", "ghp_supersecret", true)
	plainID := mustCreateItem(t, s, "Greeting", "hello world", false)
	groupID := mustCreateGroup(t, s, "project", secretID, plainID)

	res := dispatchJSON(t, s, "copy", `{"kind":"group","id":"`+groupID+`"}`)
	if res["ok"] != true || res["copied"] != true {
		t.Fatalf("group copy failed: %v", res["error"])
	}
	if res["containsSecret"] != true {
		t.Fatalf("group with a secret member: containsSecret = %v, want true", res["containsSecret"])
	}
	if got, ok := res["lineCount"].(int); !ok || got != 2 {
		t.Fatalf("group lineCount = %v (%T), want 2", res["lineCount"], res["lineCount"])
	}
	if len(*calls) != 1 {
		t.Fatalf("expected exactly one clipboard write, got %d", len(*calls))
	}
	call := (*calls)[0]
	if !call.secret {
		t.Fatal("group with a secret member must set the privacy formats")
	}
	for _, want := range []string{"GITHUB_TOKEN=ghp_supersecret", "GREETING=hello world"} {
		if !strings.Contains(call.text, want) {
			t.Fatalf("group block %q missing %q", call.text, want)
		}
	}

	plainOnly := mustCreateGroup(t, s, "plain group", plainID)
	res = dispatchJSON(t, s, "copy", `{"kind":"group","id":"`+plainOnly+`"}`)
	if res["containsSecret"] != false || (*calls)[1].secret {
		t.Fatalf("plain group must not set privacy formats: res=%v calls=%+v", res["containsSecret"], *calls)
	}
}

func TestCopyActionClipboardFailureIsReported(t *testing.T) {
	s, _ := recordingService(t, true)
	id := mustCreateItem(t, s, "Token", "value", true)
	res := dispatchJSON(t, s, "copy", `{"kind":"item","id":"`+id+`"}`)
	if res["ok"] != true {
		t.Fatalf("copy should still be ok (entry found, payload prepared): %v", res)
	}
	if res["copied"] != false {
		t.Fatalf("failed clipboard write must report copied=false, got %v", res["copied"])
	}
}

// useCountOf reads an item's useCount out of a dispatch response's state map.
func useCountOf(t *testing.T, res map[string]any, id string) float64 {
	t.Helper()
	st, _ := res["state"].(map[string]any)
	data, _ := st["data"].(map[string]any)
	items, _ := data["items"].([]any)
	for _, x := range items {
		it, _ := x.(map[string]any)
		if it["id"] == id {
			n, _ := it["useCount"].(float64)
			return n
		}
	}
	t.Fatalf("item %q not found in response state", id)
	return 0
}

// groupUseCountOf reads a group's useCount out of a dispatch response.
func groupUseCountOf(t *testing.T, res map[string]any, id string) float64 {
	t.Helper()
	st, _ := res["state"].(map[string]any)
	data, _ := st["data"].(map[string]any)
	groups, _ := data["groups"].([]any)
	for _, x := range groups {
		g, _ := x.(map[string]any)
		if g["id"] == id {
			n, _ := g["useCount"].(float64)
			return n
		}
	}
	t.Fatalf("group %q not found in response state", id)
	return 0
}

// TestCopyActionMarksUsedOnlyOnClipboardSuccess pins the used-counter fix:
// useCount/lastUsedAt track SUCCESSFUL copies, not intents — a failed
// clipboard write must leave them untouched, a successful one bumps exactly
// once, and the refreshed response state reflects it.
func TestCopyActionMarksUsedOnlyOnClipboardSuccess(t *testing.T) {
	s, _ := recordingService(t, true) // clipboard writes fail
	id := mustCreateItem(t, s, "Token", "value", true)
	gid := mustCreateGroup(t, s, "g", id)

	res := dispatchJSON(t, s, "copy", `{"kind":"item","id":"`+id+`"}`)
	if res["copied"] != false {
		t.Fatalf("failed write must report copied=false, got %v", res["copied"])
	}
	if n := useCountOf(t, res, id); n != 0 {
		t.Fatalf("failed clipboard write bumped useCount to %v, want 0", n)
	}
	for _, it := range s.Store.State().Data.Items {
		if it.ID == id && (it.UseCount != 0 || it.LastUsedAt != nil) {
			t.Fatal("failed clipboard write must not touch the store's use stats")
		}
	}

	res = dispatchJSON(t, s, "copy", `{"kind":"group","id":"`+gid+`"}`)
	if res["copied"] != false {
		t.Fatalf("failed group write must report copied=false, got %v", res["copied"])
	}
	if n := groupUseCountOf(t, res, gid); n != 0 {
		t.Fatalf("failed group write bumped useCount to %v, want 0", n)
	}

	ok, _ := recordingService(t, false) // clipboard writes succeed
	oid := mustCreateItem(t, ok, "Token", "value", true)
	res = dispatchJSON(t, ok, "copy", `{"kind":"item","id":"`+oid+`"}`)
	if res["copied"] != true {
		t.Fatalf("copy failed: %v", res["error"])
	}
	if n := useCountOf(t, res, oid); n != 1 {
		t.Fatalf("successful copy useCount = %v, want 1", n)
	}
	for _, it := range ok.Store.State().Data.Items {
		if it.ID == oid && (it.UseCount != 1 || it.LastUsedAt == nil) {
			t.Fatal("successful copy must set useCount=1 and lastUsedAt")
		}
	}
}

func TestCopyActionUnknownEntry(t *testing.T) {
	s := newTestService(t)
	res := dispatchJSON(t, s, "copy", `{"kind":"item","id":"missing"}`)
	if res["ok"] != false {
		t.Fatalf("unknown entry must fail, got %v", res)
	}
	if _, has := res["state"]; has {
		t.Fatal("failed copy should not refresh state")
	}
}

// --- state redaction (SPEC §5.2: the UI gets masked previews, not values) ---

func stateJSON(t *testing.T, s *Service) string {
	t.Helper()
	b, err := json.Marshal(s.GetState())
	if err != nil {
		t.Fatal(err)
	}
	return string(b)
}

func TestGetStateRedactsValues(t *testing.T) {
	s := newTestService(t)
	long := mustCreateItem(t, s, "GitHub token", "ghp_supersecretvalue", true)
	short := mustCreateItem(t, s, "Pin", "pin1234code", true) // 10 units < 12: no last4
	plain := mustCreateItem(t, s, "Greeting", "hello world", false)

	_ = long
	_ = short
	_ = plain

	blob := stateJSON(t, s)
	/* The short-value needle is LETTER-ANCHORED ("pin1234code", not bare
	   "1234"): the state legitimately carries variable digit streams —
	   timestamps, the backup file names' HHMMSS, t.TempDir()'s random
	   suffix — and a bare-digit needle false-positives on them (the
	   windows-latest CI flake this session reproduced locally at volume).
	   An anchored needle can only match the value itself. */
	for _, secret := range []string{"ghp_supersecretvalue", "hello world", "pin1234code"} {
		if strings.Contains(blob, secret) {
			t.Fatalf("GetState leaked value %q to the UI", secret)
		}
	}
	if !strings.Contains(blob, `"valueLast4":"alue"`) {
		t.Fatalf("long secret should expose last 4 chars (showLast4 default on), got: %s", blob)
	}

	env := s.GetState()
	for _, it := range env.UIState.Items {
		if it.Value != "" {
			t.Fatalf("redacted item still carries a value: %+v", it)
		}
	}

	// showLast4 off → no last4 anywhere.
	if res := dispatchJSON(t, s, "updateSettings", `{"patch":{"showLast4":false}}`); res["ok"] != true {
		t.Fatalf("updateSettings failed: %v", res["error"])
	}
	blob = stateJSON(t, s)
	if strings.Contains(blob, `"valueLast4"`) {
		t.Fatalf("showLast4=false must clear valueLast4, got: %s", blob)
	}
}

// TestDispatchResponsesCarryRedactedState: every done() response embeds the
// state snapshot, so a mutation response must never leak values either.
func TestDispatchResponsesCarryRedactedState(t *testing.T) {
	s, calls := recordingService(t, false)
	id := mustCreateItem(t, s, "GitHub token", "ghp_supersecretvalue", true)
	_ = id
	res := dispatchJSON(t, s, "copy", `{"kind":"item","id":"`+id+`"}`)
	if res["ok"] != true || res["copied"] != true {
		t.Fatalf("copy failed: %v", res)
	}
	blob, err := json.Marshal(res)
	if err != nil {
		t.Fatal(err)
	}
	if strings.Contains(string(blob), "ghp_supersecretvalue") {
		t.Fatal("dispatch response leaked the value through the state snapshot")
	}
	if len(*calls) == 0 || !(*calls)[0].secret {
		t.Fatalf("clipboard seam calls = %+v", *calls)
	}
}

// TestGetValueAction: the edit form fetches exactly one value on demand.
func TestGetValueAction(t *testing.T) {
	s := newTestService(t)
	id := mustCreateItem(t, s, "GitHub token", "ghp_thevalue", true)

	res := dispatchJSON(t, s, "getValue", `{"id":"`+id+`"}`)
	if res["ok"] != true || res["value"] != "ghp_thevalue" {
		t.Fatalf("getValue = %v / %v", res["ok"], res["value"])
	}
	if _, has := res["state"]; has {
		t.Fatal("getValue should not refresh state")
	}

	if res := dispatchJSON(t, s, "getValue", `{"id":"missing"}`); res["ok"] != false {
		t.Fatalf("getValue for a missing item must fail, got %v", res)
	}
}

// withTransparency swaps the osTransparency seam for the duration of f.
func withTransparency(t *testing.T, v bool, f func()) {
	t.Helper()
	old := osTransparency
	osTransparency = func() bool { return v }
	defer func() { osTransparency = old }()
	f()
}

// TestStateMapMemoizedUntilTheStoreChanges pins the stateMap fix: the full
// snapshot is re-serialized only when the store version or the OS
// transparency flag changes — not on every dispatched action — and the
// memoized path stays redacted.
func TestStateMapMemoizedUntilTheStoreChanges(t *testing.T) {
	s := newTestService(t)
	mustCreateItem(t, s, "GitHub token", "ghp_secretvalue", true)

	m1 := s.stateMap()
	m2 := s.stateMap()
	if m1 == nil || len(m1) == 0 {
		t.Fatal("stateMap returned an empty snapshot")
	}
	if reflect.ValueOf(m1).Pointer() != reflect.ValueOf(m2).Pointer() {
		t.Fatal("stateMap must reuse the memoized snapshot while the store is unchanged")
	}

	// A mutation invalidates the memo; the new snapshot carries the change
	// and still leaks no values.
	mustCreateItem(t, s, "Pin", "123456789012", true)
	m3 := s.stateMap()
	if reflect.ValueOf(m3).Pointer() == reflect.ValueOf(m2).Pointer() {
		t.Fatal("stateMap must re-serialize after a store change")
	}
	blob, err := json.Marshal(m3)
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(string(blob), `"name":"Pin"`) {
		t.Fatal("the refreshed snapshot must include the new item")
	}
	for _, secret := range []string{"ghp_secretvalue", "123456789012"} {
		if strings.Contains(string(blob), secret) {
			t.Fatalf("memoized snapshot leaked value %q", secret)
		}
	}

	// The OS transparency flag is part of the cache key.
	withTransparency(t, false, func() {
		m4 := s.stateMap()
		if reflect.ValueOf(m4).Pointer() == reflect.ValueOf(m3).Pointer() {
			t.Fatal("stateMap must re-serialize when the OS transparency flag changes")
		}
	})
}

/* -------- v1.11.0 (DECISIONS.md §51): pinned folders through dispatch -------- */

func TestSetCategoryPinnedThroughDispatch(t *testing.T) {
	s := newTestService(t)

	res := dispatchJSON(t, s, "createCategory", `{"name":"Prompts"}`)
	if res["ok"] != true {
		t.Fatalf("createCategory failed: %v", res["error"])
	}
	id, _ := res["id"].(string)
	if id == "" {
		t.Fatal("createCategory returned no id")
	}

	// The action needs an explicit boolean; omitting it is a 400.
	if res := dispatchJSON(t, s, "setCategoryPinned", `{"id":"`+id+`"}`); res["ok"] == true {
		t.Fatal("setCategoryPinned without 'pinned' must fail")
	}

	res = dispatchJSON(t, s, "setCategoryPinned", `{"id":"`+id+`","pinned":true}`)
	if res["ok"] != true {
		t.Fatalf("setCategoryPinned failed: %v", res["error"])
	}

	// The redacted state carries the flag to the webview — categories have
	// no secret content, so they pass through verbatim as always.
	env := s.GetState()
	found := false
	for _, c := range env.UIState.Categories {
		if c.ID == id {
			found = true
			if !c.Pinned {
				t.Fatal("category should be pinned in the state envelope")
			}
		}
	}
	if !found {
		t.Fatal("created category missing from the state envelope")
	}

	// Unpin through dispatch, then unknown ids surface the store error.
	if res := dispatchJSON(t, s, "setCategoryPinned", `{"id":"`+id+`","pinned":false}`); res["ok"] != true {
		t.Fatalf("unpin failed: %v", res["error"])
	}
	if res := dispatchJSON(t, s, "setCategoryPinned", `{"id":"missing","pinned":true}`); res["ok"] == true {
		t.Fatal("unknown category id must fail through dispatch")
	}
}

/* -------- v1.6.0 (DECISIONS.md §44): shared credentials through dispatch -------- */

func TestSharedFlagThroughDispatch(t *testing.T) {
	s := newTestService(t)

	// Create with shared: true — the flag must reach the store and the
	// redacted state alike.
	res := dispatchJSON(t, s, "createItem",
		`{"input":{"name":"GitHub token","value":"ghp_x","isSecret":true,"shared":true}}`)
	id, _ := res["id"].(string)
	if res["ok"] != true || id == "" {
		t.Fatalf("createItem failed: %v", res["error"])
	}
	if !strings.Contains(stateJSON(t, s), `"shared":true`) {
		t.Fatal("shared=true must be visible in the redacted state (v1.6.0 §44)")
	}

	// Patch it off via updateItem.
	if res := dispatchJSON(t, s, "updateItem",
		fmt.Sprintf(`{"id":%q,"patch":{"shared":false}}`, id)); res["ok"] != true {
		t.Fatalf("updateItem failed: %v", res["error"])
	}
	if strings.Contains(stateJSON(t, s), `"shared":true`) {
		t.Fatal("shared=false patch must reach the store")
	}

	// And back on.
	if res := dispatchJSON(t, s, "updateItem",
		fmt.Sprintf(`{"id":%q,"patch":{"shared":true}}`, id)); res["ok"] != true {
		t.Fatalf("updateItem failed: %v", res["error"])
	}
	if !strings.Contains(stateJSON(t, s), `"shared":true`) {
		t.Fatal("shared=true patch must reach the store")
	}

	// createItemInGroup accepts the flag too (the group quick-add form).
	gid := mustCreateGroup(t, s, "Repo A")
	res = dispatchJSON(t, s, "createItemInGroup",
		fmt.Sprintf(`{"groupId":%q,"input":{"name":"NPM token","value":"npm_x","isSecret":true,"shared":true}}`, gid))
	if res["ok"] != true {
		t.Fatalf("createItemInGroup failed: %v", res["error"])
	}
	st := s.GetState()
	sharedCount := 0
	for _, it := range st.UIState.Items {
		if it.Shared {
			sharedCount++
		}
	}
	if sharedCount != 2 {
		t.Fatalf("shared items in state = %d, want 2", sharedCount)
	}
}

func TestResetAllDataThroughDispatch(t *testing.T) {
	s := newTestService(t)
	id := mustCreateItem(t, s, "GitHub token", "ghp_x", true)
	_ = mustCreateGroup(t, s, "Hibana", id)

	// Custom, non-default settings.
	if res := dispatchJSON(t, s, "updateSettings", `{"patch":{"shortcut":"Ctrl+Alt+K","startWithWindows":false}}`); res["ok"] != true {
		t.Fatalf("updateSettings failed: %v", res["error"])
	}

	// The shell seams record what the hooks are asked to do.
	var combos []string
	var autostarts []bool
	s.RegisterShortcut = func(combo string) error { combos = append(combos, combo); return nil }
	s.SyncAutostart = func(enabled bool) error { autostarts = append(autostarts, enabled); return nil }

	// keepSettings: true — the data goes, the preferences stay, no churn.
	res := dispatchJSON(t, s, "resetAllData", `{"keepSettings":true}`)
	if res["ok"] != true {
		t.Fatalf("resetAllData failed: %v", res["error"])
	}
	st := s.GetState()
	if len(st.UIState.Items) != 0 || len(st.UIState.Groups) != 0 {
		t.Fatal("the reset state must be empty of items and groups")
	}
	if len(st.Backups) != 0 {
		t.Fatal("the backups list must be empty after a reset")
	}
	if st.UIState.Settings.Shortcut != "Ctrl+Alt+K" || st.UIState.Settings.StartWithWindows {
		t.Fatal("keepSettings=true must keep the current settings")
	}
	if len(autostarts) != 0 {
		t.Fatal("keepSettings=true must not touch the autostart hook")
	}

	// A hand-written call without the flag → full factory reset: the
	// default combo and the default autostart are pushed through the hooks.
	res = dispatchJSON(t, s, "resetAllData", `{}`)
	if res["ok"] != true {
		t.Fatalf("resetAllData(full) failed: %v", res["error"])
	}
	st = s.GetState()
	if st.UIState.Settings.Shortcut != "Ctrl+Shift+Space" {
		t.Fatalf("full reset shortcut = %q, want the default", st.UIState.Settings.Shortcut)
	}
	if !st.UIState.Settings.StartWithWindows {
		t.Fatal("full reset must restore the default Start with Windows (true)")
	}
	if len(combos) == 0 || combos[len(combos)-1] != "Ctrl+Shift+Space" {
		t.Fatalf("the default combo must be re-registered, got %v", combos)
	}
	if len(autostarts) == 0 || autostarts[len(autostarts)-1] != true {
		t.Fatalf("the default autostart must be synced, got %v", autostarts)
	}
	// The redacted state in the response carries the empty vault (the
	// frontend refreshes from res.state).
	if !strings.Contains(stateJSON(t, s), `"items":[]`) {
		t.Fatal("the state snapshot must show the empty vault")
	}
}

/* -------- v1.8.0: intelligent shared-credential detection (§48) -------- */

// The scan action: clusters with ids/names/group names and the §5.2 masked
// hint — but never a value — and no state (nothing changed).
func TestDetectSharedDuplicatesThroughDispatch(t *testing.T) {
	s := newTestService(t)
	a := mustCreateItem(t, s, "GitHub token", "ghp_shared_secret_1234", true)
	b := mustCreateItem(t, s, "GH_PAT", "ghp_shared_secret_1234", true)
	mustCreateGroup(t, s, "Repo A", a)
	mustCreateGroup(t, s, "Repo B", b)

	res := dispatchJSON(t, s, "detectSharedDuplicates", `{}`)
	if res["ok"] != true {
		t.Fatalf("detectSharedDuplicates failed: %v", res["error"])
	}
	if _, hasState := res["state"]; hasState {
		t.Fatal("the scan is read-only: the response must not carry a state snapshot")
	}
	raw, _ := json.Marshal(res["clusters"])
	if !strings.Contains(string(raw), `"itemId":"`+a+`"`) {
		t.Fatalf("the oldest copy must be the proposed canonical, got %s", raw)
	}
	if !strings.Contains(string(raw), `"valueLast4":"1234"`) {
		t.Fatal("the §5.2 hint must ride along (showLast4 on, value ≥ 12 chars)")
	}
	if strings.Contains(string(raw), "ghp_shared_secret_1234") {
		t.Fatal("the value itself must NEVER cross to the webview")
	}
	if !strings.Contains(string(raw), `"copies":2`) || !strings.Contains(string(raw), "Repo A") {
		t.Fatalf("the cluster must report its size and group names, got %s", raw)
	}
}

// v1.11.1 (§52): the scan compares TRIMMED values (the user's report — the
// same token across all groups, but the copies arrived clipboard-padded),
// and the §5.2 hint is computed on the TRIMMED value: the credential as
// the tolerant parser would have stored it, so a padded survivor's card
// shows the token's tail, never its padding.
func TestDetectSharedDuplicatesTrimmedComparisonThroughDispatch(t *testing.T) {
	s := newTestService(t)
	/* The oldest copy (→ canonical) carries padding; strict clock advance
	   so the canonical is deterministic, every run (the v1.9.0 lesson). */
	now := time.Now()
	s.Store.SetClock(func() time.Time { return now })
	a := mustCreateItem(t, s, "GitHub token", "  ghp_trimmed_hint_1234  ", true)
	now = now.Add(time.Second)
	b := mustCreateItem(t, s, "GH_PAT", "ghp_trimmed_hint_1234", true)
	now = now.Add(time.Second)
	mustCreateGroup(t, s, "Repo A", a)
	mustCreateGroup(t, s, "Repo B", b)

	res := dispatchJSON(t, s, "detectSharedDuplicates", `{}`)
	if res["ok"] != true {
		t.Fatalf("detectSharedDuplicates failed: %v", res["error"])
	}
	raw, _ := json.Marshal(res["clusters"])
	if !strings.Contains(string(raw), `"copies":2`) {
		t.Fatalf("a padded copy and a clean copy must form ONE cluster (the user's report), got %s", raw)
	}
	if !strings.Contains(string(raw), `"valueLast4":"1234"`) {
		t.Fatalf("the hint must come from the TRIMMED value (…1234, not the padding), got %s", raw)
	}
	if strings.Contains(string(raw), "ghp_trimmed_hint_1234") {
		t.Fatal("the value itself must never cross to the webview")
	}
}

// The merge action: one shared canonical, groups re-pointed, redacted state
// in the response; a stale merge is refused loudly.
func TestMergeSharedDuplicatesThroughDispatch(t *testing.T) {
	s := newTestService(t)
	/* The merge picks the OLDEST copy, but three back-to-back creates can
	   share one NowISO millisecond and fall to the random uuid tie-break —
	   the test was flaky by clock luck. Advance a fake clock between the
	   creates so `a` is strictly the oldest, every run. */
	now := time.Now()
	s.Store.SetClock(func() time.Time { return now })
	a := mustCreateItem(t, s, "GitHub token", "ghp_shared_secret_1234", true)
	now = now.Add(time.Second)
	b := mustCreateItem(t, s, "GH_PAT", "ghp_shared_secret_1234", true)
	now = now.Add(time.Second)
	c := mustCreateItem(t, s, "repo C token", "ghp_shared_secret_1234", true)
	now = now.Add(time.Second)
	mustCreateGroup(t, s, "Repo A", a)
	mustCreateGroup(t, s, "Repo B", b)
	mustCreateGroup(t, s, "Repo C", c)

	payload := fmt.Sprintf(`{"itemIds":[%q,%q,%q]}`, a, b, c)
	res := dispatchJSON(t, s, "mergeSharedDuplicates", payload)
	if res["ok"] != true {
		t.Fatalf("mergeSharedDuplicates failed: %v", res["error"])
	}
	if res["id"] != a {
		t.Fatalf("the canonical id must come back, got %v", res["id"])
	}
	st := s.GetState()
	var canonical *store.Item
	live := 0
	for i := range st.UIState.Items {
		it := st.UIState.Items[i]
		if it.DeletedAt == nil && it.Value == "" && it.ID == a {
			canonical = &st.UIState.Items[i].Item
		}
		if it.DeletedAt == nil {
			live++
		}
	}
	if canonical == nil || !canonical.Shared {
		t.Fatal("the canonical must survive as a shared item in the redacted state")
	}
	if live != 1 {
		t.Fatalf("live items after the merge = %d, want exactly the canonical", live)
	}
	for _, g := range st.UIState.Groups {
		if len(g.ItemIDs) != 1 || g.ItemIDs[0] != a {
			t.Fatalf("group %s must reference the canonical only, got %v", g.Name, g.ItemIDs)
		}
	}
	// The response state is redacted: values never cross even on the merge
	// path.
	if strings.Contains(stateJSON(t, s), "ghp_shared_secret_1234") {
		t.Fatal("values must never appear in the state snapshot")
	}

	// A stale merge is refused with the actionable error: a fresh duplicate
	// pair whose values diverged between the scan and the apply.
	d := mustCreateItem(t, s, "NPM token", "npm_shared_secret", true)
	e := mustCreateItem(t, s, "NPM_PAT", "npm_shared_secret", true)
	mustCreateGroup(t, s, "Repo D", d)
	mustCreateGroup(t, s, "Repo E", e)
	if err := s.Store.UpdateItem(e, store.ItemPatch{Value: strpService("rotated")}); err != nil {
		t.Fatalf("rotate: %v", err)
	}
	bad := dispatchJSON(t, s, "mergeSharedDuplicates",
		fmt.Sprintf(`{"itemIds":[%q,%q]}`, d, e))
	if bad["ok"] != false || !strings.Contains(bad["error"].(string), "scan again") {
		t.Fatalf("a stale merge must fail with the scan-again error, got %v", bad)
	}
}

func strpService(s string) *string { return &s }
