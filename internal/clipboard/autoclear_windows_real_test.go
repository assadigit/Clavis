//go:build windows

/**
 * CLAVIS — the REAL read-back pin (the crash-fix spec §4, M1). The
 * auto-clear engine's own tests drive a fake Access (autoclear_test.go —
 * "every Access is the fake, so the file runs on the Windows CI runner
 * too"), which is exactly how the production pair below escaped them:
 * realAccess{}.ReadText() was NEVER executed by any test until this
 * file. This pin drives it for real: write with writeText (the arm-free
 * writer — the engine is not the subject here), read back through the
 * production reader, require EXACT equality.
 *
 * Cases (the spec's list): 1, 8, 40, 2000 and 1,000,000 characters,
 * Persian text, emoji (surrogate pairs), multi-line. The million-
 * character case is the crash probe: the defect read ~2× the block past
 * its end, and the bigger the block the deeper the read lands outside
 * it — a heap overread of megabytes is the access violation that kills
 * the process (unrecoverable in Go; the "auto-close" the owner sees).
 *
 * Runs only on windows-latest (CI's go job), where the real clipboard
 * exists. Mismatch diagnostics print LENGTHS and a short prefix only —
 * the payloads here are synthetic, but the shape stays the one the
 * traylog privacy contract teaches.
 */
package clipboard

import (
	"strings"
	"testing"
)

func TestRealAccessReadTextRoundTrip(t *testing.T) {
	cases := []struct {
		name string
		want string
	}{
		{"1 char", "a"},
		{"8 chars", strings.Repeat("b", 8)},
		{"40 chars", strings.Repeat("c", 40)},
		{"2000 chars", strings.Repeat("d", 2000)},
		{"1000000 chars", strings.Repeat("e", 1_000_000)},
		{"Persian (RTL)", "توکن فارسی"},
		{"emoji (surrogate pairs)", "🎉🚀 astral pair"},
		{"multi-line", "line1\nline2\r\nline3"},
	}
	var a realAccess
	for _, tc := range cases {
		tc := tc
		t.Run(tc.name, func(t *testing.T) {
			if !writeText(tc.want, false) {
				t.Fatalf("writeText(%d chars) failed", len(tc.want))
			}
			got, ok := a.ReadText()
			if !ok {
				t.Errorf("ReadText() = ok:false after writing %d chars, want true", len(tc.want))
				return
			}
			if got != tc.want {
				t.Errorf("ReadText() round trip mismatch: got %d bytes, want %d bytes, got prefix %q",
					len(got), len(tc.want), truncate(got))
			}
		})
	}
}
