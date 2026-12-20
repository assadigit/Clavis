/**
 * CLAVIS — the rebuild-burst coalescer (UX Round 3 §3.11 U32, the boot
 * ghost's second mechanism). §131's watch delivers EVERY TaskbarCreated
 * broadcast — deliberately, because the framework's own debounced
 * handler drops the second broadcast of a logon burst — but §131's
 * rebuild then answered each delivery with its own destroy+create pair,
 * and the audit's mechanism 1 is exactly that churn: destroy/create
 * pairs interleaving Explorer's own re-add can orphan icons (a fading
 * ghost per orphan; "several icons that vanish together" = a burst of
 * them).
 *
 * The coalescer turns any burst of rebuild requests into AT MOST ONE
 * rebuild per window, fired only after the burst settles:
 *
 *   - Quiet (2 s): the settle time after the LAST request. Every new
 *     request inside a burst pushes the rebuild back by its own Quiet —
 *     the rebuild lands after the taskbar has stopped churning, never
 *     in the middle of it (the orphan factory).
 *   - Window (5 s): both the hard cap (a burst that never settles still
 *     gets its rebuild within 5 s of its first request) and the minimum
 *     spacing between two rebuilds (one rebuild per ~5 s window, never
 *     N).
 *
 * Pure logic with an injected clock and scheduler (the W5 stub pattern
 * inverted: the seam exists so the burst rules are pinnable on any
 * host, no sleeping, no Windows).
 */
package system

import (
	"sync"
	"time"
)

// Coalescer batches rebuild requests into one rebuild per window. Zero
// value is NOT ready — build it with NewCoalescer.
type Coalescer struct {
	Quiet  time.Duration                          // settle time after the last request
	Window time.Duration                          // cap from a burst's start + min spacing between runs
	Now    func() time.Time                       // injectable clock
	After  func(d time.Duration, f func()) func() // injectable scheduler; returns the cancel
	Run    func()                                 // the rebuild itself

	mu       sync.Mutex
	lastRun  time.Time
	fireAt   time.Time
	deadline time.Time
	pending  bool
	cancel   func()
}

// NewCoalescer builds the production coalescer: 2 s quiet, 5 s window,
// the real clock and time.AfterFunc, running run.
func NewCoalescer(run func()) *Coalescer {
	return &Coalescer{
		Quiet:  2 * time.Second,
		Window: 5 * time.Second,
		Now:    time.Now,
		After: func(d time.Duration, f func()) func() {
			t := time.AfterFunc(d, f)
			return func() { t.Stop() }
		},
		Run: run,
	}
}

// Request asks for a rebuild. The first request of a burst schedules the
// rebuild Quiet later (or at the end of the current spacing window, if
// a rebuild just ran); every later request of the burst extends the
// settle toward the deadline; the fire runs the rebuild once.
func (c *Coalescer) Request() {
	c.mu.Lock()
	defer c.mu.Unlock()
	now := c.Now()
	if c.pending {
		// Trailing edge: extend the settle to now+Quiet, never past the
		// burst's deadline, and never earlier than already scheduled.
		at := now.Add(c.Quiet)
		if at.After(c.deadline) {
			at = c.deadline
		}
		if at.After(c.fireAt) {
			c.rescheduleLocked(at.Sub(now))
		}
		return
	}
	c.pending = true
	var at time.Time
	if !c.lastRun.IsZero() && now.Sub(c.lastRun) < c.Window {
		at = c.lastRun.Add(c.Window) // inside a spacing window: run at its end
	} else {
		at = now.Add(c.Quiet)
	}
	c.deadline = now.Add(c.Window)
	if at.After(c.deadline) {
		at = c.deadline
	}
	c.fireAt = at
	c.cancel = c.After(at.Sub(now), c.fire)
}

// fire is the scheduled callback: run once, mark the run time. A fire
// after a cancelled schedule (a race with rescheduling) finds pending
// false and does nothing.
func (c *Coalescer) fire() {
	c.mu.Lock()
	if !c.pending {
		c.mu.Unlock()
		return
	}
	c.pending = false
	c.cancel = nil
	c.lastRun = c.Now()
	c.mu.Unlock()
	c.Run()
}

// rescheduleLocked moves the pending fire later (the caller has checked
// the new time is strictly after the current one). The old timer is
// cancelled first; its late callback is a no-op by the pending check.
func (c *Coalescer) rescheduleLocked(d time.Duration) {
	if c.cancel != nil {
		c.cancel()
	}
	c.fireAt = c.Now().Add(d)
	c.cancel = c.After(d, c.fire)
}
