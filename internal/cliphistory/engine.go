/**
 * CLAVIS — the clipboard history ENGINE (docs/specs/clipboard-history.md).
 *
 * The engine is the whole feature's memory: the latest copied texts, in
 * RAM only. It knows nothing about Windows, files or the webview — the
 * watcher (watcher_windows.go) feeds it, the app shell (app_cliphistory.go)
 * reads it — so every rule below is unit-tested on any platform.
 *
 * The rules (the spec's decision numbers):
 *   D6  turning the setting off erases the list;
 *   D9  the same text copied again moves to the top — never a duplicate;
 *   D10 empty or space-only text is ignored; text over 100,000 characters
 *       is skipped, never cut (a restored item must be exact);
 *   the owner's numbers: the latest 20 copies, newest first.
 *
 * PRIVACY (the spec's safety rules): nothing here writes to disk or logs.
 * The webview is handed Preview values only — a 200-character one-line
 * preview and a random id — never the full text; the text leaves the
 * engine only through Get, for the app shell's own restore-to-clipboard
 * write. Ids are random (never a hash of the text: a hash of a password
 * is the password in a weaker disguise).
 */
package cliphistory

import (
	"strings"
	"sync"
	"time"
	"unicode/utf8"

	"github.com/google/uuid"
)

const (
	// Limit is how many copies are kept — the owner's number.
	Limit = 20
	// MaxTextRunes is the largest text (in characters) that is recorded.
	MaxTextRunes = 100_000
	// PreviewRunes is the one-line preview's length in characters.
	PreviewRunes = 200
)

// Entry is one recorded copy. Text is the exact bytes that were on the
// clipboard; Private says the source app asked Windows to keep it out of
// its history and cloud sync (it changes restoring only — see the app
// shell); At is when it was last copied.
type Entry struct {
	ID      string
	Text    string
	Private bool
	At      time.Time
}

// Preview is what crosses to the webview: the id, a one-line preview of
// the first 200 characters (line breaks shown as spaces), the private
// flag and the time. There is deliberately no Text field.
type Preview struct {
	ID      string    `json:"id"`
	Preview string    `json:"preview"`
	Private bool      `json:"private"`
	At      time.Time `json:"at"`
}

// Engine is the thread-safe, in-memory history list.
type Engine struct {
	mu      sync.Mutex
	enabled bool
	entries []Entry // newest first, at most Limit long
	now     func() time.Time
	newID   func() string
}

// New returns a disabled engine with the production clock and random ids.
func New() *Engine {
	return &Engine{now: time.Now, newID: uuid.NewString}
}

// Enabled reports whether recording is on.
func (e *Engine) Enabled() bool {
	e.mu.Lock()
	defer e.mu.Unlock()
	return e.enabled
}

// SetEnabled turns recording on or off and reports whether the state
// changed. Turning it OFF erases the list (D6: off means off); turning it
// on again starts from an empty list.
func (e *Engine) SetEnabled(on bool) (changed bool) {
	e.mu.Lock()
	defer e.mu.Unlock()
	if e.enabled == on {
		return false
	}
	e.enabled = on
	if !on {
		e.entries = nil
	}
	return true
}

// Add records a copy and reports whether the list changed. It is a no-op
// while recording is off and for text the rules exclude (D10). The same
// text moves to the top instead of being added twice (D9); its private
// flag is never downgraded — once a text was seen marked private, it stays
// private, so restoring it can only ever be the safer kind of write.
func (e *Engine) Add(text string, private bool) bool {
	if !recordable(text) {
		return false
	}
	e.mu.Lock()
	defer e.mu.Unlock()
	if !e.enabled {
		return false
	}
	now := e.now()
	for i := range e.entries {
		if e.entries[i].Text == text {
			moved := e.entries[i]
			moved.Private = moved.Private || private
			moved.At = now
			copy(e.entries[1:i+1], e.entries[:i])
			e.entries[0] = moved
			return true
		}
	}
	fresh := Entry{ID: e.newID(), Text: text, Private: private, At: now}
	e.entries = append(e.entries, Entry{})
	copy(e.entries[1:], e.entries)
	e.entries[0] = fresh
	if len(e.entries) > Limit {
		// Forget the overflow for real: a plain re-slice would keep the
		// dropped texts reachable through the backing array.
		for i := Limit; i < len(e.entries); i++ {
			e.entries[i] = Entry{}
		}
		e.entries = e.entries[:Limit]
	}
	return true
}

// List returns the previews, newest first — a fresh slice every time, so
// the caller can hand it to the webview while the next copy arrives.
func (e *Engine) List() []Preview {
	e.mu.Lock()
	defer e.mu.Unlock()
	out := make([]Preview, 0, len(e.entries))
	for _, en := range e.entries {
		out = append(out, Preview{
			ID:      en.ID,
			Preview: PreviewOf(en.Text),
			Private: en.Private,
			At:      en.At,
		})
	}
	return out
}

// Len is the number of recorded copies.
func (e *Engine) Len() int {
	e.mu.Lock()
	defer e.mu.Unlock()
	return len(e.entries)
}

// Get returns a copy of one entry by id. The app shell's restore path is
// the only caller: the text goes back to the clipboard, never to the
// webview.
func (e *Engine) Get(id string) (Entry, bool) {
	e.mu.Lock()
	defer e.mu.Unlock()
	for _, en := range e.entries {
		if en.ID == id {
			return en, true
		}
	}
	return Entry{}, false
}

// Touch moves an entry to the top and re-stamps it as just copied — the
// restore rule ("the restored item moves to the top"). It reports whether
// the id was found.
func (e *Engine) Touch(id string) bool {
	e.mu.Lock()
	defer e.mu.Unlock()
	for i := range e.entries {
		if e.entries[i].ID != id {
			continue
		}
		moved := e.entries[i]
		moved.At = e.now()
		copy(e.entries[1:i+1], e.entries[:i])
		e.entries[0] = moved
		return true
	}
	return false
}

// Clear empties the list. It touches nothing else — the Windows
// clipboard keeps whatever is on it (D11).
func (e *Engine) Clear() {
	e.mu.Lock()
	defer e.mu.Unlock()
	e.entries = nil
}

// recordable is the D10 rule: not empty or space-only, and within the
// character limit. Characters are counted as runes, never bytes, so the
// limit means the same thing for English, Persian and emoji.
func recordable(text string) bool {
	if strings.TrimSpace(text) == "" {
		return false
	}
	return utf8.RuneCountInString(text) <= MaxTextRunes
}

// PreviewOf builds the one-line preview: the first PreviewRunes
// characters with every line break shown as one space. A CRLF pair counts
// as one break.
func PreviewOf(text string) string {
	var b strings.Builder
	count := 0
	prevCR := false
	for _, r := range text {
		if count == PreviewRunes {
			break
		}
		if r == '\n' && prevCR {
			prevCR = false
			continue // the LF of a CRLF: the CR already stood for the break
		}
		prevCR = r == '\r'
		if isLineBreak(r) {
			r = ' '
		}
		b.WriteRune(r)
		count++
	}
	return b.String()
}

// isLineBreak covers the breaks a text can carry: LF, CR, the Unicode
// line/paragraph separators and NEL. A tab is not a break — it is
// ordinary spacing and stays as it is.
func isLineBreak(r rune) bool {
	switch r {
	case '\n', '\r', '\u0085', '\u2028', '\u2029':
		return true
	}
	return false
}
