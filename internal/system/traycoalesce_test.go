/**
 * CLAVIS — the coalescer's burst rules, pinned on an injected clock and
 * scheduler (no sleeping, no Windows): one rebuild per window, the
 * trailing settle, the deadline cap, and the spacing invariant.
 */
package system

import (
	"sync"
	"testing"
	"time"
)

// fakeClock drives the coalescer deterministically: Now is a settable
// instant, After registers timers the test advances in order.
type fakeClock struct {
	mu     sync.Mutex
	now    time.Time
	timers []*fakeTimer
}

type fakeTimer struct {
	at     time.Time
	fn     func()
	fired  bool
	called bool
}

func newFakeClock(start time.Time) *fakeClock { return &fakeClock{now: start} }

func (fc *fakeClock) Now() time.Time {
	fc.mu.Lock()
	defer fc.mu.Unlock()
	return fc.now
}

func (fc *fakeClock) After(d time.Duration, f func()) func() {
	fc.mu.Lock()
	defer fc.mu.Unlock()
	ft := &fakeTimer{at: fc.now.Add(d), fn: f}
	fc.timers = append(fc.timers, ft)
	return func() {
		fc.mu.Lock()
		defer fc.mu.Unlock()
		ft.called = true // a cancelled timer never fires
	}
}

// advance moves the clock to t, firing every due timer in schedule
// order (a timer's callback may schedule or cancel others — the loop
// re-checks until nothing at or before t is left unfired). The clock
// reaches t even when nothing is due.
func (fc *fakeClock) advance(t time.Time) []time.Time {
	var fired []time.Time
	for {
		fc.mu.Lock()
		var next *fakeTimer
		for _, ft := range fc.timers {
			if !ft.called && !ft.fired && !ft.at.After(t) {
				next = ft
				break
			}
		}
		if next == nil {
			fc.now = t
			fc.mu.Unlock()
			return fired
		}
		next.fired = true
		fc.now = next.at
		fc.mu.Unlock()
		next.fn()
		fired = append(fired, next.at)
	}
}

func newTestCoalescer(fc *fakeClock, runs *[]time.Time) *Coalescer {
	return &Coalescer{
		Quiet:  2 * time.Second,
		Window: 5 * time.Second,
		Now:    fc.Now,
		After:  fc.After,
		Run:    func() { *runs = append(*runs, fc.Now()) },
	}
}

func TestSingleRequestRunsOnceAfterQuiet(t *testing.T) {
	fc := newFakeClock(time.Unix(1000, 0))
	var runs []time.Time
	c := newTestCoalescer(fc, &runs)

	c.Request()
	if got := fc.advance(fc.Now().Add(1999 * time.Millisecond)); len(got) != 0 {
		t.Fatalf("the rebuild fired before the quiet settle: %v", got)
	}
	fired := fc.advance(fc.Now().Add(1 * time.Millisecond))
	if len(fired) != 1 || len(runs) != 1 {
		t.Fatalf("a single request must run exactly one rebuild, fired=%v runs=%v", fired, runs)
	}
	if want := time.Unix(1000, 0).Add(2 * time.Second); runs[0] != want {
		t.Fatalf("run at %v, want the quiet settle %v", runs[0], want)
	}
}

func TestBurstOfFiveRunsOnceAfterTheLastRequest(t *testing.T) {
	fc := newFakeClock(time.Unix(2000, 0))
	var runs []time.Time
	c := newTestCoalescer(fc, &runs)

	// A logon burst: five broadcasts at t=0, 0.3, 0.6, 0.9, 1.2 s.
	for i := 0; i < 5; i++ {
		if i > 0 {
			fc.advance(fc.Now().Add(300 * time.Millisecond))
		}
		c.Request()
	}
	// The settle is 2 s after the LAST request (t=1.2 → 3.2) — never before it.
	settle := time.Unix(2000, 0).Add(4*300*time.Millisecond + 2*time.Second)
	if fired := fc.advance(settle.Add(-time.Millisecond)); len(fired) != 0 || len(runs) != 0 {
		t.Fatalf("the burst rebuilt before its settle: fired=%v runs=%v", fired, runs)
	}
	fc.advance(settle)
	if len(runs) != 1 {
		t.Fatalf("a burst of 5 must rebuild exactly once, got %d runs", len(runs))
	}
	if runs[0] != settle {
		t.Fatalf("run at %v, want the post-burst settle %v", runs[0], settle)
	}
}

func TestDeadlineCapsTheWait(t *testing.T) {
	fc := newFakeClock(time.Unix(3000, 0))
	var runs []time.Time
	c := newTestCoalescer(fc, &runs)

	// A burst that never settles: requests every second, forever.
	for i := 0; i < 30; i++ {
		c.Request()
		fc.advance(fc.Now().Add(1 * time.Second))
	}
	if len(runs) == 0 {
		t.Fatal("a never-settling burst must still rebuild at the deadline")
	}
	if want := time.Unix(3000, 0).Add(5 * time.Second); runs[0] != want {
		t.Fatalf("first run at %v, want the 5 s deadline %v", runs[0], want)
	}
	if len(runs) > 6 {
		t.Fatalf("one rebuild per window, got %d runs in 30 s", len(runs))
	}
	for i := 1; i < len(runs); i++ {
		if runs[i].Sub(runs[i-1]) < 5*time.Second {
			t.Fatalf("rebuilds %d and %d are closer than the window: %v vs %v", i-1, i, runs[i-1], runs[i])
		}
	}
}

func TestRequestsInsideTheSpacingWindowDeferToItsEnd(t *testing.T) {
	fc := newFakeClock(time.Unix(4000, 0))
	var runs []time.Time
	c := newTestCoalescer(fc, &runs)

	c.Request()                               // t=0 → settle fire at t=2
	fc.advance(fc.Now().Add(2 * time.Second)) // fires: runs[0] at t=2
	if len(runs) != 1 {
		t.Fatalf("the first rebuild must fire at the settle, runs=%v", runs)
	}
	// A new request at t=2 — inside the 5 s spacing window: it must NOT
	// run at its own quiet (t=4) but at the window's end (t=2+5=7).
	c.Request()
	fc.advance(fc.Now().Add(4 * time.Second)) // t=6 — nothing may fire
	if len(runs) != 1 {
		t.Fatalf("a request inside the spacing window rebuilt early: runs=%v", runs)
	}
	fc.advance(fc.Now().Add(1 * time.Second)) // t=7 — the window end
	if len(runs) != 2 {
		t.Fatalf("the deferred rebuild must fire at the window's end, runs=%v", runs)
	}
	if want := time.Unix(4000, 0).Add(7 * time.Second); runs[1] != want {
		t.Fatalf("deferred run at %v, want the window end %v", runs[1], want)
	}
}

func TestRescheduleNeverMovesTheFireEarlier(t *testing.T) {
	fc := newFakeClock(time.Unix(5000, 0))
	var runs []time.Time
	c := newTestCoalescer(fc, &runs)

	// A request at t=2 (inside a spacing window ending at t=7) sets the
	// fire at the window end; a same-instant request computes 2+2=4 < 7
	// and must NOT pull the fire earlier.
	c.Request()                                        // t=0 → settle fire at t=2
	fc.advance(fc.Now().Add(2 * time.Second))          // fires: runs[0] at t=2
	c.Request()                                        // t=2: spacing window → fire at t=7
	c.Request()                                        // same instant: quiet would say 4, must not move
	fired := fc.advance(fc.Now().Add(5 * time.Second)) // through t=7
	if len(runs) != 2 || len(fired) != 1 {
		t.Fatalf("unexpected fires=%v runs=%v", fired, runs)
	}
	if want := time.Unix(5000, 0).Add(7 * time.Second); runs[1] != want {
		t.Fatalf("the fire must stay at the window end %v, got %v", want, runs[1])
	}
}
