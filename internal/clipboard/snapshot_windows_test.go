//go:build windows

/**
 * CLAVIS — the snapshot read and the restore write, for real on the
 * Windows CI runner (docs/specs/clipboard-history.md, S1 M2).
 *
 * The clipboard history reads the clipboard in the background on every
 * copy, so the read is exercised against the real Win32 clipboard the
 * way the auto-clear pin exercises its reader: plain text, the three
 * privacy formats in every documented shape, Clavis's own ClavisNoHistory
 * mark, long text, a block too large to decode, a clipboard without
 * text, and a clipboard held open by another caller.
 *
 * The "other app" writes use the package's own block builders but set
 * ONLY the formats named — never ClavisNoHistory — which is exactly the
 * shape a third-party program leaves behind. Payloads are synthetic;
 * failure messages print lengths, never texts.
 */
package clipboard

import (
	"runtime"
	"strings"
	"testing"
	"time"
)

// thirdPartyWrite puts text on the clipboard the way another app would:
// CF_UNICODETEXT plus the named registered formats (each a DWORD value),
// and never ClavisNoHistory.
func thirdPartyWrite(t *testing.T, text string, formats map[string]uint32) {
	t.Helper()
	hText, err := allocTextBlock(text)
	if err != nil {
		t.Fatal("allocTextBlock failed")
	}
	runtime.LockOSThread()
	defer runtime.UnlockOSThread()
	if !openClipboardWithRetry() {
		procGlobalFree.Call(uintptr(hText))
		t.Fatal("could not open the clipboard")
	}
	defer procCloseClipboard.Call()
	if ret, _, _ := procEmptyClipboard.Call(); ret == 0 {
		t.Fatal("EmptyClipboard failed")
	}
	if r, _, _ := procSetClipboardData.Call(cfUnicodeText, uintptr(hText)); r == 0 {
		t.Fatal("SetClipboardData(CF_UNICODETEXT) failed")
	}
	for name, value := range formats {
		format := registerFormat(name)
		if format == 0 {
			t.Fatalf("RegisterClipboardFormat(%s) failed", name)
		}
		hVal, err := allocDwordBlock(value)
		if err != nil {
			t.Fatalf("allocDwordBlock(%s) failed", name)
		}
		if r, _, _ := procSetClipboardData.Call(uintptr(format), uintptr(hVal)); r == 0 {
			t.Fatalf("SetClipboardData(%s) failed", name)
		}
	}
}

func noHistoryAvailable() bool {
	return formatAvailable(registerFormat(noHistoryFormatName))
}

func autoClearState() (armed bool, payload string) {
	defaultAutoClear.mu.Lock()
	defer defaultAutoClear.mu.Unlock()
	return defaultAutoClear.armed, defaultAutoClear.payload
}

func TestReadSnapshotPlainText(t *testing.T) {
	thirdPartyWrite(t, "hello from another app", nil)
	snap, ok := ReadSnapshot()
	if !ok {
		t.Fatal("ReadSnapshot() = ok:false after a plain text write")
	}
	if snap.Text != "hello from another app" || snap.Private || snap.NoHistory {
		t.Fatalf("snapshot = (len %d, private %v, noHistory %v), want the plain text unmarked",
			len(snap.Text), snap.Private, snap.NoHistory)
	}
	if text, ok := ReadText(); !ok || text != "hello from another app" {
		t.Fatal("ReadText() must answer the same text")
	}
}

func TestReadSnapshotPrivateMarks(t *testing.T) {
	cases := []struct {
		name    string
		formats map[string]uint32
		private bool
	}{
		{"no marks", nil, false},
		{"ExcludeClipboardContentFromMonitorProcessing present", map[string]uint32{"ExcludeClipboardContentFromMonitorProcessing": 1}, true},
		{"CanIncludeInClipboardHistory = 0", map[string]uint32{"CanIncludeInClipboardHistory": 0}, true},
		{"CanUploadToCloudClipboard = 0", map[string]uint32{"CanUploadToCloudClipboard": 0}, true},
		{"CanIncludeInClipboardHistory = 1 (allowed)", map[string]uint32{"CanIncludeInClipboardHistory": 1}, false},
		{"CanUploadToCloudClipboard = 1 (allowed)", map[string]uint32{"CanUploadToCloudClipboard": 1}, false},
		{"all three, as a password manager sets them", map[string]uint32{
			"ExcludeClipboardContentFromMonitorProcessing": 1,
			"CanIncludeInClipboardHistory":                 0,
			"CanUploadToCloudClipboard":                    0,
		}, true},
	}
	for _, tc := range cases {
		tc := tc
		t.Run(tc.name, func(t *testing.T) {
			thirdPartyWrite(t, "pw-from-elsewhere", tc.formats)
			snap, ok := ReadSnapshot()
			if !ok {
				t.Fatal("ReadSnapshot() = ok:false")
			}
			if snap.Text != "pw-from-elsewhere" {
				t.Fatal("the text must read back exactly")
			}
			if snap.Private != tc.private {
				t.Fatalf("Private = %v, want %v", snap.Private, tc.private)
			}
			if snap.NoHistory {
				t.Fatal("another app's copy never carries ClavisNoHistory")
			}
		})
	}
}

func TestClavisWritesAndTheirMarks(t *testing.T) {
	if !WriteText("ordinary", false) {
		t.Fatal("WriteText failed")
	}
	if snap, ok := ReadSnapshot(); !ok || snap.Text != "ordinary" || snap.Private || snap.NoHistory {
		t.Fatalf("an ordinary Clavis copy must be unmarked (D4): ok=%v private=%v noHistory=%v", ok, snap.Private, snap.NoHistory)
	}
	if !WriteText("s3cret", true) {
		t.Fatal("secret WriteText failed")
	}
	if snap, ok := ReadSnapshot(); !ok || snap.Text != "s3cret" || !snap.Private || !snap.NoHistory {
		t.Fatalf("a secret Clavis copy must carry the privacy formats AND ClavisNoHistory (D3): ok=%v private=%v noHistory=%v", ok, snap.Private, snap.NoHistory)
	}
	if v, ok := formatDwordLocked(t, registerFormat(noHistoryFormatName)); !ok || v != 1 {
		t.Fatalf("ClavisNoHistory value = %d (ok %v), want 1", v, ok)
	}
	if !RestoreText("plain restore", false) {
		t.Fatal("plain RestoreText failed")
	}
	if snap, ok := ReadSnapshot(); !ok || snap.Text != "plain restore" || snap.Private || !snap.NoHistory {
		t.Fatalf("a plain restore must carry only ClavisNoHistory: ok=%v private=%v noHistory=%v", ok, snap.Private, snap.NoHistory)
	}
	if !RestoreText("private restore", true) {
		t.Fatal("private RestoreText failed")
	}
	if snap, ok := ReadSnapshot(); !ok || snap.Text != "private restore" || !snap.Private || !snap.NoHistory {
		t.Fatalf("a private restore must carry the privacy formats AND ClavisNoHistory: ok=%v private=%v noHistory=%v", ok, snap.Private, snap.NoHistory)
	}
}

func formatDwordLocked(t *testing.T, format uint32) (uint32, bool) {
	t.Helper()
	runtime.LockOSThread()
	defer runtime.UnlockOSThread()
	if !openClipboardWithRetry() {
		t.Fatal("could not open the clipboard")
	}
	defer procCloseClipboard.Call()
	return formatDword(format)
}

func TestRestorePlainCancelsAutoClearAndArmsNone(t *testing.T) {
	if !WriteText("a secret just copied", true) {
		t.Fatal("secret WriteText failed")
	}
	if armed, payload := autoClearState(); !armed || payload != "a secret just copied" {
		t.Fatal("the secret copy must have armed the auto-clear")
	}
	if !RestoreText("ordinary text", false) {
		t.Fatal("plain RestoreText failed")
	}
	if text, ok := ReadText(); !ok || text != "ordinary text" {
		t.Fatal("the restored text must be on the clipboard exactly")
	}
	if armed, _ := autoClearState(); armed {
		t.Fatal("a plain restore must cancel the pending auto-clear and arm none")
	}
	for _, f := range privacyFormats {
		if formatAvailable(registerFormat(f.name)) {
			t.Fatalf("a plain restore must not set %s", f.name)
		}
	}
	if !noHistoryAvailable() {
		t.Fatal("a plain restore must carry ClavisNoHistory")
	}
}

func TestRestorePrivateArmsAutoClear(t *testing.T) {
	defaultAutoClear.Disarm()
	if !RestoreText("pw", true) {
		t.Fatal("private RestoreText failed")
	}
	if armed, payload := autoClearState(); !armed || payload != "pw" {
		t.Fatal("a private restore must arm the 60 s auto-clear for the restored text")
	}
	for _, f := range privacyFormats {
		if !formatAvailable(registerFormat(f.name)) {
			t.Fatalf("a private restore must set %s", f.name)
		}
	}
	if !noHistoryAvailable() {
		t.Fatal("a private restore must carry ClavisNoHistory")
	}
	defaultAutoClear.Disarm()
}

func TestReadSnapshotExactTexts(t *testing.T) {
	cases := []struct {
		name string
		text string
	}{
		{"1 char", "a"},
		{"Persian (RTL)", "توکن فارسی"},
		{"emoji (surrogate pairs)", "🎉🚀 astral pair"},
		{"multi-line", "line1\nline2\r\nline3"},
		{"mixed", "کلید 🔑 db_password=hunter2\r\n segunda línea"},
		{"100000 chars (the history's limit)", strings.Repeat("x", 100_000)},
		{"100000 emoji", strings.Repeat("🎉", 100_000)},
	}
	for _, tc := range cases {
		tc := tc
		t.Run(tc.name, func(t *testing.T) {
			thirdPartyWrite(t, tc.text, nil)
			snap, ok := ReadSnapshot()
			if !ok {
				t.Fatalf("ReadSnapshot() = ok:false for %d bytes", len(tc.text))
			}
			if snap.Text != tc.text {
				t.Fatalf("text mismatch: got %d bytes, want %d", len(snap.Text), len(tc.text))
			}
		})
	}
}

func TestReadSnapshotSkipsWhatItCannotRead(t *testing.T) {
	// A block larger than MaxSnapshotUnits: skipped before decoding.
	huge := strings.Repeat("h", MaxSnapshotUnits+1)
	if !writeText(huge, false) {
		t.Fatal("writeText of the oversized block failed")
	}
	if _, ok := ReadSnapshot(); ok {
		t.Fatal("a block over MaxSnapshotUnits must be skipped")
	}
	// The unbounded reader still reads it (the auto-clear's own contract).
	if got, ok := ReadText(); !ok || got != huge {
		t.Fatal("ReadText() is unbounded and must read the block")
	}

	// No text at all: a clipboard holding only a registered format.
	runtime.LockOSThread()
	if !openClipboardWithRetry() {
		t.Fatal("could not open the clipboard")
	}
	hVal, _ := allocDwordBlock(1)
	procEmptyClipboard.Call()
	procSetClipboardData.Call(uintptr(registerFormat("ClavisTestOnlyFormat")), uintptr(hVal))
	procCloseClipboard.Call()
	runtime.UnlockOSThread()
	if _, ok := ReadSnapshot(); ok {
		t.Fatal("a clipboard without CF_UNICODETEXT has nothing to record")
	}
	if _, ok := ReadText(); ok {
		t.Fatal("ReadText() must agree: no text")
	}

	// Held open by another caller: the read gives up after its retry
	// window and answers ok:false — it never waits or crashes. The holder
	// is another locked thread, exactly the "another app has it" shape.
	opened := make(chan struct{})
	release := make(chan struct{})
	holderDone := make(chan struct{})
	go func() {
		defer close(holderDone)
		runtime.LockOSThread()
		defer runtime.UnlockOSThread()
		if !openClipboardWithRetry() {
			close(opened)
			return
		}
		close(opened)
		<-release
		procCloseClipboard.Call()
	}()
	<-opened
	busyStart := time.Now()
	_, ok := ReadSnapshot()
	_, okText := ReadText()
	close(release)
	<-holderDone
	if ok || okText {
		t.Fatal("a clipboard held open must answer ok:false")
	}
	if elapsed := time.Since(busyStart); elapsed > 2*time.Second {
		t.Fatalf("the busy read took %v — it must give up after ~100 ms", elapsed)
	}

	// And the reader works again right after.
	thirdPartyWrite(t, "readable again", nil)
	if snap, ok := ReadSnapshot(); !ok || snap.Text != "readable again" {
		t.Fatal("the reader must work again once the clipboard is free")
	}
}
