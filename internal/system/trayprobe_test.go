/**
 * CLAVIS — the probe's decision pins, platform-neutral: only a
 * positively-present icon skips the rebuild; Missing and Unknown both
 * rebuild. The Windows Win32 half (the window enumeration + GetRect)
 * runs where those APIs exist — its safety pins live in the _windows
 * test, and its live behavior is the owner's to verify (§143/§146).
 */
package system

import "testing"

func TestProbeDecision(t *testing.T) {
	cases := []struct {
		probe   TrayProbe
		rebuild bool
	}{
		{TrayProbePresent, false},
		{TrayProbeMissing, true},
		{TrayProbeUnknown, true},
	}
	for _, tc := range cases {
		if got := tc.probe.ShouldRebuild(); got != tc.rebuild {
			t.Errorf("%s.ShouldRebuild() = %v, want %v", tc.probe, got, tc.rebuild)
		}
	}
}

func TestProbeStringNamesTheLogAnswer(t *testing.T) {
	cases := map[TrayProbe]string{
		TrayProbePresent: "present",
		TrayProbeMissing: "missing",
		TrayProbeUnknown: "unknown",
	}
	for probe, want := range cases {
		if got := probe.String(); got != want {
			t.Errorf("String() = %q, want %q", got, want)
		}
	}
}
