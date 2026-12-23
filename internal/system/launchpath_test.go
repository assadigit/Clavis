/**
 * CLAVIS — the §132 hand-over's pure helpers pinned: the flag's presence
 * rule and the same-executable comparison (the summon/hand-over fork's
 * entire decision surface, platform-neutral so it runs everywhere).
 */
package system

import (
	"runtime"
	"testing"
)

func TestHasTakeoverFlag(t *testing.T) {
	cases := []struct {
		name string
		args []string
		want bool
	}{
		{"absent", []string{"--hidden"}, false},
		{"present alone", []string{TakeoverFlag}, true},
		{"present with others", []string{"--hidden", TakeoverFlag, "x"}, true},
		{"empty argv", nil, false},
		{"prefix only", []string{"--clavis-takeover-x"}, false},
	}
	for _, tc := range cases {
		if got := HasTakeoverFlag(tc.args); got != tc.want {
			t.Errorf("%s: HasTakeoverFlag = %v, want %v", tc.name, got, tc.want)
		}
	}
}

func TestSameExecutablePath(t *testing.T) {
	cases := []struct {
		onlyWindows bool
		name        string
		a, b        string
		want        bool
	}{
		{false, "identical", `C:\Tools\Clavis\Clavis.exe`, `C:\Tools\Clavis\Clavis.exe`, true},
		{false, "case differs", `C:\Tools\Clavis\Clavis.exe`, `c:\tools\clavis\clavis.exe`, true},
		// Separator folding is the HOST's filepath.Clean rule — on Windows it
		// folds backslashes and dot segments, on the stub platforms a
		// backslash is an ordinary character. These cases pin the Windows
		// behavior where it exists.
		{true, "redundant separators", `C:\Tools\Clavis\Clavis.exe`, `C:\Tools\Clavis\\Clavis.exe`, true},
		{true, "dot segment", `C:\Tools\Clavis\Clavis.exe`, `C:\Tools\Clavis\.\Clavis.exe`, true},
		{false, "different builds", `C:\Old\Clavis.exe`, `C:\New\Clavis.exe`, false},
		{false, "same name different tree", `C:\A\Clavis.exe`, `C:\B\Clavis.exe`, false},
		{false, "empty side", ``, `C:\Tools\Clavis.exe`, false},
		{false, "both empty", ``, ``, false},
	}
	for _, tc := range cases {
		if tc.onlyWindows && runtime.GOOS != "windows" {
			continue
		}
		if got := SameExecutablePath(tc.a, tc.b); got != tc.want {
			t.Errorf("%s: SameExecutablePath(%q, %q) = %v, want %v", tc.name, tc.a, tc.b, got, tc.want)
		}
		// The comparison must be symmetric.
		if back := SameExecutablePath(tc.b, tc.a); back != tc.want {
			t.Errorf("%s: SameExecutablePath is not symmetric (%v vs %v)", tc.name, tc.want, back)
		}
	}
}
