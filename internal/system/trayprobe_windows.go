//go:build windows

/**
 * CLAVIS — the Windows icon-health probe: Shell_NotifyIconGetRect, the
 * documented read-only "is this notification icon still registered"
 * check, on the tray's own (hwnd, uid) identity.
 *
 * DERIVING THE IDENTITY (the pinned framework exports neither piece —
 * read from the wails v3.0.0-beta.33 module source, not invented):
 *
 *   - uid: the framework's SystemTrayManager hands every tray the app's
 *     per-process counter (system_tray_manager.go getNextID: incremented
 *     from the App's zero value before use), and the Windows side copies
 *     it into the NOTIFYICONDATA (systemtray_windows.go: s.uid =
 *     uint32(s.parent.id)). Clavis creates exactly one tray per wireTray
 *     call and tracks the same 1-based sequence — the Nth tray it wired
 *     carries uid N. That sequence is the probe's traySeq argument.
 *   - hwnd: the framework creates every tray's message window with the
 *     app's WndClass (systemtray_windows.go run(): CreateWindowEx with
 *     HWND_MESSAGE) — the default "WailsWebviewWindow", since Clavis
 *     sets no class of its own. The single-instance window uses its own
 *     class ("wails-app-<id>-sic"), the §132 tray watch another — so
 *     the ONE message-only "WailsWebviewWindow" window this process
 *     owns is the current tray's. Zero or several (a boot race, a
 *     destroy mid-flight) answers Unknown.
 *
 * The failure direction is safe by construction: a wrong derivation can
 * only make GetRect FAIL (no icon registered under that pair) →
 * Missing/Unknown → the rebuild stands. A false PRESENT would need the
 * derived pair to name a live registration that is not our icon —
 * impossible unless the derivation is exactly right, in which case the
 * answer is true. One honest caveat, from the framework's own menu
 * code: GetRect can fail for a HEALTHY icon living in the overflow
 * flyout — that reads Missing and rebuilds, which is today's behavior
 * anyway (harmless, and the lifecycle log says which answer fired).
 */
package system

import (
	"unsafe"

	"golang.org/x/sys/windows"

	"github.com/wailsapp/wails/v3/pkg/w32"
)

// wailsTrayWindowClass is the app's WndClass default, the class the
// framework's tray message window is created with (Clavis overrides
// nothing). If a future framework version changes it, the enumeration
// finds nothing → Unknown → the rebuild stands.
const wailsTrayWindowClass = "WailsWebviewWindow"

var procFindWindowExW = user32.NewProc("FindWindowExW")

// findWindowEx is the raw enumeration call (the framework's w32 exports
// FindWindowW but not the Ex form message-only windows need — only
// FindWindowEx with HWND_MESSAGE as the parent searches those).
func findWindowEx(parent, after w32.HWND, class *uint16) w32.HWND {
	ret, _, _ := procFindWindowExW.Call(
		uintptr(parent),
		uintptr(after),
		uintptr(unsafe.Pointer(class)),
		0, // window name: match any
	)
	return w32.HWND(ret)
}

// findMessageOnlyTrayWindow returns this process's single message-only
// tray-class window, or 0 when there is not exactly one.
func findMessageOnlyTrayWindow() w32.HWND {
	self := windows.GetCurrentProcessId()
	class := w32.MustStringToUTF16Ptr(wailsTrayWindowClass)
	var found w32.HWND
	count := 0
	for prev := w32.HWND(0); ; {
		hwnd := findWindowEx(w32.HWND_MESSAGE, prev, class)
		if hwnd == 0 {
			break
		}
		prev = hwnd
		if _, pid := w32.GetWindowThreadProcessId(hwnd); pid == int(self) {
			count++
			found = hwnd
		}
	}
	if count == 1 {
		return found
	}
	return 0
}

// ProbeTrayIcon answers whether the tray wired Nth (traySeq, the same
// 1-based sequence the shell tracks per wireTray) still has a live
// notification icon.
func ProbeTrayIcon(traySeq uint32) TrayProbe {
	if traySeq == 0 {
		return TrayProbeUnknown // no tray wired yet — nothing to probe
	}
	hwnd := findMessageOnlyTrayWindow()
	if hwnd == 0 {
		return TrayProbeUnknown // not exactly one tray window — ambiguous
	}
	if _, err := w32.GetSystrayBounds(hwnd, traySeq); err != nil {
		return TrayProbeMissing
	}
	return TrayProbePresent
}
