/**
 * CLAVIS — the hand-over ordering's pins: destroy BEFORE spawn, quit only
 * after a successful spawn, and the spawn-failure restore (the dying
 * instance must never be left iconless).
 */
package system

import (
	"errors"
	"reflect"
	"testing"
)

// recorder collects the ordered step names a Handover run executed.
type recorder struct{ steps []string }

func (r *recorder) step(name string) func() { return func() { r.steps = append(r.steps, name) } }
func (r *recorder) spawn(name string, err error) func() error {
	return func() error { r.steps = append(r.steps, name); return err }
}

func TestHandoverDestroysBeforeSpawningAndQuitsLast(t *testing.T) {
	var r recorder
	err := Handover(
		r.step("destroy"),
		r.spawn("spawn", nil),
		r.step("restore"),
		r.step("quit"),
	)
	if err != nil {
		t.Fatalf("a successful hand-over must not error: %v", err)
	}
	if want := []string{"destroy", "spawn", "quit"}; !reflect.DeepEqual(r.steps, want) {
		t.Fatalf("steps = %v, want %v (the tray dies BEFORE the survivor spawns; quit last)", r.steps, want)
	}
}

func TestHandoverRestoresAndNeverQuitsWhenTheSpawnFails(t *testing.T) {
	var r recorder
	spawnErr := errors.New("spawn failed")
	err := Handover(
		r.step("destroy"),
		r.spawn("spawn", spawnErr),
		r.step("restore"),
		r.step("quit"),
	)
	if !errors.Is(err, spawnErr) {
		t.Fatalf("the spawn error must surface, got %v", err)
	}
	if want := []string{"destroy", "spawn", "restore"}; !reflect.DeepEqual(r.steps, want) {
		t.Fatalf("steps = %v, want %v (restore after a failed spawn, never quit)", r.steps, want)
	}
}

func TestHandoverDestroyAlwaysRunsFirst(t *testing.T) {
	// Even when the spawn fails instantly, the destroy has already
	// happened — the ordering is unconditional, not success-dependent.
	var r recorder
	_ = Handover(
		r.step("destroy"),
		r.spawn("spawn", errors.New("x")),
		r.step("restore"),
		r.step("quit"),
	)
	if len(r.steps) == 0 || r.steps[0] != "destroy" {
		t.Fatalf("the first step must be the destroy, got %v", r.steps)
	}
}
