/**
 * CLAVIS — S3 (2026-12-17): the Manager's safe search-match context.
 *
 * PURE derivation, frontend-only, built on the S2-repaired engine
 * (`lib/clavis/search.ts` — never edited here). For a query and one
 * SearchEntry it answers three presentation questions:
 *
 *   1. Which runes of the NAME light up (Obsidian-style highlighting)?
 *   2. Is there a SAFE snippet to show under the name (from note text or
 *      the meta line — folder / tags — only)? What kind of field matched?
 *   3. Or is the row content-only — the neutral "Matched in secret value"
 *      label the spec mandates?
 *
 * THE RED LINE (MASTER-SPEC "Secret handling", DECISIONS §134's envelope):
 * the module's inputs are ONLY the state snapshot's already-public fields
 * (name / key / note's plain text / category name / tags / custom-field
 * NAMES). Secret values, custom-field VALUES and document bodies never
 * cross the redaction envelope into the webview — so they can never enter
 * this module, a snippet, a tooltip, an aria label or a screenshot. For
 * an entry the metadata pass did NOT match (only Go's ids-only content
 * pass found it), the answer is the neutral label — never text. The
 * contentIds set itself is the only extra input, and it carries ids only.
 *
 * The matching predicates REUSE the engine's own exported rule constants
 * (SHORT_WORD_MAX / SUBSEQ_COVER_DIVISOR) so the highlight's notion of
 * "which word matched where" stays honest to the S2 rules the rows were
 * ranked under — the same guards, the same tiers, mirrored arithmetic.
 */

import { SHORT_WORD_MAX, SUBSEQ_COVER_DIVISOR, parseQuery, type SearchEntry } from "./search";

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
   * carries folder/tags — those runes are not ours to highlight here). */
  snippet: string | null;
  snippetRanges: HlRange[];
  /** The best field kind that matched the words (presentation picks the
   * label; "content" = the neutral-label case). `null` = no metadata
   * match at all (the entry reached the list through the content-ids
   * merge — the neutral label's case too, per the envelope). */
  fieldKind: MatchFieldKind | null;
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
 * `query`, given the live content-ids set (ids only). PURE — no React,
 * no state, no side effects. */
export function matchInfo(
  query: string,
  entry: SearchEntry,
  contentIds: ReadonlySet<string> | null
): MatchInfo {
  const { words } = parseQuery(query);
  if (words.length === 0) {
    /* Empty/filter-only query — no highlighting (browse mode). */
    return { nameRanges: [], snippet: null, snippetRanges: [], fieldKind: null };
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
   * tags — no snippet duplication of those). */
  const noteWords = matched.get("note") ?? [];
  let snippet: string | null = null;
  let snippetRanges: HlRange[] = [];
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
   * the content-ids merge — "content" drives the NEUTRAL label. */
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

  void anyWordMissed; // (kept for the docstring's honesty; ranking is the engine's job)
  return { nameRanges, snippet, snippetRanges, fieldKind };
}
