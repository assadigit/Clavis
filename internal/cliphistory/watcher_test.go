/**
 * CLAVIS — the watcher contract on every platform: a nil callback is
 * refused, and a nil Watch's Stop is harmless (the shell's zero-value
 * safety).
 */
package cliphistory

import (
	"testing"
)

func TestStartWatcherNeedsACallback(t *testing.T) {
	if w, err := StartWatcher(nil); err == nil || w != nil {
		t.Fatal("a nil callback must be refused")
	}
}

func TestNilWatchStopIsHarmless(t *testing.T) {
	var w *Watch
	w.Stop() // must not panic
	if ErrUnsupported == nil || ErrAlreadyWatching == nil {
		t.Fatal("the sentinel errors must exist")
	}
}
