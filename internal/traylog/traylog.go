/**
 * CLAVIS — the tray-lifecycle log (UX Round 3 §3.11 U32, the instrument
 * first). One privacy-safe file, %APPDATA%\Clavis\Clavis.log, that
 * records every tray/taskbar/hand-over lifecycle event with a timestamp
 * so the owner's Windows machine can speak: the sandbox cannot reproduce
 * Explorer's taskbar behavior, and per the §143/§146 standing protocol
 * the owner runs the app once (boot, hover, a takeover) and sends the
 * file back — the log discriminates the audit's three candidate ghost
 * mechanisms (rebuild-burst orphans, the takeover two-process window,
 * show/hide races) where guessing cannot.
 *
 * The events (spec §3.11): "tray: add", "tray: remove", "tray: rebuild"
 * — each with a time + the tray object's handle — "taskbar: broadcast"
 * on every TaskbarCreated, and the hand-over's spawn/quit events; the
 * boot/manager/probe lines beside them name the moment each mechanism
 * fires. PRIVACY: this logger records ONLY the event names and the
 * key=value pairs its callers hand it — handles, sequence numbers,
 * reasons, and (for the hand-over) the incoming executable's path.
 * Item values, vault content and settings never pass through here, by
 * construction: the API has no way to carry them.
 *
 * Best-effort by design: a logging failure (folder unwritable, disk
 * full) drops the line silently and never propagates — diagnostics must
 * not be able to kill the app they diagnose. The file rolls at
 * maxBytes so a long-lived tray cannot grow it unbounded (the rolled
 * copy lands beside it as Clavis.log.old, one generation deep).
 *
 * The sidecar (Dump → Clavis-stacks.txt, v1.54.2) carries raw
 * goroutine-stack photographs for a stuck vault verb — the one case
 * where a single line cannot say what happened, because the verb is
 * parked mid-syscall on the owner's machine and the sandbox cannot
 * reproduce it. Same folder, same best-effort contract, same privacy
 * by construction (stacks are function names and line numbers).
 */
package traylog

import (
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"sync"
	"time"
)

const (
	// FileName is the log's name inside the data folder.
	FileName = "Clavis.log"
	// MaxBytes rolls the log once it grows past this size (tray events
	// are rare; 128 KB is months of them).
	MaxBytes = 128 * 1024
	// DumpFileName is the goroutine-stack sidecar's name — the vault-verb
	// stuck trace writes its photographs there, beside the log.
	DumpFileName = "Clavis-stacks.txt"
	// MaxDumpBytes rolls the sidecar once it grows past this size (each
	// dump is a few dozen KB; the cap keeps an ever-retried stuck verb
	// from growing it unbounded, one generation deep like the log).
	MaxDumpBytes = 512 * 1024
	// timeLayout carries milliseconds — the ordering of two events a
	// rebuild apart is the whole point of the file.
	timeLayout = "2006-01-02T15:04:05.000Z07:00"
)

var (
	mu   sync.Mutex
	path string // "" until Init: Event before Init (or after a failed Init) is a safe no-op
)

// Init points the logger at dir (usually the Clavis data folder), rolling
// an over-grown file to FileName+".old" first. Safe to call again (the
// tests re-point it at fresh folders); a failure leaves the logger
// disabled, never broken.
func Init(dir string) error {
	mu.Lock()
	defer mu.Unlock()
	path = ""
	if dir == "" {
		return nil
	}
	full := filepath.Join(dir, FileName)
	if fi, err := os.Stat(full); err == nil && fi.Size() > MaxBytes {
		_ = os.Remove(full + ".old")
		if err := os.Rename(full, full+".old"); err != nil {
			return err // keep the original untouched rather than half-roll it
		}
	}
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return err
	}
	f, err := os.OpenFile(full, os.O_APPEND|os.O_CREATE|os.O_WRONLY, 0o644)
	if err != nil {
		return err
	}
	_ = f.Close()
	path = full
	return nil
}

// Event appends one lifecycle line: the time, the event name, then the
// key=value pairs in the order given. Values containing spaces are
// quoted so the line stays greppable and one event stays one line.
func Event(event string, kv ...string) {
	mu.Lock()
	defer mu.Unlock()
	if path == "" || event == "" {
		return
	}
	var b strings.Builder
	b.WriteString(time.Now().Format(timeLayout))
	b.WriteString("  ")
	b.WriteString(event)
	for i := 0; i+1 < len(kv); i += 2 {
		b.WriteString("  ")
		b.WriteString(kv[i])
		b.WriteString("=")
		v := kv[i+1]
		if strings.ContainsAny(v, " \t") {
			b.WriteString(strconv.Quote(v))
		} else {
			b.WriteString(v)
		}
	}
	b.WriteString("\n")
	// Open per event: tray events are rare, a per-write open needs no
	// handle lifetime management, and a log deleted underneath the app
	// simply starts again on the next event.
	f, err := os.OpenFile(path, os.O_APPEND|os.O_CREATE|os.O_WRONLY, 0o644)
	if err != nil {
		return // best-effort: never a crash vector
	}
	defer f.Close()
	_, _ = f.WriteString(b.String())
}

// Path reports the active log file's full path ("" when disabled) — the
// owner's checklist tells them where to find it.
func Path() string {
	mu.Lock()
	defer mu.Unlock()
	return path
}

// Dump appends raw diagnostic text to the sidecar beside the log: a
// header line with the time and the label, then the text as-is. Its one
// caller is the vault-verb stuck trace, whose text is a goroutine-stack
// photograph — runtime.Stack prints function names, files, line numbers
// and pointer-shaped hex, never string contents, so no vault data can
// ride along (the same privacy contract as Event, by construction of
// the only text it is ever handed). Best-effort like Event: returns
// whether the write landed, never panics, never propagates.
func Dump(label string, text string) bool {
	mu.Lock()
	defer mu.Unlock()
	if path == "" || label == "" {
		return false
	}
	full := filepath.Join(filepath.Dir(path), DumpFileName)
	if fi, err := os.Stat(full); err == nil && fi.Size() > MaxDumpBytes {
		_ = os.Remove(full + ".old")
		if err := os.Rename(full, full+".old"); err != nil {
			return false // keep the over-grown original over a half-rolled one
		}
	}
	f, err := os.OpenFile(full, os.O_APPEND|os.O_CREATE|os.O_WRONLY, 0o644)
	if err != nil {
		return false // best-effort: never a crash vector
	}
	defer f.Close()
	if _, err := f.WriteString(time.Now().Format(timeLayout) + "  " + label + "\n" + text + "\n"); err != nil {
		return false
	}
	return true
}
