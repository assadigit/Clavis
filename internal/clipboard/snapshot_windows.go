//go:build windows

/**
 * CLAVIS — the real Windows snapshot read (snapshot.go).
 *
 * One open→close of the clipboard yields the text (the fixed reader,
 * unicodeTextOnClipboard) and the two privacy verdicts:
 *
 *   Private   — ExcludeClipboardContentFromMonitorProcessing is present
 *               (any data), or CanIncludeInClipboardHistory /
 *               CanUploadToCloudClipboard is present with the value 0
 *               (Microsoft Learn, "Clipboard Formats": 0 excludes the
 *               content from history / from cloud upload).
 *   NoHistory — ClavisNoHistory is present (clipboard_windows.go).
 *
 * The Win32 pointers stay uintptr end to end; the 4-byte format values
 * are copied out with RtlMoveMemory (a byte copy into a Go array — no
 * pointer conversion, go vet stays clean).
 */
package clipboard

import (
	"encoding/binary"
	"runtime"
	"unsafe"
)

func (realAccess) readSnapshot() (Snapshot, bool) {
	// The one-thread rule (the crash-fix spec §5.2): open→close on one
	// OS thread, the clipboard closing before the unlock (LIFO defers).
	runtime.LockOSThread()
	defer runtime.UnlockOSThread()
	if !openClipboardWithRetry() {
		return Snapshot{}, false // held elsewhere: skipped, never a wait
	}
	defer procCloseClipboard.Call()

	snap := Snapshot{
		NoHistory: formatPresent(registerFormat(noHistoryFormatName)),
		Private:   privacyMarked(),
	}
	text, ok := unicodeTextOnClipboard(MaxSnapshotUnits)
	if !ok {
		return Snapshot{}, false // no text, or too large: nothing to record
	}
	snap.Text = text
	return snap, true
}

// formatPresent reports whether a registered format is on the clipboard
// (the clipboard is open on the calling thread).
func formatPresent(format uint32) bool {
	if format == 0 {
		return false
	}
	ret, _, _ := procSnapshotIsFormatAvailable.Call(uintptr(format))
	return ret != 0
}

// formatDword reads a 4-byte value format (the clipboard is open on the
// calling thread). ok is false when the format's block cannot be read.
func formatDword(format uint32) (value uint32, ok bool) {
	h, _, _ := procAutoClearGetClipboardData.Call(uintptr(format))
	if h == 0 {
		return 0, false
	}
	p, _, _ := procAutoClearGlobalLock.Call(h)
	if p == 0 {
		return 0, false
	}
	defer procAutoClearGlobalUnlock.Call(h)
	// Never read past the block: a short block is zero-extended.
	size, _, _ := procAutoClearGlobalSize.Call(h)
	n := int(size)
	if n > 4 {
		n = 4
	}
	if n <= 0 {
		return 0, false
	}
	var buf [4]byte
	procSnapshotMoveMemory.Call(uintptr(unsafe.Pointer(&buf[0])), p, uintptr(n))
	return binary.LittleEndian.Uint32(buf[:]), true
}

// privacyMarked is the Private verdict (the clipboard is open on the
// calling thread). The three formats and their documented meanings are
// privacyFormats in clipboard_windows.go: the first excludes by its
// presence, the other two exclude when their value is 0.
func privacyMarked() bool {
	if formatPresent(registerFormat(privacyFormats[0].name)) {
		return true
	}
	for _, f := range privacyFormats[1:] {
		v, ok := formatDword(registerFormat(f.name))
		if ok && v == 0 {
			return true
		}
	}
	return false
}

var (
	// This file's own declarations — the windows TEST file declares its
	// own IsClipboardFormatAvailable proc, so the two must not collide.
	procSnapshotIsFormatAvailable = user32.NewProc("IsClipboardFormatAvailable")
	procSnapshotMoveMemory        = kernel32.NewProc("RtlMoveMemory")
)
