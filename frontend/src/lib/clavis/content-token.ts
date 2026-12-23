/**
 * CLAVIS — the content-scope token rule (S2, 2026-12-17): the TS mirror
 * of Go's ContentMatches word rule (internal/search/search.go tokenMatch).
 *
 * A query word matches an entry's CONTENT (item value + custom-field
 * values / a document group's text — ids only, never snippets) when it is:
 *   a. a PREFIX of a content token ("postgres" of "postgres://…");
 *   b. a whole run INSIDE a larger token ("graf" inside
 *      "FAKE-grafana-token" — token-boundary start, not mid-run);
 *   c. — for a word carrying its own separators ("prod-db-7") — its
 *      segments appear in order over the token list.
 * Never: a cross-token scatter ("proddb" over [prod db …], "g"…"r"…"a"…
 * "f" across a 400-rune document) — the old unbounded subsequence, closed.
 *
 * Used by the dev harness's fake contentMatches (dev-harness-entry.tsx)
 * and pinned by search-s2.test.ts against the harness's FAKE fixtures.
 *
 * UX Round 2 S3 (U18/U19) adds buildContentSnippet below — the TS mirror
 * of Go's bounded content snippet (internal/search/snippet.go): the same
 * ±32-rune window around the first match, the same rune-range highlights,
 * the same NO-word-walk bound (a space-less token never walks the whole
 * value in). Harness/dev-only: the REAL app never derives a snippet in
 * TypeScript — Go derives it (the §134 envelope); this mirror exists so
 * the harness's fake backend can answer contentMatches with the same
 * shape for its FAKE fixtures.
 */

const CONTENT_SEPS = /[\s,;=./_:\-@#()[\]{}"'!?&+~|<>*%]/;

export const tokensOf = (lowerContent: string): string[] =>
  lowerContent.split(CONTENT_SEPS).filter((t) => t !== "");

/** tokenMatch — the word rule above. Mirrors Go's tokenMatch. */
export function tokenMatch(word: string, lowerContent: string): boolean {
  const toks = tokensOf(lowerContent);
  if (toks.length === 0) return false;
  for (const tok of toks) {
    if (tok.startsWith(word)) return true; // prefix (covers equal)
    const idx = tok.indexOf(word);
    if (idx > 0 && idx + word.length < tok.length) return true; // whole run inside a larger token
  }
  const segs = word.split(CONTENT_SEPS).filter((s) => s !== "");
  if (segs.length > 1) {
    let segIdx = 0;
    for (const tok of toks) {
      const seg = segs[segIdx];
      if (tok.startsWith(seg) || tok.includes(seg)) {
        segIdx++;
        if (segIdx === segs.length) return true;
      }
    }
    return false;
  }
  // Single-segment word: no further fallback — the scatter is closed.
  return false;
}

/* ---- UX Round 2 S3: the bounded content-snippet mirror (Go snippet.go) ---- */

/** The context budget on each side of the first match (runes) — Go's
 *  snippetRadius, mirrored. */
export const SNIPPET_RADIUS = 32;

/** The mirror of Go's search.ContentSnippet: bounded window text with
 *  rune-index highlight ranges. */
export interface ContentSnippetMirror {
  text: string;
  ranges: { start: number; end: number }[];
}

/** The needle a word highlights as: the word itself, or its FIRST segment
 *  for separator-bearing words (Go's firstSegment). */
function needleOf(word: string): string {
  const segs = word.split(CONTENT_SEPS).filter((seg) => seg !== "");
  return segs[0] ?? word;
}

/** Every case-insensitive occurrence of needle inside the rune window
 *  [start, end), as window-local rune ranges. Mirrors Go's indexFoldAll. */
function foldAllInRange(
  runes: string[],
  needle: string,
  start: number,
  end: number,
): { start: number; end: number }[] {
  const n = [...needle];
  if (n.length === 0 || start >= end) return [];
  const out: { start: number; end: number }[] = [];
  for (let i = start; i + n.length <= end; i++) {
    let ok = true;
    for (let j = 0; j < n.length; j++) {
      if (runes[i + j].toLowerCase() !== n[j]) {
        ok = false;
        break;
      }
    }
    if (ok) {
      out.push({ start: i - start, end: i - start + n.length });
      i += n.length - 1; // skip past the occurrence
    }
  }
  return out;
}

/** buildContentSnippet — the mirror of Go's buildSnippet: the bounded
 *  window around the FIRST match of any query word, every occurrence of
 *  every word's needle inside the window highlighted, hard-bounded (NO
 *  word-boundary walking), ellipsed at both cuts. Null when no word can
 *  be located (defensive — Go returns no snippet then either). */
export function buildContentSnippet(
  content: string,
  words: string[],
): ContentSnippetMirror | null {
  if (content === "" || words.length === 0) return null;
  const runes = [...content];

  /* The anchor: the earliest first-occurrence among the words. */
  let anchorStart = -1;
  let anchorEnd = 0;
  for (const w of words) {
    const needle = needleOf(w);
    const n = [...needle];
    if (n.length === 0) continue;
    for (let i = 0; i + n.length <= runes.length; i++) {
      let ok = true;
      for (let j = 0; j < n.length; j++) {
        if (runes[i + j].toLowerCase() !== n[j]) {
          ok = false;
          break;
        }
      }
      if (ok) {
        if (anchorStart === -1 || i < anchorStart) {
          anchorStart = i;
          anchorEnd = i + n.length;
        }
        break;
      }
    }
  }
  if (anchorStart === -1) return null;

  /* The hard-bounded window — no word-walk (Go's deliberate difference
   * from the note snippet: a space-less token must never swallow the
   * whole value). */
  const start = Math.max(0, anchorStart - SNIPPET_RADIUS);
  const end = Math.min(runes.length, anchorEnd + SNIPPET_RADIUS);

  const rawRanges: { start: number; end: number }[] = [];
  for (const w of words) {
    rawRanges.push(...foldAllInRange(runes, needleOf(w), start, end));
  }
  if (rawRanges.length === 0) return null;

  /* Sort + merge overlapping highlights (Go's mergeRanges). */
  rawRanges.sort((a, b) => a.start - b.start || a.end - b.end);
  const merged: { start: number; end: number }[] = [{ ...rawRanges[0] }];
  for (const r of rawRanges.slice(1)) {
    const last = merged[merged.length - 1];
    if (r.start <= last.end) {
      last.end = Math.max(last.end, r.end);
    } else {
      merged.push({ ...r });
    }
  }

  const leading = start > 0;
  const trailing = end < runes.length;
  const pad = leading ? 1 : 0;
  const text = (leading ? "\u2026" : "") + runes.slice(start, end).join("") + (trailing ? "\u2026" : "");
  return {
    text,
    ranges: merged.map((r) => ({ start: r.start + pad, end: r.end + pad })),
  };
}
