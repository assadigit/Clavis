/**
 * CLAVIS — the UX Round 2 S3 content-snippet envelope tests (U18/U19,
 * spec §3.15; the eligibility assertions REWORKED by UX Round 3 S4, U33,
 * spec §3.12 — see the header note below). WRITTEN FIRST, on purpose:
 * these pins are the §134 envelope's extension to the snippet era — the
 * implementation under them (snippet.go) must satisfy every one, and no
 * later change may weaken them.
 *
 * The envelope rules, one pin each (S4's rework in brackets):
 *  - [S4-widened] a SECRET item carries the bounded snippet now — the
 *    owner's "I want exactly this" (the Obsidian reference) widened the
 *    eligibility to EVERY content hit; the old "secrets never snippet"
 *    boundary is superseded (snippet_s4_test.go pins the widened shape);
 *  - [S4-widened] a MASKED non-secret item carries the snippet too —
 *    the visibility display setting no longer gates the search answer;
 *  - the snippet is BOUNDED: at most ~64 runes of context around the
 *    first match (radius 32 each side) plus the matched word and at most
 *    two ellipses — NEVER the whole value when the value is long, even
 *    when the value is one space-less token (the note-snippet's
 *    word-walk trap, deliberately not repeated here);
 *  - the ranges are rune indices INTO the snippet text and point at the
 *    matched word's own runes (fa content rides runes, never bytes);
 *  - the IDS never change: snippet eligibility never adds or removes an
 *    id — a vault of eligible items answers the same ids as the same
 *    vault with every item secret;
 *  - [S4-widened] GROUP DOCUMENTS snippet their plain-text body (rich
 *    documents via DocumentPlainText — the same input the matcher
 *    scored); the old "groups never snippet" boundary is superseded.
 */
package search

import (
	"strings"
	"testing"

	"clavis/internal/store"
)

/* snippetItem: content_test.go's contentItem shape, with isSecret as a
 * parameter — the S3 split cases need both flags on the same content. */
func snippetItem(v *store.VaultData, id, name, value string, isSecret bool, visibility string) {
	v.Items = append(v.Items, store.Item{
		ID: id, Name: name, Key: "", Value: value, Note: "",
		CategoryID: nil, Tags: []string{}, IsSecret: isSecret,
		Fields: nil, Visibility: visibility,
		Pinned: false, UseCount: 0, LastUsedAt: nil,
		CreatedAt: "2026-01-01T00:00:00.000Z", UpdatedAt: "2026-01-01T00:00:00.000Z",
		DeletedAt: nil,
	})
}

func matchIDs(ms []ContentMatch) []string {
	ids := make([]string, len(ms))
	for i, m := range ms {
		ids[i] = m.ID
	}
	return ids
}

func snippetOf(t *testing.T, ms []ContentMatch, id string) *ContentSnippet {
	t.Helper()
	for _, m := range ms {
		if m.ID == id {
			return m.Snippet
		}
	}
	t.Fatalf("id %s not in matches %v", id, matchIDs(ms))
	return nil
}

func TestSnippetEnvelopeSecretCarriesBoundedSnippetS4(t *testing.T) {
	/* S4-REWORKED (was: "SecretNeverGetsSnippet"): the widened envelope
	 * — a SECRET item, both visibility shapes, carries the BOUNDED
	 * snippet (the owner-ordered widening; snippet_s4_test.go carries
	 * the full shape pins). This pin keeps the S3 fixture so the
	 * widened-vs-old boundary is pinned on the SAME content. */
	v := contentVault(func(v *store.VaultData) {
		snippetItem(v, "s1", "Secret one", "the cinnamon rolls recipe lives here", true, "")
		snippetItem(v, "s2", "Secret full", "the cinnamon rolls recipe lives here", true, store.VisibilityFull)
		snippetItem(v, "s3", "Secret partial", "the cinnamon rolls recipe lives here", true, store.VisibilityPartial)
	})
	ms := ContentMatches(v, "cinnamon")
	if got := matchIDs(ms); len(got) != 3 {
		t.Fatalf("ids = %v, want all three (ids never change)", got)
	}
	for _, m := range ms {
		if m.Snippet == nil {
			t.Fatalf("secret item %s must carry the bounded snippet (S4 widening)", m.ID)
		}
		if !strings.Contains(m.Snippet.Text, "cinnamon") {
			t.Fatalf("the secret snippet must contain the matched word: %q", m.Snippet.Text)
		}
	}
}

func TestSnippetEnvelopeMaskedNonSecretCarriesSnippetS4(t *testing.T) {
	/* S4-REWORKED (was: "MaskedNonSecretNeverGetsSnippet"): the masked
	 * non-secret item carries the snippet — the visibility display
	 * setting no longer gates the search answer (the owner's ask: every
	 * hit shows where the keyword lives). The id still returns for the
	 * same reason it always did: visibility never gated the INDEX. */
	v := contentVault(func(v *store.VaultData) {
		snippetItem(v, "m1", "Plain note", "the cinnamon rolls recipe lives here", false, "")
	})
	ms := ContentMatches(v, "cinnamon")
	if got := matchIDs(ms); len(got) != 1 || got[0] != "m1" {
		t.Fatalf("ids = %v, want [m1] (the id still returns — visibility never gated the index)", got)
	}
	if s := snippetOf(t, ms, "m1"); s == nil {
		t.Fatalf("masked non-secret item must carry the snippet (S4 widening)")
	}
}

func TestSnippetEnvelopeDisplayableNonSecretGetsSnippet(t *testing.T) {
	v := contentVault(func(v *store.VaultData) {
		snippetItem(v, "f1", "Open note", "the cinnamon rolls recipe lives here", false, store.VisibilityFull)
		snippetItem(v, "p1", "Hinted note", "the vanilla beans soak overnight", false, store.VisibilityPartial)
	})
	ms := ContentMatches(v, "cinnamon")
	if s := snippetOf(t, ms, "f1"); s == nil {
		t.Fatalf("full-visibility non-secret item must carry a snippet")
	} else if !strings.Contains(s.Text, "cinnamon") {
		t.Fatalf("snippet text must contain the matched word: %q", s.Text)
	}
	ms = ContentMatches(v, "vanilla")
	if s := snippetOf(t, ms, "p1"); s == nil {
		t.Fatalf("partial-visibility non-secret item must carry a snippet")
	}
}

func TestSnippetBoundedNeverTheWholeValue(t *testing.T) {
	/* A 300-rune prose value: the snippet must be a bounded window, never
	 * the whole value. The bound: radius 32 each side of the first match
	 * plus the matched word plus at most two ellipses. */
	long := strings.Repeat("the pantry holds flour and sugar and ", 8) + "cinnamon sticks " + strings.Repeat("and cardamom pods rest beside ", 6) + "the end"
	if len([]rune(long)) < 300 {
		t.Fatalf("fixture too short: %d runes", len([]rune(long)))
	}
	v := contentVault(func(v *store.VaultData) {
		snippetItem(v, "long", "Long note", long, false, store.VisibilityFull)
	})
	s := snippetOf(t, ContentMatches(v, "cinnamon"), "long")
	if s == nil {
		t.Fatalf("expected a snippet")
	}
	runes := []rune(s.Text)
	max := 64 + len([]rune("cinnamon")) + 2
	if len(runes) > max {
		t.Fatalf("snippet = %d runes, want ≤ %d (bounded window)", len(runes), max)
	}
	if s.Text == long {
		t.Fatalf("the snippet must never be the whole value (300+ runes)")
	}
	if len(s.Ranges) == 0 {
		t.Fatalf("the matched word must be highlighted")
	}
}

func TestSnippetBoundedEvenOnSpacelessToken(t *testing.T) {
	/* The word-walk trap: a value that is ONE long token with no spaces.
	 * The note-snippet (search-match.ts) trims to word boundaries and a
	 * space-less field would walk the whole value into the snippet; the
	 * CONTENT snippet must stay hard-bounded by construction. */
	token := "FAKE-" + strings.Repeat("q7z-", 60) + "cinnamon-sticks-end"
	if len([]rune(token)) < 200 {
		t.Fatalf("fixture too short: %d runes", len([]rune(token)))
	}
	v := contentVault(func(v *store.VaultData) {
		snippetItem(v, "tok", "Token note", token, false, store.VisibilityFull)
	})
	s := snippetOf(t, ContentMatches(v, "cinnamon"), "tok")
	if s == nil {
		t.Fatalf("expected a snippet")
	}
	runes := []rune(s.Text)
	max := 64 + len([]rune("cinnamon")) + 2
	if len(runes) > max {
		t.Fatalf("spaceless-token snippet = %d runes, want ≤ %d (no word-walk escape)", len(runes), max)
	}
	if s.Text == token {
		t.Fatalf("the whole token must never cross")
	}
	if !strings.Contains(s.Text, "cinnamon") {
		t.Fatalf("the window must contain the match: %q", s.Text)
	}
}

func TestSnippetRangesPointAtTheMatchedRunes(t *testing.T) {
	v := contentVault(func(v *store.VaultData) {
		snippetItem(v, "r1", "Recipe", "mix the Cinnamon sticks with the cinnamon powder gently", false, store.VisibilityFull)
	})
	s := snippetOf(t, ContentMatches(v, "cinnamon"), "r1")
	if s == nil {
		t.Fatalf("expected a snippet")
	}
	runes := []rune(s.Text)
	hits := 0
	for _, r := range s.Ranges {
		if r.Start < 0 || r.End > len(runes) || r.Start >= r.End {
			t.Fatalf("range %+v is not inside the snippet (%d runes)", r, len(runes))
		}
		/* Case-insensitive: the highlighted runes must SPELL the word. */
		got := strings.ToLower(string(runes[r.Start:r.End]))
		if got != "cinnamon" {
			t.Fatalf("highlighted runes = %q, want the matched word", got)
		}
		hits++
	}
	if hits == 0 {
		t.Fatalf("at least one highlighted occurrence must exist")
	}
}

func TestSnippetFarsiRunes(t *testing.T) {
	v := contentVault(func(v *store.VaultData) {
		/* Persian prose: the ranges are RUNE indices — slicing the fa
		 * snippet by them must yield the fa word, never a byte-mangled
		 * half-glyph. */
		snippetItem(v, "fa1", "دستور پخت", "برای این کیک هلِ کوبیده لازم است، آرد و شیر و تخم‌مرغ", false, store.VisibilityFull)
	})
	ms := ContentMatches(v, "هلِ")
	s := snippetOf(t, ms, "fa1")
	if s == nil {
		t.Fatalf("fa snippet expected")
	}
	runes := []rune(s.Text)
	for _, r := range s.Ranges {
		if r.Start < 0 || r.End > len(runes) || r.Start >= r.End {
			t.Fatalf("fa range %+v outside the snippet (%d runes)", r, len(runes))
		}
		if got := string(runes[r.Start:r.End]); got != "هلِ" {
			t.Fatalf("fa highlighted runes = %q, want %q", got, "هلِ")
		}
	}
}

func TestSnippetIdsNeverChangeWithEligibility(t *testing.T) {
	/* The same content, once all-eligible and once all-secret: the IDS
	 * (set and order) are identical — the snippet extension is purely
	 * additive presentation, never a filter. */
	eligible := contentVault(func(v *store.VaultData) {
		snippetItem(v, "a", "A", "postgres://prod-db-7.internal", false, store.VisibilityFull)
		snippetItem(v, "b", "B", "mysql://staging-db-2.internal", false, store.VisibilityPartial)
	})
	secret := contentVault(func(v *store.VaultData) {
		snippetItem(v, "a", "A", "postgres://prod-db-7.internal", true, "")
		snippetItem(v, "b", "B", "mysql://staging-db-2.internal", true, "")
	})
	want := []string{"a", "b"}
	if got := matchIDs(ContentMatches(eligible, "internal")); len(got) != 2 {
		t.Fatalf("eligible ids = %v, want %v", got, want)
	}
	if got := matchIDs(ContentMatches(secret, "internal")); len(got) != 2 {
		t.Fatalf("secret ids = %v, want %v", got, want)
	}
	for _, q := range []string{"prod", "staging", "prod-db-7"} {
		ge := matchIDs(ContentMatches(eligible, q))
		gs := matchIDs(ContentMatches(secret, q))
		if strings.Join(ge, ",") != strings.Join(gs, ",") {
			t.Fatalf("query %q: eligible ids %v != secret ids %v (ids must never change)", q, ge, gs)
		}
	}
}

func TestSnippetGroupDocumentsCarrySnippetS4(t *testing.T) {
	/* S4-REWORKED (was: "GroupDocumentsNeverSnippet"): a document
	 * group's PLAIN-TEXT body carries the bounded snippet (the same
	 * input the matcher scored); the old item-only derivation is
	 * superseded by the owner's ask. snippet_s4_test.go carries the
	 * rich-plain-text + bound + fa pins for the document body. */
	v := contentVault(func(v *store.VaultData) {
		docGroup(v, "doc1", "Release checklist", "rotate the staging tokens every ninety days")
	})
	ms := ContentMatches(v, "ninety")
	if got := matchIDs(ms); len(got) != 1 || got[0] != "doc1" {
		t.Fatalf("ids = %v, want [doc1]", got)
	}
	if s := snippetOf(t, ms, "doc1"); s == nil {
		t.Fatalf("a document group must carry the snippet (S4 widening)")
	}
}

func TestSnippetShortValueWholeIsFine(t *testing.T) {
	/* A short displayable value: the window covers it whole — that IS the
	 * bounded window (nothing was cut), with no ellipses. */
	v := contentVault(func(v *store.VaultData) {
		snippetItem(v, "short", "Short", "cinnamon sticks", false, store.VisibilityFull)
	})
	s := snippetOf(t, ContentMatches(v, "cinnamon"), "short")
	if s == nil {
		t.Fatalf("expected a snippet")
	}
	if s.Text != "cinnamon sticks" {
		t.Fatalf("short-value snippet = %q, want the whole (short) value with no ellipses", s.Text)
	}
}

func TestSnippetMultiWordAnchorAtEarliestMatch(t *testing.T) {
	v := contentVault(func(v *store.VaultData) {
		snippetItem(v, "w", "Words", "vanilla first in the bowl, then much later the cinnamon arrives", false, store.VisibilityFull)
	})
	ms := ContentMatches(v, "cinnamon vanilla")
	s := snippetOf(t, ms, "w")
	if s == nil {
		t.Fatalf("expected a snippet")
	}
	/* The window anchors at the EARLIEST match (vanilla, position 0) —
	 * the snippet starts there, no leading ellipsis. */
	if strings.HasPrefix(s.Text, "…") {
		t.Fatalf("anchor at position 0 must not lead with an ellipsis: %q", s.Text)
	}
	if !strings.Contains(s.Text, "vanilla") {
		t.Fatalf("the anchor word must be inside: %q", s.Text)
	}
	/* Ranges: only occurrences INSIDE the window, clamped to it. */
	runes := []rune(s.Text)
	for _, r := range s.Ranges {
		if r.Start < 0 || r.End > len(runes) {
			t.Fatalf("range %+v escapes the snippet (%d runes)", r, len(runes))
		}
	}
}

func TestSnippetRichValueDerivedFromPlainText(t *testing.T) {
	/* U1's rich-value rule rides the same content the index sees: the
	 * snippet is drawn from the PLAIN text, never the markup. */
	rich := "<!--clavis-rich--><div>the <b>cinnamon</b> sticks rest</div>"
	v := contentVault(func(v *store.VaultData) {
		snippetItem(v, "rich", "Rich note", rich, false, store.VisibilityFull)
	})
	ms := ContentMatches(v, "cinnamon")
	if got := matchIDs(ms); len(got) != 1 || got[0] != "rich" {
		t.Fatalf("ids = %v, want [rich] (the rich value indexes its plain text)", got)
	}
	s := snippetOf(t, ms, "rich")
	if s == nil {
		t.Fatalf("expected a snippet")
	}
	if strings.Contains(s.Text, "<") || strings.Contains(s.Text, "clavis-rich") {
		t.Fatalf("the snippet must be plain text, never markup: %q", s.Text)
	}
	if !strings.Contains(s.Text, "cinnamon") {
		t.Fatalf("the match must be inside: %q", s.Text)
	}
}

func TestSnippetCustomFieldValueEligibleToo(t *testing.T) {
	/* itemContent joins the value AND the custom-field values — the
	 * snippet window may anchor in either; the envelope rule (non-secret
	 * + displayable) is the ITEM's, applied once for both surfaces. */
	v := contentVault(func(v *store.VaultData) {
		v.Items = append(v.Items, store.Item{
			ID: "cf", Name: "Postal", Key: "", Value: "4656757", Note: "",
			CategoryID: nil, Tags: []string{}, IsSecret: false,
			Fields:     []store.CustomField{{Name: "City", Value: "FAKE-Tehran district seven"}},
			Visibility: store.VisibilityFull,
			Pinned:     false, UseCount: 0, LastUsedAt: nil,
			CreatedAt: "2026-01-01T00:00:00.000Z", UpdatedAt: "2026-01-01T00:00:00.000Z",
			DeletedAt: nil,
		})
	})
	s := snippetOf(t, ContentMatches(v, "tehran"), "cf")
	if s == nil {
		t.Fatalf("a field-value match on an eligible item must snippet")
	}
	if !strings.Contains(strings.ToLower(s.Text), "tehran") {
		t.Fatalf("the field-value match must be inside: %q", s.Text)
	}
}
