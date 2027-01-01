//go:build windows

/**
 * CLAVIS — the clipboard watcher's REAL tests (docs/specs/clipboard-history.md,
 * S1 M2). They run on the Windows CI runner, where the real clipboard and
 * the real WM_CLIPBOARDUPDATE delivery exist, and drive the production
 * watcher end to end: a copy made through the Win32 clipboard arrives at
 * the callback with its exact text and its private flag.
 *
 * Covered, per the spec's M2 list: long text, Persian, emoji, empty,
 * non-text, a busy/unreadable clipboard, the private flags of another
 * app, Clavis's own writes (ordinary recorded, secret and restore
 * skipped), the burst collapse, stop/restart, one watcher per process.
 * The unreadable cases ride the reader seam (a fake read) because the
 * real timing of "another app holds the clipboard at the exact moment
 * the watcher reads" cannot be made deterministic; the real busy READ
 * itself is pinned in internal/clipboard.
 *
 * Payloads are synthetic; failure messages print lengths, never texts.
 */
package cliphistory

import (
	"errors"
	"strings"
	"sync"
	"testing"
	"time"
	"unicode/utf16"
	"unsafe"

	"clavis/internal/clipboard"

	"github.com/wailsapp/wails/v3/pkg/w32"
	"golang.org/x/sys/windows"
)

type copyCall struct {
	text    string
	private bool
}

const deliverWithin = 3 * time.Second

// startRecorder starts a production watcher whose callback records every
// delivery. The test is skipped where no window can exist.
func startRecorder(t *testing.T) (delivered chan copyCall) {
	t.Helper()
	delivered = make(chan copyCall, 32)
	w, err := StartWatcher(func(text string, private bool) {
		select {
		case delivered <- copyCall{text, private}:
		default:
		}
	})
	if err != nil {
		t.Skipf("the clipboard watcher could not be installed in this environment: %v", err)
	}
	t.Cleanup(w.Stop)
	// A watcher installed a moment ago may still be delivering a copy an
	// earlier test left on the clipboard; drain before the test begins.
	drain(delivered)
	return delivered
}

func drain(ch chan copyCall) {
	for {
		select {
		case <-ch:
			continue
		case <-time.After(150 * time.Millisecond):
			return
		}
	}
}

// expect waits for the next delivery.
func expect(t *testing.T, ch chan copyCall) copyCall {
	t.Helper()
	select {
	case c := <-ch:
		return c
	case <-time.After(deliverWithin):
		t.Fatal("no delivery arrived in time")
		return copyCall{}
	}
}

// expectNone asserts that nothing is delivered within d.
func expectNone(t *testing.T, ch chan copyCall, d time.Duration) {
	t.Helper()
	select {
	case c := <-ch:
		t.Fatalf("an unexpected delivery of %d bytes (private %v) arrived", len(c.text), c.private)
	case <-time.After(d):
	}
}

// write puts text on the clipboard for the watcher to see. The clipboard
// is one per machine, so a foreign holder (a runner service) can refuse
// the open for the writer's whole retry window; a few tries absorb that
// without touching production code.
func write(t *testing.T, text string, secret bool) {
	t.Helper()
	for try := 1; ; try++ {
		if clipboard.WriteText(text, secret) {
			return
		}
		if try == 5 {
			t.Fatalf("WriteText(%d bytes) failed 5 times", len(text))
		}
		time.Sleep(50 * time.Millisecond)
	}
}

func TestWatcherRecordsOrdinaryCopies(t *testing.T) {
	delivered := startRecorder(t)
	cases := []struct {
		name string
		text string
	}{
		{"short", "hello"},
		{"Persian (RTL)", "توکن فارسی"},
		{"emoji (surrogate pairs)", "🎉🚀 astral pair"},
		{"multi-line", "line1\nline2\r\nline3"},
		{"100000 chars (the history's limit)", strings.Repeat("x", 100_000)},
		{"100000 emoji", strings.Repeat("🎉", 100_000)},
	}
	for _, tc := range cases {
		write(t, tc.text, false)
		got := expect(t, delivered)
		if got.text != tc.text || got.private {
			t.Fatalf("%s: got %d bytes (want %d), private %v", tc.name, len(got.text), len(tc.text), got.private)
		}
	}

	// Empty: the watcher has nothing worth recording; the engine ignores
	// it. Whatever arrives must be the empty text itself, never another.
	write(t, "", false)
	select {
	case c := <-delivered:
		if c.text != "" {
			t.Fatalf("an empty copy delivered %d bytes", len(c.text))
		}
	case <-time.After(300 * time.Millisecond):
	}
	// Still alive afterwards.
	write(t, "after the empty copy", false)
	if got := expect(t, delivered); got.text != "after the empty copy" {
		t.Fatalf("got %d bytes, want the text after the empty copy", len(got.text))
	}
}

func TestWatcherSkipsClavisSecretWritesAndRestores(t *testing.T) {
	delivered := startRecorder(t)
	write(t, "a secret copied from Clavis", true)
	expectNone(t, delivered, 300*time.Millisecond) // D3
	if !clipboard.RestoreText("an ordinary restore", false) {
		t.Fatal("plain RestoreText failed")
	}
	expectNone(t, delivered, 300*time.Millisecond) // a restore is not a new copy
	if !clipboard.RestoreText("a private restore", true) {
		t.Fatal("private RestoreText failed")
	}
	expectNone(t, delivered, 300*time.Millisecond)

	// The watcher is alive: the next ordinary copy is recorded (D4).
	write(t, "ordinary again", false)
	if got := expect(t, delivered); got.text != "ordinary again" || got.private {
		t.Fatalf("got %d bytes, private %v", len(got.text), got.private)
	}
}

var procTestRegisterFormat = windows.NewLazySystemDLL("user32.dll").NewProc("RegisterClipboardFormatW")

// thirdPartyWrite puts text on the clipboard the way ANOTHER app would:
// CF_UNICODETEXT plus the named registered formats (DWORD values), and
// never ClavisNoHistory.
func thirdPartyWrite(t *testing.T, text string, formats map[string]uint32) {
	t.Helper()
	units := utf16.Encode([]rune(text))
	units = append(units, 0)
	hText := w32.GlobalAlloc(w32.GMEM_MOVEABLE, uint32(len(units)*2))
	p := w32.GlobalLock(hText)
	if p == nil {
		t.Fatal("GlobalLock failed")
	}
	w32.MoveMemory(p, unsafe.Pointer(&units[0]), uint32(len(units)*2))
	w32.GlobalUnlock(hText)

	blocks := []struct {
		format uint32
		handle w32.HGLOBAL
	}{}
	for name, value := range formats {
		ptr, _ := windows.UTF16PtrFromString(name)
		ret, _, _ := procTestRegisterFormat.Call(uintptr(unsafe.Pointer(ptr)))
		if ret == 0 {
			t.Fatalf("RegisterClipboardFormat(%s) failed", name)
		}
		// The DWORD value's bytes are the two UTF-16 units {value, 0}.
		units := utf16.Encode([]rune{rune(value), 0})
		h := w32.GlobalAlloc(w32.GMEM_MOVEABLE, uint32(len(units)*2))
		q := w32.GlobalLock(h)
		w32.MoveMemory(q, unsafe.Pointer(&units[0]), uint32(len(units)*2))
		w32.GlobalUnlock(h)
		blocks = append(blocks, struct {
			format uint32
			handle w32.HGLOBAL
		}{uint32(ret), h})
	}

	if !w32.OpenClipboard(0) {
		t.Fatal("could not open the clipboard")
	}
	defer w32.CloseClipboard()
	if !w32.EmptyClipboard() {
		t.Fatal("EmptyClipboard failed")
	}
	if w32.SetClipboardData(w32.CF_UNICODETEXT, hText) == 0 {
		t.Fatal("SetClipboardData(CF_UNICODETEXT) failed")
	}
	for _, b := range blocks {
		if w32.SetClipboardData(uint(b.format), b.handle) == 0 {
			t.Fatal("SetClipboardData(format) failed")
		}
	}
}

func TestWatcherRecordsThirdPartyPrivateCopies(t *testing.T) {
	delivered := startRecorder(t)
	cases := []struct {
		name    string
		formats map[string]uint32
		private bool
	}{
		{"no marks", nil, false},
		{"ExcludeClipboardContentFromMonitorProcessing", map[string]uint32{"ExcludeClipboardContentFromMonitorProcessing": 1}, true},
		{"CanIncludeInClipboardHistory = 0", map[string]uint32{"CanIncludeInClipboardHistory": 0}, true},
		{"CanUploadToCloudClipboard = 0", map[string]uint32{"CanUploadToCloudClipboard": 0}, true},
		{"CanIncludeInClipboardHistory = 1 (allowed)", map[string]uint32{"CanIncludeInClipboardHistory": 1}, false},
	}
	for _, tc := range cases {
		thirdPartyWrite(t, "pw-from-elsewhere", tc.formats)
		got := expect(t, delivered)
		if got.text != "pw-from-elsewhere" || got.private != tc.private {
			t.Fatalf("%s: got %d bytes, private %v (want %v)", tc.name, len(got.text), got.private, tc.private)
		}
	}
}

func TestWatcherSkipsNonTextClipboard(t *testing.T) {
	delivered := startRecorder(t)
	// A clipboard with only a private, non-text format: nothing to record.
	if !w32.OpenClipboard(0) {
		t.Fatal("could not open the clipboard")
	}
	ptr, _ := windows.UTF16PtrFromString("ClavisTestOnlyFormat")
	ret, _, _ := procTestRegisterFormat.Call(uintptr(unsafe.Pointer(ptr)))
	units := utf16.Encode([]rune{1, 0})
	h := w32.GlobalAlloc(w32.GMEM_MOVEABLE, uint32(len(units)*2))
	q := w32.GlobalLock(h)
	w32.MoveMemory(q, unsafe.Pointer(&units[0]), uint32(len(units)*2))
	w32.GlobalUnlock(h)
	w32.EmptyClipboard()
	w32.SetClipboardData(uint(ret), h)
	w32.CloseClipboard()
	expectNone(t, delivered, 300*time.Millisecond)

	// Alive afterwards.
	write(t, "text again", false)
	if got := expect(t, delivered); got.text != "text again" {
		t.Fatalf("got %d bytes", len(got.text))
	}
}

func TestWatcherSkipsUnreadableSnapshotsThroughItsReader(t *testing.T) {
	var mu sync.Mutex
	fake := func() (clipboard.Snapshot, bool) { return clipboard.Snapshot{}, false }
	delivered := make(chan copyCall, 8)
	w, err := startWatcher(func() (clipboard.Snapshot, bool) {
		mu.Lock()
		defer mu.Unlock()
		return fake()
	}, func(text string, private bool) { delivered <- copyCall{text, private} })
	if err != nil {
		t.Skipf("the clipboard watcher could not be installed in this environment: %v", err)
	}
	t.Cleanup(w.Stop)
	drain(delivered)

	// The real window still wakes on a real copy; the read answers
	// "unreadable" (a held-open clipboard): skipped, no crash, no block.
	write(t, "held elsewhere", false)
	expectNone(t, delivered, 300*time.Millisecond)

	// The read answers with Clavis's own mark: skipped.
	mu.Lock()
	fake = func() (clipboard.Snapshot, bool) { return clipboard.Snapshot{Text: "marked", NoHistory: true}, true }
	mu.Unlock()
	write(t, "still marked", false)
	expectNone(t, delivered, 300*time.Millisecond)

	// The read works again: delivered.
	mu.Lock()
	fake = func() (clipboard.Snapshot, bool) {
		return clipboard.Snapshot{Text: "readable once more", Private: true}, true
	}
	mu.Unlock()
	write(t, "trigger", false)
	got := expect(t, delivered)
	if got.text != "readable once more" || !got.private {
		t.Fatalf("got %d bytes, private %v", len(got.text), got.private)
	}
}

func TestWatcherCollapsesABurstToTheLatest(t *testing.T) {
	delivered := startRecorder(t)
	for _, s := range []string{"burst-1", "burst-2", "burst-3"} {
		write(t, s, false)
	}
	// Whatever subset the burst collapses into, the LAST delivery is the
	// last copy, and nothing follows it.
	last := expect(t, delivered)
	for {
		select {
		case c := <-delivered:
			last = c
			continue
		case <-time.After(300 * time.Millisecond):
		}
		break
	}
	if last.text != "burst-3" {
		t.Fatalf("the last delivery was %d bytes, want the last copy", len(last.text))
	}
}

func TestWatcherStopRemovesTheListenerAndRestarts(t *testing.T) {
	delivered := make(chan copyCall, 8)
	onCopy := func(text string, private bool) {
		select {
		case delivered <- copyCall{text, private}:
		default:
		}
	}
	w, err := StartWatcher(onCopy)
	if err != nil {
		t.Skipf("the clipboard watcher could not be installed in this environment: %v", err)
	}
	if _, err := StartWatcher(onCopy); !errors.Is(err, ErrAlreadyWatching) {
		t.Fatalf("a second watcher must be refused with ErrAlreadyWatching, got %v", err)
	}
	if _, err := StartWatcher(nil); err == nil {
		t.Fatal("a nil callback must be refused")
	}
	if hwnd := w32.FindWindowW(
		w32.MustStringToUTF16Ptr(clipWatchClassName),
		w32.MustStringToUTF16Ptr(clipWatchWindowName),
	); hwnd == 0 {
		t.Fatal("the watch window was not found")
	}
	w.Stop()
	w.Stop() // idempotent

	write(t, "after the stop", false)
	expectNone(t, delivered, 300*time.Millisecond)

	// A fresh watcher on a fresh thread: registered again, delivering again.
	w2, err := StartWatcher(onCopy)
	if err != nil {
		t.Fatalf("restarting the watcher failed: %v", err)
	}
	t.Cleanup(w2.Stop)
	drain(delivered)
	write(t, "after the restart", false)
	if got := expect(t, delivered); got.text != "after the restart" {
		t.Fatalf("got %d bytes, want the copy after the restart", len(got.text))
	}
}
