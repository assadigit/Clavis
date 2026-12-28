//go:build windows

/**
 * CLAVIS — the §132 hand-over's relay leg: wait out the predecessor.
 *
 * When the running instance hands over to an incoming build it spawns the
 * incoming exe with the takeover flag and quits itself. The spawned copy
 * would otherwise race its predecessor's teardown: the Wails
 * single-instance mutex (a named mutex whose only handle is held by the
 * dying process) outlives that process's window teardown and is freed only
 * at process exit — a naive relaunch inside that window is classified as a
 * second instance and exits. WaitForInstanceExit probes the named mutex
 * directly until the name is free (the predecessor is gone), then returns
 * so the normal boot — application.New's own acquire — runs first in line.
 *
 * The mutex name mirrors the framework's own derivation
 * (single_instance_windows.go): "wails-app-" + UniqueID + "-sim".
 */
package system

import (
	"fmt"
	"time"

	"golang.org/x/sys/windows"
)

// probeInterval is the retry cadence while the predecessor still lives.
const probeInterval = 150 * time.Millisecond

// WaitForInstanceExit blocks until the single-instance mutex for uniqueID
// is free (no other Clavis process holds it), then returns nil. A free
// name is proven by creating the mutex ourselves and immediately closing
// the handle — the name frees with its last handle, so application.New's
// own acquire recreates it cleanly. The timeout bounds the wait; the
// error tells the caller it waited in vain, and since the tray-stability
// round (the HANDOFF plan's step 5) the caller ABORTS the relay on that
// error instead of proceeding — a proceed landed in application.New,
// which classified the still-waiting relay as a duplicate second copy
// and re-notified the DYING predecessor (a summon for a quitting
// process — the notify-spam against a wedged death). An abort leaves
// the takeover to the next plain launch, on a clean field.
func WaitForInstanceExit(uniqueID string, timeout time.Duration) error {
	name, err := windows.UTF16PtrFromString("wails-app-" + uniqueID + "-sim")
	if err != nil {
		return fmt.Errorf("instance wait: %w", err)
	}
	deadline := time.Now().Add(timeout)
	for {
		handle, err := windows.CreateMutex(nil, false, name)
		if err == nil {
			// The name was free; we hold its only handle. Close it so the
			// real acquire creates the mutex fresh, unowned.
			windows.CloseHandle(handle)
			return nil
		}
		// The mutex exists — the predecessor still lives. Release the probe
		// handle we were handed and try again after the cadence.
		if handle != 0 {
			windows.CloseHandle(handle)
		}
		if err != windows.ERROR_ALREADY_EXISTS {
			return fmt.Errorf("instance wait: %w", err)
		}
		if time.Now().After(deadline) {
			return fmt.Errorf("instance wait: the previous instance did not exit within %v", timeout)
		}
		time.Sleep(probeInterval)
	}
}
