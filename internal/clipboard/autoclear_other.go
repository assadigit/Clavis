//go:build !windows

/**
 * CLAVIS — non-Windows auto-clear stub. The real access pair lives in
 * autoclear_windows.go; off Windows there is no clipboard to read or
 * clear, so ReadText reports "unreadable" (the engine's fail-safe then
 * never touches anything) and Clear is a no-op — the package still
 * compiles and the engine still runs its state machine on every platform.
 */
package clipboard

// realAccess is the production Access off Windows: nothing is ever
// readable, so the fail-safe holds and no clear ever fires.
type realAccess struct{}

func (realAccess) ReadText() (string, bool) { return "", false }
func (realAccess) Clear() bool              { return false }

// readSnapshot is the non-Windows twin of snapshot_windows.go: nothing
// is ever readable, so the history watcher (where it exists) would skip
// every copy.
func (realAccess) readSnapshot() (Snapshot, bool) { return Snapshot{}, false }
