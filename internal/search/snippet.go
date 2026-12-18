/**
 * CLAVIS — the content-snippet derivation (UX Round 2 S3, U18/U19, spec
 * §3.15): the bounded, server-derived match window that accompanies a
 * content id for NON-SECRET, displayable items.
 *
 * THE ENVELOPE (the §134 rule, extended by S3 and pinned in
 * snippet_test.go):
 *
 *   - the snippet exists ONLY for an item that is NOT secret AND whose
 *     visibility is partial or full (SPEC §5.2: a masked non-secret shows
 *     nothing of its value anywhere — search must not contradict the
 *     item's own display setting). Secret items, masked items and group
 *     documents keep the id with NO snippet — today's neutral label.
 *   - the window is HARD-BOUNDED: radius 32 runes of context on each
 *     side of the first match, plus the matched word, plus at most two
 *     ellipses. Unlike the note snippet (search-match.ts), there is NO
 *     word-boundary walking: a space-less 400-rune token must never walk
 *     the whole value into the snippet — the bound is by construction.
 *   - the derivation input is the SAME plain text the matcher sees
 *     (itemContent: DocumentPlainText(value) + custom-field values), so
 *     a rich value snippets its words, never its markup.
 *
 * The ranges are RUNE indices into the snippet text (fa rides runes),
 * they point at the matched word's own runes (case-insensitive), and
 * they are clamped to the window — an occurrence outside it is dropped,
 * never widens it.
 */
package search

import (
	"sort"
	"strings"
	"unicode"

	"clavis/internal/store"
)

// ContentMatch is one content hit: the id (always — ids never change
// with snippet eligibility) plus the bounded snippet when the item
// qualifies for one (nil for secrets, masked items and groups).
type ContentMatch struct {
	ID      string
	Snippet *ContentSnippet
}

// ContentSnippet is the already-safe match context: the window text
// (with at most a leading and a trailing ellipsis) and the highlight
// ranges, rune indices into Text.
type ContentSnippet struct {
	Text   string         `json:"text"`
	Ranges []SnippetRange `json:"ranges"`
}

// SnippetRange is one contiguous highlight, rune indices [Start, End).
type SnippetRange struct {
	Start int `json:"start"`
	End   int `json:"end"`
}

// snippetRadius is the context budget on each side of the first match
// (runes): 32 + 32 ≈ the spec's "~64 runes" of window.
const snippetRadius = 32

// itemSnippetEligible answers whether the item may carry a content
// snippet: NOT secret, and its visibility is one of the two displayable
// levels (partial = the last-4 hint, full = the value in the open — the
// owner's own "this value is displayable" declaration, DECISIONS §59).
// The flags are read once for the value AND the custom-field values —
// field values are secret-class in the state envelope, so they ride the
// item's own declaration, never a weaker one.
func itemSnippetEligible(it store.Item) bool {
	if it.IsSecret {
		return false
	}
	return it.Visibility == store.VisibilityPartial || it.Visibility == store.VisibilityFull
}

// buildSnippet derives the bounded window around the first match of any
// query word in content (already the plain text the matcher scored).
// Words arrive lowercased from ParseQuery. A nil return means "no
// snippet" (defensive: a matched word whose text cannot be located
// yields nothing rather than a wrong window).
func buildSnippet(content string, words []string) *ContentSnippet {
	if content == "" || len(words) == 0 {
		return nil
	}
	runes := []rune(content)

	/* The anchor: the earliest first-occurrence among the words. For a
	 * separator-bearing word ("prod-db-7" — matched by the segment walk)
	 * the needle is its FIRST segment: bounded, honest, and the walk's
	 * own first footprint. */
	anchorStart, anchorEnd := -1, 0
	for _, w := range words {
		needle := firstSegment(w)
		if s, e, ok := indexFoldFirst(runes, needle); ok {
			if anchorStart == -1 || s < anchorStart {
				anchorStart, anchorEnd = s, e
			}
		}
	}
	if anchorStart == -1 {
		return nil
	}

	/* The hard-bounded window: NO word-boundary walking (the note
	 * snippet's space-walk would swallow a space-less token whole). */
	start := anchorStart - snippetRadius
	if start < 0 {
		start = 0
	}
	end := anchorEnd + snippetRadius
	if end > len(runes) {
		end = len(runes)
	}

	/* Ranges: every occurrence of every word's needle INSIDE the window,
	 * clamped to it — occurrences outside are dropped, never widen it.
	 * (indexFoldAll answers window-local indices; the leading ellipsis
	 * shifts them all by one rune.) */
	var ranges []SnippetRange
	for _, w := range words {
		ranges = append(ranges, indexFoldAll(runes, firstSegment(w), start, end)...)
	}
	ranges = mergeRanges(ranges)

	leading := start > 0
	trailing := end < len(runes)
	pad := 0
	if leading {
		pad = 1 // the leading ellipsis's rune
	}
	if pad > 0 {
		for i := range ranges {
			ranges[i].Start += pad
			ranges[i].End += pad
		}
	}
	text := ""
	if leading {
		text += "…"
	}
	text += string(runes[start:end])
	if trailing {
		text += "…"
	}
	if len(ranges) == 0 {
		/* The anchor's own needle is inside by construction; this is
		 * purely defensive — never ship a highlight-less match window. */
		return nil
	}
	return &ContentSnippet{Text: text, Ranges: ranges}
}

// firstSegment is the needle a word highlights as: the word itself when
// it carries no separators, else its first segment (the segment walk's
// own first footprint — the later segments may sit arbitrarily far away
// and must never stretch the window).
func firstSegment(word string) string {
	if i := strings.IndexFunc(word, isContentSep); i > 0 {
		return word[:i]
	}
	return word
}

// indexFoldFirst finds the first case-insensitive occurrence of needle
// in runes, returning rune indices. The needle arrives lowercased from
// ParseQuery; each content rune is compared through unicode.ToLower —
// rune-safe, so Persian text (caseless) rides it exactly.
func indexFoldFirst(runes []rune, needle string) (int, int, bool) {
	n := []rune(needle)
	if len(n) == 0 {
		return 0, 0, false
	}
	for i := 0; i+len(n) <= len(runes); i++ {
		match := true
		for j, nr := range n {
			if unicode.ToLower(runes[i+j]) != nr {
				match = false
				break
			}
		}
		if match {
			return i, i + len(n), true
		}
	}
	return 0, 0, false
}

// indexFoldAll collects every case-insensitive occurrence of needle
// inside the rune window [start, end), shifted to window-local indices.
func indexFoldAll(runes []rune, needle string, start, end int) []SnippetRange {
	n := []rune(needle)
	if len(n) == 0 || start >= end {
		return nil
	}
	var out []SnippetRange
	for i := start; i+len(n) <= end; i++ {
		match := true
		for j, nr := range n {
			if unicode.ToLower(runes[i+j]) != nr {
				match = false
				break
			}
		}
		if match {
			out = append(out, SnippetRange{Start: i - start, End: i - start + len(n)})
			i += len(n) - 1 // skip past the occurrence
		}
	}
	return out
}

// mergeRanges sorts and merges overlapping/adjacent highlights so two
// words lighting the same runes paint one mark, and the payload stays
// minimal.
func mergeRanges(rs []SnippetRange) []SnippetRange {
	if len(rs) == 0 {
		return nil
	}
	sort.Slice(rs, func(i, j int) bool {
		if rs[i].Start != rs[j].Start {
			return rs[i].Start < rs[j].Start
		}
		return rs[i].End < rs[j].End
	})
	merged := []SnippetRange{rs[0]}
	for _, r := range rs[1:] {
		last := &merged[len(merged)-1]
		if r.Start <= last.End {
			if r.End > last.End {
				last.End = r.End
			}
			continue
		}
		merged = append(merged, r)
	}
	return merged
}
