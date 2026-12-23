//go:build !windows

/**
 * CLAVIS — the non-Windows auto-clear stub's own test (the W5 CI-red
 * fix): TestAutoClearOtherStubBuildsOnLinux lived in autoclear_test.go
 * when the round first landed, and the Windows CI runner compiled the
 * same realAccess as the LIVE Win32 pair — "Clear() must be a no-op"
 * then emptied the runner's real clipboard and failed on the returned
 * true. Moved here behind the !windows guard (the engine tests stay
 * platform-neutral in autoclear_test.go; the live-pair coverage lives
 * in clipboard_windows_test.go): off Windows the stub pair is a safe
 * no-op — read fails → the fail-safe holds; clear reports false.
 */
package clipboard

import "testing"

func TestAutoClearOtherStubBuildsOnLinux(t *testing.T) {
	var a realAccess
	if s, ok := a.ReadText(); ok || s != "" {
		t.Fatalf("the non-Windows read-back must report unreadable: %q %v", s, ok)
	}
	if a.Clear() {
		t.Fatalf("the non-Windows clear must be a no-op")
	}
}
