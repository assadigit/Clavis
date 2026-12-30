/**
 * CLAVIS — the S1b close's lock-gate audit, ANSWERED: the owner picked A
 * on both questions (DECISIONS §215's findings → §216, session S1c).
 *
 *   - TestLockedRefusalsTheDestructiveVerbs: a locked app cannot destroy
 *     data — resetAllData, deleteEntry, purgeEntry and emptyTrash answer
 *     the gate's 423 before the store is touched. (resetAllData used to
 *     also erase the lock's own PIN while the app sat on its lock screen
 *     until a restart — §215's finding (a).) Each works again after the
 *     unlock, driven end to end.
 *   - TestLockedRefusalsTheGroupCopyVerbs: the two group copy verbs are
 *     value-bearing too (§215's finding (b)) — getGroupCopyText hands a
 *     group's copy text, real values, to the window; copyGroupMarkdown
 *     writes the same export to the clipboard. Both join the gate, and the
 *     refusal carries no text.
 *   - TestContentMatchesBothSeamsHoldTheLock: the content search has TWO
 *     doors — the gated "contentMatches" action, and the window-callable
 *     app.go binding that calls the service method directly (§215's
 *     finding (c)). While locked, the action answers 423 and the method
 *     (the binding's path) answers EMPTY; after the unlock both answer
 *     the match.
 */
package service

import (
	"strings"
	"testing"
)

// TestLockedRefusalsTheDestructiveVerbs (DECISIONS §216, decision 1):
// while the lock is engaged, the destructive actions are refused BEFORE
// the store is touched, with REAL payloads the unlocked store accepts:
// nothing is deleted, purged or emptied, no backup is wiped, and the lock's
// own settings survive. After the unlock each action works end to end.
func TestLockedRefusalsTheDestructiveVerbs(t *testing.T) {
	s := newLockedService(t, "destroy-pin-1")
	if res := s.Dispatch("securityVerifyPin", `{"pin":"destroy-pin-1"}`); res["ok"] != true {
		t.Fatalf("setup unlock failed: %v", res["error"])
	}
	// The live side: three items — one to delete, one to purge, one for the
	// final reset — and the lock's own settings as the reset's victim.
	del := mustCreateItem(t, s, "Delete me", "ghp_delete_me_value", true)
	purge := mustCreateItem(t, s, "Purge me", "ghp_purge_me_value", true)
	_ = mustCreateItem(t, s, "Last one standing", "ghp_last_value", true)
	if res := s.Dispatch("securityLockNow", `{}`); res["ok"] != true || !s.isLocked() {
		t.Fatalf("re-lock failed: %v", res["error"])
	}

	counts := func() (live, trashed int) {
		for _, it := range s.Store.State().Data.Items {
			if it.DeletedAt == nil {
				live++
			} else {
				trashed++
			}
		}
		return
	}
	const gateMsg = "Clavis is locked. Unlock it first."
	calls := map[string]string{
		"deleteEntry":  `{"kind":"item","id":` + quoteJSON(del) + `}`,
		"purgeEntry":   `{"kind":"item","id":` + quoteJSON(purge) + `}`,
		"emptyTrash":   `{}`,
		"resetAllData": `{"keepSettings":false}`,
	}
	liveBefore, trashedBefore := counts()
	versionBefore := s.Store.Version()
	backupsBefore := len(s.Store.ListBackups())
	for action, payload := range calls {
		res := s.Dispatch(action, payload)
		if res["ok"] != false {
			t.Errorf("%s while locked must be refused, got %v", action, res)
			continue
		}
		if status, _ := res["status"].(int); status != 423 {
			t.Errorf("%s while locked must answer 423, got %v", action, res["status"])
		}
		if msg, _ := res["error"].(string); msg != gateMsg {
			t.Errorf("%s while locked must answer the gate's message, got %q", action, msg)
		}
	}
	// The store was never touched — entries, trash, version, backups and
	// the lock's own settings (the reset's worst symptom) all as they were.
	liveAfter, trashedAfter := counts()
	if liveAfter != liveBefore || trashedAfter != trashedBefore {
		t.Errorf("a refused destructive verb changed the vault: live %d → %d, trashed %d → %d",
			liveBefore, liveAfter, trashedBefore, trashedAfter)
	}
	if got := s.Store.Version(); got != versionBefore {
		t.Errorf("a refused destructive verb changed the version: %d → %d", versionBefore, got)
	}
	if got := len(s.Store.ListBackups()); got != backupsBefore {
		t.Errorf("a refused destructive verb wrote or wiped backups: %d → %d", backupsBefore, got)
	}
	st := s.Store.State().Data.Settings
	if st.SecurityPinHash == "" || !st.SecurityLockEnabled {
		t.Errorf("a refused resetAllData damaged the lock's own settings: hash set = %v, enabled = %v",
			st.SecurityPinHash != "", st.SecurityLockEnabled)
	}

	// After the unlock every action works end to end: delete (to trash),
	// purge (gone), empty trash (the trashed go too), reset (nothing left).
	if res := s.Dispatch("securityVerifyPin", `{"pin":"destroy-pin-1"}`); res["ok"] != true {
		t.Fatalf("the right PIN must unlock: %v", res["error"])
	}
	res := s.Dispatch("deleteEntry", calls["deleteEntry"])
	if res["ok"] != true {
		t.Fatalf("deleteEntry after unlock failed: %v", res["error"])
	}
	if _, trashed := counts(); trashed != trashedBefore+1 {
		t.Errorf("deleteEntry after unlock: trashed = %d, want %d", trashed, trashedBefore+1)
	}
	if res := s.Dispatch("purgeEntry", calls["purgeEntry"]); res["ok"] != true {
		t.Fatalf("purgeEntry after unlock failed: %v", res["error"])
	}
	if res := s.Dispatch("emptyTrash", calls["emptyTrash"]); res["ok"] != true {
		t.Fatalf("emptyTrash after unlock failed: %v", res["error"])
	}
	if _, trashed := counts(); trashed != 0 {
		t.Errorf("emptyTrash after unlock left %d trashed entries", trashed)
	}
	if res := s.Dispatch("resetAllData", `{"keepSettings":true}`); res["ok"] != true {
		t.Fatalf("resetAllData after unlock failed: %v", res["error"])
	}
	if live, _ := counts(); live != 0 {
		t.Errorf("resetAllData after unlock left %d live items, want 0", live)
	}
}

// TestLockedRefusalsTheGroupCopyVerbs (DECISIONS §216, decision 2): the
// two group copy verbs are value-bearing — getGroupCopyText answers a
// group's copy text (real values) to the window, copyGroupMarkdown writes
// the same export to the clipboard — and while locked both answer the
// gate's 423 with nothing that carries text. After the unlock both work.
func TestLockedRefusalsTheGroupCopyVerbs(t *testing.T) {
	s := newLockedService(t, "group-copy-pin-2")
	if res := s.Dispatch("securityVerifyPin", `{"pin":"group-copy-pin-2"}`); res["ok"] != true {
		t.Fatalf("setup unlock failed: %v", res["error"])
	}
	item := mustCreateItem(t, s, "GitHub token", "ghp_group_copy_secret_value", true)
	if res := s.Dispatch("updateItem", `{"id":`+quoteJSON(item)+`,"input":{"key":"GITHUB_TOKEN"}}`); res["ok"] != true {
		t.Fatalf("give the item its key: %v", res["error"])
	}
	grp := dispatchJSON(t, s, "createGroup", `{"input":{"name":"Work","itemIds":[`+quoteJSON(item)+`]}}`)
	if grp["ok"] != true {
		t.Fatalf("createGroup: %v", grp["error"])
	}
	id, _ := grp["id"].(string)
	if res := s.Dispatch("securityLockNow", `{}`); res["ok"] != true || !s.isLocked() {
		t.Fatalf("re-lock failed: %v", res["error"])
	}

	const gateMsg = "Clavis is locked. Unlock it first."
	for _, action := range []string{"getGroupCopyText", "copyGroupMarkdown"} {
		res := s.Dispatch(action, `{"id":`+quoteJSON(id)+`}`)
		if res["ok"] != false {
			t.Errorf("%s while locked must be refused, got %v", action, res)
			continue
		}
		if status, _ := res["status"].(int); status != 423 {
			t.Errorf("%s while locked must answer 423, got %v", action, res["status"])
		}
		if msg, _ := res["error"].(string); msg != gateMsg {
			t.Errorf("%s while locked must answer the gate's message, got %q", action, msg)
		}
		if raw, err := jsonMarshal(res); err != nil || contains(raw, "ghp_group_copy_secret_value") {
			t.Errorf("%s while locked leaked the copy text: %s", action, raw)
		}
	}

	// After the unlock both work — the manual-copy fallback answers the
	// text, and the markdown copy runs (the test service has no clipboard,
	// so it reports copied:false; the point is it is no longer refused).
	if res := s.Dispatch("securityVerifyPin", `{"pin":"group-copy-pin-2"}`); res["ok"] != true {
		t.Fatalf("the right PIN must unlock: %v", res["error"])
	}
	res := s.Dispatch("getGroupCopyText", `{"id":`+quoteJSON(id)+`}`)
	if res["ok"] != true {
		t.Fatalf("getGroupCopyText after unlock failed: %v", res["error"])
	}
	if text, _ := res["text"].(string); text != "GITHUB_TOKEN=ghp_group_copy_secret_value" {
		t.Errorf("getGroupCopyText after unlock = %q, want the group's copy text", text)
	}
	if res := s.Dispatch("copyGroupMarkdown", `{"id":`+quoteJSON(id)+`}`); res["ok"] != true {
		t.Fatalf("copyGroupMarkdown after unlock failed: %v", res["error"])
	}
}

// TestContentMatchesBothSeamsHoldTheLock (DECISIONS §216, decision 2):
// the content search has two doors — the gated "contentMatches" action,
// and the window-callable app.go binding that calls the service method
// directly, beside dispatch(). While locked the action answers the gate's
// 423 and the METHOD answers empty (so the binding, and any future direct
// caller, holds the lock too); after the unlock both answer the match.
func TestContentMatchesBothSeamsHoldTheLock(t *testing.T) {
	s := newLockedService(t, "content-pin-3")
	if res := s.Dispatch("securityVerifyPin", `{"pin":"content-pin-3"}`); res["ok"] != true {
		t.Fatalf("setup unlock failed: %v", res["error"])
	}
	mustCreateItem(t, s, "GitHub token", "ghp_content_secret_value", true)
	if res := s.Dispatch("securityLockNow", `{}`); res["ok"] != true || !s.isLocked() {
		t.Fatalf("re-lock failed: %v", res["error"])
	}

	// The gated action: the gate's 423.
	res := s.Dispatch("contentMatches", `{"query":"content_secret"}`)
	if res["ok"] != false {
		t.Errorf("contentMatches while locked must be refused, got %v", res)
	}
	if status, _ := res["status"].(int); status != 423 {
		t.Errorf("contentMatches while locked must answer 423, got %v", res["status"])
	}
	// The binding's seam: the service method itself answers nothing.
	if got := s.ContentMatches("content_secret"); len(got) != 0 {
		t.Errorf("the service method (the binding's path) while locked = %v, want no matches", got)
	}

	// After the unlock both doors answer the match.
	if res := s.Dispatch("securityVerifyPin", `{"pin":"content-pin-3"}`); res["ok"] != true {
		t.Fatalf("the right PIN must unlock: %v", res["error"])
	}
	res = s.Dispatch("contentMatches", `{"query":"content_secret"}`)
	if res["ok"] != true {
		t.Fatalf("contentMatches after unlock failed: %v", res["error"])
	}
	if got := s.ContentMatches("content_secret"); len(got) != 1 {
		t.Errorf("the service method after unlock = %d matches, want 1", len(got))
	} else if got[0].Snippet == nil || !contains([]byte(got[0].Snippet.Text), "ghp_content_secret_value") {
		t.Errorf("the unlocked match must carry the content snippet, got %+v", got[0])
	}
}

// contains reports whether the marshaled wire form holds the needle (the
// leak checks read the answer's real bytes).
func contains(raw []byte, needle string) bool {
	return strings.Contains(string(raw), needle)
}
