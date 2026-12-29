/**
 * CLAVIS — the crash-capture tests (the crash-fix spec §5.3). Four pins:
 *
 *  1. Setup creates the crash log with a session header and rolls an
 *     over-grown one to .old at boot (the cap).
 *  2. WritePanic appends the time and the stack — never a value field
 *     exists in its API at all, by construction.
 *  3. PreviousRunUnclean discriminates the tray log's last session: a
 *     quit marker after the last boot = clean; none = the run died.
 *  4. The deliberate test panic: a child process (this binary, re-run
 *     with the test's own env seam) Sets Up and panics from a goroutine
 *     — an unrecovered goroutine panic is FATAL, exactly the production
 *     shape (the auto-clear read's access violation) — and the parent
 *     proves the crash log carries the panic and the stack. This is the
 *     acceptance item "a deliberate test panic in a dev build appears
 *     in the crash log", as a permanent pin instead of a throwaway
 *     trigger that would have to be removed afterwards.
 */
package crashlog

import (
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"runtime/debug"
	"strings"
	"testing"
)

// releaseCrashFD lets go of the runtime's crash-output fd before the
// test's TempDir is removed. SetCrashOutput keeps a private,
// process-lifetime dup of the file — exactly right in production (the
// fd must still be valid when a crash happens later), but on Windows an
// open fd blocks RemoveAll, so the tests release it (an override with
// nil closes the previous fd — SetCrashOutput's own contract). Cleanups
// run LIFO, so this must be registered AFTER the t.TempDir() call — the
// release then fires BEFORE the TempDir removal.
func releaseCrashFD(t *testing.T) {
	t.Helper()
	t.Cleanup(func() { _ = debug.SetCrashOutput(nil, debug.CrashOptions{}) })
}

func crashLogPath(t *testing.T) string {
	t.Helper()
	mu.Lock()
	defer mu.Unlock()
	if dir == "" {
		t.Fatal("Setup was not called (crashlog dir is empty)")
	}
	return filepath.Join(dir, FileName)
}

func TestSetupCreatesHeaderAndCapsAtBoot(t *testing.T) {
	dir := t.TempDir()
	releaseCrashFD(t) // registered AFTER the dir exists → fires BEFORE its removal (LIFO)
	// An over-grown crash log rolls to .old at boot; the fresh one starts
	// with this run's session header.
	fat := filepath.Join(dir, FileName)
	if err := os.WriteFile(fat, []byte(strings.Repeat("x", MaxBytes+1)), 0o644); err != nil {
		t.Fatal(err)
	}
	if err := Setup(dir, "9.9.9-test"); err != nil {
		t.Fatalf("Setup: %v", err)
	}
	rolled, err := os.ReadFile(fat + ".old")
	if err != nil || len(rolled) != MaxBytes+1 {
		t.Fatalf("the over-grown log must roll to .old intact (got %d bytes, err %v)", len(rolled), err)
	}
	fresh, err := os.ReadFile(fat)
	if err != nil {
		t.Fatalf("the fresh crash log must exist: %v", err)
	}
	if !strings.Contains(string(fresh), "Clavis 9.9.9-test crash session") {
		t.Fatalf("the fresh log must open with the session header, got %q", string(fresh))
	}
}

func TestWritePanicAppendsTimeAndStack(t *testing.T) {
	dir := t.TempDir()
	releaseCrashFD(t) // registered AFTER the dir exists → fires BEFORE its removal (LIFO)
	if err := Setup(dir, "9.9.9-test"); err != nil {
		t.Fatalf("Setup: %v", err)
	}
	stack := "clavis/internal/crashlog.(*clavis).Copy\n\tat internal/crashlog/crashlog.go:1:2"
	if !WritePanic(stack) {
		t.Fatal("WritePanic must land")
	}
	b, err := os.ReadFile(crashLogPath(t))
	if err != nil {
		t.Fatal(err)
	}
	got := string(b)
	if !strings.Contains(got, "panic recovered") || !strings.Contains(got, stack) {
		t.Fatalf("the panic seam must write the header and the stack, got %q", got)
	}
}

func TestPreviousRunUnclean(t *testing.T) {
	// Every case re-Points Setup at a fresh folder with a hand-written
	// tray log, then asks the question main() asks at boot.
	cases := []struct {
		name string
		log  string
		want bool
	}{
		{"no log at all", "", false},
		{"quit marker after last boot", "" +
			"2026-12-30T10:00:00.000Z  boot  version=1.54.3  hidden=false  takeover=false\n" +
			"2026-12-30T18:00:00.000Z  tray: remove  handle=0xc000  reason=quit\n", false},
		{"shutdown backstop marker", "" +
			"2026-12-30T10:00:00.000Z  boot  version=1.54.3  hidden=false  takeover=false\n" +
			"2026-12-30T18:00:00.000Z  tray: remove  reason=onshutdown-backstop  why=already-destroyed\n", false},
		{"handover quit marker", "" +
			"2026-12-30T10:00:00.000Z  boot  version=1.54.3  hidden=true  takeover=false\n" +
			"2026-12-30T18:00:00.000Z  handover: quit  incoming=\"C:\\Clavis.exe\"\n", false},
		{"handover tray remove marker", "" +
			"2026-12-30T10:00:00.000Z  boot  version=1.54.3  hidden=true  takeover=false\n" +
			"2026-12-30T18:00:00.000Z  tray: remove  handle=0xc000  reason=handover\n", false},
		{"rebuilds but no quit marker (the crash shape)", "" +
			"2026-12-30T10:00:00.000Z  boot  version=1.54.3  hidden=false  takeover=false\n" +
			"2026-12-30T11:00:00.000Z  tray: rebuild  reason=broadcast  from=0xc000  to=0xd000\n", true},
		{"bare boot, no marker at all", "" +
			"2026-12-30T10:00:00.000Z  boot  version=1.54.3  hidden=false  takeover=false\n", true},
		{"older session quit, LAST session died", "" +
			"2026-12-29T10:00:00.000Z  boot  version=1.54.2  hidden=false  takeover=false\n" +
			"2026-12-29T18:00:00.000Z  tray: remove  handle=0xc000  reason=quit\n" +
			"2026-12-30T10:00:00.000Z  boot  version=1.54.3  hidden=false  takeover=false\n", true},
	}
	for _, tc := range cases {
		tc := tc
		t.Run(tc.name, func(t *testing.T) {
			dir := t.TempDir()
			releaseCrashFD(t) // registered AFTER the dir exists → fires BEFORE its removal (LIFO)
			if tc.log != "" {
				if err := os.WriteFile(filepath.Join(dir, "Clavis.log"), []byte(tc.log), 0o644); err != nil {
					t.Fatal(err)
				}
			}
			if err := Setup(dir, "9.9.9-test"); err != nil {
				t.Fatalf("Setup: %v", err)
			}
			if got := PreviousRunUnclean(); got != tc.want {
				t.Fatalf("PreviousRunUnclean() = %v, want %v", got, tc.want)
			}
		})
	}
}

// TestDeliberatePanicLandsInCrashLog is the acceptance item itself: the
// child branch (this same test binary, re-run through the env seam)
// wires the capture and panics from a plain goroutine — unrecovered and
// therefore FATAL to the process, the production crash shape. The
// parent proves the crash log carries the panic and this test's frame.
func TestDeliberatePanicLandsInCrashLog(t *testing.T) {
	if os.Getenv("CLAVIS_CRASHLOG_CHILD") == "1" {
		if err := Setup(os.Getenv("CLAVIS_CRASHLOG_DIR"), "9.9.9-child"); err != nil {
			fmt.Fprintln(os.Stderr, "child Setup failed:", err)
			os.Exit(3)
		}
		// A goroutine panic is recovered by nobody — the process dies and
		// the runtime writes the fatal traceback to the SetCrashOutput file.
		go func() {
			panic("deliberate test panic — the crash-capture proof")
		}()
		select {} // never reached
	}
	dir := t.TempDir()
	cmd := exec.Command(os.Args[0], "-test.run", "^TestDeliberatePanicLandsInCrashLog$", "-test.v=false")
	cmd.Env = append(os.Environ(),
		"CLAVIS_CRASHLOG_CHILD=1",
		"CLAVIS_CRASHLOG_DIR="+dir,
	)
	out, err := cmd.CombinedOutput()
	if err == nil {
		t.Fatalf("the child must die from the deliberate panic; it did not. output: %s", out)
	}
	b, rerr := os.ReadFile(filepath.Join(dir, FileName))
	if rerr != nil {
		t.Fatalf("the crash log must exist after the child died: %v (child output: %s)", rerr, out)
	}
	got := string(b)
	if !strings.Contains(got, "panic: deliberate test panic") {
		t.Fatalf("the crash log must carry the panic itself, got %q", truncateFor(got, 400))
	}
	if !strings.Contains(got, "TestDeliberatePanicLandsInCrashLog") {
		t.Fatalf("the crash log must carry the stack (the test's frame), got %q", truncateFor(got, 400))
	}
}

func truncateFor(s string, n int) string {
	if len(s) > n {
		return s[:n] + "…"
	}
	return s
}
