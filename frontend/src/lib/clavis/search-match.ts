/**
 * CLAVIS — S3 (2026-12-17) + UX Round 2 S3 (U18/U19): the Manager's and
 * the popup's safe search-match context.
 *
 * PURE derivation, frontend-only, built on the S2-repaired engine
 * (`lib/clavis/search.ts` — never edited here). For a query and one
 * SearchEntry it answers three presentation questions:
 *
 *   1. Which runes of the NAME light up (Obsidian-style highlighting)?
 *   2. Is there a SAFE snippet to show under the name (from note text or
 *      the meta line — folder / tags — only)? What kind of field matched?
 *   3. Or is the row content-only — and does GO's answer carry a snippet
 *      for it (the S3 split) or the neutral "Matched in secret value"
 *      label the spec mandates for everything that must stay text-free?
 *
 * THE RED LINE (MASTER-SPEC "Secret handling", DECISIONS §134's envelope,
 * S3-extended): the module's inputs are ONLY the state snapshot's
 * already-public fields (name / key / note's plain text / category name /
 * tags / custom-field NAMES) plus the ids-only contentIds set — and, new
 * in S3, the Go-derived contentSnippets map (bounded text + rune ranges
 * the SERVER derived for non-secret, displayable items only; the
 * frontend cannot snippet, it only renders what Go already made safe).
 * Secret values, custom-field VALUES and document bodies still never
 * cross the redaction envelope into the webview — a secret or masked
 * content hit carries NO snippet by construction (Go sends none), and
 * this module adds none: the neutral label, never text.
 *
 * The matching predicates REUSE the engine's own exported rule constants
 * (SHORT_WORD_MAX / SUBSEQ_COVER_DIVISOR) so the highlight's notion of
 * "which word matched where" stays honest to the S2 rules the rows were
 * ranked under — the same guards, the same tiers, mirrored arithmetic.
 */

import { SHORT_WORD_MAX, SUBSEQ_COVER_DIVISOR, parseQuery, type SearchEntry } from "./search";
import type { ContentSnippetPayload } from "./client";

/** One contiguous highlight range inside a string, in rune indices. */
export interface HlRange {
  start: number; // inclusive, rune index
  end: number; // exclusive, rune index
}

/** Where a word's best match landed — drives the row's context line. */
export type MatchFieldKind =
  | "name"
  | "key"
  | "note"
  | "category"
  | "tag"
  | "fieldName"
  | "content";

export type { SearchEntry };

/** The safe context for one entry under one query. */
export interface MatchInfo {
  /** Rune ranges of the NAME to highlight (Obsidian-style). Empty when the
   * name itself didn't match. */
  nameRanges: HlRange[];
  /** The safe context line: either a snippet drawn from note plain text
   * (with its own highlight ranges, rune indices INTO the snippet), or a
   * meta-only match with no snippet to show (the row's meta line already
   * carries folder/tags — those runes are not ours to highlight here),
   * or — S3's split — the Go-derived CONTENT snippet for a non-secret,
   * displayable content-only hit (bounded server text, rendered INSTEAD
   * of the neutral chip). */
  snippet: string | null;
  snippetRanges: HlRange[];
  /** The best field kind that matched the words (presentation picks the
   * label; "content" = the content pass found the row). `null` = no
   * metadata match at all (the entry reached the list through the
   * content-ids merge — the neutral label's case too, per the envelope). */
  fieldKind: MatchFieldKind | null;
  /** UX Round 2 S3 (U18/U19): true when `snippet`/`snippetRanges` are the
   * GO-derived content snippet — the row renders the highlighted snippet
   * INSTEAD of the match-type chip (the chip's label would add nothing:
   * the snippet itself is the story). A note-derived snippet keeps its
   * chip beside it (today's shape). */
  contentSnippet: boolean;
}

/** The engine's own guards, reused for the highlight's field tests —
 * a word matches a field the same way `wordTier` would accept it:
 * prefix (always), subsequence (3+ runes under the coverage floor).
 * Short words stay name-prefix-only, exactly as the engine ranks them. */
function fieldMatches(word: string, field: string): boolean {
  if (field === "") return false;
  const f = field.toLowerCase();
  if (f.startsWith(word)) return true;
  const wordRunes = [...word].length;
  if (wordRunes <= SHORT_WORD_MAX) return false;
  const fieldRunes = [...f].length;
  if (fieldRunes > wordRunes * SUBSEQ_COVER_DIVISOR) return false;
  return isSubsequence(word, f);
}

function isSubsequence(word: string, field: string): boolean {
  let i = 0;
  for (const ch of field) {
    if (i < word.length && ch === word[i]) i++;
  }
  return i === word.length;
}

/** Case-insensitive ranges of `word` inside `text` (as full-run or
 * prefix occurrences — the ranges the highlight paints). Indices are
 * RUNE indices; the caller slices by runes, never bytes (fa rides it). */
function wordRanges(word: string, text: string): HlRange[] {
  if (word === "" || text === "") return [];
  const ranges: HlRange[] = [];
  const hay = text.toLowerCase();
  const needle = word.toLowerCase();
  const needleRunes = [...needle].length;
  let from = 0;
  // indexOf over the lowercased string, then convert byte offsets to rune
  // offsets — both strings share the lowercasing, so offsets align.
  while (from <= hay.length) {
    const at = hay.indexOf(needle, from);
    if (at === -1) break;
    const runeStart = hayRunesTo(hay, at);
    ranges.push({ start: runeStart, end: runeStart + needleRunes });
    from = at + needle.length;
  }
  return ranges;
}

/** Byte offset → rune offset (in the lowercased haystack). */
function hayRunesTo(hay: string, byteAt: number): number {
  let runes = 0;
  let bytes = 0;
  for (const ch of hay) {
    if (bytes >= byteAt) return runes;
    bytes += ch.length;
    runes++;
  }
  return runes;
}

/** The snippet window: ~64 runes centered on the first match, clamped to
 * word boundaries (a note plain text is prose — the ellipses say there is
 * more). Rune-based so fa notes ride it. */
const SNIPPET_RADIUS = 32;

function snippetAround(text: string, ranges: HlRange[]): { text: string; ranges: HlRange[] } | null {
  if (ranges.length === 0 || text === "") return null;
  const runes = [...text];
  const first = ranges[0]!;
  let start = Math.max(0, first.start - SNIPPET_RADIUS);
  let end = Math.min(runes.length, first.end + SNIPPET_RADIUS);
  /* Trim to whole words at both edges so the window reads as prose. */
  while (start > 0 && runes[start] !== " ") start--;
  if (start > 0) start += 1; // step past the boundary space
  while (end < runes.length && runes[end] !== " ") end++;
  if (start >= end) return null;
  const leading = start > 0;
  const trailing = end < runes.length;
  const slice = runes.slice(start, end);
  const shifted = ranges
    .filter((r) => r.end > start && r.start < end)
    .map((r) => ({ start: Math.max(0, r.start - start), end: Math.min(end - start, r.end - start) }))
    .filter((r) => r.end > r.start);
  const pad = leading ? 1 : 0;
  const out = (leading ? "…" : "") + slice.join("") + (trailing ? "…" : "");
  return {
    text: out,
    ranges: shifted.map((r) => ({ start: r.start + pad, end: r.end + pad })),
  };
}

/** Best-match label priority: name > key > note > category > tag >
 * fieldName > content (matches the engine's tier spirit; the label is
 * presentation, the ranking itself stays the engine's). */
const FIELD_ORDER: Exclude<MatchFieldKind, "content">[] = [
  "name",
  "key",
  "note",
  "category",
  "tag",
  "fieldName",
];

/** The public derivation: the safe match context for `entry` under
 * `query`, given the live content-ids set (ids only) and — UX Round 2
 * S3 — the Go-derived snippet map (bounded server text for non-secret,
 * displayable items; absent entries = the neutral-label case). PURE — no
 * React, no state, no side effects. */
export function matchInfo(
  query: string,
  entry: SearchEntry,
  contentIds: ReadonlySet<string> | null,
  contentSnippets?: ReadonlyMap<string, ContentSnippetPayload> | null
): MatchInfo {
  const { words } = parseQuery(query);
  if (words.length === 0) {
    /* Empty/filter-only query — no highlighting (browse mode). */
    return { nameRanges: [], snippet: null, snippetRanges: [], fieldKind: null, contentSnippet: false };
  }

  /* The metadata fields the snapshot carries (all safe to show — they
   * already render somewhere in today's UI: name, key preview, note,
   * folder name, tags, custom-field NAMES). */
  const fields: Array<{ kind: Exclude<MatchFieldKind, "content">; value: string }> = [
    { kind: "name", value: entry.name },
    { kind: "key", value: entry.key },
    { kind: "note", value: entry.note },
    { kind: "category", value: entry.categoryName },
    ...entry.tags.map((tg) => ({ kind: "tag" as const, value: tg })),
    ...entry.fieldNames.map((fn) => ({ kind: "fieldName" as const, value: fn })),
  ];

  /* Which words matched which fields (the engine's own guard math). */
  const matched = new Map<Exclude<MatchFieldKind, "content">, string[]>();
  let anyWordMissed = false;
  for (const w of words) {
    const hit = fields.find((fl) => fieldMatches(w, fl.value));
    if (!hit) {
      anyWordMissed = true;
      continue;
    }
    const arr = matched.get(hit.kind) ?? [];
    arr.push(w);
    matched.set(hit.kind, arr);
  }

  const nameWords = matched.get("name") ?? [];
  const nameRanges = nameWords.flatMap((w) => wordRanges(w, entry.name));

  /* The safe snippet: note plain text only (the snapshot's own note is
   * already rendered by today's editor; the meta line carries folder and
   * tags — no snippet duplication of those). The Go-derived CONTENT
   * snippet for content-only hits joins below, after fieldKind is known. */
  const noteWords = matched.get("note") ?? [];
  let snippet: string | null = null;
  let snippetRanges: HlRange[] = [];
  let contentSnippet = false;
  if (noteWords.length > 0 && entry.note !== "") {
    const noteRanges = noteWords.flatMap((w) => wordRanges(w, entry.note));
    const built = snippetAround(entry.note, noteRanges);
    if (built) {
      snippet = built.text;
      snippetRanges = built.ranges;
    }
  }

  /* The label kind: the best-ranked field any word matched; when no
   * metadata field matched any word, the row reached the list through
   * the content-ids merge — "content" drives the split below. */
  let fieldKind: MatchFieldKind | null = null;
  for (const k of FIELD_ORDER) {
    if (matched.has(k)) {
      fieldKind = k;
      break;
    }
  }
  if (fieldKind === null && contentIds !== null && contentIds.has(entry.id)) {
    fieldKind = "content";
  }
  /* No metadata match and no content id: the entry is on the list for a
   * non-word reason (tag/folder filter on a filter-only query) — no label. */

  /* UX Round 2 S3 (U18/U19) — the content-only SPLIT: a content-only hit
   * whose id carries a GO-DERIVED snippet (non-secret, displayable — Go
   * decided, this module never second-guesses) renders the highlighted
   * snippet INSTEAD of the neutral chip; a secret or masked content hit
   * keeps the neutral label, no snippet, exactly as before. The payload
   * is validated defensively: ranges are clamped into the text and any
   * malformed entry is dropped — never widened, never invented. */
  if (
    fieldKind === "content" &&
    snippet === null &&
    contentSnippets != null &&
    contentSnippets.has(entry.id)
  ) {
    const payload = contentSnippets.get(entry.id)!;
    const runes = [...payload.text];
    const ranges = payload.ranges
      .filter((r) => r.start >= 0 && r.end > r.start && r.end <= runes.length)
      .map((r) => ({ start: r.start, end: r.end }));
    if (ranges.length > 0) {
      snippet = payload.text;
      snippetRanges = ranges;
      contentSnippet = true;
    }
  }

  void anyWordMissed; // (kept for the docstring's honesty; ranking is the engine's job)
  return { nameRanges, snippet, snippetRanges, fieldKind, contentSnippet };
}
