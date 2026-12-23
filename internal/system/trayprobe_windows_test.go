//go:build windows

/**
 * CLAVIS — the Windows probe's safety pin: in a process that owns no
 * tray (the test process), the enumeration must find nothing and the
 * probe must answer Unknown — never crash, never a false Present. The
 * live GetRect round-trip (a real tray, a real icon) needs the app
 * running on a real desktop: that half is the owner's checklist item
 * (§143/§146).
 */
package system

import "testing"

func TestProbeIsUnknownWithoutATrayWindow(t *testing.T) {
	// The go test process creates no wails tray, so no message-only
	// window of the tray class exists here. Zero windows → Unknown.
	if got := ProbeTrayIcon(1); got != TrayProbeUnknown {
		t.Fatalf("ProbeTrayIcon without a tray window = %v, want Unknown", got)
	}
	// A zero sequence (no tray wired yet) must also answer Unknown.
	if got := ProbeTrayIcon(0); got != TrayProbeUnknown {
		t.Fatalf("ProbeTrayIcon(0) = %v, want Unknown", got)
	}
}
