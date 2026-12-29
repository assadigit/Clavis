/**
 * CLAVIS — the 60 s auto-clear engine tests (mobile D19 parity —
 * ClipboardHtmlModule.kt:24,67-82; AUTO_CLEAR_MS = 60 000 in
 * modules/clipboard-html/index.ts:42).
 *
 * ZERO real sleeps: a fake clock moves time, a fake Access records the
 * read-back/clear verdicts, and the scheduler is captured callbacks the
 * test fires by hand. The only-matching-bytes fail-safe, the re-arm
 * restart, the disarm cancel and the QuitApp seam are all pinned.
 *
 * Platform-neutral by design: only the stub pair's own file
 * (autoclear_stub_test.go, !windows) touches realAccess — here every
 * Access is the fake, so the file runs on the Windows CI runner too.
 */
package clipboard

import (
	"testing"
	"time"
)

// fakeClock is the injected wall clock.
type fakeClock struct{ now time.Time }

func (c *fakeClock) Now() time.Time { return c.now }
func (c *fakeClock) advance(d time.Duration) {
	c.now = c.now.Add(d)
}

// fakeAccess is the injected clipboard: current bytes + call counters.
type fakeAccess struct {
	cur    string
	readOk bool
	reads  int
	clears int
}

func (a *fakeAccess) ReadText() (string, bool) {
	a.reads++
	return a.cur, a.readOk
}

func (a *fakeAccess) Clear() bool {
	a.clears++
	a.cur = ""
	return true
}

// capturedScheduler captures Arm's scheduled callbacks instead of using
// real timers; the test fires them by hand.
type capturedScheduler struct {
	cancels int
	pending []struct {
		d    time.Duration
		fire func()
	}
}

func (s *capturedScheduler) after(d time.Duration, fire func()) func() {
	s.pending = append(s.pending, struct {
		d    time.Duration
		fire func()
	}{d, fire})
	return func() { s.cancels++ }
}

// fired runs the OLDEST captured callback and drops it (a real timer fires
// once; re-arm cancels the rest).
func (s *capturedScheduler) fired() {
	if len(s.pending) == 0 {
		return
	}
	f := s.pending[0].fire
	s.pending = s.pending[1:]
	f()
}

func newEngineTest(t *testing.T) (*autoClearEngine, *fakeClock, *fakeAccess, *capturedScheduler) {
	t.Helper()
	clk := &fakeClock{now: time.Date(2026, 12, 15, 10, 0, 0, 0, time.UTC)}
	acc := &fakeAccess{cur: "", readOk: true}
	sch := &capturedScheduler{}
	return newAutoClearEngine(clk, acc, sch.after), clk, acc, sch
}

// TestAutoClearArmsElapsedUnchangedClears: arm + 60 s elapsed + the bytes
// still match → the clear fires (the mobile D19 rule).
func TestAutoClearArmsElapsedUnchangedClears(t *testing.T) {
	e, clk, acc, sch := newEngineTest(t)
	e.Arm("ghp_secret_token")
	if len(sch.pending) != 1 || sch.pending[0].d != AutoClearDelay {
		t.Fatalf("Arm must schedule exactly one %s window", AutoClearDelay)
	}
	acc.cur = "ghp_secret_token"
	clk.advance(AutoClearDelay)
	sch.fired()
	if acc.clears != 1 {
		t.Fatalf("the clear must fire on an unchanged clipboard: clears=%d", acc.clears)
	}
	if acc.cur != "" {
		t.Fatalf("the clear must empty the clipboard")
	}
}

// TestAutoClearChangedBytesNeverCleared: arm + elapsed + the user copied
// something else meanwhile → the foreign content is never touched.
func TestAutoClearChangedBytesNeverCleared(t *testing.T) {
	e, clk, acc, sch := newEngineTest(t)
	e.Arm("mine")
	acc.cur = "someone else's bytes"
	clk.advance(AutoClearDelay)
	sch.fired()
	if acc.clears != 0 {
		t.Fatalf("foreign content must never be cleared: clears=%d", acc.clears)
	}
	if acc.cur != "someone else's bytes" {
		t.Fatalf("foreign content must stay byte-exact")
	}
}

// TestAutoClearRearmRestartsWindow: a newer write cancels the old window
// and opens a fresh one — only the latest copy's clear survives (the
// mobile's "one clear at a time", ClipboardHtmlModule.kt:67-69).
func TestAutoClearRearmRestartsWindow(t *testing.T) {
	e, clk, acc, sch := newEngineTest(t)
	e.Arm("first")
	clk.advance(30 * time.Second)
	e.Arm("second")
	if len(sch.pending) != 2 {
		t.Fatalf("the re-arm must schedule a second window: %d", len(sch.pending))
	}
	if sch.cancels != 1 {
		t.Fatalf("the re-arm must cancel the first window: cancels=%d", sch.cancels)
	}
	// 30 s after the RE-ARM the old window's deadline has passed but the
	// new one has not: no clear yet.
	clk.advance(30 * time.Second)
	sch.fired() // the first (stale) callback — must be a no-op
	if acc.clears != 0 {
		t.Fatalf("a stale window must not clear: clears=%d", acc.clears)
	}
	clk.advance(30 * time.Second) // the re-armed window's own deadline
	acc.cur = "second"
	sch.fired()
	if acc.clears != 1 {
		t.Fatalf("the re-armed window must clear: clears=%d", acc.clears)
	}
}

// TestAutoClearDisarmCancels: Disarm cancels the window; a later (stale)
// fire is a no-op.
func TestAutoClearDisarmCancels(t *testing.T) {
	e, clk, acc, sch := newEngineTest(t)
	e.Arm("token")
	e.Disarm()
	if sch.cancels != 1 {
		t.Fatalf("Disarm must cancel the pending window: cancels=%d", sch.cancels)
	}
	acc.cur = "token"
	clk.advance(AutoClearDelay)
	sch.fired() // a timer that raced the disarm
	if acc.clears != 0 {
		t.Fatalf("a disarmed engine must never clear: clears=%d", acc.clears)
	}
}

// TestAutoClearOnlyMatchingBytes: the exact-bytes rule — a prefix, a
// suffix, a case change and an empty clipboard all count as foreign.
// (The NUL case moved to its own rule below: since v1.54.4 both sides
// are cut at their first NUL before the comparison.)
func TestAutoClearOnlyMatchingBytes(t *testing.T) {
	for _, tc := range []struct {
		name, wrote, now string
	}{
		{"prefix", "token", "tokenX"},
		{"suffix", "token", "Xtoken"},
		{"case", "token", "TOKEN"},
		{"empty-vs-value", "token", ""},
	} {
		e, _, acc, sch := newEngineTest(t)
		e.Arm(tc.wrote)
		acc.cur = tc.now
		acc.readOk = true
		sch.fired()
		if acc.clears != 0 {
			t.Fatalf("%s: non-matching bytes must not clear: clears=%d", tc.name, acc.clears)
		}
	}
	// And an unreadable clipboard is never touched (the fail-safe holds
	// when the read-back cannot be made).
	e, _, acc, sch := newEngineTest(t)
	e.Arm("token")
	acc.readOk = false
	sch.fired()
	if acc.clears != 0 {
		t.Fatalf("an unreadable clipboard must never be cleared: clears=%d", acc.clears)
	}
}

// TestAutoClearQuitAppPath: the exported DisarmAutoClear seam (what
// QuitApp calls, app.go) is safe to invoke with nothing pending, and the
// engine it guards never clears while unarmed — quitting can never leave a
// live 60 s window behind.
func TestAutoClearQuitAppPath(t *testing.T) {
	e, clk, acc, sch := newEngineTest(t)
	DisarmAutoClear() // the QuitApp seam, nothing pending: must be a no-op
	clk.advance(AutoClearDelay)
	sch.fired() // and an engine that was never armed stays inert
	if acc.clears != 0 {
		t.Fatalf("an unarmed engine must never clear: clears=%d", acc.clears)
	}
	e.Disarm() // idempotent double-quit stays safe
}

// TestAutoClearSuccessiveWritesKeepLatest: three writes in a row leave ONE
// pending window — the latest bytes only; the older payloads are gone.
func TestAutoClearSuccessiveWritesKeepLatest(t *testing.T) {
	e, clk, acc, sch := newEngineTest(t)
	e.Arm("one")
	clk.advance(10 * time.Second)
	e.Arm("two")
	clk.advance(10 * time.Second)
	e.Arm("three")
	if len(sch.pending) != 3 || sch.cancels != 2 {
		t.Fatalf("each write must cancel the previous window: pending=%d cancels=%d", len(sch.pending), sch.cancels)
	}
	// Even the first callback (if it somehow fired) must not clear "three".
	acc.cur = "three"
	clk.advance(AutoClearDelay)
	for i := 0; i < 3; i++ {
		sch.fired()
	}
	if acc.clears != 1 {
		t.Fatalf("only the latest window may clear: clears=%d", acc.clears)
	}
	if acc.reads != 1 {
		t.Fatalf("only the live window may read the clipboard: reads=%d", acc.reads)
	}
}

// TestAutoClearNeverClearsUnarmedClipboard: an engine that was never armed
// (or already fired) does nothing on a stray scheduler callback.
func TestAutoClearNeverClearsUnarmedClipboard(t *testing.T) {
	e, _, acc, sch := newEngineTest(t)
	e.fire() // no Arm ever happened
	if acc.reads != 0 || acc.clears != 0 {
		t.Fatalf("an unarmed engine must not touch the clipboard: reads=%d clears=%d", acc.reads, acc.clears)
	}
	e.Arm("x")
	acc.cur = "x"
	sch.fired() // advance is impossible here (no clock moved) — early
	// The fake clock never advanced, so the deadline guard holds: unarmed.
	if acc.clears != 0 {
		t.Fatalf("an early callback must not clear: clears=%d", acc.clears)
	}
}

// TestAutoClearNulRule: v1.54.4 (the crash-fix spec §5.1) — both sides
// are cut at their first NUL before the comparison, because the
// clipboard block can carry stale bytes after the NUL that ends the
// text (GlobalSize may exceed the writer's request). Three shapes:
//   - an embedded-NUL payload still clears on its cut (the reader cut
//     the block at the same NUL);
//   - a block that pads our exact bytes with a NUL + a stale tail is
//     OURS, not foreign (the pad is the writer's own NUL);
//   - a foreign block whose NUL cut differs still never clears.
func TestAutoClearNulRule(t *testing.T) {
	// An embedded-NUL payload: the reader reports the cut, the engine
	// cuts the payload the same way → still a match → the clear fires.
	e, clk, acc, sch := newEngineTest(t)
	e.Arm("A\x00B")
	acc.cur = "A"
	clk.advance(AutoClearDelay)
	sch.fired()
	if acc.clears != 1 {
		t.Fatalf("an embedded-NUL payload must clear on its cut: clears=%d", acc.clears)
	}
	// A block padded past the NUL with stale bytes (the GlobalSize-
	// larger-than-requested shape): the cut still matches → ours.
	e, clk, acc, sch = newEngineTest(t)
	e.Arm("token")
	acc.cur = "token\x00\xFFstale-tail"
	clk.advance(AutoClearDelay)
	sch.fired()
	if acc.clears != 1 {
		t.Fatalf("a NUL-padded copy of our bytes must clear: clears=%d", acc.clears)
	}
	// A foreign block whose cut differs: never touched.
	e, clk, acc, sch = newEngineTest(t)
	e.Arm("token")
	acc.cur = "tokem\x00whatever"
	clk.advance(AutoClearDelay)
	sch.fired()
	if acc.clears != 0 {
		t.Fatalf("a different cut is foreign content and must never clear: clears=%d", acc.clears)
	}
}
