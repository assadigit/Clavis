//go:build windows

/**
 * CLAVIS — the real Windows auto-clear access (autoclear.go's Access pair).
 *
 * ReadText reads CF_UNICODETEXT back (GetClipboardData + GlobalLock +
 * GlobalSize + WideCharToMultiByte), the byte-exact verification the 60 s
 * fail-safe needs; Clear empties the clipboard (EmptyClipboard — the same
 * "cleared is empty" the mobile achieves with an empty clip,
 * ClipboardHtmlModule.kt:74). The Win32 pointer stays a uintptr end to
 * end (the clipboard_windows.go unsafe rule).
 *
 * v1.54.4 (the crash-fix spec §5): the reader shipped in v1.29.0 with two
 * defects — GlobalSize's BYTE count passed to WideCharToMultiByte as a
 * UTF-16 UNIT count (a read of ~2× the block, past its end — the access
 * violation that killed the app, unrecoverable in Go) and only 6 of the
 * function's 8 arguments (the last two landed in uninitialized stack
 * slots — see clipboard_windows_test.go's header for the same lesson).
 * Both are pinned by autoclear_windows_real_test.go, the first test that
 * ever ran this pair for real.
 */
package clipboard

import (
	"bytes"
	"runtime"
	"unsafe" // the Win32 pointer stays a uintptr end to end
)

// realAccess is the production Access on Windows (declared here; the
// !windows twin lives in autoclear_other.go — exactly one per platform).
type realAccess struct{}

func (realAccess) ReadText() (string, bool) {
	// The clipboard open→close pair must ride ONE OS thread: a goroutine
	// can otherwise migrate between the calls and leave the clipboard
	// stuck open (the crash-fix spec §5.2). LIFO defers: the clipboard
	// closes BEFORE the thread unlocks.
	runtime.LockOSThread()
	defer runtime.UnlockOSThread()
	if !openClipboardWithRetry() {
		return "", false
	}
	defer procCloseClipboard.Call()
	return unicodeTextOnClipboard(0)
}

// unicodeTextOnClipboard reads CF_UNICODETEXT while the clipboard is open
// on the calling thread. It is THE fixed reader (v1.54.4), shared by the
// auto-clear's verification read and the clipboard history's snapshot
// read (snapshot_windows.go) — one copy of the logic the 50× CI pin
// guards. maxUnits > 0 refuses blocks longer than that many UTF-16 units
// before decoding them (the history's size guard); 0 reads any length.
// The result is cut at the first NUL.
func unicodeTextOnClipboard(maxUnits int) (string, bool) {
	h, _, _ := procAutoClearGetClipboardData.Call(cfUnicodeText)
	if h == 0 {
		return "", false // no CF_UNICODETEXT on the clipboard
	}
	size, _, _ := procAutoClearGlobalSize.Call(h)
	if size < 2 {
		return "", false // not even one UTF-16 unit — nothing to read
	}
	// GlobalSize counts BYTES; the block holds size/2 UTF-16 units.
	// Convert exactly that many — never more than the block holds. (The
	// defect passed size-2 BYTES as the unit count: ~2× the block, read
	// past its end.)
	n := int(size) / 2
	if maxUnits > 0 && n > maxUnits {
		return "", false // larger than the caller accepts: skipped, never read
	}
	p, _, _ := procAutoClearGlobalLock.Call(h)
	if p == 0 {
		return "", false
	}
	defer procAutoClearGlobalUnlock.Call(h)
	// Sizing pass (cbMultiByte = 0). WideCharToMultiByte has EIGHT
	// parameters; every one is passed, the last two as 0/NULL — a short
	// argument list leaves the callee reading (and possibly writing) an
	// uninitialized stack slot, which crashed the first CI run of the
	// sibling test file.
	need, _, _ := procAutoClearWCToMB.Call(
		cpUtf8, 0,
		p, uintptr(n),
		0, 0,
		0, 0,
	)
	if need == 0 {
		return "", false
	}
	buf := make([]byte, need)
	written, _, _ := procAutoClearWCToMB.Call(
		cpUtf8, 0,
		p, uintptr(n),
		uintptr(unsafe.Pointer(&buf[0])), uintptr(len(buf)),
		0, 0,
	)
	if written == 0 || written > uintptr(len(buf)) {
		return "", false
	}
	// Cut at the first NUL: GlobalSize may exceed the writer's request,
	// so the block can carry stale bytes after the NUL that ends the
	// text (autoclear.go's fire cuts the payload the same way — the
	// engine compares the pair).
	out := buf[:written]
	if i := bytes.IndexByte(out, 0); i >= 0 {
		out = out[:i]
	}
	return string(out), true
}

func (realAccess) Clear() bool {
	// Same one-thread rule as ReadText (§5.2): open→close on one OS
	// thread, the clipboard closing before the unlock (LIFO defers).
	runtime.LockOSThread()
	defer runtime.UnlockOSThread()
	if !openClipboardWithRetry() {
		return false
	}
	defer procCloseClipboard.Call()
	ret, _, _ := procEmptyClipboard.Call()
	return ret != 0
}

var (
	// procAutoClearGetClipboardData is this file's own declaration — the
	// windows TEST file declares its own GetClipboardData proc, so the
	// two must not collide.
	procAutoClearGetClipboardData = user32.NewProc("GetClipboardData")
	procAutoClearGlobalSize       = kernel32.NewProc("GlobalSize")
	procAutoClearGlobalLock       = kernel32.NewProc("GlobalLock")
	procAutoClearGlobalUnlock     = kernel32.NewProc("GlobalUnlock")
	procAutoClearWCToMB           = kernel32.NewProc("WideCharToMultiByte")
)
