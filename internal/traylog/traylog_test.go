/**
 * CLAVIS — the tray-lifecycle log's pins: the line shape (time + event +
 * key=value pairs, one event per line), the roll at MaxBytes, the
 * goroutine-stack sidecar (Dump → Clavis-stacks.txt: header + raw text,
 * append, roll at MaxDumpBytes), and the best-effort contract (no Init
 * → no-op; concurrent events never interleave). Platform-neutral: the
 * logger is pure file work.
 */
package traylog

import (
	"os"
	"path/filepath"
	"strings"
	"sync"
	"testing"
	"time"
)

func readLog(t *testing.T, dir string) string {
	t.Helper()
	b, err := os.ReadFile(filepath.Join(dir, FileName))
	if err != nil {
		t.Fatalf("reading the log: %v", err)
	}
	return string(b)
}

func TestEventWritesTheLifecycleLine(t *testing.T) {
	dir := t.TempDir()
	if err := Init(dir); err != nil {
		t.Fatalf("Init: %v", err)
	}
	Event("tray: add", "handle", "0xc000123000", "seq", "1")
	body := readLog(t, dir)
	lines := strings.Split(strings.TrimRight(body, "\n"), "\n")
	if len(lines) != 1 {
		t.Fatalf("one event must be one line, got %d lines: %q", len(lines), body)
	}
	line := lines[0]
	// The time prefix parses, with milliseconds (the ordering of two
	// events a rebuild apart is the point of the file).
	fields := strings.SplitN(line, "  ", 3)
	if len(fields) != 3 {
		t.Fatalf("the line must be time ␣␣ event ␣␣ kv…, got %q", line)
	}
	if _, err := time.Parse(timeLayout, fields[0]); err != nil {
		t.Errorf("the time prefix does not parse: %v (%q)", err, fields[0])
	}
	if fields[1] != "tray: add" {
		t.Errorf("event = %q, want %q", fields[1], "tray: add")
	}
	if fields[2] != "handle=0xc000123000  seq=1" {
		t.Errorf("kv = %q, want the pairs in order", fields[2])
	}
}

func TestQuotedValuesStayOneLine(t *testing.T) {
	dir := t.TempDir()
	if err := Init(dir); err != nil {
		t.Fatalf("Init: %v", err)
	}
	Event("handover: spawn", "incoming", `C:\New Build\Clavis.exe`)
	body := readLog(t, dir)
	if strings.Count(body, "\n") != 1 {
		t.Fatalf("a value with a space must stay one line, got %q", body)
	}
	if !strings.Contains(body, `"C:\\New Build\\Clavis.exe"`) {
		t.Errorf("the spaced value must be quoted, got %q", body)
	}
}

func TestRollAtMaxBytes(t *testing.T) {
	dir := t.TempDir()
	full := filepath.Join(dir, FileName)
	if err := os.WriteFile(full, make([]byte, MaxBytes+1), 0o644); err != nil {
		t.Fatalf("seeding an over-grown log: %v", err)
	}
	if err := Init(dir); err != nil {
		t.Fatalf("Init over an over-grown log: %v", err)
	}
	if _, err := os.Stat(full + ".old"); err != nil {
		t.Fatalf("the rolled copy must exist: %v", err)
	}
	Event("boot", "hidden", "true")
	body := readLog(t, dir)
	if strings.Contains(body, "\x00") {
		t.Error("the fresh log must not carry the rolled bytes")
	}
	if !strings.Contains(body, "boot") {
		t.Error("the fresh log must carry the new event")
	}
}

func TestUndersizedLogIsNotRolled(t *testing.T) {
	dir := t.TempDir()
	if err := Init(dir); err != nil {
		t.Fatalf("Init: %v", err)
	}
	Event("tray: add", "seq", "1")
	if err := Init(dir); err != nil { // re-Init under the cap: no roll
		t.Fatalf("re-Init: %v", err)
	}
	if _, err := os.Stat(filepath.Join(dir, FileName+".old")); err == nil {
		t.Error("a log under the cap must not roll")
	}
	if !strings.Contains(readLog(t, dir), "tray: add") {
		t.Error("the un-rolled log must keep its events")
	}
}

func TestEventWithoutInitIsANoop(t *testing.T) {
	if err := Init(""); err != nil {
		t.Fatalf("Init(\"\") : %v", err)
	}
	Event("tray: add") // must not panic or write anywhere
	if Path() != "" {
		t.Errorf("Path after Init(\"\") = %q, want \"\"", Path())
	}
	if Dump("vault: pin", "goroutine 1 [chan receive]:") {
		t.Error("Dump without Init must report that it did not write")
	}
}

func TestDumpWritesTheSidecar(t *testing.T) {
	dir := t.TempDir()
	if err := Init(dir); err != nil {
		t.Fatalf("Init: %v", err)
	}
	if !Dump("vault: create", "goroutine 42 [syscall]:\n\tos.(*File).write()") {
		t.Fatal("Dump must report the write")
	}
	if !Dump("vault: switch", "goroutine 7 [runnable]:") {
		t.Fatal("the second Dump must land too (append, not replace)")
	}
	b, err := os.ReadFile(filepath.Join(dir, DumpFileName))
	if err != nil {
		t.Fatalf("reading the sidecar: %v", err)
	}
	s := string(b)
	// A header line per dump: the time + the label, then the raw text.
	if got := strings.Count(s, "goroutine "); got != 2 {
		t.Fatalf("both dumps' text must be there, got %d goroutine markers:\n%s", got, s)
	}
	for _, want := range []string{"vault: create", "vault: switch", "goroutine 42 [syscall]"} {
		if !strings.Contains(s, want) {
			t.Errorf("the sidecar is missing %q:\n%s", want, s)
		}
	}
	// Every header line is timestamped like an event line.
	for _, ln := range strings.Split(s, "\n") {
		if strings.HasPrefix(ln, "20") {
			if _, err := time.Parse(timeLayout, strings.SplitN(ln, "  ", 2)[0]); err != nil {
				t.Errorf("a sidecar header does not start with a parsable time: %q", ln)
			}
		}
	}
}

func TestDumpRollsAtMaxDumpBytes(t *testing.T) {
	dir := t.TempDir()
	full := filepath.Join(dir, DumpFileName)
	if err := os.WriteFile(full, make([]byte, MaxDumpBytes+1), 0o644); err != nil {
		t.Fatalf("seeding an over-grown sidecar: %v", err)
	}
	if err := Init(dir); err != nil {
		t.Fatalf("Init: %v", err)
	}
	if !Dump("vault: create", "goroutine 1 [running]:") {
		t.Fatal("Dump must report the write")
	}
	if _, err := os.Stat(full + ".old"); err != nil {
		t.Fatalf("the rolled copy must exist: %v", err)
	}
	b, err := os.ReadFile(full)
	if err != nil {
		t.Fatalf("reading the fresh sidecar: %v", err)
	}
	if !strings.Contains(string(b), "goroutine 1 [running]") {
		t.Error("the fresh sidecar must carry the new dump")
	}
}

func TestInitFailureDisablesSilently(t *testing.T) {
	// A path that cannot be a directory: Init fails, the logger disables,
	// and Event stays a no-op instead of panicking.
	if err := Init(string([]byte{0})); err == nil {
		t.Fatal("Init on an invalid path must fail")
	}
	Event("tray: add", "handle", "x") // must not panic
}

func TestConcurrentEventsNeverInterleave(t *testing.T) {
	dir := t.TempDir()
	if err := Init(dir); err != nil {
		t.Fatalf("Init: %v", err)
	}
	const workers, each = 8, 12
	var wg sync.WaitGroup
	for w := 0; w < workers; w++ {
		wg.Add(1)
		go func(id int) {
			defer wg.Done()
			for i := 0; i < each; i++ {
				Event("tray: add", "worker", "w", "i", "x")
			}
		}(w)
	}
	wg.Wait()
	body := readLog(t, dir)
	lines := strings.Split(strings.TrimRight(body, "\n"), "\n")
	if len(lines) != workers*each {
		t.Fatalf("every event must land: got %d lines, want %d", len(lines), workers*each)
	}
	for _, ln := range lines {
		if strings.Count(ln, "tray: add") != 1 {
			t.Fatalf("a line carries more than one event — interleaved write: %q", ln)
		}
		if !strings.HasPrefix(ln, "20") {
			t.Fatalf("a line does not start with its timestamp: %q", ln)
		}
	}
}
