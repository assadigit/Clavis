//go:build windows

/**
 * CLAVIS — the TaskbarCreated watch (§131, the boot round).
 *
 * The shell broadcasts TaskbarCreated every time the taskbar is (re)created:
 * once while the desktop comes up at logon, and again on every Explorer
 * restart. A tray icon registered against a taskbar that is then rebuilt is
 * orphaned — Explorer keeps drawing a dead ghost that fades away the moment
 * the mouse touches it, while the app underneath is alive and unreachable
 * (the owner's §131 report: after a reboot Clavis "goes out of the taskbar"
 * until the exe is run again, autostart on, nothing visible).
 *
 * The framework's own TaskbarCreated handler re-adds its icons, but it
 * debounces — one re-add per second — so the SECOND broadcast of a logon
 * burst (the one that matters when the taskbar is rebuilt twice while the
 * desktop settles) is dropped, and the icon added against the pre-rebuild
 * taskbar is left orphaned. This watch delivers EVERY broadcast, with no
 * debounce, to a callback of the app's choosing.
 *
 * The watch owns its thread: a dedicated goroutine locks the OS thread,
 * creates a hidden message-only window and pumps its messages until process
 * exit. Being independent of the app's own loop, it can be installed at any
 * time and can never race the app's startup — the app installs it only once
 * its ApplicationStarted has fired (and delayed, see WatchTrayHealth), so a
 * broadcast-triggered rebuild can never interleave with the boot tray's
 * deferred creation.
 */
package system

import (
	"errors"
	"runtime"
	"sync"
	"syscall"
	"unsafe"

	"github.com/wailsapp/wails/v3/pkg/w32"
)

// The watch window's names — deterministic so the round-trip test can
// FindWindow them.
const (
	trayWatchClassName  = "Clavis-TrayWatch-class"
	trayWatchWindowName = "Clavis-TrayWatch-window"
)

// taskbarWatch is the one-per-process watch: the registered
// TaskbarCreated message id and the callback it triggers.
type taskbarWatch struct {
	msg       uint32
	onCreated func()
}

var (
	trayWatchMu     sync.Mutex
	trayWatchActive *taskbarWatch
)

// trayWatchWndProc is the message-only window's procedure. TaskbarCreated
// arrives as the registered message value; the callback runs on its own
// goroutine so the pump is never blocked (the rebuild it asks for is
// main-thread-dispatched by the framework's InvokeSync). Synchronization is
// by construction: trayWatchActive is set before the watch goroutine starts
// (goroutine creation orders the write), w.msg is written on the watch
// thread before the window exists, and this procedure runs on that same
// thread inside the pump — no further locking is needed here.
func trayWatchWndProc(hwnd w32.HWND, msg uint32, wparam w32.WPARAM, lparam w32.LPARAM) w32.LRESULT {
	if w := trayWatchActive; w != nil && w.msg != 0 && msg == w.msg && w.onCreated != nil {
		go w.onCreated()
	}
	return w32.DefWindowProc(hwnd, msg, wparam, lparam)
}

// WatchTaskbarCreated installs the one-per-process watch and returns once
// the watch window is live (or with the error that prevented it). Every
// TaskbarCreated broadcast — now and for the rest of the process's life —
// calls onCreated, once per broadcast, with no debounce.
func WatchTaskbarCreated(onCreated func()) error {
	trayWatchMu.Lock()
	defer trayWatchMu.Unlock()
	if trayWatchActive != nil {
		return errors.New("taskbar watch already installed")
	}
	if onCreated == nil {
		return errors.New("taskbar watch needs a callback")
	}
	w := &taskbarWatch{onCreated: onCreated}
	trayWatchActive = w

	// The goroutine reports through ready while this caller still holds the
	// mutex (so it must never take the lock itself): on failure the caller
	// clears the singleton again — a failed install consumes nothing, a
	// retry stays possible.
	ready := make(chan error, 1)
	go func() {
		runtime.LockOSThread()
		defer runtime.UnlockOSThread()

		w.msg = w32.RegisterWindowMessage(w32.MustStringToUTF16Ptr("TaskbarCreated"))
		if w.msg == 0 {
			ready <- errors.New("taskbar watch: RegisterWindowMessage failed")
			return
		}

		var class w32.WNDCLASSEX
		class.Size = uint32(unsafe.Sizeof(class))
		class.WndProc = syscall.NewCallback(trayWatchWndProc)
		class.Instance = w32.GetModuleHandle("")
		class.ClassName = w32.MustStringToUTF16Ptr(trayWatchClassName)
		w32.RegisterClassEx(&class)

		hwnd := w32.CreateWindowEx(
			0,
			w32.MustStringToUTF16Ptr(trayWatchClassName),
			w32.MustStringToUTF16Ptr(trayWatchWindowName),
			0,
			0, 0, 0, 0,
			w32.HWND_MESSAGE,
			0,
			w32.GetModuleHandle(""),
			nil,
		)
		if hwnd == 0 {
			ready <- errors.New("taskbar watch: CreateWindowEx failed")
			return
		}
		ready <- nil

		// The pump: GetMessage blocks until a message arrives, dispatches it
		// to trayWatchWndProc, and returns 0 only on WM_QUIT (process exit).
		var m w32.MSG
		for w32.GetMessage(&m, 0, 0, 0) > 0 {
			w32.TranslateMessage(&m)
			w32.DispatchMessage(&m)
		}
	}()
	if err := <-ready; err != nil {
		if trayWatchActive == w {
			trayWatchActive = nil
		}
		return err
	}
	return nil
}
