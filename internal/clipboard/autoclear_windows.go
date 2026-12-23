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
 */
package clipboard

import (
	"unsafe" // the Win32 pointer stays a uintptr end to end
)

// realAccess is the production Access on Windows (declared here; the
// !windows twin lives in autoclear_other.go — exactly one per platform).
type realAccess struct{}

func (realAccess) ReadText() (string, bool) {
	if !openClipboardWithRetry() {
		return "", false
	}
	defer procCloseClipboard.Call()
	h, _, _ := procAutoClearGetClipboardData.Call(cfUnicodeText)
	if h == 0 {
		return "", false // no CF_UNICODETEXT on the clipboard
	}
	size, _, _ := procAutoClearGlobalSize.Call(h)
	if size == 0 {
		return "", false
	}
	p, _, _ := procAutoClearGlobalLock.Call(h)
	if p == 0 {
		return "", false
	}
	defer procAutoClearGlobalUnlock.Call(h)
	// GlobalSize counts the whole block including the trailing NUL(s);
	// clip the NUL the writer appended so the bytes compare exact.
	n := int(size)
	if n >= 2 {
		n -= 2
	}
	// WideCharToMultiByte sizing pass (cbMultiByte = 0).
	need, _, _ := procAutoClearWCToMB.Call(
		cpUtf8, 0,
		p, uintptr(n),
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
	)
	if written == 0 {
		return "", false
	}
	return string(buf[:written]), true
}

func (realAccess) Clear() bool {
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
