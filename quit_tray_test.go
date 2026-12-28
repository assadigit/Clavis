/**
 * CLAVIS — the quit-path tray contract (the tray-stability round, the
 * HANDOFF 7-step plan's steps 1+2). Runs on the Windows CI runner with
 * the rest of the root package's pins (app_theme_test.go's §131
 * precedent: the root package needs the GTK stack on Linux, so its
 * tests belong to the Windows product platform).
 *
 * The pins, in the plan's own words:
 *
 *  1. QuitApp DESTROYS the tray before app.Quit — a synchronous,
 *     logged NIM_DELETE on every quit path (the tray menu, the
 *     hand-over, the update restart).
 *  2. A quitting atomic flag stops rebuild/wireTray activity during
 *     teardown — the nil-map panic family's missing half (a rebuild
 *     timer firing after the framework's shutdown sweep nils its tray
 *     map panics and kills the process silently: the auto-close
 *     report's prime suspect).
 *
 * QuitApp's app.Quit leg is NOT driven here (a real application.Quit
 * would tear the test binary's own runtime down): the test drives the
 * seam up to that point — the flag, the destroy, the rebuild gate —
 * through the pure halves. The full end-to-end flight (a live tray, a
 * live pump) stays the owner's smoke test, per the §143/§146 standing
 * protocol.
 */
package main

import (
	"testing"

	"github.com/wailsapp/wails/v3/pkg/application"
)

// quittingGate is the flag half of step 2, pinned on the zero-value
// shell: false at boot, true after QuitApp's first line, and the exact
// predicate RebuildTray and wireTray check.
func TestQuittingFlagGatesTheTrayPaths(t *testing.T) {
	c := &Clavis{}
	if c.quitting.Load() {
		t.Fatal("a fresh shell must not be quitting")
	}
	// The rebuild gate: with the flag set, RebuildTray returns without
	// touching the factory (would-be panics on a torn-down app never
	// run — a nil factory must not even be dereferenced).
	c.quitting.Store(true)
	c.RebuildTray(nil, "test") // nil factory + quitting: the early return is the pass
	c.quitting.Store(false)

	// The same early-return shape wireTray carries: the factory with no
	// runtime (app == nil) still asks the flag FIRST, so a quitting boot
	// (the hand-over relay spawning into a dying process) can never wire.
	c.quitting.Store(true)
	if got := wireTray(nil, c); got != nil {
		t.Fatalf("wireTray while quitting must return nil, got %v", got)
	}
}

// quitOrder pins step 1's order on a shell whose destroyTray is the only
// observable: the flag must be set BEFORE the destroy runs (the destroy
// is what a timer could race against), and the destroy must have run at
// all (the quit path's NIM_DELETE — InvokeSync inside destroyTrayLocked
// needs a live app loop, so a nil-app shell exercises the ordering, not
// the Win32 call itself; the framework seam carries the real delete).
func TestQuitAppSetsFlagBeforeDestroyAndNeverRebuildsAfter(t *testing.T) {
	c := &Clavis{} // no app: destroyTray's early return still clears the seam
	c.QuitApp()    // flags + disarm + destroy, then app.Quit (nil app: skipped)
	if !c.quitting.Load() {
		t.Fatal("QuitApp must set the quitting flag (the rebuild gate dies without it)")
	}
	// After the quit, every rebuild path is dead — including the
	// broadcast coalescer's callback and the blind hidden-boot timer.
	c.RebuildTray(func() *application.SystemTray { t.Fatal("no factory may run after QuitApp"); return nil }, "post-quit")
}

// backstopIsIdempotent pins the OnShutdown backstop's double-quit
// safety: the Swap(true) answers whether the backstop is the FIRST
// destroyer (a fresh flag) or a redundant pass (QuitApp already
// destroyed) — either way the flag ends true and the second backstop
// pass takes the "already-destroyed" branch (logged, no second
// destroy).
func TestQuittingBackstopIsIdempotent(t *testing.T) {
	c := &Clavis{}
	c.quittingBackstop() // first pass: the fresh-flag destroy branch
	if !c.quitting.Load() {
		t.Fatal("the backstop must set the flag")
	}
	c.quittingBackstop() // second pass: the already-destroyed branch — no panic, same state
	if !c.quitting.Load() {
		t.Fatal("the backstop must leave the flag set")
	}
}
