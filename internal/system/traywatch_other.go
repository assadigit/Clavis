//go:build !windows

/**
 * CLAVIS — the TaskbarCreated watch, non-Windows twin (§131, the boot
 * round). There is no taskbar on the other platforms, so the watch is a
 * no-op that reports success — callers need no platform forks (the
 * autoclear_other.go pattern).
 */
package system

// WatchTaskbarCreated is the non-Windows no-op: the callback is accepted
// and never called.
func WatchTaskbarCreated(onCreated func()) error { return nil }
