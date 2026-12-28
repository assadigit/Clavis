//go:build windows

/**
 * CLAVIS — the Windows probe's safety pins, in the tray-stability
 * round's truth table (step 3): the window count is the decision's
 * primary signal, so in a process that owns NO tray window (the test
 * process) the probe must answer MISSING — never crash, never a false
 * Present — and a zero sequence (nothing wired yet) stays Unknown. The
 * count>1 and count==1 halves (a live tray, a mid-flight destroy race)
 * need the app running on a real desktop: those are the owner's
 * checklist items (§143/§146) — and CI's tray round-trip tests own the
 * message-only enumeration itself on windows-latest.
 */
package system

import "testing"

func TestProbeIsMissingWithoutATrayWindow(t *testing.T) {
	// The go test process creates no wails tray, so no message-only
	// window of the tray class exists here. Zero windows → Missing
	// (the tray object is gone or was never wired — rebuild).
	if got := ProbeTrayIcon(1); got != TrayProbeMissing {
		t.Fatalf("ProbeTrayIcon without a tray window = %v, want Missing", got)
	}
	// A zero sequence (no tray wired yet) must still answer Unknown —
	// nothing was ever wired, so "missing" would overclaim.
	if got := ProbeTrayIcon(0); got != TrayProbeUnknown {
		t.Fatalf("ProbeTrayIcon(0) = %v, want Unknown", got)
	}
	// The counter behind the probe is the enumeration itself: in this
	// process it must read exactly zero (never a false positive from
	// another process's windows).
	if got := countMessageOnlyTrayWindows(); got != 0 {
		t.Fatalf("countMessageOnlyTrayWindows in the test process = %d, want 0", got)
	}
}
