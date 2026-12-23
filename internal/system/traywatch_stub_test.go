//go:build !windows

/**
 * CLAVIS — the non-Windows TaskbarCreated stub's own test (the W5 pattern,
 * autoclear_stub_test.go): off Windows the watch is a no-op that reports
 * success and never calls back — the Linux dev tree and any future
 * non-Windows gate compile the same callers without platform forks.
 */
package system

import "testing"

func TestTaskbarWatchStubBuildsOnLinux(t *testing.T) {
	called := false
	if err := WatchTaskbarCreated(func() { called = true }); err != nil {
		t.Fatalf("the non-Windows watch must report success, got %v", err)
	}
	if called {
		t.Fatal("the non-Windows watch must never call back")
	}
}
