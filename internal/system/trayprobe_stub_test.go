//go:build !windows

/**
 * CLAVIS — the non-Windows probe stub's own pin (the traywatch stub
 * pattern): the probe always answers Unknown off Windows, and the
 * decision rule maps that to "rebuild" — the callers keep today's
 * behavior on every platform.
 */
package system

import "testing"

func TestProbeStubIsUnknown(t *testing.T) {
	for _, seq := range []uint32{0, 1, 7} {
		if got := ProbeTrayIcon(seq); got != TrayProbeUnknown {
			t.Fatalf("ProbeTrayIcon(%d) off Windows = %v, want Unknown", seq, got)
		}
	}
}
