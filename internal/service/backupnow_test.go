package service

/**
 * §71 W4 (v1.28.0) — the backups round's dispatch tests: the "backupNow"
 * action creates a `manual` kind backup, returns the FRESH list beside
 * the state, and refuses nothing else (the payload is empty).
 */
import (
	"testing"

	"clavis/internal/store"
)

func TestBackupNowDispatch(t *testing.T) {
	s := newTestService(t)
	mustCreateItem(t, s, "A", "v1", true) // today's daily backup

	res := dispatchJSON(t, s, "backupNow", "")
	if res["ok"] != true {
		t.Fatalf("backupNow failed: %v", res["error"])
	}
	// The response carries the FRESH backups list (daily + the new manual).
	rawList, ok := res["backups"].([]store.BackupInfo)
	if !ok {
		t.Fatalf("backups must be a plain BackupInfo list: %T", res["backups"])
	}
	if len(rawList) != 2 {
		t.Fatalf("backups after backupNow = %d, want 2 (daily + manual)", len(rawList))
	}
	hasManual := false
	for _, b := range rawList {
		if manualNameSuffix(b.Name) {
			hasManual = true
			if b.TakenAt == "" {
				t.Fatalf("the manual backup %q must list its timestamp", b.Name)
			}
		}
	}
	if !hasManual {
		t.Fatalf("no -manual backup in the returned list: %v", rawList)
	}
	// The embedded state carries the SAME fresh list (the UI re-renders
	// from done()'s state embed).
	state, ok := res["state"].(map[string]any)
	if !ok {
		t.Fatalf("state must be a map: %T", res["state"])
	}
	stateBackups, ok := state["backups"].([]any)
	if !ok || len(stateBackups) != 2 {
		t.Fatalf("state.backups = %v, want 2 entries", state["backups"])
	}
	// The response's keys: ok + backups + state (the done() shape).
	keys := map[string]bool{}
	for k := range res {
		keys[k] = true
	}
	if !keys["ok"] || !keys["backups"] || !keys["state"] {
		t.Fatalf("response keys = %v, want ok/backups/state", keys)
	}
	// Doing it again in the same second: the collision bump, list grows.
	res = dispatchJSON(t, s, "backupNow", "")
	rawList, _ = res["backups"].([]store.BackupInfo)
	if len(rawList) != 3 {
		t.Fatalf("backups after a second same-second backupNow = %d, want 3", len(rawList))
	}
}

func TestBackupNowLeavesVaultDataUnchanged(t *testing.T) {
	s := newTestService(t)
	idA := mustCreateItem(t, s, "A", "v1", true)
	res := dispatchJSON(t, s, "backupNow", "")
	if res["ok"] != true {
		t.Fatalf("backupNow failed: %v", res["error"])
	}
	// The vault itself is untouched: same items, same settings, same ids.
	state, _ := res["state"].(map[string]any)
	data, _ := state["data"].(map[string]any)
	items, _ := data["items"].([]any)
	if len(items) != 1 {
		t.Fatalf("items = %d, want 1 (backupNow changes no vault data)", len(items))
	}
	first, _ := items[0].(map[string]any)
	if first["id"] != idA {
		t.Fatalf("item id drifted: %v", first["id"])
	}
}

// manualNameSuffix reports whether the backup name carries "-manual.json".
func manualNameSuffix(name string) bool {
	return len(name) > len("-manual.json") && name[len(name)-len("-manual.json"):] == "-manual.json"
}
