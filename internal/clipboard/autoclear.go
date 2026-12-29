/**
 * CLAVIS — the 60-second clipboard auto-clear (mobile D19 parity).
 *
 * Reference: the mobile's NATIVE module does this on Android —
 * modules/clipboard-html/android/src/main/java/app/clavis/clipboardhtml/
 * ClipboardHtmlModule.kt:24,67-82 (D19: "every copy clears 60 s later; JS
 * timers die with backgrounding, the clear must not" — one clear scheduled
 * at a time, a newer copy REPLACES the older copy's pending clear, and the
 * clear writes an empty clip) — armed with AUTO_CLEAR_MS = 60_000
 * (modules/clipboard-html/index.ts:42, passed by the app's clipboard port).
 *
 * The desktop engine is PURE: the wall clock and the clipboard read/clear
 * are INJECTED interfaces (tests need zero sleeps — a fake clock and a
 * fake scheduler drive the window), and the firing rule adds the desktop's
 * fail-safe the phone cannot afford (it cannot read its own clipboard
 * reliably, so it clears unconditionally): the clear fires ONLY IF the
 * clipboard still holds EXACTLY the bytes Clavis wrote — foreign content
 * is never touched.
 *
 *   arm    — a successful WriteText records its bytes and opens the window
 *            (WriteText, below, is the only armer; a FAILED write never
 *            arms — the clipboard was never ours).
 *   re-arm — a newer write cancels the pending clear and restarts the
 *            window (the mobile's "one clear at a time" rule).
 *   disarm — QuitApp cancels the window (app.go calls DisarmAutoClear).
 *   fire   — only the window's OWN deadline counts (a stale/early callback
 *            is dropped), and only an exact byte match clears.
 */
package clipboard

import (
	"strings"
	"sync"
	"time"
)

// AutoClearDelay is the mobile's D19 window: 60 000 ms
// (modules/clipboard-html/index.ts:42 AUTO_CLEAR_MS).
const AutoClearDelay = 60 * time.Second

// Clock is the injected wall clock (tests advance a fake; production uses
// time.Now). The engine consults it when arming and when guarding a fire
// against a stale/early callback.
type Clock interface {
	Now() time.Time
}

// Access is the injected clipboard read-back + clear. ReadText reports the
// clipboard's current CF_UNICODETEXT bytes (false = unreadable: the
// clipboard is held elsewhere or the format is absent); Clear empties the
// clipboard. Production uses the Win32 pair (autoclear_windows.go); the
// non-Windows build gets a no-op stub (autoclear_other.go).
type Access interface {
	ReadText() (string, bool)
	Clear() bool
}

// systemClock is the production Clock.
type systemClock struct{}

func (systemClock) Now() time.Time { return time.Now() }

// defaultAfterFunc is the production scheduler: time.AfterFunc wrapped in
// the engine's injectable shape (the returned func cancels the timer).
func defaultAfterFunc(d time.Duration, f func()) func() {
	t := time.AfterFunc(d, f)
	return func() { t.Stop() }
}

// autoClearEngine is the pure 60 s auto-clear state machine.
type autoClearEngine struct {
	mu     sync.Mutex
	clock  Clock
	access Access
	after  func(d time.Duration, fire func()) (cancel func())
	armed  bool
	dueAt  time.Time
	// payload is the exact bytes Clavis wrote — the only content the clear
	// is ever allowed to remove.
	payload string
	cancel  func()
}

// newAutoClearEngine wires an engine with its injected collaborators.
func newAutoClearEngine(c Clock, a Access, after func(time.Duration, func()) func()) *autoClearEngine {
	return &autoClearEngine{clock: c, access: a, after: after}
}

// Arm records the written bytes and starts the 60 s window. A previous
// pending clear is CANCELLED first — one clear at a time, the mobile's
// D19 rule (ClipboardHtmlModule.kt:67-69: "a newer copy replaces the
// older copy's pending clear").
func (e *autoClearEngine) Arm(payload string) {
	e.mu.Lock()
	defer e.mu.Unlock()
	if e.cancel != nil {
		e.cancel()
		e.cancel = nil
	}
	e.armed = true
	e.payload = payload
	e.dueAt = e.clock.Now().Add(AutoClearDelay)
	e.cancel = e.after(AutoClearDelay, e.fire)
}

// Disarm cancels the window and forgets the bytes (the QuitApp seam).
func (e *autoClearEngine) Disarm() {
	e.mu.Lock()
	defer e.mu.Unlock()
	if e.cancel != nil {
		e.cancel()
		e.cancel = nil
	}
	e.armed = false
	e.payload = ""
}

// fire runs on the scheduler's goroutine. Only the window's OWN deadline
// counts (an early/stale callback is dropped, armed stays); the clear
// itself is the fail-safe: read the clipboard back and clear ONLY on an
// EXACT byte match with what Clavis wrote — foreign content (the user
// copied something else meanwhile) is never touched, and an unreadable
// clipboard is never touched either.
func (e *autoClearEngine) fire() {
	e.mu.Lock()
	defer e.mu.Unlock()
	if !e.armed {
		return // disarmed or already fired
	}
	if e.clock.Now().Before(e.dueAt) {
		return // stale/early callback for a window that no longer exists
	}
	e.armed = false
	e.cancel = nil
	payload := e.payload
	e.payload = ""
	cur, ok := e.access.ReadText()
	if !ok {
		return // cannot verify → never touch (fail-safe)
	}
	// v1.54.4 (the crash-fix spec §5.1): both sides are cut at their
	// first NUL — the clipboard block may carry stale bytes after the
	// NUL that ends the text (GlobalSize can exceed the writer's
	// request), and a payload with an embedded NUL reads back truncated
	// to the same cut, so like compares with like.
	if cutAtFirstNUL(cur) != cutAtFirstNUL(payload) {
		return // foreign content → never touch
	}
	e.access.Clear() // still EXACTLY our bytes → clear them
}

// cutAtFirstNUL returns s up to (not including) its first NUL byte — the
// comparison rule of the auto-clear's fire (see fire).
func cutAtFirstNUL(s string) string {
	if i := strings.IndexByte(s, 0); i >= 0 {
		return s[:i]
	}
	return s
}

// defaultAutoClear is the process-wide engine WriteText arms and QuitApp
// disarms.
var defaultAutoClear = newAutoClearEngine(systemClock{}, realAccess{}, defaultAfterFunc)

// DisarmAutoClear cancels the pending auto-clear — the QuitApp lifecycle
// seam (app.go): quitting must never fire a clear after the app is gone.
func DisarmAutoClear() { defaultAutoClear.Disarm() }
