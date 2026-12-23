/**
 * CLAVIS — search & ranking (SPEC §5.1), Go mirror of the frontend
 * algorithm. THE documented algorithm:
 *
 * 1. The query is split on whitespace into tokens. A token starting with
 *    "#" restricts to entries whose tags match (case-insensitive); a token
 *    starting with "@" restricts to a category name; any other token is a
 *    plain word. ALL tokens must match (AND).
 * 2. A plain word matches when it is a case-insensitive PREFIX of, or a
 *    fuzzy SUBSEQUENCE of, any of: name, key, note, category name, tag.
 *    ("ghtk" finds "GitHub token.") S2 (2026-12-17, the semantics
 *    repair) adds two guards to that rule, identically to the TS mirror:
 *      a. SHORT-WORD GUARD — a word of 1–2 runes matches only as a name
 *         PREFIX (or an exact name); the subsequence tier stays open to
 *         words of 3+ runes (a single letter used to match everything).
 *      b. COVERAGE FLOOR — a subsequence match must cover at least a
 *         quarter of the field's runes (runes(field) ≤ 4 × runes(word)).
 * 3. Secret values are NEVER matched — they are not part of the index.
 * 4. Ranking: exact name match first, then name prefix, then anything
 *    else; within the same tier: pinned, then useCount, then lastUsedAt.
 * 5. Empty query: pinned first, then most-used. The popup shows 8 rows.
 *
 * The CONTENT scope's own guards (ContentMatches below) carry the same
 * S2 repair: a content word matches only as a TOKEN PREFIX inside the
 * content — never an unbounded cross-token subsequence.
 */
package search

import (
	"sort"
	"strings"
	"time"

	"clavis/internal/store"
)

// Entry is the indexed view of an item or group (no values!).
type Entry struct {
	Kind         store.EntryKind
	ID           string
	Name         string
	Key          string // "" for groups
	Note         string // "" for groups
	CategoryName string // "" when no category
	Tags         []string
	// FieldNames are the item's custom-field NAMES (v1.17.0 §59) —
	// matched like note. Field VALUES are never part of the index
	// (the values-never-matched rule extends to them).
	FieldNames []string
	Pinned     bool
	UseCount   int
	LastUsedAt int64 // epoch ms; 0 when never used
}

// BuildEntries indexes a vault (skips soft-deleted, skips values).
func BuildEntries(data store.VaultData) []Entry {
	catNames := map[string]string{}
	for _, c := range data.Categories {
		catNames[c.ID] = c.Name
	}
	entries := []Entry{}
	for _, it := range data.Items {
		if it.DeletedAt != nil {
			continue
		}
		categoryName := ""
		if it.CategoryID != nil {
			categoryName = catNames[*it.CategoryID]
		}
		var fieldNames []string
		for _, f := range it.Fields {
			fieldNames = append(fieldNames, f.Name)
		}
		entries = append(entries, Entry{
			Kind: store.KindItem, ID: it.ID, Name: it.Name, Key: it.Key,
			// v1.30.1 (§130): a formatted note stores the rich-doc
			// sentinel + HTML; the index matches its PLAIN text — the
			// same rule the frontend's buildSearchEntries applies.
			Note: store.DocumentPlainText(it.Note), CategoryName: categoryName, Tags: it.Tags,
			FieldNames: fieldNames, Pinned: it.Pinned, UseCount: it.UseCount, LastUsedAt: epochMillis(it.LastUsedAt),
		})
	}
	for _, g := range data.Groups {
		if g.DeletedAt != nil {
			continue
		}
		categoryName := ""
		if g.CategoryID != nil {
			categoryName = catNames[*g.CategoryID]
		}
		entries = append(entries, Entry{
			Kind: store.KindGroup, ID: g.ID, Name: g.Name, Key: "", Note: "",
			CategoryName: categoryName, Tags: g.Tags,
			Pinned: g.Pinned, UseCount: g.UseCount, LastUsedAt: epochMillis(g.LastUsedAt),
		})
	}
	return entries
}

func epochMillis(s *string) int64 {
	if s == nil || *s == "" {
		return 0
	}
	if t, err := time.Parse(time.RFC3339Nano, *s); err == nil {
		return t.UnixMilli()
	}
	return 0
}

type ParsedQuery struct {
	Words []string
	Tags  []string
	Cats  []string
}

// ParseQuery splits the query into words, #tags and @categories.
func ParseQuery(query string) ParsedQuery {
	var q ParsedQuery
	for _, token := range strings.Fields(query) {
		if token == "" {
			continue
		}
		if strings.HasPrefix(token, "#") && len(token) > 1 {
			q.Tags = append(q.Tags, strings.ToLower(token[1:]))
		} else if strings.HasPrefix(token, "@") && len(token) > 1 {
			q.Cats = append(q.Cats, strings.ToLower(token[1:]))
		} else {
			q.Words = append(q.Words, strings.ToLower(token))
		}
	}
	return q
}

// IsSubsequence reports whether word is a subsequence of field (runes).
func IsSubsequence(word, field string) bool {
	wr := []rune(word)
	i := 0
	for _, ch := range field {
		if i < len(wr) && ch == wr[i] {
			i++
		}
	}
	return i == len(wr)
}

// The S2 (2026-12-17) subsequence guards — the constants the TS mirror
// (lib/clavis/search.ts) shares by documentation. Both are rune-based.
const (
	shortWordMax   = 2 // words of 1–2 runes: name prefix/exact only, no subsequence
	subseqCoverDiv = 4 // a subsequence must cover ≥ 1/4 of the field's runes
)

// subsequenceAllowed is S2's gate on the fuzzy tier: a subsequence must
// cover at least a quarter of the field (field ≤ 4 × word), so a 4-rune
// subsequence of a 400-rune document is not a match anyone asked for while
// "ghtk" still covers a third of "GitHub token". The 1–2 rune guard lives
// in wordTier (a short word matches only as a name prefix/exact).
func subsequenceAllowed(word, field string) bool {
	if len([]rune(word)) <= shortWordMax {
		return false
	}
	return len([]rune(field)) <= len([]rune(word))*subseqCoverDiv
}

/*
ContentMatches — v1.26.0 (§71 W2, the §59 amendment, SEARCH-ONLY): the
full-content scope's Go half. The values live in the store's decrypted
vault IN GO and never cross to the webview (§5.2/§59) — this function
reads the content in-process and returns the match ids. The frontend's
rows reveal names from the redacted snapshot; the ids say WHICH entries
matched.

UX Round 2 S3 (2026-12-19, U18/U19, spec §3.15) extended the answer for
NON-SECRET, displayable items: alongside the id, buildSnippet derives a
BOUNDED, server-derived snippet (~64 runes of context around the first
match, the match highlighted by rune ranges) from the same plain text
the matcher scored.

UX Round 3 S4 (2026-12-19, U33, spec §3.12) WIDENS the eligibility
DELIBERATELY (the owner's "I want exactly this" — the Obsidian search):
EVERY content hit carries a snippet now — secret values, masked items
and GROUP DOCUMENT BODIES included. The safety shape that survives,
pinned in snippet_s4_test.go: the window stays hard-bounded (±32 runes,
first match, no word-walking — buildSnippet's construction is
UNCHANGED), the STATE SNAPSHOT stays redacted (only this per-query
answer widens), searchRedact still kills the whole content pass (the
service-side gate), and the ids NEVER change with snippet eligibility
(ranking untouched — the id list and its order are byte-identical to
the S3 answer; the INDEX still scores the RAW document text, only the
SNIPPET derives from the plain text).

S2 (2026-12-17, the semantics repair) TIGHTENS the content rule: a word
matches the content only as a TOKEN MATCH — a case-insensitive prefix of
a whole token, or the word itself appearing as a whole token inside a
larger token (e.g. "graf" inside "FAKE-grafana-token"). The unbounded
cross-token subsequence ("g"…"r"…"a"…"f" scattered across a 400-char
document) is CLOSED: four scattered letters used to surface unrelated
documents as tier-1 hits. AND semantics, the #tag/@category frontend-side
filters, and the visibility rule are unchanged.

The rules mirror the mobile's §126 W2 engine:
  - one item's content = its value + its custom-field VALUES, joined by
    newlines (itemContent below — the mobile's itemContent shape);
  - one group's content = its document text (document mode only);
  - a word matches the content as a token prefix/whole-token-includes
    (the S2 rule above);
  - ALL plain words of the query must match the content (AND);
  - #tag / @category tokens are frontend-side filters (metadata) and are
    ignored here — the caller applies them to the pool the ids merge into;
  - an item's visibility NEVER gates this index (a masked item is still
    findable by its value while the scope allows content — the hit reveals
    the row's name; the snippet is the only thing visibility gates).

Ranking stays the frontend's merge: a content hit ranks like a note hit
(tier 1); names keep their tiers 3/2. Empty/absent content never matches;
an empty (or filter-only) query returns no ids.
*/
func ContentMatches(data store.VaultData, query string) []ContentMatch {
	q := ParseQuery(query)
	if len(q.Words) == 0 {
		return []ContentMatch{}
	}
	matches := []ContentMatch{}
	for _, it := range data.Items {
		if it.DeletedAt != nil {
			continue
		}
		content := itemContent(it)
		if content == "" {
			continue
		}
		lower := strings.ToLower(content)
		if wordsMatchContent(lower, q.Words) {
			/* S4: every item hit carries the snippet (secret and masked
			 * included — the widened eligibility; the bound and the
			 * derivation live in buildSnippet, unchanged). */
			matches = append(matches, ContentMatch{
				ID:      it.ID,
				Snippet: buildSnippet(content, q.Words),
			})
		}
	}
	for _, g := range data.Groups {
		if g.DeletedAt != nil || g.Document == "" {
			continue
		}
		/* The INDEX stays on the RAW document — byte-identical to the S3
		 * answer (a markup word like "div" matched a rich document before
		 * S4 and still does; the ranking never changes). The SNIPPET
		 * derives from the PLAIN text — the same words the reader sees,
		 * never the markup (a markup-only word therefore carries the id
		 * with NO snippet: buildSnippet finds no anchor in the plain
		 * text, the defensive nil). */
		lower := strings.ToLower(g.Document)
		if wordsMatchContent(lower, q.Words) {
			matches = append(matches, ContentMatch{
				ID:      g.ID,
				Snippet: buildSnippet(store.DocumentPlainText(g.Document), q.Words),
			})
		}
	}
	return matches
}

// itemContent joins the item's value + custom-field values with newlines
// (the mobile's §126 W2 itemContent shape) so one query word can match
// across either surface. U1 (UX Round 2, S1): a rich value indexes its
// PLAIN text — the words, never the markup (the note's own §130 rule,
// now the value's too).
func itemContent(it store.Item) string {
	parts := []string{}
	if it.Value != "" {
		parts = append(parts, store.DocumentPlainText(it.Value))
	}
	for _, f := range it.Fields {
		if f.Value != "" {
			parts = append(parts, f.Value)
		}
	}
	return strings.Join(parts, "\n")
}

// wordsMatchContent (S2): every word must match the lowercased content as
// a TOKEN match — a token prefix, or a whole word inside a larger token.
// The separators are the boundaries content actually carries: whitespace
// and the common field punctuation (dot/slash/dash/colon/underscore in
// URLs and KEY=value lines). A 1–2 rune word matches content the same
// way — as a token prefix — which is the deliberate asymmetry vs the
// metadata tier: content tokens are long ("FAKE-ghp-…"), so a 2-rune
// prefix is still a meaningful filter there.
func wordsMatchContent(lowerContent string, words []string) bool {
	for _, w := range words {
		if !tokenMatch(w, lowerContent) {
			return false
		}
	}
	return true
}

// tokenMatch reports whether word matches content under the S2 rule: the
// content is split on separators; the word is a PREFIX of some token, the
// word EQUALS some token, the word appears as a whole run inside a larger
// token ("graf" inside "fake-grafana-token"), or — a word carrying its
// own separators ("prod-db-7") — its segments appear in order over the
// token list (each segment a token prefix/equal/inner-run). What never
// matches: a cross-token scatter ("proddb" over [prod db …], "g"…"r"…"a"…
// "f" across a 400-char document) — the old unbounded subsequence rule.
func tokenMatch(word, lowerContent string) bool {
	toks := strings.FieldsFunc(lowerContent, isContentSep)
	if len(toks) == 0 {
		return false
	}
	for _, tok := range toks {
		if strings.HasPrefix(tok, word) { // prefix (covers equal)
			return true
		}
		if idx := strings.Index(tok, word); idx > 0 && idx+len(word) < len(tok) {
			return true // whole word inside a larger token
		}
	}
	// A word with separators: its segments must appear, in order, across
	// the token list (each segment a token prefix/equal/inner-run).
	segs := strings.FieldsFunc(word, isContentSep)
	if len(segs) > 1 {
		segIdx := 0
		for _, tok := range toks {
			seg := segs[segIdx]
			if strings.HasPrefix(tok, seg) || strings.Contains(tok, seg) {
				segIdx++
				if segIdx == len(segs) {
					return true
				}
			}
		}
		return false
	}
	// Single-segment word: NO further fallback. The token rule is
	// deliberately strict (the S2 mandate): a token prefix, a whole run
	// inside a larger token, or nothing. The old cross-token scatter
	// ("g"…"r"…"a"…"f" across a 400-rune document) matched unrelated
	// documents as tier-1 hits and is closed.
	return false
}

// isContentSep: the characters that open a new token inside content.
func isContentSep(r rune) bool {
	switch r {
	case ' ', '\t', '\n', '\r', ',', ';', '=', '.', '/', '-', '_', ':', '@', '#', '(', ')', '[', ']', '{', '}', '"', '\'', '!', '?', '&', '+', '~', '|', '<', '>', '*', '%':
		return true
	}
	return false
}

// wordTier: 0 = no match, 1 = fuzzy/other field, 2 = name prefix, 3 = exact.
func wordTier(word string, e Entry) int {
	name := strings.ToLower(e.Name)
	if name == word {
		return 3
	}
	if strings.HasPrefix(name, word) {
		return 2
	}
	// S2 (2026-12-17) short-word guard: a 1–2 rune word matches ONLY as a
	// name prefix or exact name — every other field is closed to it (a
	// single letter used to subsequence-match nearly every row).
	if len([]rune(word)) <= shortWordMax {
		return 0
	}
	fields := []string{
		name,
		strings.ToLower(e.Key),
		strings.ToLower(e.Note),
		strings.ToLower(e.CategoryName),
	}
	for _, t := range e.Tags {
		fields = append(fields, strings.ToLower(t))
	}
	// v1.17.0 §59: custom-field NAMES match like note; values never do.
	for _, fn := range e.FieldNames {
		fields = append(fields, strings.ToLower(fn))
	}
	for _, f := range fields {
		if strings.HasPrefix(f, word) {
			return 1
		}
		// S2: the fuzzy tier runs only through the coverage guard.
		if subsequenceAllowed(word, f) && IsSubsequence(word, f) {
			return 1
		}
	}
	return 0
}

func compareEntries(a, b Entry) int {
	if b.Pinned != a.Pinned {
		if b.Pinned {
			return 1
		}
		return -1
	}
	if b.UseCount != a.UseCount {
		if b.UseCount > a.UseCount {
			return 1
		}
		return -1
	}
	if b.LastUsedAt != a.LastUsedAt {
		if b.LastUsedAt > a.LastUsedAt {
			return 1
		}
		return -1
	}
	return strings.Compare(a.Name, b.Name)
}

type tiered struct {
	tier int
	e    Entry
}

// Search filters and ranks entries for the query.
func Search(query string, entries []Entry) []Entry {
	q := ParseQuery(query)

	filtered := entries
	if len(q.Tags) > 0 {
		out := filtered[:0:0]
		for _, e := range filtered {
			match := true
			for _, t := range q.Tags {
				found := false
				for _, et := range e.Tags {
					if strings.Contains(strings.ToLower(et), t) {
						found = true
						break
					}
				}
				if !found {
					match = false
					break
				}
			}
			if match {
				out = append(out, e)
			}
		}
		filtered = out
	}
	if len(q.Cats) > 0 {
		out := filtered[:0:0]
		for _, e := range filtered {
			c := strings.ToLower(e.CategoryName)
			match := true
			for _, cat := range q.Cats {
				if !strings.Contains(c, cat) {
					match = false
					break
				}
			}
			if match {
				out = append(out, e)
			}
		}
		filtered = out
	}

	if len(q.Words) == 0 {
		// Empty (or filter-only) query: pinned first, then most-used.
		out := append([]Entry{}, filtered...)
		sort.SliceStable(out, func(i, j int) bool { return compareEntries(out[i], out[j]) < 0 })
		return out
	}

	ranked := []tiered{}
	for _, e := range filtered {
		tier := 1 << 30
		ok := true
		for _, w := range q.Words {
			t := wordTier(w, e)
			if t == 0 {
				ok = false
				break
			}
			if t < tier {
				tier = t
			}
		}
		if ok {
			ranked = append(ranked, tiered{tier: tier, e: e})
		}
	}
	sort.SliceStable(ranked, func(i, j int) bool {
		if ranked[i].tier != ranked[j].tier {
			return ranked[i].tier > ranked[j].tier
		}
		return compareEntries(ranked[i].e, ranked[j].e) < 0
	})
	out := make([]Entry, len(ranked))
	for i, t := range ranked {
		out[i] = t.e
	}
	return out
}
