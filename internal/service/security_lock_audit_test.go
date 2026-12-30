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

// contains reports whether the marshaled wire form holds the needle (the
// leak checks read the answer's real bytes).
func contains(raw []byte, needle string) bool {
	return strings.Contains(string(raw), needle)
}
