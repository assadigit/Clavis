/**
 * CLAVIS — the clipboard history on the app shell (docs/specs/
 * clipboard-history.md, S1 M3). The root package's tests belong to the
 * Windows product platform (quit_tray_test.go's §131 precedent); every
 * case here is platform-neutral and drives the shell through the same
 * Dispatch seam the webview uses.
 *
 * The watcher and the restore write are FAKES here (the real Win32 pair
 * is pinned in internal/cliphistory and internal/clipboard on the same
 * runner); what these pins cover is the shell's own rules: off by
 * default with no watcher started, the per-PC switch file, the four
 * actions' shapes, the lock gate (D7), the vault switch (D8), the quit
 * seam, a watcher that cannot start, and — the safety rule the whole
 * feature stands on — that nothing copied ever reaches a file under the
 * data root.
 *
 * Payloads are synthetic; failure messages print lengths and ids only.
 */
package main

import (
	"bytes"
	"encoding/json"
	"errors"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"testing"
	"time"
	"unicode/utf16"

	"clavis/internal/cliphistory"
	"clavis/internal/service"
	"clavis/internal/store"
	"clavis/internal/vaults"
)

/* ------------------------- the fakes ------------------------- */

// fakeWatcher stands in for cliphistory.StartWatcher.
type fakeWatcher struct {
	mu      sync.Mutex
	calls   int // every call of the start seam, successful or not
	starts  int // the starts that succeeded
	stops   int
	running int
	onCopy  func(text string, private bool)
	err     error // a start failure to simulate
}

// fakeWatch is the fake watcher's Stop handle.
type fakeWatch struct{ stop func() }

func (w *fakeWatch) Stop() { w.stop() }

func (f *fakeWatcher) start(onCopy func(text string, private bool)) (clipWatch, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.calls++
	if f.err != nil {
		return nil, f.err
	}
	f.starts++
	f.running++
	f.onCopy = onCopy
	var once sync.Once
	return &fakeWatch{stop: func() {
		once.Do(func() {
			f.mu.Lock()
			f.running--
			f.stops++
			f.onCopy = nil
			f.mu.Unlock()
		})
	}}, nil
}

// copy delivers a clipboard copy as the real watcher's reader would.
func (f *fakeWatcher) copy(text string, private bool) {
	f.mu.Lock()
	cb := f.onCopy
	f.mu.Unlock()
	if cb != nil {
		cb(text, private)
	}
}

func (f *fakeWatcher) counts() (starts, stops, running int) {
	f.mu.Lock()
	defer f.mu.Unlock()
	return f.starts, f.stops, f.running
}

func (f *fakeWatcher) startCalls() int {
	f.mu.Lock()
	defer f.mu.Unlock()
	return f.calls
}

// fakeRestore stands in for clipboard.RestoreText and records every write.
type fakeRestore struct {
	mu     sync.Mutex
	writes []restored
	answer bool
}

type restored struct {
	text    string
	private bool
}

func (f *fakeRestore) write(text string, private bool) bool {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.writes = append(f.writes, restored{text, private})
	return f.answer
}

func (f *fakeRestore) all() []restored {
	f.mu.Lock()
	defer f.mu.Unlock()
	return append([]restored(nil), f.writes...)
}

// eventLog records every clavis:cliphistory-changed payload.
type eventLog struct {
	mu       sync.Mutex
	payloads []map[string]any
}

func (l *eventLog) emit(payload map[string]any) {
	l.mu.Lock()
	defer l.mu.Unlock()
	l.payloads = append(l.payloads, payload)
}

func (l *eventLog) count() int {
	l.mu.Lock()
	defer l.mu.Unlock()
	return len(l.payloads)
}

func (l *eventLog) last() map[string]any {
	l.mu.Lock()
	defer l.mu.Unlock()
	if len(l.payloads) == 0 {
		return nil
	}
	return l.payloads[len(l.payloads)-1]
}

/* ------------------------- the shell ------------------------- */

type clipShell struct {
	svc     *Clavis
	hist    *clipHistory
	watcher *fakeWatcher
	restore *fakeRestore
	events  *eventLog
	root    string
	st      *store.Store
}

// newClipShell builds a booted shell around a temporary data root, its
// watcher and restore write faked and its event seam logged. The per-PC
// switch starts as the file says (missing = off).
func newClipShell(t *testing.T) *clipShell {
	t.Helper()
	root := t.TempDir()
	vres, err := vaults.Ensure(root, time.Now())
	if err != nil {
		t.Fatalf("vaults.Ensure: %v", err)
	}
	st, err := store.New(vres.Dir, AppVersion)
	if err != nil {
		t.Fatalf("store.New: %v", err)
	}
	t.Cleanup(st.Close)
	st.SetVaultMeta(vaultNameOf(vres), vaultListMeta(vres))

	cs := &clipShell{
		watcher: &fakeWatcher{},
		restore: &fakeRestore{answer: true},
		events:  &eventLog{},
		root:    root,
		st:      st,
	}
	svc := &Clavis{core: &service.Service{Store: st}}
	svc.SetupVaults(root, st, false)
	svc.SetupClipHistory(root)
	cs.svc = svc
	cs.hist = svc.clipHist
	cs.hist.startWatch = cs.watcher.start
	cs.hist.restoreWrite = cs.restore.write
	cs.hist.emit = cs.events.emit
	return cs
}

func (cs *clipShell) call(t *testing.T, action, payload string) map[string]any {
	t.Helper()
	res := cs.svc.Dispatch(action, payload)
	if res == nil {
		t.Fatalf("%s answered nil", action)
	}
	return res
}

func (cs *clipShell) enable(t *testing.T, on bool) map[string]any {
	t.Helper()
	b, _ := json.Marshal(map[string]bool{"on": on})
	return cs.call(t, "clipHistorySetEnabled", string(b))
}

// items reads the answer the way the WEBVIEW does: a JSON round trip of
// the whole response, so the wire shape (never a Go struct) is asserted.
func items(t *testing.T, res map[string]any) []map[string]any {
	t.Helper()
	wire, err := json.Marshal(res)
	if err != nil {
		t.Fatalf("marshal: %v", err)
	}
	var m map[string]any
	if err := json.Unmarshal(wire, &m); err != nil {
		t.Fatalf("unmarshal: %v", err)
	}
	raw, ok := m["items"].([]any)
	if !ok {
		t.Fatalf("items = %T, want a JSON array", m["items"])
	}
	out := make([]map[string]any, 0, len(raw))
	for _, x := range raw {
		out = append(out, x.(map[string]any))
	}
	return out
}

func ids(list []map[string]any) []string {
	out := make([]string, 0, len(list))
	for _, it := range list {
		out = append(out, it["id"].(string))
	}
	return out
}

func wantStatus(t *testing.T, res map[string]any, ok bool, status int, msg string) {
	t.Helper()
	if res["ok"] != ok {
		t.Fatalf("ok = %v, want %v (res %v)", res["ok"], ok, res)
	}
	if s, _ := res["status"].(int); s != status {
		t.Fatalf("status = %v, want %d (res %v)", res["status"], status, res)
	}
	if msg != "" && res["error"] != msg {
		t.Fatalf("error = %v, want %q", res["error"], msg)
	}
}

/* ------------------------- the pins ------------------------- */

func TestClipHistoryIsOffByDefaultAndStartsNothing(t *testing.T) {
	cs := newClipShell(t)
	if cs.hist.enabled.Load() {
		t.Fatal("a fresh install must have the history off")
	}
	if starts, _, running := cs.watcher.counts(); starts != 0 || running != 0 {
		t.Fatalf("while off no listener may be registered: starts %d, running %d", starts, running)
	}
	res := cs.call(t, "clipHistoryGet", "")
	wantStatus(t, res, true, 0, "")
	if res["enabled"] != false || len(items(t, res)) != 0 {
		t.Fatalf("get while off = %v", res)
	}
	if cliphistory.LoadSettings(cs.root).Enabled {
		t.Fatal("no switch file means off")
	}
	// A copy arriving anyway (nothing is watching, but the engine must
	// hold its rule on its own) is not recorded.
	cs.hist.onCopy("arrived while off", false)
	if cs.hist.engine.Len() != 0 {
		t.Fatal("nothing may be recorded while off")
	}
}

func TestClipHistorySwitchOnRecordsAndLists(t *testing.T) {
	cs := newClipShell(t)
	res := cs.enable(t, true)
	wantStatus(t, res, true, 0, "")
	if res["enabled"] != true {
		t.Fatal("the answer must report the switch on")
	}
	if starts, _, running := cs.watcher.counts(); starts != 1 || running != 1 {
		t.Fatalf("turning on must start exactly one watcher: starts %d, running %d", starts, running)
	}
	if !cliphistory.LoadSettings(cs.root).Enabled {
		t.Fatal("the switch file must say on")
	}

	long := strings.Repeat("p", 250) + "-tail-never-in-a-preview"
	cs.watcher.copy("first", false)
	cs.watcher.copy("pw-from-elsewhere", true)
	cs.watcher.copy("multi\r\nline", false)
	cs.watcher.copy("first", false) // again: moves to the top, no duplicate
	cs.watcher.copy(long, false)

	res = cs.call(t, "clipHistoryGet", "")
	list := items(t, res)
	if len(list) != 4 {
		t.Fatalf("len = %d, want 4 (the repeated text is not duplicated)", len(list))
	}
	// Newest first: the long text, the re-copied "first" (moved up, same
	// id), "multi line", then the private copy.
	if list[0]["preview"] != strings.Repeat("p", 200) || list[1]["preview"] != "first" {
		t.Fatalf("previews = %.30q then %v, want the long text's 200-character preview, then the re-copied text", list[0]["preview"], list[1]["preview"])
	}
	if list[2]["preview"] != "multi line" || list[2]["private"] != false {
		t.Fatalf("the one-line preview must ride the item: %v", list[2])
	}
	if list[3]["preview"] != "pw-from-elsewhere" || list[3]["private"] != true {
		t.Fatalf("the private flag must ride the item: %v", list[3])
	}
	seen := map[string]bool{}
	for _, it := range list {
		id, _ := it["id"].(string)
		if id == "" || seen[id] {
			t.Fatalf("every item carries its own non-empty id, got %q", id)
		}
		seen[id] = true
	}
	if _, has := list[0]["text"]; has {
		t.Fatal("an item must never carry the full text")
	}
	for _, it := range list {
		if len(it) != 4 {
			t.Fatalf("an item is exactly id, preview, private, at — got %d keys", len(it))
		}
	}
	// The serialized answer (what the webview receives) holds no full
	// text: the long item's tail is absent.
	wire, _ := json.Marshal(res)
	if bytes.Contains(wire, []byte("-tail-never-in-a-preview")) {
		t.Fatal("the text beyond the preview crossed to the webview")
	}

	// Every change told the windows — with the switch state only: one for
	// the switch itself, then one per recorded change (the re-copy that
	// moved "first" up counts as a change).
	if n := cs.events.count(); n != 6 {
		t.Fatalf("events = %d, want 6 (the switch + five recorded changes)", n)
	}
	if last, _ := json.Marshal(cs.events.last()); string(last) != `{"enabled":true}` {
		t.Fatalf("the event payload must be the switch state only, got %s", last)
	}
}

func TestClipHistoryCopyRestoresExactlyAndMovesToTop(t *testing.T) {
	cs := newClipShell(t)
	cs.enable(t, true)
	cs.watcher.copy("one", false)
	cs.watcher.copy("two", true)
	cs.watcher.copy("کلید 🔑\r\nline", false)
	list := items(t, cs.call(t, "clipHistoryGet", ""))
	oldest := list[2]["id"].(string)
	private := list[1]["id"].(string)

	res := cs.call(t, "clipHistoryCopy", `{"id":"`+oldest+`"}`)
	wantStatus(t, res, true, 0, "")
	if res["copied"] != true {
		t.Fatal("the restore must report copied")
	}
	writes := cs.restore.all()
	if len(writes) != 1 || writes[0].text != "one" || writes[0].private {
		t.Fatalf("the restore write must be the exact text with its flag: %d writes", len(writes))
	}
	if got := ids(items(t, cs.call(t, "clipHistoryGet", ""))); got[0] != oldest || len(got) != 3 {
		t.Fatalf("the restored item must move to the top, order %v", got)
	}

	// A private item restores as private (the app shell passes the flag;
	// the write itself is pinned in internal/clipboard).
	res = cs.call(t, "clipHistoryCopy", `{"id":"`+private+`"}`)
	wantStatus(t, res, true, 0, "")
	if w := cs.restore.all(); len(w) != 2 || w[1].text != "two" || !w[1].private {
		t.Fatal("a private item must restore with private = true")
	}
	// Multi-line, Persian and emoji go back byte for byte.
	last := list[0]["id"].(string)
	cs.call(t, "clipHistoryCopy", `{"id":"`+last+`"}`)
	if w := cs.restore.all(); w[2].text != "کلید 🔑\r\nline" {
		t.Fatal("the text must be restored byte for byte")
	}

	// Unknown id; a bad body; a failed clipboard write.
	wantStatus(t, cs.call(t, "clipHistoryCopy", `{"id":"nope"}`), false, 404, "That copy is no longer in the list.")
	wantStatus(t, cs.call(t, "clipHistoryCopy", `{"id":""}`), false, 400, "Invalid request body.")
	before := ids(items(t, cs.call(t, "clipHistoryGet", "")))
	cs.restore.answer = false
	res = cs.call(t, "clipHistoryCopy", `{"id":"`+before[2]+`"}`)
	wantStatus(t, res, true, 0, "")
	if res["copied"] != false {
		t.Fatal("a failed clipboard write must report copied = false")
	}
	if after := ids(items(t, cs.call(t, "clipHistoryGet", ""))); strings.Join(after, ",") != strings.Join(before, ",") {
		t.Fatal("a failed write must not move the item")
	}
}

func TestClipHistoryClearEmptiesTheListNotTheClipboard(t *testing.T) {
	cs := newClipShell(t)
	cs.enable(t, true)
	cs.watcher.copy("one", false)
	cs.watcher.copy("two", false)
	n := cs.events.count()
	res := cs.call(t, "clipHistoryClear", "")
	wantStatus(t, res, true, 0, "")
	if len(items(t, cs.call(t, "clipHistoryGet", ""))) != 0 {
		t.Fatal("clear must empty the list")
	}
	if len(cs.restore.all()) != 0 {
		t.Fatal("clear must never write the clipboard (D11)")
	}
	if cs.events.count() != n+1 {
		t.Fatal("clear must tell the windows")
	}
	if _, _, running := cs.watcher.counts(); running != 1 || !cs.hist.enabled.Load() {
		t.Fatal("clear must leave recording on")
	}
	cs.watcher.copy("three", false)
	if len(items(t, cs.call(t, "clipHistoryGet", ""))) != 1 {
		t.Fatal("recording must continue after a clear")
	}
}

func TestClipHistoryTurningOffStopsTheWatcherAndErases(t *testing.T) {
	cs := newClipShell(t)
	cs.enable(t, true)
	cs.watcher.copy("one", false)
	cs.watcher.copy("two", true)

	res := cs.enable(t, false)
	wantStatus(t, res, true, 0, "")
	if res["enabled"] != false {
		t.Fatal("the answer must report the switch off")
	}
	if starts, stops, running := cs.watcher.counts(); starts != 1 || stops != 1 || running != 0 {
		t.Fatalf("turning off must remove the listener: starts %d, stops %d, running %d", starts, stops, running)
	}
	if cliphistory.LoadSettings(cs.root).Enabled {
		t.Fatal("the switch file must say off")
	}
	if len(items(t, cs.call(t, "clipHistoryGet", ""))) != 0 || cs.hist.engine.Len() != 0 {
		t.Fatal("turning off must erase the list (D6)")
	}
	// A late delivery from the stopped watcher records nothing.
	cs.hist.onCopy("late", false)
	if cs.hist.engine.Len() != 0 {
		t.Fatal("nothing may be recorded while off")
	}
	// Setting the same state again changes nothing and starts nothing.
	cs.enable(t, false)
	if starts, _, running := cs.watcher.counts(); starts != 1 || running != 0 {
		t.Fatal("re-setting the same state must be a no-op")
	}

	// On again: a fresh watcher, an empty list, recording works.
	cs.enable(t, true)
	if starts, _, running := cs.watcher.counts(); starts != 2 || running != 1 {
		t.Fatalf("turning on again must start a second watcher: starts %d, running %d", starts, running)
	}
	if len(items(t, cs.call(t, "clipHistoryGet", ""))) != 0 {
		t.Fatal("turning on again must start from an empty list")
	}
	cs.watcher.copy("fresh", false)
	if len(items(t, cs.call(t, "clipHistoryGet", ""))) != 1 {
		t.Fatal("recording must work after turning on again")
	}
}

func TestClipHistoryLockedRefusesEverythingButKeepsRecording(t *testing.T) {
	cs := newClipShell(t)
	cs.enable(t, true)
	cs.watcher.copy("before the lock", false)
	id := items(t, cs.call(t, "clipHistoryGet", ""))[0]["id"].(string)

	// The real lock verbs: enable + boot-locked, like main() at boot.
	if res := cs.svc.core.Dispatch("securitySetPin", `{"pin":"pin-1","confirm":"pin-1"}`); res["ok"] != true {
		t.Fatalf("securitySetPin: %v", res["error"])
	}
	cs.svc.core.SecurityBootLock()
	if !cs.svc.core.IsLocked() {
		t.Fatal("the app must be locked")
	}

	for _, action := range []string{"clipHistoryGet", "clipHistoryClear", "clipHistorySetEnabled"} {
		wantStatus(t, cs.call(t, action, `{"on":false}`), false, 423, clipHistoryLockedMsg)
	}
	wantStatus(t, cs.call(t, "clipHistoryCopy", `{"id":"`+id+`"}`), false, 423, clipHistoryLockedMsg)
	if len(cs.restore.all()) != 0 {
		t.Fatal("nothing may be copied while locked")
	}
	if _, _, running := cs.watcher.counts(); running != 1 {
		t.Fatal("the watcher must keep running while locked (D7: recording continues)")
	}
	// The list survived, and a copy made WHILE LOCKED is recorded —
	// the lost item is still there afterwards.
	cs.watcher.copy("copied while locked", true)
	if cs.hist.engine.Len() != 2 {
		t.Fatalf("recording must continue while locked, len = %d", cs.hist.engine.Len())
	}

	// Unlock: everything is readable again, newest first.
	if res := cs.svc.core.Dispatch("securityVerifyPin", `{"pin":"pin-1"}`); res["ok"] != true {
		t.Fatalf("securityVerifyPin: %v", res["error"])
	}
	list := items(t, cs.call(t, "clipHistoryGet", ""))
	if len(list) != 2 || list[0]["preview"] != "copied while locked" || list[0]["private"] != true {
		t.Fatalf("after the unlock the list must hold both copies, newest first: %v", list)
	}
}

func TestClipHistorySwitchingVaultErasesTheList(t *testing.T) {
	cs := newClipShell(t)
	cs.enable(t, true)
	cs.watcher.copy("under the first vault", false)
	n := cs.events.count()

	// The real switch path: creating a vault switches to it
	// (app_vaults.go's afterSwitch).
	out := cs.svc.CreateVault("Second")
	if out["ok"] != true {
		t.Fatalf("CreateVault: %v", out["error"])
	}
	if len(items(t, cs.call(t, "clipHistoryGet", ""))) != 0 {
		t.Fatal("switching vault must erase the list (D8)")
	}
	if cs.events.count() != n+1 {
		t.Fatal("the erase must tell the windows")
	}
	// The switch itself is per PC: still on, same watcher.
	if _, _, running := cs.watcher.counts(); running != 1 || !cs.hist.enabled.Load() {
		t.Fatal("switching vault must not touch the per-PC switch")
	}
	cs.watcher.copy("under the second vault", false)
	if len(items(t, cs.call(t, "clipHistoryGet", ""))) != 1 {
		t.Fatal("recording must continue under the new vault")
	}
}

func TestClipHistoryQuitStopsTheWatcherAndForgets(t *testing.T) {
	cs := newClipShell(t)
	cs.enable(t, true)
	cs.watcher.copy("forgotten at quit", false)
	cs.svc.QuitApp() // no app runtime: everything before app.Quit runs
	if _, stops, running := cs.watcher.counts(); stops != 1 || running != 0 {
		t.Fatalf("quit must remove the listener: stops %d, running %d", stops, running)
	}
	if cs.hist.engine.Len() != 0 {
		t.Fatal("quit must forget the list")
	}
	// The zero-value shell (a boot that never set the feature up) still
	// quits and still answers honestly.
	bare := &Clavis{core: &service.Service{Store: cs.st}}
	bare.QuitApp()
	wantStatus(t, bare.Dispatch("clipHistoryGet", ""), false, 500, "Clipboard history is not available.")
}

func TestClipHistoryBootFollowsTheSwitchFile(t *testing.T) {
	// The file says on: the boot starts the watcher and records.
	cs := newClipShell(t)
	cs.enable(t, true)
	cs.watcher.copy("before the reboot", false)

	booted := &clipHistory{root: cs.root, engine: cliphistory.New(), startWatch: cs.watcher.start}
	booted.boot()
	if !booted.enabled.Load() || cs.hist.engine.Len() != 1 {
		t.Fatal("a reboot with the switch on must start recording (the list itself is RAM-only and starts empty)")
	}
	if _, _, running := cs.watcher.counts(); running != 2 {
		t.Fatal("the booted watcher must be running beside the first")
	}
	booted.quit()

	// The file says on but the watcher cannot start: honestly off, no panic.
	cs.watcher.err = errors.New("no window station")
	failing := &clipHistory{root: cs.root, engine: cliphistory.New(), startWatch: cs.watcher.start}
	failing.boot()
	if failing.enabled.Load() || failing.engine.Enabled() {
		t.Fatal("a watcher that cannot start must leave the feature off in memory")
	}
	if !cliphistory.LoadSettings(cs.root).Enabled {
		t.Fatal("the owner's choice stays in the file for the next boot")
	}
}

func TestClipHistoryWatcherFailureRollsTheSwitchBack(t *testing.T) {
	cs := newClipShell(t)
	cs.watcher.err = errors.New("no window station")
	res := cs.enable(t, true)
	wantStatus(t, res, false, 500, "Clavis could not change the clipboard history setting.")
	if cs.hist.enabled.Load() || cliphistory.LoadSettings(cs.root).Enabled {
		t.Fatal("a failed start must roll the switch back to off")
	}
	if cs.hist.engine.Enabled() {
		t.Fatal("the engine must be off after a failed start")
	}
	// The write to the switch file itself failing leaves everything as it was.
	cs.watcher.err = nil
	callsBefore := cs.watcher.startCalls()
	oldRoot := cs.root
	cs.hist.mu.Lock()
	cs.hist.root = appClipHistoryFilePath(t)
	cs.hist.mu.Unlock()
	res = cs.enable(t, true)
	wantStatus(t, res, false, 500, "Clavis could not change the clipboard history setting.")
	cs.hist.mu.Lock()
	cs.hist.root = oldRoot
	cs.hist.mu.Unlock()
	if cs.hist.enabled.Load() {
		t.Fatal("when the switch file cannot be written nothing may change")
	}
	if cs.watcher.startCalls() != callsBefore {
		t.Fatal("when the switch file cannot be written the watcher must not even be asked to start")
	}
	if starts, _, running := cs.watcher.counts(); starts != 0 || running != 0 {
		t.Fatalf("no watcher may be running after a failed start and a failed write: starts %d, running %d", starts, running)
	}
}

// appClipHistoryFilePath returns a path whose parent is a FILE, so the
// switch file cannot be created under it.
func appClipHistoryFilePath(t *testing.T) string {
	t.Helper()
	file := filepath.Join(t.TempDir(), "not-a-folder")
	if err := os.WriteFile(file, []byte("x"), 0o644); err != nil {
		t.Fatal(err)
	}
	return filepath.Join(file, "sub")
}

func TestClipHistoryNothingCopiedEverReachesADiskFile(t *testing.T) {
	cs := newClipShell(t)
	cs.enable(t, true)
	secrets := []string{
		"hunter2-from-another-app",
		"توکن-فارسی-مخفی",
		"emoji 🔐 secret",
		"multi\r\nline secret",
	}
	for i, s := range secrets {
		cs.watcher.copy(s, i%2 == 0)
	}
	// Drive every verb: list, copy (the restore write is the fake), clear.
	list := items(t, cs.call(t, "clipHistoryGet", ""))
	cs.call(t, "clipHistoryCopy", `{"id":"`+list[0]["id"].(string)+`"}`)
	cs.call(t, "clipHistoryGet", "")
	cs.enable(t, false)
	cs.enable(t, true)
	cs.watcher.copy("after the toggle", false)
	cs.call(t, "clipHistoryClear", "")

	// The vault's own files change through the session (the lock test
	// above is elsewhere; here the store is written at boot). Walk every
	// file under the data root — the vault JSON, its backups, the
	// registry, the switch file — and look for any copied text, in UTF-8
	// and in UTF-16.
	found := 0
	err := filepath.Walk(cs.root, func(path string, info os.FileInfo, err error) error {
		if err != nil || info.IsDir() {
			return err
		}
		data, err := os.ReadFile(path)
		if err != nil {
			// The vault's own lock file is held exclusively by the open
			// store (LockFileEx); it is empty by design.
			if info.Name() == "clavis.lock" && info.Size() == 0 {
				return nil
			}
			return err
		}
		found++
		for _, s := range secrets {
			if bytes.Contains(data, []byte(s)) {
				t.Errorf("%s holds a copied text (%d bytes)", filepath.Base(path), len(s))
			}
		}
		// The ASCII one, in UTF-16 too.
		if bytes.Contains(data, utf16Bytes(secrets[0])) {
			t.Errorf("%s holds a copied text in UTF-16", filepath.Base(path))
		}
		return nil
	})
	if err != nil {
		t.Fatalf("walk: %v", err)
	}
	if found == 0 {
		t.Fatal("the walk found no files — the data root must hold the vault")
	}
	// The switch file holds one boolean and nothing else.
	sw, err := os.ReadFile(cliphistory.SettingsPath(cs.root))
	if err != nil {
		t.Fatal(err)
	}
	if string(sw) != "{\n  \"enabled\": true\n}\n" {
		t.Fatalf("the switch file = %q, want the one boolean (on: the last toggle of the sequence)", sw)
	}
}

// utf16Bytes is s as a little-endian UTF-16 byte string.
func utf16Bytes(s string) []byte {
	units := utf16.Encode([]rune(s))
	b := make([]byte, len(units)*2)
	for i, u := range units {
		b[2*i] = byte(u)
		b[2*i+1] = byte(u >> 8)
	}
	return b
}
