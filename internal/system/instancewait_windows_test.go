//go:build windows

/**
 * CLAVIS — the §132 relay's live pair, run on the Windows CI runner (the
 * §130/§131 pattern: the real Win32 surface exists there). Two pins: a
 * free mutex returns on the FIRST probe, and a held mutex is actually
 * waited out to the timeout (the relay's whole reason — the predecessor's
 * process-lifetime mutex handle).
 */
package system

import (
	"testing"
	"time"

	"golang.org/x/sys/windows"
)

func TestInstanceWaitFreeReturnsImmediately(t *testing.T) {
	start := time.Now()
	if err := WaitForInstanceExit("clavis-test-free-mutex", 5*time.Second); err != nil {
		t.Fatalf("a free mutex must return nil, got: %v", err)
	}
	if d := time.Since(start); d > 2*time.Second {
		t.Fatalf("a free mutex returned after %v — the first probe must succeed", d)
	}
}

func TestInstanceWaitWaitsOutAHeldMutex(t *testing.T) {
	const id = "clavis-test-held-mutex"
	name, err := windows.UTF16PtrFromString("wails-app-" + id + "-sim")
	if err != nil {
		t.Fatalf("UTF16PtrFromString: %v", err)
	}
	handle, err := windows.CreateMutex(nil, false, name)
	if err != nil {
		t.Skipf("could not create the probe mutex in this environment: %v", err)
	}

	start := time.Now()
	if err := WaitForInstanceExit(id, 700*time.Millisecond); err == nil {
		windows.CloseHandle(handle)
		t.Fatal("a held mutex must time out, not return nil")
	}
	if d := time.Since(start); d < 500*time.Millisecond {
		windows.CloseHandle(handle)
		t.Fatalf("returned after %v — the held mutex must be waited out", d)
	}
	// After the holder releases, the very next probe must succeed.
	windows.CloseHandle(handle)
	if err := WaitForInstanceExit(id, 5*time.Second); err != nil {
		t.Fatalf("the released mutex must return nil, got: %v", err)
	}
}
