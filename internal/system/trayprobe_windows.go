//go:build windows

/**
 * CLAVIS — the Windows icon-health probe: count THIS process's live
 * message-only tray windows, the window-existence check the tray-stability
 * round (the HANDOFF plan's step 3) made the decision's primary signal.
 *
 * DERIVING THE IDENTITY (the pinned framework exports neither piece —
 * read from the wails v3.0.0-beta.33 module source, not invented):
 *
 *   - hwnd: the framework creates every tray's message window with the
 *     app's WndClass (systemtray_windows.go run(): CreateWindowEx with
 *     HWND_MESSAGE) — the default "WailsWebviewWindow", since Clavis
 *     sets no class of its own. The single-instance window uses its own
 *     class ("wails-app-<id>-sic"), the §132 tray watch another — so
 *     the ONE message-only "WailsWebviewWindow" window this process
 *     owns is the current tray's. Zero or several (a boot race, a
 *     destroy mid-flight) answers Missing/Unknown.
 *
 * WHY THE WINDOW, NOT GetRect (step 3's whole point): the probe used to
 * call Shell_NotifyIconGetRect on the (hwnd, uid) pair, but GetRect
 * FAILS for a perfectly healthy icon that lives in the overflow flyout
 * — the hidden-icons tray — and that false Missing churned a
 * destroy+create pair on every coalesced TaskbarCreated burst (the
 * audit's mechanism 1 — every avoidable pair a fresh orphan
 * opportunity). The window count cannot false-Missing: the framework's
 * tray destroy takes the window with it (DestroyWindow on the creator
 * thread), so a window that exists IS the tray's life, wherever the
 * shell happens to draw its pixel rectangle.
 *
 * The failure direction stays safe by construction: a wrong derivation
 * can only make the count read 0 or >1 → Missing/Unknown → the rebuild
 * stands. A false PRESENT would need a message-only tray-class window
 * of THIS process that does not belong to a live tray object — the
 * framework creates those windows nowhere else.
 */
package system

import (
	"unsafe"

	"golang.org/x/sys/windows"

	"github.com/wailsapp/wails/v3/pkg/w32"
) // wailsTrayWindowClass is the app's WndClass default, the class the
// framework's tray message window is created with (Clavis overrides
// nothing). If a future framework version changes it, the enumeration
// finds nothing → count 0 → Missing → the rebuild stands.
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

// countMessageOnlyTrayWindows counts this process's live message-only
// tray-class windows. The tray-stability round (the HANDOFF plan's step
// 3) made THIS the probe's primary health signal: the framework's tray
// destroy (NIM_DELETE + DestroyWindow) takes the window with it, so a
// window that exists means a tray object that lives — regardless of
// what the SHELL reports about the icon's pixel rectangle.
func countMessageOnlyTrayWindows() int {
	self := windows.GetCurrentProcessId()
	class := w32.MustStringToUTF16Ptr(wailsTrayWindowClass)
	count := 0
	for prev := w32.HWND(0); ; {
		hwnd := findWindowEx(w32.HWND_MESSAGE, prev, class)
		if hwnd == 0 {
			break
		}
		prev = hwnd
		if _, pid := w32.GetWindowThreadProcessId(hwnd); pid == int(self) {
			count++
		}
	}
	return count
}

// ProbeTrayIcon answers whether the tray wired Nth (traySeq, the same
// 1-based sequence the shell tracks per wireTray) still has a live
// notification icon.
//
// The tray-stability round (step 3) moved the decision's PRIMARY signal
// from Shell_NotifyIconGetRect to the window count, because GetRect
// FAILS for a perfectly healthy icon that lives in the overflow flyout
// — the hidden-icons tray — and that false Missing fired a
// destroy+create pair on every coalesced TaskbarCreated burst (the
// audit's mechanism 1: every avoidable pair is a fresh orphan
// opportunity, the ghost-icon factory). The new truth table:
//
//	count == 1 → Present. THIS process still owns its tray window, and
//	             the window exists if and only if the framework tray
//	             object (and its NIM registration) lives — a healthy
//	             icon in the overflow flyout reads PRESENT, the fix's
//	             whole point. GetRect is not consulted.
//	count == 0 → Missing. No tray window: the tray object is gone (or
//	             was never wired) — unrecoverable, rebuild.
//	count > 1  → Unknown. A boot race or a destroy mid-flight left
//	             several windows — ambiguous, rebuild (the safe
//	             direction), and the lifecycle log says which answer.
//
// traySeq 0 (nothing wired yet) stays Unknown, exactly as before.
//
// The safety direction is unchanged: a wrong derivation can only err
// toward rebuild, never toward a false Present that strands a dead
// icon — a window that exists proves a tray object that lives.
func ProbeTrayIcon(traySeq uint32) TrayProbe {
	if traySeq == 0 {
		return TrayProbeUnknown // no tray wired yet — nothing to probe
	}
	switch countMessageOnlyTrayWindows() {
	case 1:
		return TrayProbePresent
	case 0:
		return TrayProbeMissing
	default:
		return TrayProbeUnknown // not exactly one tray window — ambiguous
	}
}
