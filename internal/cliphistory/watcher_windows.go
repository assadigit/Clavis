//go:build windows

/**
 * CLAVIS — the Windows clipboard watcher (watcher.go's contract).
 *
 * The shape is internal/system/traywatch_windows.go's, with the lesson
 * of its §132 correction kept in mind: WM_CLIPBOARDUPDATE is sent by the
 * system DIRECTLY to the listener window (never broadcast), so a hidden
 * top-level window (the proven shape here) receives it reliably.
 *
 * Threads:
 *   - the pump goroutine locks an OS thread, creates the hidden window,
 *     adds it as a clipboard format listener and runs a GetMessage loop;
 *   - the reader goroutine waits for the window's wake-ups and performs
 *     the clipboard read OUTSIDE the window procedure, so a busy
 *     clipboard (the read retries its open for ~100 ms) never stalls the
 *     pump;
 *   - Stop asks the PUMP THREAD to remove the listener and destroy the
 *     window (DestroyWindow only works on the creator's thread — the §132
 *     rule), then quits the loop, and returns once both goroutines are
 *     gone.
 *
 * The window procedure is created ONCE per process (syscall.NewCallback
 * allocates a permanent callback slot; a watcher that is enabled and
 * disabled repeatedly must never mint one per start).
 */
package cliphistory

import (
	"errors"
	"runtime"
	"sync"
	"syscall"
	"unsafe"

	"clavis/internal/clipboard"

	"github.com/wailsapp/wails/v3/pkg/w32"
)

// The watch window's names — deterministic so a test can FindWindow them.
const (
	clipWatchClassName  = "Clavis-ClipHistory-class"
	clipWatchWindowName = "Clavis-ClipHistory-window"
)

// wmClipWatchStop is the private message Stop posts to the pump thread.
const wmClipWatchStop = w32.WM_APP + 1

var (
	clipWatchMu     sync.Mutex
	activeClipWatch *clipWatch
)

// clipWatch is one running watcher.
type clipWatch struct {
	onCopy func(text string, private bool)
	// read is the clipboard read (clipboard.ReadSnapshot in production; a
	// test's fake pins the skip rules deterministically).
	readFn func() (clipboard.Snapshot, bool)
	hwnd   w32.HWND      // written on the pump thread before ready closes
	wake   chan struct{} // the window procedure's non-blocking wake-up (buffered: bursts collapse)
	quit   chan struct{} // closed by Stop: the reader exits after its current read
	ready  chan error    // the pump thread's start-up verdict
	reader sync.WaitGroup
	exited chan struct{} // closed when the pump thread has left its loop
	stop   sync.Once
}

// signal wakes the reader; a wake-up already pending is kept, a burst
// collapses into one read of the latest content.
func (w *clipWatch) signal() {
	select {
	case w.wake <- struct{}{}:
	default:
	}
}

// pump is the watch thread: window + listener + message loop.
func (w *clipWatch) pump() {
	runtime.LockOSThread()
	defer runtime.UnlockOSThread()
	defer close(w.exited)

	var class w32.WNDCLASSEX
	class.Size = uint32(unsafe.Sizeof(class))
	class.WndProc = clipWatchWndProc
	class.Instance = w32.GetModuleHandle("")
	class.ClassName = w32.MustStringToUTF16Ptr(clipWatchClassName)
	// A second start in the same process finds the class registered
	// already (ERROR_CLASS_ALREADY_EXISTS) and reuses it.
	w32.RegisterClassEx(&class)

	hwnd := w32.CreateWindowEx(
		w32.WS_EX_TOOLWINDOW, // the never-shown window stays out of Alt-Tab
		w32.MustStringToUTF16Ptr(clipWatchClassName),
		w32.MustStringToUTF16Ptr(clipWatchWindowName),
		w32.WS_OVERLAPPED, // no WS_VISIBLE: created hidden, never shown
		0, 0, 0, 0,
		0, // parent 0 — a top-level window
		0,
		w32.GetModuleHandle(""),
		nil,
	)
	if hwnd == 0 {
		w.ready <- errors.New("clipboard watcher: CreateWindowEx failed")
		return
	}
	if !w32.AddClipboardFormatListener(hwnd) {
		w32.DestroyWindow(hwnd)
		w.ready <- errors.New("clipboard watcher: AddClipboardFormatListener failed")
		return
	}
	w.hwnd = hwnd
	w.ready <- nil

	// GetMessage returns 0 only on WM_QUIT (posted by the stop path).
	var m w32.MSG
	for w32.GetMessage(&m, 0, 0, 0) > 0 {
		w32.TranslateMessage(&m)
		w32.DispatchMessage(&m)
	}
}

// read is the reader goroutine: one clipboard read per wake-up.
func (w *clipWatch) read() {
	defer w.reader.Done()
	for {
		select {
		case <-w.quit:
			return
		case <-w.wake:
		}
		snap, ok := w.readFn()
		if !ok || snap.NoHistory {
			continue // unreadable, or Clavis's own write: skipped
		}
		w.onCopy(snap.Text, snap.Private)
	}
}

// stop_ tears the watcher down and waits for both goroutines. The
// listener is removed and the window destroyed ON THE PUMP THREAD (the
// §132 rule), asked through the private stop message.
func (w *clipWatch) stop_() {
	w.stop.Do(func() {
		close(w.quit)
		w32.PostMessage(w.hwnd, wmClipWatchStop, 0, 0)
		w.reader.Wait()
		<-w.exited
		clipWatchMu.Lock()
		if activeClipWatch == w {
			activeClipWatch = nil
		}
		clipWatchMu.Unlock()
	})
}

// StartWatcher installs the clipboard watcher and returns once its window
// is listening (or with the error that prevented it). From then on every
// recordable clipboard change calls onCopy with the text and the private
// flag, on the watcher's reader goroutine. One watcher per process.
// Stop must never be called from inside onCopy (it waits for the reader).
func StartWatcher(onCopy func(text string, private bool)) (*Watch, error) {
	return startWatcher(clipboard.ReadSnapshot, onCopy)
}

// startWatcher is StartWatcher with the clipboard read injectable.
func startWatcher(read func() (clipboard.Snapshot, bool), onCopy func(text string, private bool)) (*Watch, error) {
	if onCopy == nil {
		return nil, errors.New("clipboard watcher needs a callback")
	}
	clipWatchMu.Lock()
	defer clipWatchMu.Unlock()
	if activeClipWatch != nil {
		return nil, ErrAlreadyWatching
	}
	w := &clipWatch{
		onCopy: onCopy,
		readFn: read,
		wake:   make(chan struct{}, 1),
		quit:   make(chan struct{}),
		ready:  make(chan error, 1),
		exited: make(chan struct{}),
	}
	// Set before the goroutine starts, so the window procedure (on that
	// goroutine's thread) sees it without further locking — the
	// traywatch rule. It is cleared only after the pump thread has
	// exited (stop_), never swapped under a live pump.
	activeClipWatch = w
	go w.pump()
	if err := <-w.ready; err != nil {
		<-w.exited
		activeClipWatch = nil
		return nil, err
	}
	w.reader.Add(1)
	go w.read()
	return &Watch{stop: w.stop_}, nil
}

// clipWatchWndProc is the watch window's procedure. It runs on the pump
// thread and does no work itself: a clipboard update only wakes the
// reader; the stop message tears the window down on its own thread.
var clipWatchWndProc = syscall.NewCallback(func(hwnd w32.HWND, msg uint32, wparam w32.WPARAM, lparam w32.LPARAM) w32.LRESULT {
	switch msg {
	case w32.WM_CLIPBOARDUPDATE:
		if w := activeClipWatch; w != nil {
			w.signal()
		}
		return 0
	case wmClipWatchStop:
		w32.RemoveClipboardFormatListener(hwnd)
		w32.DestroyWindow(hwnd)
		w32.PostQuitMessage(0)
		return 0
	}
	return w32.DefWindowProc(hwnd, msg, uintptr(wparam), uintptr(lparam))
})
