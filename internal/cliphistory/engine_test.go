/**
 * CLAVIS — the clipboard history engine's unit tests (docs/specs/
 * clipboard-history.md, S1 M1). Pure Go: they run on every platform. The
 * clock and the id mint are injected, so order and time are exact.
 *
 * Payloads here are synthetic. Failure messages print LENGTHS and ids,
 * never the texts — the shape the whole feature keeps.
 */
package cliphistory

import (
	"strings"
	"sync"
	"testing"
	"time"
	"unicode/utf8"
)

func newTestEngine(t *testing.T, enabled bool) (*Engine, *time.Time, *int) {
	t.Helper()
	clock := time.Date(2027, 1, 1, 12, 0, 0, 0, time.UTC)
	seq := 0
	e := &Engine{
		now:   func() time.Time { return clock },
		newID: func() string { seq++; return "id-" + string(rune('0'+seq)) },
	}
	e.SetEnabled(enabled)
	return e, &clock, &seq
}

func texts(ps []Preview) []string {
	out := make([]string, 0, len(ps))
	for _, p := range ps {
		out = append(out, p.ID)
	}
	return out
}

func TestOffByDefaultAndNoopWhileOff(t *testing.T) {
	e, _, _ := newTestEngine(t, false)
	if e.Enabled() {
		t.Fatal("a new engine must be off by default")
	}
	if e.Add("copied while off", false) {
		t.Fatal("Add must report no change while recording is off")
	}
	if e.Len() != 0 || len(e.List()) != 0 {
		t.Fatalf("list must stay empty while off, len = %d", e.Len())
	}
}

func TestKeepsTheNewestTwenty(t *testing.T) {
	e, _, _ := newTestEngine(t, true)
	for i := 1; i <= 25; i++ {
		e.Add(text(i), false)
	}
	if e.Len() != Limit {
		t.Fatalf("len = %d, want %d", e.Len(), Limit)
	}
	got := texts(e.List())
	// Newest first: 25 down to 6; the first five copies fell off.
	for i, id := range got {
		want := text(25 - i)
		if en, ok := e.Get(id); !ok || en.Text != want {
			t.Fatalf("slot %d holds %q, want %q", i, en.Text, want)
		}
	}
	if _, ok := e.Get("id-1"); ok {
		t.Fatal("the oldest copy must be forgotten, not just hidden")
	}
}

func TestSameTextMovesToTopWithoutDuplicate(t *testing.T) {
	e, _, _ := newTestEngine(t, true)
	for _, s := range []string{"one", "two", "three"} {
		e.Add(s, false)
	}
	e.Add("one", false) // copied again
	got := e.List()
	if len(got) != 3 {
		t.Fatalf("len = %d, want 3 (no duplicate)", len(got))
	}
	if ids := texts(got); strings.Join(ids, ",") != "id-1,id-3,id-2" {
		t.Fatalf("order = %v, want the re-copied text first with the same id", ids)
	}
}

func TestPrivateFlagIsNeverDowngraded(t *testing.T) {
	e, _, _ := newTestEngine(t, true)
	e.Add("s3cret", true)
	e.Add("s3cret", false) // the same text copied plainly later
	if p := e.List()[0]; !p.Private {
		t.Fatal("a text once seen private must stay private")
	}
	e.Add("plain", false)
	e.Add("plain", true) // the same text copied with privacy marks later
	if p := e.List()[0]; !p.Private {
		t.Fatal("a later private copy must mark the entry private")
	}
}

func TestIgnoresEmptyAndSpaceOnly(t *testing.T) {
	e, _, _ := newTestEngine(t, true)
	for _, s := range []string{"", " ", "\t", "\n", " \r\n\t ", "\u00a0\u3000", "\u2028"} {
		if e.Add(s, false) {
			t.Fatalf("Add(%q) must be ignored", s)
		}
	}
	if e.Len() != 0 {
		t.Fatalf("len = %d, want 0", e.Len())
	}
	// A real character beside the spaces is a real copy.
	if !e.Add(" a ", false) {
		t.Fatal(`Add(" a ") must record`)
	}
}

func TestOversizedTextIsSkippedNeverCut(t *testing.T) {
	e, _, _ := newTestEngine(t, true)
	exact := strings.Repeat("a", MaxTextRunes)
	if !e.Add(exact, false) {
		t.Fatalf("%d characters is the limit and must be recorded", MaxTextRunes)
	}
	if en, _ := e.Get(e.List()[0].ID); en.Text != exact {
		t.Fatal("the recorded text must be byte-exact")
	}
	oneOver := exact + "a"
	if e.Add(oneOver, false) {
		t.Fatal("one character over the limit must be skipped")
	}
	if e.Len() != 1 {
		t.Fatalf("len = %d, want 1 (the skipped text never lands)", e.Len())
	}
	// Characters, not bytes: 100,000 emoji are 400,000 bytes and fit;
	// 100,001 do not.
	emoji := strings.Repeat("🎉", MaxTextRunes)
	if !e.Add(emoji, false) {
		t.Fatalf("%d emoji are %d characters and must be recorded", MaxTextRunes, utf8.RuneCountInString(emoji))
	}
	if e.Add(emoji+"🎉", false) {
		t.Fatal("100,001 emoji must be skipped")
	}
}

func TestGetAndTouch(t *testing.T) {
	e, clock, _ := newTestEngine(t, true)
	e.Add("one", false)
	e.Add("two", true)
	two := e.List()[0].ID

	*clock = clock.Add(5 * time.Minute)
	if !e.Touch(two) {
		t.Fatal("Touch must find a live id")
	}
	if e.Touch("nope") {
		t.Fatal("Touch must report an unknown id")
	}
	list := e.List()
	if len(list) != 2 || list[0].ID != two || list[1].ID != "id-1" {
		t.Fatalf("touch must move the entry to the top: %v", texts(list))
	}
	if !list[0].At.Equal(*clock) {
		t.Fatal("touch must re-stamp the time as just copied")
	}
	en, ok := e.Get(two)
	if !ok || en.Text != "two" || !en.Private {
		t.Fatal("Get must return the exact entry")
	}
	if _, ok := e.Get("nope"); ok {
		t.Fatal("Get must not find an unknown id")
	}
}

func TestClearEmptiesOnlyTheList(t *testing.T) {
	e, _, _ := newTestEngine(t, true)
	e.Add("one", false)
	e.Clear()
	if e.Len() != 0 || len(e.List()) != 0 {
		t.Fatal("Clear must empty the list")
	}
	if !e.Enabled() {
		t.Fatal("Clear must leave recording on")
	}
	if !e.Add("two", false) {
		t.Fatal("recording must continue after a clear")
	}
}

func TestTurningOffErasesAndTurningOnStartsEmpty(t *testing.T) {
	e, _, _ := newTestEngine(t, true)
	e.Add("one", false)
	if !e.SetEnabled(false) {
		t.Fatal("SetEnabled(false) must report the change")
	}
	if e.Len() != 0 {
		t.Fatal("turning off must erase the list (D6)")
	}
	if e.SetEnabled(false) {
		t.Fatal("setting the same state again is no change")
	}
	e.Add("while off", false)
	if !e.SetEnabled(true) || e.Len() != 0 {
		t.Fatal("turning on again must start from an empty list")
	}
	if !e.Add("fresh", false) || e.Len() != 1 {
		t.Fatal("recording must work after turning on again")
	}
}

func TestPreviewIsOneLineAndBounded(t *testing.T) {
	e, clock, _ := newTestEngine(t, true)
	long := strings.Repeat("x", 250)
	e.Add(long, false)
	e.Add("first\r\nsecond\nthird\rfourth\u2028fifth", true)
	list := e.List()
	if got := list[1].Preview; got != strings.Repeat("x", PreviewRunes) {
		t.Fatalf("the preview must be exactly %d characters, got %d", PreviewRunes, utf8.RuneCountInString(got))
	}
	want := "first second third fourth fifth"
	if got := list[0].Preview; got != want {
		t.Fatalf("preview = %q, want %q", got, want)
	}
	if !list[0].Private || list[0].ID != "id-2" || !list[0].At.Equal(*clock) {
		t.Fatal("the preview must carry the id, the private flag and the time")
	}

	// Characters, not bytes: 200 Persian characters and 200 emoji.
	for _, s := range []string{strings.Repeat("ی", 250), strings.Repeat("🎉", 250)} {
		e.Add(s, false)
		if got := utf8.RuneCountInString(e.List()[0].Preview); got != PreviewRunes {
			t.Fatalf("preview length = %d characters, want %d", got, PreviewRunes)
		}
	}
	// A tab is spacing, not a break.
	e.Add("a\tb", false)
	if got := e.List()[0].Preview; got != "a\tb" {
		t.Fatalf("preview = %q, want the tab kept", got)
	}
	// Exactly at the limit: no cut, nothing lost.
	e.Add(strings.Repeat("y", PreviewRunes), false)
	if got := e.List()[0].Preview; got != strings.Repeat("y", PreviewRunes) {
		t.Fatal("a 200-character text previews in full")
	}
}

func TestIdsAreRandomNotDerivedFromTheText(t *testing.T) {
	a, b := New(), New()
	a.SetEnabled(true)
	b.SetEnabled(true)
	a.Add("same text", false)
	b.Add("same text", false)
	idA, idB := a.List()[0].ID, b.List()[0].ID
	if idA == idB {
		t.Fatal("two engines must mint different ids for the same text")
	}
	for _, id := range []string{idA, idB} {
		if len(id) != 36 || strings.Contains(id, "same") {
			t.Fatalf("id %q is not a random uuid-shaped id", id)
		}
	}
	if p := a.List()[0]; p.Preview != "same text" {
		t.Fatal("the production engine must preview the text")
	}
}

func TestConcurrentUseIsSafe(t *testing.T) {
	e, _, _ := newTestEngine(t, true)
	var wg sync.WaitGroup
	for g := 0; g < 8; g++ {
		wg.Add(1)
		go func(g int) {
			defer wg.Done()
			for i := 0; i < 200; i++ {
				e.Add(text((g*200+i)%40), i%7 == 0)
				e.List()
				if ps := e.List(); len(ps) > 0 {
					e.Touch(ps[0].ID)
					e.Get(ps[0].ID)
				}
				if i%50 == 49 {
					e.SetEnabled(i%100 == 49)
				}
				if e.Len() > Limit {
					t.Errorf("len = %d exceeds the limit", e.Len())
					return
				}
			}
		}(g)
	}
	wg.Wait()
	if e.Len() > Limit {
		t.Fatalf("len = %d exceeds the limit", e.Len())
	}
}

func text(i int) string { return "copy-" + string(rune('A'+i/26)) + string(rune('a'+i%26)) }
