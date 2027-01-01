//go:build !windows

/**
 * CLAVIS — the clipboard watcher's non-Windows twin. There is no Windows
 * clipboard to listen to, so StartWatcher answers ErrUnsupported and
 * callers need no platform forks (the autoclear_other.go pattern).
 */
package cliphistory

// StartWatcher is the non-Windows no-op: nothing can be watched.
func StartWatcher(onCopy func(text string, private bool)) (*Watch, error) {
	return nil, ErrUnsupported
}
