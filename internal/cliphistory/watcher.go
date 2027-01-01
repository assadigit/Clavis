/**
 * CLAVIS — the clipboard history watcher's shared contract
 * (docs/specs/clipboard-history.md, S1 M2).
 *
 * The watcher is how Clavis learns that the clipboard changed. On Windows
 * (watcher_windows.go) it follows the TaskbarCreated watch's shape
 * (internal/system/traywatch_windows.go): a dedicated goroutine locks an
 * OS thread, creates a hidden window, registers it with
 * AddClipboardFormatListener and pumps its messages until the watcher is
 * stopped. Each WM_CLIPBOARDUPDATE wakes a reader goroutine, which reads
 * ONE consistent snapshot of the clipboard (clipboard.ReadSnapshot) and
 * hands recordable copies to the callback.
 *
 * What is delivered: the text and the private flag of a copy another app
 * (or Clavis's ordinary copy) made. What is skipped, silently: a copy
 * carrying Clavis's own ClavisNoHistory mark (D3 — a secret Clavis copied,
 * or a history restore), a clipboard that could not be read (held open,
 * no text, too large), and a watcher that is being stopped. A burst of
 * copies within milliseconds collapses into one delivery of the LAST
 * content — the spec's known limit.
 *
 * PRIVACY: nothing here writes to disk or logs. The callback receives the
 * text in memory; where it goes next is the caller's (the engine's)
 * business.
 *
 * Off Windows there is no watcher (watcher_other.go): StartWatcher
 * answers ErrUnsupported, and the engine simply never receives a copy.
 */
package cliphistory

import "errors"

// ErrUnsupported is StartWatcher's answer on a platform without a
// clipboard watcher (non-Windows builds).
var ErrUnsupported = errors.New("clipboard watching is not available on this platform")

// ErrAlreadyWatching is StartWatcher's answer while a watcher runs: one
// per process, like the TaskbarCreated watch.
var ErrAlreadyWatching = errors.New("the clipboard watcher is already running")

// Watch is a running clipboard watcher. Stop removes it; calling Stop
// more than once is harmless.
type Watch struct {
	stop func()
}

// Stop removes the listener and ends the watcher. It returns once the
// watcher's reader and its message thread have both exited, so no
// callback can arrive after it returns.
func (w *Watch) Stop() {
	if w != nil && w.stop != nil {
		w.stop()
	}
}
