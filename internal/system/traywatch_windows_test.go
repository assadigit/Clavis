//go:build windows

/**
 * CLAVIS — the TaskbarCreated watch's round-trip test (the §130/§131
 * pattern: the live Win32 pair is covered on the Windows CI runner, where
 * the real shell APIs exist). Two broadcasts are sent back to back — the
 * no-debounce contract is the whole point of the watch (the framework's
 * own handler would swallow the second inside its 1 s window) — and both
 * must be delivered. An environment that cannot host a window at all (a
 * service session with no window station) skips: the contract under test
 * only exists once the watch installs.
 */
package system

import (
	"testing"
	"time"

	"github.com/wailsapp/wails/v3/pkg/w32"
)

func TestTaskbarWatchDeliversEveryBroadcast(t *testing.T) {
	delivered := make(chan struct{}, 4)
	err := WatchTaskbarCreated(func() { delivered <- struct{}{} })
	if err != nil {
		t.Skipf("the watch could not be installed in this environment: %v", err)
	}

	msg := w32.RegisterWindowMessage(w32.MustStringToUTF16Ptr("TaskbarCreated"))
	if msg == 0 {
		t.Fatal("RegisterWindowMessage(TaskbarCreated) failed")
	}
	hwnd := w32.FindWindowW(
		w32.MustStringToUTF16Ptr(trayWatchClassName),
		w32.MustStringToUTF16Ptr(trayWatchWindowName),
	)
	if hwnd == 0 {
		t.Fatal("the watch window was not found")
	}

	// Two broadcasts in the same breath — the logon-burst shape.
	for i := 0; i < 2; i++ {
		w32.SendMessage(hwnd, msg, 0, 0)
	}
	for i := 1; i <= 2; i++ {
		select {
		case <-delivered:
		case <-time.After(2 * time.Second):
			t.Fatalf("broadcast %d of 2 was not delivered (the no-debounce contract)", i)
		}
	}
}

func TestTaskbarWatchIsOnePerProcess(t *testing.T) {
	if trayWatchActive == nil {
		t.Skip("the watch was not installed by the round-trip test in this run")
	}
	if err := WatchTaskbarCreated(func() {}); err == nil {
		t.Fatal("a second watch must be refused")
	}
}
