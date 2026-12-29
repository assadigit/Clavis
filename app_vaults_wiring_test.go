/**
 * CLAVIS — the boot-wiring pin (the §210 create-freeze root cause):
 * main() creates the service shell EMPTY ("svc := &Clavis{core:
 * &service.Service{}}" — the §42 single-instance rule) and wires the
 * real store into c.core only AFTER SetupVaults. Under the old wiring
 * SetupVaults read c.core.Store — nil at that moment — so the controller
 * booted with a nil store, the manager's boot listVaults panicked on it
 * inside the controller's mutex section, net/http (Wails' verb
 * transport) recovered the panic, and the lock stayed held forever:
 * every vault verb dead-ended on every real boot since v1.23.0. This
 * pin replays main()'s exact order against the FIXED signature — the
 * store arrives through the parameter, never the field.
 */
package main

import (
	"testing"
	"time"

	"clavis/internal/service"
	"clavis/internal/store"
	"clavis/internal/vaults"
)

func TestBootWiringGivesTheControllerTheRealStore(t *testing.T) {
	dir := t.TempDir()
	vres, err := vaults.Ensure(dir, time.Now())
	if err != nil {
		t.Fatalf("Ensure: %v", err)
	}
	st, err := store.New(vres.Dir, AppVersion)
	if err != nil {
		t.Fatalf("store.New: %v", err)
	}
	t.Cleanup(st.Close)
	st.SetVaultMeta(vaultNameOf(vres), vaultListMeta(vres))

	/* main()'s exact order: the EMPTY shell first, SetupVaults before the
	   store wiring, the real service only afterwards. */
	svc := &Clavis{core: &service.Service{}}
	svc.SetupVaults(dir, st, false)
	svc.core = &service.Service{Store: st}

	/* The boot list must answer ok — the old wiring panicked here and
	   poisoned the controller's mutex for the whole process. */
	if res := svc.ListVaults(); res["ok"] != true {
		t.Fatalf("the boot list must answer ok, got %v", res)
	}
	/* The second call proves the mutex survived the first (the frozen
	   world dead-ends here forever). */
	if res := svc.ListVaults(); res["ok"] != true {
		t.Fatalf("the second list must answer ok, got %v", res)
	}
	/* The smoke test's frozen verb, end to end on the fixed wiring. */
	out := svc.CreateVault("Pin vault")
	if out["ok"] != true {
		t.Fatalf("the create must complete on the fixed wiring, got %v", out)
	}
	if id, _ := out["id"].(string); id == "" {
		t.Fatalf("the create must answer the new vault's id, got %v", out)
	}
}
