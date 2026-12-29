/**
 * CLAVIS — the vault verb trace (the v1.54.0 smoke-test "Create vault
 * never answered" instrument): every step of a vault verb's OS half logs
 * its duration and error class to Clavis.log, a verb that outlives
 * vaultStuckAfter logs one "stuck" event naming its last completed step,
 * and a finished verb logs "done" with no "stuck". Pinned on the log file
 * itself — the owner's next report reads it.
 */
package main

import (
	"errors"
	"os"
	"strings"
	"testing"
	"time"

	"clavis/internal/traylog"
	"clavis/internal/vaults"
)

func TestVaultTraceLogsStepsStuckAndDone(t *testing.T) {
	dir := t.TempDir()
	if err := traylog.Init(dir); err != nil {
		t.Fatalf("traylog init: %v", err)
	}
	t.Cleanup(func() { _ = traylog.Init("") }) // logging off again for the rest of the suite
	saved := vaultStuckAfter
	vaultStuckAfter = 40 * time.Millisecond
	t.Cleanup(func() { vaultStuckAfter = saved })

	/* A finished verb: step + done, and NO stuck event even after the
	   window would have fired. */
	done := newVaultTrace("pin")
	done.step("controller", time.Now(), errors.New("mkdir C:\\Users\\someone\\…: denied"))
	if vaultErrorClass(errors.New("x")) != "other" {
		t.Fatalf("an unknown error classifies as other")
	}
	for _, e := range []error{vaults.ErrEmptyName, vaults.ErrNotFound, vaults.ErrActiveVault, vaults.ErrLastVault} {
		if vaultErrorClass(e) == "other" {
			t.Fatalf("sentinel %v should classify by name", e)
		}
	}
	done.step("shortcut", time.Now(), nil)
	done.finish(true)
	done.finish(false) // the second finish is a no-op (one done event)

	/* A stuck verb: steps logged, no done, and ONE stuck event naming the
	   last completed step. */
	stuck := newVaultTrace("pin")
	stuck.step("controller", time.Now(), nil)
	stuck.step("shortcut", time.Now(), nil)
	time.Sleep(3 * vaultStuckAfter)

	body, err := os.ReadFile(traylog.Path())
	if err != nil {
		t.Fatalf("read log: %v", err)
	}
	log := string(body)
	count := func(needle string) int { return strings.Count(log, needle) }
	if got := count("vault: pin  step=controller"); got != 2 {
		t.Fatalf("controller steps = %d, want 2:\n%s", got, log)
	}
	if got := count("ok=false  class=other"); got != 1 {
		t.Fatalf("the error class (never the message) = %d, want 1:\n%s", got, log)
	}
	if strings.Contains(log, "someone") || strings.Contains(log, "denied") {
		t.Fatalf("a path or message leaked into the log:\n%s", log)
	}
	if got := count("vault: pin  done=true"); got != 1 {
		t.Fatalf("done events = %d, want exactly 1 (the second finish is a no-op):\n%s", got, log)
	}
	if got := count("vault: pin  stuck=true  last=shortcut"); got != 1 {
		t.Fatalf("stuck events = %d, want exactly 1 naming the last step:\n%s", got, log)
	}
}
