/**
 * CLAVIS — the crash capture (the crash-fix spec §5.3, v1.54.4).
 *
 * The exe ships as -H windowsgui: no console, no service wrapper, no
 * crash reporter — a fatal error (the auto-clear read's access
 * violation was the live example) takes its stack with it, and all the
 * owner sees is the app vanishing and a ghost tray icon. This package
 * makes the process speak:
 *
 *   - Setup, called early in main(), points the Go RUNTIME's fatal
 *     output (debug.SetCrashOutput) at %APPDATA%\Clavis\Clavis-crash.log
 *     in append mode and asks for all-goroutine tracebacks
 *     (debug.SetTraceback("all")). The file is capped at boot (rolled to
 *     .old, one generation deep — the traylog/Dump convention).
 *   - WritePanic is the Wails PanicHandler seam: a RECOVERED panic (the
 *     framework catches those) writes its time and stack to the same
 *     folder. The panic VALUE is deliberately never written — it can
 *     carry vault text; only the stack's function/file/line frames land
 *     in the file (the traylog privacy contract).
 *   - PreviousRunUnclean reads the tray log's last session: a boot line
 *     with no quit marker after it (reason=quit, reason=handover,
 *     reason=onshutdown-backstop, or the handover: quit event) means
 *     the previous run died instead of quitting — main() logs the
 *     "boot: previous-run-unclean" line for exactly that case.
 *
 * Best-effort like traylog: a failure disables the capture, never the
 * app. Known edge, recorded honestly: a takeover relay that aborts
 * (takeover: relay-abort) exits deliberately with no quit marker, so
 * the NEXT boot's unclean line would misname it — a diagnostic line,
 * not a gate, and the takeover events beside it tell the true story.
 */
package crashlog

import (
	"os"
	"path/filepath"
	"runtime/debug"
	"strings"
	"sync"
	"time"

	"clavis/internal/traylog"
)

const (
	// FileName is the crash log's name inside the data folder.
	FileName = "Clavis-crash.log"
	// MaxBytes rolls the crash log once it grows past this size (a
	// crashing loop must not grow it unbounded; one generation deep,
	// the .old copy keeps the previous era).
	MaxBytes = 512 * 1024
	// sessionLayout carries milliseconds, like traylog's own lines.
	sessionLayout = "2006-01-02T15:04:05.000Z07:00"
)

var (
	mu  sync.Mutex
	dir string // "" until Setup: the write seams below are safe no-ops without it
)

// Setup caps the crash log, points the runtime's fatal output at it,
// asks for all-goroutine tracebacks, and writes a session header. Safe
// to call again (the tests re-point it at fresh folders); a failure
// leaves the capture disabled, never broken.
func Setup(dataDir string, version string) error {
	mu.Lock()
	defer mu.Unlock()
	dir = ""
	if dataDir == "" {
		return nil // no folder → capture disabled, not failed
	}
	if err := os.MkdirAll(dataDir, 0o755); err != nil {
		return err
	}
	full := filepath.Join(dataDir, FileName)
	if fi, err := os.Stat(full); err == nil && fi.Size() > MaxBytes {
		_ = os.Remove(full + ".old")
		if err := os.Rename(full, full+".old"); err != nil {
			return err // keep the over-grown original over a half-rolled one
		}
	}
	f, err := os.OpenFile(full, os.O_APPEND|os.O_CREATE|os.O_WRONLY, 0o644)
	if err != nil {
		return err
	}
	// The header separates one boot's crashes from the next boot's.
	if _, err := f.WriteString("== Clavis " + version + " crash session " +
		time.Now().Format(sessionLayout) + " ==\n"); err != nil {
		_ = f.Close()
		return err
	}
	// SetCrashOutput duplicates the descriptor itself, so this handle can
	// close as soon as the call returns — the runtime keeps its private
	// copy alive. On failure we close and leave the capture disabled.
	if err := debug.SetCrashOutput(f, debug.CrashOptions{}); err != nil {
		_ = f.Close()
		return err
	}
	if err := f.Close(); err != nil {
		return err
	}
	// "all": every crash prints every goroutine's stack — a tray-timer
	// goroutine's death names the tray path, a timer-goroutine death
	// names the auto-clear. (Not "system"/"crash": those also dump
	// argument registers, which can carry string data.)
	debug.SetTraceback("all")
	dir = dataDir
	return nil
}

// WritePanic appends a RECOVERED panic's time and stack to the crash
// log — the Wails PanicHandler seam (main.go wires it). PRIVACY: the
// panic value is never written (it can carry vault text); only the
// stack's function/file/line frames land in the file. Best-effort: a
// logging failure never becomes a panic of its own.
func WritePanic(stack string) bool {
	mu.Lock()
	defer mu.Unlock()
	if dir == "" || stack == "" {
		return false
	}
	full := filepath.Join(dir, FileName)
	f, err := os.OpenFile(full, os.O_APPEND|os.O_CREATE|os.O_WRONLY, 0o644)
	if err != nil {
		return false
	}
	defer f.Close()
	_, err = f.WriteString(time.Now().Format(sessionLayout) +
		"  panic recovered (stack only — the value is never logged)\n" + stack + "\n")
	return err == nil
}

// PreviousRunUnclean reports whether the tray log's LAST session ended
// without a quit marker — the previous run died (crash, kill, power
// loss) instead of quitting through one of the app's quit paths. main()
// calls it BEFORE this run's own boot line is written.
func PreviousRunUnclean() bool {
	mu.Lock()
	d := dir
	mu.Unlock()
	if d == "" {
		return false
	}
	b, err := os.ReadFile(filepath.Join(d, traylog.FileName))
	if err != nil {
		return false // no log at all → a first run, clean by definition
	}
	lines := strings.Split(string(b), "\n")
	lastBoot := -1
	for i, ln := range lines {
		if strings.Contains(ln, "  boot  ") {
			lastBoot = i
		}
	}
	if lastBoot < 0 {
		return false // no previous session recorded → nothing to name
	}
	for _, ln := range lines[lastBoot+1:] {
		if quitMarker(ln) {
			return false // the session ended through a quit path
		}
	}
	return true
}

// quitMarker names the lines the app's clean exits leave behind: the
// tray destroy's reason (quit / handover / the shutdown backstop) or
// the hand-over's own quit event.
func quitMarker(line string) bool {
	if strings.Contains(line, "  handover: quit  ") {
		return true
	}
	if !strings.Contains(line, "  tray: remove  ") {
		return false
	}
	return strings.Contains(line, "reason=quit") ||
		strings.Contains(line, "reason=onshutdown-backstop") ||
		strings.Contains(line, "reason=handover")
}
