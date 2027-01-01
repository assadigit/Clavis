//go:build !windows

/**
 * CLAVIS — the watcher's non-Windows twin: nothing can be watched, so
 * StartWatcher answers ErrUnsupported and never returns a Watch.
 */
package cliphistory

import (
	"errors"
	"testing"
)

func TestStartWatcherIsUnsupportedOffWindows(t *testing.T) {
	w, err := StartWatcher(func(string, bool) {})
	if !errors.Is(err, ErrUnsupported) || w != nil {
		t.Fatalf("off Windows StartWatcher must answer ErrUnsupported, got %v", err)
	}
}
