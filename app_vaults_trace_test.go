/**
 * CLAVIS — the vault verb trace (the v1.54.0 smoke-test "Create vault
 * never answered" instrument): every step of a vault verb's OS half logs
 * its duration and error class to Clavis.log, a verb that outlives
 * vaultStuckAfter logs one "stuck" event naming its last completed step
 * — and, since the v1.54.1 report (stuck with `last=` empty), the stuck
 * branch photographs every goroutine into the Clavis-stacks.txt sidecar.
 * A controller half that outlives vaultDeadlineAfter answers the honest
 * timeout error instead of hanging the verb's caller forever (the
 * deadline runners). Pinned on the log files themselves — the owner's
 * next report reads them.
 */
package main

import (
	"errors"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"clavis/internal/store"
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
	t.Cleanup(func() { vaultStuckAfter = saved })

	/* A finished verb: step + done, and NO stuck event. Its window is
	   generous (2 s) so the section tests the CONTRACT — a verb that
	   finishes inside its window logs no stuck — without racing a
	   loaded runner (a shared 40 ms window flaked on CI: the finish
	   landed at 55 ms, the watchdog fired honestly at 40 ms, and this
	   section contributed a stuck line the counts below did not
	   expect). */
	vaultStuckAfter = 2 * time.Second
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
	   last completed step. The window shrinks to 40 ms ONLY for this
	   section — the verb below is deliberately never finished. */
	vaultStuckAfter = 40 * time.Millisecond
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
	if got := count("stacks=" + traylog.DumpFileName); got != 1 {
		t.Fatalf("the stuck line must point at the stack sidecar, got %d:\n%s", got, log)
	}
	/* The stuck branch photographs every goroutine into the sidecar —
	   the owner's next report names the exact blocked line. */
	stacks, err := os.ReadFile(filepath.Join(dir, traylog.DumpFileName))
	if err != nil {
		t.Fatalf("reading the stack sidecar: %v", err)
	}
	s := string(stacks)
	if !strings.Contains(s, "vault: pin") || !strings.Contains(s, "goroutine ") {
		t.Fatalf("the sidecar must carry the label and real stacks:\n%s", s)
	}
	if strings.Contains(s, "someone") || strings.Contains(s, "denied") {
		t.Fatalf("the sidecar leaked the error message:\n%s", s)
	}
}

/*
A controller whose Open seam never answers — the v1.54.1 report's

	shape (stuck with `last=` empty, twice, deterministic). Both deadline
	runners must turn that into an honest timeout error instead of
	hanging the verb's caller forever.
*/
type pinHandle struct{ id string }

func (h pinHandle) Close()                                          {}
func (h pinHandle) ActiveVault() store.VaultMeta                    { return store.VaultMeta{ID: h.id, Name: h.id} }
func (h pinHandle) SetVaultMeta(store.VaultMeta, []store.VaultMeta) {}

func TestVaultDeadlineAnswersInsteadOfHanging(t *testing.T) {
	dir := t.TempDir()
	if err := traylog.Init(dir); err != nil {
		t.Fatalf("traylog init: %v", err)
	}
	t.Cleanup(func() { _ = traylog.Init("") })
	saved := vaultDeadlineAfter
	vaultDeadlineAfter = 40 * time.Millisecond
	t.Cleanup(func() { vaultDeadlineAfter = saved })
	block := func(dir string) (vaults.StoreHandle, error) {
		time.Sleep(2 * time.Second) // far past the deadline; nobody waits
		return nil, errors.New("the seam never answered")
	}

	/* Create: the fresh-install path needs nothing but the blocking seam. */
	c := &Clavis{vaultCtl: &vaults.Controller{Root: dir, Open: block}}
	st, id, err := c.runVaultCreate("Stuck test")
	if !errors.Is(err, errVaultCreateTimeout) {
		t.Fatalf("a create that outlives the deadline must answer the honest timeout, got %v", err)
	}
	if st != nil || id != "" {
		t.Fatalf("the timeout answers empty-handed, got st=%v id=%q", st, id)
	}

	/* Switch: a booted controller with a second vault in the registry —
	   the blocking seam parks the open the same way. */
	stamp := "2026-12-29T06:48:52.329000000Z"
	if err := vaults.WriteRegistry(dir, []vaults.Vault{
		{ID: "active", Name: "Active", CreatedAt: stamp, LastOpenedAt: stamp},
		{ID: "other", Name: "Other", CreatedAt: stamp, LastOpenedAt: stamp},
	}); err != nil {
		t.Fatalf("seeding the registry: %v", err)
	}
	c2 := &Clavis{vaultCtl: &vaults.Controller{Root: dir, Open: block}}
	c2.vaultCtl.Boot(pinHandle{id: "active"}, false)
	st2, err2 := c2.runVaultSwitch("other")
	if !errors.Is(err2, errVaultSwitchTimeout) {
		t.Fatalf("a switch that outlives the deadline must answer the honest timeout, got %v", err2)
	}
	if st2 != nil {
		t.Fatalf("the timeout answers empty-handed, got st=%v", st2)
	}
}
