/**
 * CLAVIS — the §132 build hand-over's pure helpers: the internal argv flag
 * the relay leg is spawned with, and the same-executable path comparison
 * that decides whether a second-instance launch is a summon (the same
 * build) or a hand-over (a different build taking this instance's place).
 *
 * SameExecutablePath compares case-insensitively and on cleaned paths:
 * Windows resolves paths case-insensitively, and the two paths come from
 * two processes' GetModuleFileName (one through the second-instance
 * protocol's argv), so a pure byte compare would false-negative on casing
 * alone. An empty side is never "the same".
 */
package system

import (
	"path/filepath"
	"strings"
)

// TakeoverFlag is the internal argv marker the running instance adds when
// it spawns an incoming build to replace itself (§132). The spawned copy
// sees the flag and waits out its predecessor's exit on the single-instance
// mutex before application.New would classify it as a second copy and
// throw the hand-over away.
const TakeoverFlag = "--clavis-takeover"

// HasTakeoverFlag reports whether the argv slice carries the hand-over
// marker. Pure (takes the slice, does not read os.Args) so the flag's
// parsing is pinnable in a test.
func HasTakeoverFlag(args []string) bool {
	for _, arg := range args {
		if arg == TakeoverFlag {
			return true
		}
	}
	return false
}

// SameExecutablePath reports whether two executable paths name the same
// file: both non-empty, cleaned, and equal ignoring case (Windows path
// semantics — the desktop app is a Windows product; the case-insensitive
// compare is merely harmless on the stub platforms).
func SameExecutablePath(a, b string) bool {
	if a == "" || b == "" {
		return false
	}
	return strings.EqualFold(filepath.Clean(a), filepath.Clean(b))
}
