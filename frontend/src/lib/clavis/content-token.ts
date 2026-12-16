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
