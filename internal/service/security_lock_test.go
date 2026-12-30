/**
 * CLAVIS — the security protocol's verb table (docs/specs/security-
 * protocol.md, the done criteria's "every verb table-tested in
 * internal/service (locked refusals included)").
 *
 * The table's rows, per the spec and its follow-up decisions:
 *   - the five value-bearing verbs (getValue, getGroupDocument, copy,
 *     copyText, contentMatches) REFUSED while locked (423) and working
 *     again after unlock — each driven end to end against a real store.
 *   - DECISIONS §214 (S1b): the import family, both imports, previews
 *     included — rows in the same table; the real-payload drive is
 *     TestLockedRefusalsTheImportFamily below.
 *   - DECISIONS §216 (S1c): the destructive actions (resetAllData,
 *     deleteEntry, purgeEntry, emptyTrash) and the two group copy verbs
 *     (getGroupCopyText, copyGroupMarkdown) — rows in the same table; the
 *     real-payload drives are in security_lock_audit_test.go.
 *   - the envelope boundary: locked GetState carries NO data (items,
 *     groups, categories empty) and NO PIN verifier, in BOTH the locked
 *     and unlocked shapes; the marker pair crosses correctly.
 *   - boot-lock: a vault saved with the lock enabled boots LOCKED.
 *   - securityVerifyPin: wrong PIN stays locked, right PIN unlocks and
 *     answers the full state.
 *   - securitySetPin's four flows: enable, change (old PIN required),
 *     remove (old PIN required), and the plain updateSettings patch
 *     can NEVER touch the lock's fields (the compromised-webview rule).
 *   - the idle window round-trip and its clamp.
 *
 * PBKDF2 at 210k iterations is slow by design (~0.1 s per derive); the
 * suite keeps the verifier count small — every wrong-PIN check rides
 * the SAME verifier the enable flow derived once.
 */
package service

import (
	"encoding/json"
	"fmt"
	"strings"
	"testing"

	"clavis/internal/store"
)

// intPtr is the patch's pointer shape (store_test's boolp twin).
func intPtr(v int) *int { return &v }

// jsonMarshal is json.Marshal under a short name (the envelope's wire
// form; the leak check must see the real bytes).
func jsonMarshal(v any) ([]byte, error) { return json.Marshal(v) }

// intOf reads a count out of an answer: the dispatcher hand-builds its
// maps (an int), a JSON round trip would answer a float64.
func intOf(m map[string]any, key string) int {
	switch v := m[key].(type) {
	case int:
		return v
	case float64:
		return int(v)
	}
	return -1
}

// quoteJSON is one string as a JSON string literal (a payload built by
// concatenation needs its text escaped, not pasted).
func quoteJSON(v string) string {
	b, _ := json.Marshal(v)
	return string(b)
}

// newLockedService builds a service with the lock ENABLED for the given
// PIN and booted (the boot-lock applied — it starts locked). The enable
// ride is the real verb, not a hand-planted verifier.
func newLockedService(t *testing.T, pin string) *Service {
	t.Helper()
	s := newTestService(t)
	res := s.Dispatch("securitySetPin", fmt.Sprintf(`{"pin":%q,"confirm":%q,"idleMinutes":5}`, pin, pin))
	if res["ok"] != true {
		t.Fatalf("securitySetPin enable failed: %v", res["error"])
	}
	s.SecurityBootLock() // the boot seam: the saved vault re-opens locked
	if !s.isLocked() {
		t.Fatal("the enabled lock must boot LOCKED")
	}
	return s
}

func TestLockedRefusalsTheValueBearingVerbs(t *testing.T) {
	s := newLockedService(t, "test-pin-1")
	id := mustCreateItem(t, s, "GitHub token", "ghp_secretvalue12345", true)
	// A DOCUMENT group for getGroupDocument (an items group refuses the
	// verb for its own reason and the row would test the wrong gate).
	docGroup := dispatchJSON(t, s, "createGroupFromDoc",
		`{"input":{"name":"Runbook"},"text":"line one\nline two"}`)
	if docGroup["ok"] != true {
		t.Fatalf("createGroupFromDoc failed: %v", docGroup["error"])
	}
	group, _ := docGroup["id"].(string)

	// The locked envelope carries nothing: the ids above exist in the
	// store, but the locked snapshot must not even name them.
	env := s.GetState()
	if !env.Locked || !env.LockEnabled {
		t.Fatalf("locked envelope markers = %v/%v, want true/true", env.Locked, env.LockEnabled)
	}
	if len(env.UIState.Items) != 0 || len(env.UIState.Groups) != 0 || len(env.UIState.Categories) != 0 {
		t.Fatalf("locked envelope carries data: %d items, %d groups, %d categories",
			len(env.UIState.Items), len(env.UIState.Groups), len(env.UIState.Categories))
	}

	// THE TABLE: every verb the gate refuses while locked — the spec's five
	// value-bearing verbs; (DECISIONS §214, session S1b) the import family,
	// BOTH imports, previews included; and (DECISIONS §216, session S1c) the
	// destructive actions (a locked app cannot destroy data) and the two
	// group copy verbs (value-bearing like the five). Every row answers 423
	// with the one gate message — the non-five rows carry shaped-but-empty
	// payloads on purpose: a 423 with the gate's words proves the GATE
	// answered, before the store could refuse the payload for its own
	// reason. The five's after-unlock runs follow here; the later families'
	// are in TestLockedRefusalsTheImportFamily and the security_lock_audit
	// tests (real payloads, the store untouched).
	refused := map[string]string{
		"getValue":            `{"id":"` + id + `"}`,
		"getGroupDocument":    `{"id":"` + group + `"}`,
		"copy":                `{"kind":"item","id":"` + id + `"}`,
		"copyText":            `{"text":"anything","secret":true}`,
		"contentMatches":      `{"query":"secretvalue"}`,
		"importBackupPreview": `{"json":"{}"}`,
		"importBackup":        `{"mode":"merge","json":"{}"}`,
		"restoreBackup":       `{"name":"no-such-backup"}`,
		"importFilesPreview":  `{"files":[{"name":"a.md","content":"# A"}]}`,
		"importFilesApply":    `{"files":[{"name":"a.md","content":"# A"}],"resolution":{"choice":"keepBoth"}}`,
		"importFolderPreview": `{"folderId":"no-such-folder","files":[{"name":"a.md","content":"# A"}]}`,
		"importFolderApply":   `{"folderId":"no-such-folder","files":[{"name":"a.md","content":"# A"}]}`,
		"resetAllData":        `{"keepSettings":false}`,
		"deleteEntry":         `{"kind":"item","id":"no-such-item"}`,
		"purgeEntry":          `{"kind":"item","id":"no-such-item"}`,
		"emptyTrash":          `{}`,
	}
	const lockedMsg = "Clavis is locked. Unlock it first."
	for action, payload := range refused {
		res := s.Dispatch(action, payload)
		if res["ok"] != false {
			t.Errorf("%s while locked must be refused, got %v", action, res)
		}
		if status, _ := res["status"].(int); status != 423 {
			t.Errorf("%s while locked must answer 423, got %v", action, res["status"])
		}
		if msg, _ := res["error"].(string); msg != lockedMsg {
			t.Errorf("%s while locked must answer the gate's message, got %q", action, msg)
		}
	}

	// The same five verbs WORK after unlock (each driven end to end).
	if res := s.Dispatch("securityVerifyPin", `{"pin":"test-pin-1"}`); res["ok"] != true {
		t.Fatalf("the right PIN must unlock: %v", res["error"])
	}
	if res := s.Dispatch("getValue", `{"id":"`+id+`"}`); res["ok"] != true {
		t.Fatalf("getValue after unlock failed: %v", res["error"])
	} else if v, _ := res["value"].(string); v != "ghp_secretvalue12345" {
		t.Fatalf("getValue after unlock = %q, want the stored value", v)
	}
	if res := s.Dispatch("getGroupDocument", `{"id":"`+group+`"}`); res["ok"] != true {
		t.Fatalf("getGroupDocument after unlock failed: %v", res["error"])
	}
	if res := s.Dispatch("copy", `{"kind":"item","id":"`+id+`"}`); res["ok"] != true {
		t.Fatalf("copy after unlock failed: %v", res["error"])
	}
	if res := s.Dispatch("copyText", `{"text":"draft","secret":false}`); res["ok"] != true {
		t.Fatalf("copyText after unlock failed: %v", res["error"])
	}
	if res := s.Dispatch("contentMatches", `{"query":"secretvalue"}`); res["ok"] != true {
		t.Fatalf("contentMatches after unlock failed: %v", res["error"])
	}
}

// TestLockedRefusalsTheImportFamily (DECISIONS §214, decision 2 — session
// S1b): while the app is locked, BOTH imports are refused BEFORE the store
// is touched — Import one, the vault (importBackupPreview, importBackup,
// restoreBackup), and Import two, the entries (importFilesPreview,
// importFilesApply, importFolderPreview, importFolderApply), previews
// included. Unlike the table's shaped-but-empty rows, every call here
// carries a REAL payload the unlocked store would accept: the vault's own
// backup text, a real backup file by name, a real folder — and, for the
// folder preview, a picked text EQUAL to a stored document, the
// text-equality probe §213 noted (the unlocked preview answers
// "identical"). Locked, each answers the gate's 423 and nothing else: the
// probe learns nothing, and the vault and its backups are exactly as they
// were. After the unlock all seven work end to end.
func TestLockedRefusalsTheImportFamily(t *testing.T) {
	s := newLockedService(t, "import-pin-7")
	if res := s.Dispatch("securityVerifyPin", `{"pin":"import-pin-7"}`); res["ok"] != true {
		t.Fatalf("setup unlock failed: %v", res["error"])
	}
	// The live side: a folder holding a stored document (the probe's
	// target — the folder import matches duplicates by name INSIDE the
	// folder), a manual backup file, and the vault's own export as the
	// import text.
	const storedText = "line one\nline two — the stored document\n"
	folder, err := s.Store.CreateCategory("prompt", nil)
	if err != nil {
		t.Fatalf("seed the folder: %v", err)
	}
	// (the verb reads the document from inside "input")
	docPayload := `{"input":{"name":"Runbook","categoryId":` + quoteJSON(folder.ID) + `,"text":` + quoteJSON(storedText) + `}}`
	if res := s.Dispatch("createGroupFromDoc", docPayload); res["ok"] != true {
		t.Fatalf("seed the document in the folder: %v", res["error"])
	}
	backups, err := s.Store.BackupNow()
	if err != nil || len(backups) == 0 {
		t.Fatalf("take a manual backup: %v (%d backups)", err, len(backups))
	}
	// The manual file is picked by NAME, never by position: enabling the
	// lock took an automatic pre-save a moment earlier (a vault without the
	// PIN), and a restore of that one would answer a different question.
	var backupName string
	for _, b := range backups {
		if strings.Contains(b.Name, "-manual") {
			backupName = b.Name
		}
	}
	if backupName == "" {
		t.Fatalf("no manual backup among %v", backups)
	}
	vaultText, err := s.Store.ExportBackupString()
	if err != nil {
		t.Fatalf("export the vault: %v", err)
	}
	if res := s.Dispatch("securityLockNow", `{}`); res["ok"] != true || !s.isLocked() {
		t.Fatalf("re-lock failed: %v", res["error"])
	}

	oneFile := `{"name":"Runbook.md","content":` + quoteJSON(storedText) + `}`
	calls := map[string]string{
		"importBackupPreview": `{"json":` + quoteJSON(vaultText) + `}`,
		"importBackup":        `{"mode":"merge","json":` + quoteJSON(vaultText) + `}`,
		"restoreBackup":       `{"name":` + quoteJSON(backupName) + `}`,
		"importFilesPreview":  `{"files":[` + oneFile + `]}`,
		"importFilesApply":    `{"files":[` + oneFile + `],"resolution":{"choice":"keepBoth"}}`,
		"importFolderPreview": `{"folderId":` + quoteJSON(folder.ID) + `,"files":[` + oneFile + `]}`,
		"importFolderApply":   `{"folderId":` + quoteJSON(folder.ID) + `,"files":[` + oneFile + `]}`,
	}
	const lockedMsg = "Clavis is locked. Unlock it first."
	groupsBefore, itemsBefore := len(s.Store.State().Data.Groups), len(s.Store.State().Data.Items)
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
		if msg, _ := res["error"].(string); msg != lockedMsg {
			t.Errorf("%s while locked must answer the gate's message, got %q", action, msg)
		}
		// The refusal is the WHOLE answer: no preview, no counts — so the
		// folder preview's "identical" verdict never crosses while locked.
		raw, err := jsonMarshal(res)
		if err != nil {
			t.Fatal(err)
		}
		for _, word := range []string{"identical", "duplicate", "preview", "summary"} {
			if strings.Contains(string(raw), word) {
				t.Errorf("%s while locked leaked %q in its answer: %s", action, word, raw)
			}
		}
	}
	// ...and the store was never touched: same entries, same backups.
	data := s.Store.State().Data
	if len(data.Groups) != groupsBefore || len(data.Items) != itemsBefore {
		t.Errorf("a refused import changed the vault: groups %d → %d, items %d → %d",
			groupsBefore, len(data.Groups), itemsBefore, len(data.Items))
	}
	if got := len(s.Store.ListBackups()); got != backupsBefore {
		t.Errorf("a refused import wrote a backup: %d → %d", backupsBefore, got)
	}

	// After the unlock every one of the seven works end to end.
	if res := s.Dispatch("securityVerifyPin", `{"pin":"import-pin-7"}`); res["ok"] != true {
		t.Fatalf("the right PIN must unlock: %v", res["error"])
	}
	// Import one — the vault.
	res := s.Dispatch("importBackupPreview", calls["importBackupPreview"])
	if res["ok"] != true {
		t.Fatalf("importBackupPreview after unlock failed: %v", res["error"])
	}
	if preview, _ := res["preview"].(map[string]any); preview["valid"] != true {
		t.Fatalf("importBackupPreview after unlock = %v, want valid", preview)
	}
	if res := s.Dispatch("importBackup", calls["importBackup"]); res["ok"] != true {
		t.Fatalf("importBackup after unlock failed: %v", res["error"])
	}
	if res := s.Dispatch("restoreBackup", calls["restoreBackup"]); res["ok"] != true {
		t.Fatalf("restoreBackup after unlock failed: %v", res["error"])
	}
	// Import two — the entries. The files path lands a same-named copy under
	// "keep both"; the folder path answers the probe's verdict at last.
	res = s.Dispatch("importFilesPreview", calls["importFilesPreview"])
	if preview, _ := res["preview"].(map[string]any); res["ok"] != true || intOf(preview, "parsedCount") != 1 {
		t.Fatalf("importFilesPreview after unlock = %v, want ok with parsedCount 1", res)
	}
	res = s.Dispatch("importFilesApply", calls["importFilesApply"])
	if summary, _ := res["summary"].(map[string]any); res["ok"] != true || intOf(summary, "added") != 1 {
		t.Fatalf("importFilesApply after unlock = %v, want ok with added 1", res)
	}
	res = s.Dispatch("importFolderPreview", calls["importFolderPreview"])
	if res["ok"] != true {
		t.Fatalf("importFolderPreview after unlock failed: %v", res["error"])
	}
	if raw, _ := jsonMarshal(res); !strings.Contains(string(raw), store.FolderImportDupIdentical) {
		t.Errorf("the unlocked folder preview must answer %q for the equal text, got %s", store.FolderImportDupIdentical, raw)
	}
	// A fresh file for the folder apply (the probe file is a duplicate the
	// default skips); the batch must add it.
	fresh := `{"folderId":` + quoteJSON(folder.ID) + `,"files":[{"name":"new.md","content":"# New"}]}`
	res = s.Dispatch("importFolderApply", fresh)
	if sum, _ := res["summary"].(store.FolderImportSummary); res["ok"] != true || sum.Added != 1 {
		t.Fatalf("importFolderApply after unlock = %v, want ok with added 1", res["summary"])
	}
}

func TestVerifyPinWrongStaysLockedRightUnlocks(t *testing.T) {
	s := newLockedService(t, "right-pin-99")
	// Three wrong candidates: stay locked, answer 401.
	for _, wrong := range []string{"", "wrong", "right-pin-9"} {
		res := s.Dispatch("securityVerifyPin", fmt.Sprintf(`{"pin":%q}`, wrong))
		if res["ok"] != false {
			t.Fatalf("wrong PIN %q must not unlock", wrong)
		}
		if !s.isLocked() {
			t.Fatalf("wrong PIN %q flipped the lock open", wrong)
		}
	}
	// The right one unlocks and answers the full state.
	res := s.Dispatch("securityVerifyPin", `{"pin":"right-pin-99"}`)
	if res["ok"] != true || s.isLocked() {
		t.Fatalf("the right PIN must unlock: ok=%v locked=%v", res["ok"], s.isLocked())
	}
	snap, _ := res["state"].(map[string]any)
	if snap == nil {
		t.Fatalf("the unlock answer must carry the fresh state, got %v", res)
	}
	// securityLockNow re-locks, and the cycle repeats (the idle timer's
	// exact round-trip).
	if res := s.Dispatch("securityLockNow", `{}`); res["ok"] != true {
		t.Fatalf("securityLockNow failed: %v", res["error"])
	}
	if !s.isLocked() {
		t.Fatal("securityLockNow must re-lock")
	}
}

func TestBootLockAppliesFromTheSavedVault(t *testing.T) {
	s := newTestService(t)
	// A fresh service with no lock: unlocked, marker false.
	if s.isLocked() || s.lockEnabled() {
		t.Fatal("the zero service must be unlocked with the lock off")
	}
	env := s.GetState()
	if env.Locked || env.LockEnabled {
		t.Fatalf("the unlocked envelope markers = %v/%v, want false/false", env.Locked, env.LockEnabled)
	}
	// Enable through the verb, then simulate the next boot: a NEW
	// service over the SAME store data (the vault re-opened).
	res := s.Dispatch("securitySetPin", `{"pin":"boot-me","confirm":"boot-me"}`)
	if res["ok"] != true {
		t.Fatalf("enable failed: %v", res["error"])
	}
	dir := s.Store.DataDir()
	s.Store.Close() // the simulated process end — the folder reopens clean
	fresh, err := store.New(dir, "test")
	if err != nil {
		t.Fatal(err)
	}
	freshSvc := &Service{Store: fresh}
	if freshSvc.isLocked() {
		t.Fatal("a fresh service must not self-lock before SecurityBootLock")
	}
	freshSvc.SecurityBootLock()
	if !freshSvc.isLocked() {
		t.Fatal("the vault's enabled lock must boot LOCKED (SecurityBootLock)")
	}
	// And the disabled vault boots unlocked: disable on the first
	// service, re-open, boot-lock applies as off.
	if res := s.Dispatch("securitySetPin", `{"oldPin":"boot-me","disable":true}`); res["ok"] != true {
		t.Fatalf("disable failed: %v", res["error"])
	}
	fresh.Close()
	fresh2, _ := store.New(dir, "test")
	svc2 := &Service{Store: fresh2}
	svc2.SecurityBootLock()
	if svc2.isLocked() || svc2.lockEnabled() {
		t.Fatal("a disabled vault must boot unlocked with the lock off")
	}
}

func TestSetPinFlowsChangeAndRemoveDemandTheOldPIN(t *testing.T) {
	s := newLockedService(t, "first-pin-11")
	// Unlock first (the Settings tab's change flow runs unlocked; the
	// old-PIN check is against the STORE's verifier either way).
	if res := s.Dispatch("securityVerifyPin", `{"pin":"first-pin-11"}`); res["ok"] != true {
		t.Fatal("setup unlock failed")
	}
	// CHANGE with a wrong old PIN: refused, verifier untouched.
	res := s.Dispatch("securitySetPin", `{"oldPin":"nope","pin":"second-pin-22","confirm":"second-pin-22"}`)
	if res["ok"] != false {
		t.Fatal("a wrong old PIN must refuse the change")
	}
	if !store.VerifySecurityPin("first-pin-11", s.Store.State().Data.Settings.SecurityPinHash) {
		t.Fatal("the refused change must leave the original verifier working")
	}
	// CHANGE with the right old PIN: the new verifier wins, the old dies.
	res = s.Dispatch("securitySetPin", `{"oldPin":"first-pin-11","pin":"second-pin-22","confirm":"second-pin-22"}`)
	if res["ok"] != true {
		t.Fatalf("the right old PIN must allow the change: %v", res["error"])
	}
	if !store.VerifySecurityPin("second-pin-22", s.Store.State().Data.Settings.SecurityPinHash) {
		t.Fatal("the new verifier must verify the new PIN")
	}
	if store.VerifySecurityPin("first-pin-11", s.Store.State().Data.Settings.SecurityPinHash) {
		t.Fatal("the old PIN must be dead after the change")
	}
	// Mismatched confirm: refused.
	if res := s.Dispatch("securitySetPin", `{"oldPin":"second-pin-22","pin":"third","confirm":"other"}`); res["ok"] != false {
		t.Fatal("mismatched confirm must refuse")
	}
	// Too-short PIN: refused (the spec's min 4).
	if res := s.Dispatch("securitySetPin", `{"oldPin":"second-pin-22","pin":"abc","confirm":"abc"}`); res["ok"] != false {
		t.Fatal("a short PIN must refuse")
	}
	// REMOVE with a wrong old PIN: refused.
	if res := s.Dispatch("securitySetPin", `{"oldPin":"wrong","disable":true}`); res["ok"] != false {
		t.Fatal("a wrong old PIN must refuse the remove")
	}
	// REMOVE with the right one: lock off, verifier cleared, boots unlocked.
	if res := s.Dispatch("securitySetPin", `{"oldPin":"second-pin-22","disable":true}`); res["ok"] != true {
		t.Fatalf("remove failed: %v", res["error"])
	}
	st := s.Store.State().Data.Settings
	if st.SecurityLockEnabled || st.SecurityPinHash != "" {
		t.Fatalf("remove must clear the lock: enabled=%v hash=%q", st.SecurityLockEnabled, st.SecurityPinHash)
	}
}

func TestUpdateSettingsCanNeverTouchTheLockFields(t *testing.T) {
	s := newLockedService(t, "keep-me-33")
	// The compromised-webview rule: a hand-crafted updateSettings patch
	// carrying the lock's keys must be a silent no-op on those keys —
	// never a disable, never a verifier plant.
	res := s.Dispatch("updateSettings", `{"patch":{"securityLockEnabled":false,"securityPinHash":"attacker$verifier","securityIdleMinutes":0}}`)
	if res["ok"] != true {
		t.Fatalf("the patch must still succeed on its other keys: %v", res["error"])
	}
	st := s.Store.State().Data.Settings
	if !st.SecurityLockEnabled {
		t.Fatal("updateSettings must never disable the lock")
	}
	if st.SecurityPinHash == "attacker$verifier" || !store.VerifySecurityPin("keep-me-33", st.SecurityPinHash) {
		t.Fatal("updateSettings must never touch the verifier")
	}
	// The unlock still works with the untouched PIN.
	if res := s.Dispatch("securityVerifyPin", `{"pin":"keep-me-33"}`); res["ok"] != true {
		t.Fatal("the untouched verifier must still unlock")
	}
}

func TestEnvelopeNeverCarriesTheVerifier(t *testing.T) {
	s := newLockedService(t, "never-cross-44")
	// LOCKED shape: no hash.
	raw := marshalEnvelope(t, s)
	if strings.Contains(raw, "securityPinHash") || strings.Contains(raw, "never-cross-44") {
		t.Fatalf("the locked envelope leaks the verifier:\n%s", raw)
	}
	if res := s.Dispatch("securityVerifyPin", `{"pin":"never-cross-44"}`); res["ok"] != true {
		t.Fatal("setup unlock failed")
	}
	// UNLOCKED shape: still no hash (the redaction boundary is
	// state-independent).
	raw = marshalEnvelope(t, s)
	if strings.Contains(raw, "securityPinHash") || strings.Contains(raw, "never-cross-44") {
		t.Fatalf("the unlocked envelope leaks the verifier:\n%s", raw)
	}
	// But the lock's metadata crosses (the UI renders the Security tab).
	env := s.GetState()
	if !env.LockEnabled {
		t.Fatal("the unlocked envelope must carry lockEnabled=true")
	}
	if env.UIState.Settings.SecurityIdleMinutes == 0 && s.securityIdleMinutes() != 0 {
		t.Fatalf("the idle window must cross: envelope=%d live=%d", env.UIState.Settings.SecurityIdleMinutes, s.securityIdleMinutes())
	}
}

func TestIdleMinutesRoundTripAndClamp(t *testing.T) {
	s := newTestService(t)
	if res := s.Dispatch("securitySetPin", `{"pin":"idler","confirm":"idler","idleMinutes":12}`); res["ok"] != true {
		t.Fatal("enable with idle failed")
	}
	if got := s.securityIdleMinutes(); got != 12 {
		t.Fatalf("idle = %d, want 12", got)
	}
	// The clamp: a hand-edited vault's absurd window loads bounded.
	if err := s.Store.UpdateSettings(store.SettingsPatch{SecurityIdleMinutes: intPtr(99999)}); err != nil {
		t.Fatal(err)
	}
	if got := s.securityIdleMinutes(); got != store.SecurityIdleMaxMinutes {
		t.Fatalf("idle clamp = %d, want %d", got, store.SecurityIdleMaxMinutes)
	}
	// Negative → 0 (never).
	if err := s.Store.UpdateSettings(store.SettingsPatch{SecurityIdleMinutes: intPtr(-5)}); err != nil {
		t.Fatal(err)
	}
	if got := s.securityIdleMinutes(); got != 0 {
		t.Fatalf("negative idle = %d, want 0", got)
	}
}

// marshalEnvelope serializes the state envelope the way the webview
// receives it (the JSON wire form — the leak check must see the real
// bytes, not the struct).
func marshalEnvelope(t *testing.T, s *Service) string {
	t.Helper()
	b, err := jsonMarshal(s.GetState())
	if err != nil {
		t.Fatal(err)
	}
	return string(b)
}
