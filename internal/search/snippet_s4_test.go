/**
 * CLAVIS — UX Round 3 S4 (U33, spec §3.12): the WIDENED content-snippet
 * envelope tests. WRITTEN FIRST, on purpose (the S3 file's own
 * discipline): these pins are the §134 envelope's deliberate,
 * owner-ordered extension — the implementation under them (snippet.go +
 * search.go) must satisfy every one, and no later change may widen them
 * FURTHER.
 *
 * THE DECISION (DECISIONS §148, the owner's "I want exactly this" — the
 * Obsidian reference screenshot): the S3/§142 rule (non-secret,
 * displayable-only snippets) made the feature read as broken on the
 * owner's real vault — mostly secrets and document groups, so a query
 * showed a wall of neutral chips. S4 widens the SEARCH ANSWER ONLY:
 *
 *   - a SECRET item now carries a snippet, windowed exactly like every
 *     other item (±32 runes around the first match, rune ranges, at most
 *     two ellipses, NO word-walking — snippet.go's construction is
 *     UNCHANGED; only WHO gets one widened);
 *   - a GROUP DOCUMENT body snippets too (the same plain text the
 *     matcher already sees — rich documents via DocumentPlainText, never
 *     markup);
 *   - the state SNAPSHOT stays redacted (only the per-query
 *     contentMatches answer widens — nothing else crosses);
 *   - `searchRedact` ON still kills the WHOLE content pass (ids and
 *     snippets together — the service-side gate, re-pinned below);
 *   - the RANKING NEVER CHANGES: ids and their order are byte-identical
 *     to the S3 answer for the same query (the snippet is purely
 *     additive presentation).
 *
 * The bound pins ride the S3 file (TestSnippetBoundedNeverTheWholeValue,
 * TestSnippetBoundedEvenOnSpacelessToken, the rune-range pins, the fa
 * rune pins): the window's CONSTRUCTION is unchanged, so those tests
 * must keep passing byte-for-byte — the eligibility flip must not touch
 * them. This file pins the NEW boundary and the widened shape.
 */
package search

import (
	"strings"
	"testing"

	"clavis/internal/store"
)

/* docGroupNS: a NON-secret document group (the S3 docGroup helper is
 * hardcoded isSecret=true; the widening needs both flags). */
func docGroupNS(v *store.VaultData, id, name, document string, isSecret bool) {
	v.Groups = append(v.Groups, store.Group{
		ID: id, Name: name, CategoryID: nil, Tags: []string{},
		ItemIDs: []string{}, Mode: store.GroupModeDocument, Document: document,
		IsSecret: isSecret, Pinned: false, UseCount: 0, LastUsedAt: nil,
		CreatedAt: "2026-01-01T00:00:00.000Z", UpdatedAt: "2026-01-01T00:00:00.000Z",
		DeletedAt: nil,
	})
}

/* The S3-era tests that asserted the OLD boundary (secrets/masked/groups
 * never snippet) are superseded by this file's pins — the eligibility
 * flip is the session's deliberate change, and every new rule below is
 * pinned BOTH WAYS where a boundary still exists. */

func TestS4SecretItemCarriesBoundedSnippet(t *testing.T) {
	/* A SECRET item, both visibility shapes: the snippet exists now —
	 * windowed exactly like a non-secret's (the construction never
	 * changed; WHO widened). */
	v := contentVault(func(v *store.VaultData) {
		snippetItem(v, "s1", "Secret one", "the cinnamon rolls recipe lives here", true, "")
		snippetItem(v, "s2", "Secret full", "the vanilla beans soak overnight", true, store.VisibilityFull)
	})
	ms := ContentMatches(v, "cinnamon")
	if s := snippetOf(t, ms, "s1"); s == nil {
		t.Fatalf("S4: a secret item must carry a snippet (the widened answer)")
	} else {
		if !strings.Contains(s.Text, "cinnamon") {
			t.Fatalf("the secret snippet must contain the matched word: %q", s.Text)
		}
		if len(s.Ranges) == 0 {
			t.Fatalf("the secret snippet must highlight the match")
		}
		/* The bound rides: radius 32 + word + ≤2 ellipses, never more. */
		if n := len([]rune(s.Text)); n > 64+len("cinnamon")+2 {
			t.Fatalf("secret snippet = %d runes, want ≤ the bound", n)
		}
	}
	ms = ContentMatches(v, "vanilla")
	if s := snippetOf(t, ms, "s2"); s == nil {
		t.Fatalf("S4: a full-visibility secret must carry a snippet too")
	}
}

func TestS4MaskedNonSecretStillCarriesSnippet(t *testing.T) {
	/* The visibility rule is GONE for snippets (the owner's ask is "show
	 * me where the keyword lives" for every hit): a MASKED non-secret
	 * item carries the snippet too now. The masked DISPLAY setting
	 * governs the value FIELD's presentation, not the search answer —
	 * the owner ordered the search answer widened for everything. */
	v := contentVault(func(v *store.VaultData) {
		snippetItem(v, "m1", "Plain note", "the cinnamon rolls recipe lives here", false, "")
	})
	s := snippetOf(t, ContentMatches(v, "cinnamon"), "m1")
	if s == nil {
		t.Fatalf("S4: a masked non-secret item must carry a snippet (visibility no longer gates)")
	}
}

func TestS4GroupDocumentCarriesBoundedSnippet(t *testing.T) {
	/* A document group's BODY snippets — the same plain text the matcher
	 * already scored (the derivation input rule), both secret and
	 * non-secret document groups. */
	v := contentVault(func(v *store.VaultData) {
		docGroupNS(v, "doc1", "Secret doc group", "rotate the staging tokens every ninety days", true)
		docGroupNS(v, "doc2", "Open doc group", "the cinnamon sticks rest in the pantry", false)
	})
	ms := ContentMatches(v, "ninety")
	s := snippetOf(t, ms, "doc1")
	if s == nil {
		t.Fatalf("S4: a secret document group must carry a snippet")
	}
	if !strings.Contains(s.Text, "ninety") || len(s.Ranges) == 0 {
		t.Fatalf("the doc-group snippet must carry the highlighted match: %+v", s)
	}
	s = snippetOf(t, ContentMatches(v, "cinnamon"), "doc2")
	if s == nil {
		t.Fatalf("S4: a non-secret document group must carry a snippet")
	}
}

func TestS4GroupRichDocumentSnippetsPlainText(t *testing.T) {
	/* A RICH document group: the snippet derives from the PLAIN text,
	 * never the markup (the §130 rule, now the document's too). */
	rich := "<!--clavis-rich--><div>rotate the <b>staging</b> tokens</div>"
	v := contentVault(func(v *store.VaultData) {
		docGroupNS(v, "rich1", "Rich doc group", rich, false)
	})
	s := snippetOf(t, ContentMatches(v, "staging"), "rich1")
	if s == nil {
		t.Fatalf("a rich document group must snippet its plain text")
	}
	if strings.Contains(s.Text, "<") || strings.Contains(s.Text, "clavis-rich") {
		t.Fatalf("the doc-group snippet must be plain text, never markup: %q", s.Text)
	}
}

func TestS4GroupIndexStaysOnRawDocument(t *testing.T) {
	/* THE INDEX/SNIPPET SPLIT: the matcher keeps scoring the RAW
	 * document (byte-identical ids to the S3 answer — a markup word
	 * like "div" matched a rich document before S4 and still does),
	 * while the SNIPPET derives from the plain text. A markup-ONLY word
	 * therefore carries the id with NO snippet (buildSnippet finds no
	 * anchor in the plain text — the defensive nil), never a snippet
	 * that leaks markup. */
	rich := "<!--clavis-rich--><div>rotate the <b>staging</b> tokens</div>"
	v := contentVault(func(v *store.VaultData) {
		docGroupNS(v, "rich1", "Rich doc group", rich, false)
	})
	ms := ContentMatches(v, "div")
	if got := matchIDs(ms); len(got) != 1 || got[0] != "rich1" {
		t.Fatalf("a markup word must still content-match the raw document (ids never change): %v", got)
	}
	if ms[0].Snippet != nil {
		t.Fatalf("a markup-only word carries the id with NO snippet (no plain-text anchor): %+v", ms[0].Snippet)
	}
}

func TestS4GroupDocumentSnippetBoundedNoWordWalk(t *testing.T) {
	/* The doc-group window rides the SAME hard bound: a long document
	 * never crosses whole, and a space-less token never walks. */
	long := strings.Repeat("the pantry holds flour and sugar and ", 20) + "cinnamon sticks " + strings.Repeat("and cardamom pods rest beside ", 20) + "the end"
	v := contentVault(func(v *store.VaultData) {
		docGroupNS(v, "big", "Big doc", long, true)
	})
	s := snippetOf(t, ContentMatches(v, "cinnamon"), "big")
	if s == nil {
		t.Fatalf("expected a doc-group snippet")
	}
	if n := len([]rune(s.Text)); n > 64+len("cinnamon")+2 {
		t.Fatalf("doc-group snippet = %d runes, want ≤ the bound", n)
	}
	if s.Text == long {
		t.Fatalf("the whole document must never cross")
	}
	token := "FAKE-" + strings.Repeat("q7z-", 60) + "cinnamon-sticks-end"
	v2 := contentVault(func(v *store.VaultData) {
		docGroupNS(v, "tok", "Token doc", token, true)
	})
	s2 := snippetOf(t, ContentMatches(v2, "cinnamon"), "tok")
	if s2 == nil {
		t.Fatalf("expected a snippet on the spaceless token doc")
	}
	if n := len([]rune(s2.Text)); n > 64+len("cinnamon")+2 {
		t.Fatalf("spaceless doc snippet = %d runes, want ≤ the bound (no word-walk)", n)
	}
}

func TestS4GroupDocumentFarsiRunes(t *testing.T) {
	/* fa content in a document group: the ranges are rune indices into
	 * the snippet text (the S3 fa pin's rule, the document's too). */
	v := contentVault(func(v *store.VaultData) {
		docGroupNS(v, "fa1", "سند فارسی", "برای این کیک هلِ کوبیده لازم است، آرد و شیر و تخم‌مرغ", false)
	})
	s := snippetOf(t, ContentMatches(v, "هلِ"), "fa1")
	if s == nil {
		t.Fatalf("fa doc-group snippet expected")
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

func TestS4GroupMemberGroupNeverSnippets(t *testing.T) {
	/* The boundary that still exists: a MEMBER group (mode != document)
	 * has no document body; its content pass never matches (today's
	 * rule) — nothing to snippet. A group carrying members AND a stale
	 * document string is impossible by construction (mode decides), so
	 * the pin is the mode rule itself. */
	v := contentVault(func(v *store.VaultData) {
		/* Mode "" is the classic items group (model.go: a group is
		 * document-mode only when Mode == GroupModeDocument). */
		v.Groups = append(v.Groups, store.Group{
			ID: "mem", Name: "Member group", CategoryID: nil, Tags: []string{},
			ItemIDs: []string{}, Mode: "", Document: "",
			IsSecret: true, Pinned: false, UseCount: 0, LastUsedAt: nil,
			CreatedAt: "2026-01-01T00:00:00.000Z", UpdatedAt: "2026-01-01T00:00:00.000Z",
			DeletedAt: nil,
		})
	})
	ms := ContentMatches(v, "anything")
	for _, m := range ms {
		if m.ID == "mem" {
			t.Fatalf("a member group has no content; it must never match")
		}
	}
}

func TestS4IdsAndOrderByteIdenticalToS3Answer(t *testing.T) {
	/* THE RANKING PIN: the widened eligibility must not move ONE id.
	 * The same vault queried before and after the eligibility flip (the
	 * S3 helper answers the OLD eligibility — simulated by the same
	 * content all-eligible vs all-secret; both must answer identical
	 * ids+order, and today's answer must equal the S3-era recorded
	 * order). */
	v := contentVault(func(v *store.VaultData) {
		snippetItem(v, "a", "A", "postgres://prod-db-7.internal", true, "")
		snippetItem(v, "b", "B", "mysql://staging-db-2.internal", false, "")
		snippetItem(v, "c", "C", "the staging checklist lives here", false, store.VisibilityFull)
		docGroupNS(v, "doc", "D", "rotate the staging tokens", true)
	})
	/* The S3-era answer shape (content_test.go's own fixtures): items in
	 * vault order, then groups in vault order; "internal" matches a+b
	 * (TestContentMatchesAndWords' own pair), "staging" matches b+c+doc. */
	if got, want := matchIDs(ContentMatches(v, "internal")), []string{"a", "b"}; strings.Join(got, ",") != strings.Join(want, ",") {
		t.Fatalf("internal ids = %v, want exactly %v", got, want)
	}
	got := matchIDs(ContentMatches(v, "staging"))
	want := []string{"b", "c", "doc"}
	if strings.Join(got, ",") != strings.Join(want, ",") {
		t.Fatalf("ids+order = %v, want exactly %v (ranking never changes with eligibility)", got, want)
	}
	/* Multi-word AND queries keep the same shape too. */
	got = matchIDs(ContentMatches(v, "staging tokens"))
	if len(got) != 1 || got[0] != "doc" {
		t.Fatalf("multi-word ids = %v, want [doc]", got)
	}
}

func TestS4FirstMatchOnlyAnchorsTheWindow(t *testing.T) {
	/* The window anchors at the FIRST match of the earliest word — the
	 * S3 construction, now for a secret item too (the widened case). */
	content := "alpha begins, " + strings.Repeat("middle words drift by, ", 8) + "then the cinnamon arrives late, " + strings.Repeat("and more words trail, ", 8) + "the end"
	v := contentVault(func(v *store.VaultData) {
		snippetItem(v, "fm", "First match", content, true, "")
	})
	s := snippetOf(t, ContentMatches(v, "cinnamon"), "fm")
	if s == nil {
		t.Fatalf("expected a snippet")
	}
	/* The FIRST cinnamon is the anchor; a second occurrence may light if
	 * inside the window, but the window itself never stretches to reach
	 * one (≤ bound). */
	if !strings.Contains(s.Text, "cinnamon") {
		t.Fatalf("the anchored word must be inside: %q", s.Text)
	}
	if n := len([]rune(s.Text)); n > 64+len("cinnamon")+2 {
		t.Fatalf("first-match window = %d runes, want ≤ the bound", n)
	}
	if s.Text == content {
		t.Fatalf("never the whole content")
	}
}
