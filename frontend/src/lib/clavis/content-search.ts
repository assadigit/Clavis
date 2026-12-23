/**
 * CLAVIS — the content-matches hook (§71 W2, v1.26.0, the §59 amendment,
 * SEARCH-ONLY; extended UX Round 2 S3/U18).
 *
 * Per keystroke, when the scope allows it, the frontend asks Go for the
 * full-content pass: `call("contentMatches", { query })` → the ids of
 * the entries whose CONTENT (item values, custom-field values, group
 * documents) matches, plus — for NON-SECRET, displayable items only —
 * the Go-derived snippets (bounded text + rune ranges; the §134
 * envelope's S3 extension: derived server-side in internal/search/
 * snippet.go, never here — the frontend has no content text to snippet,
 * it only renders what Go already made safe).
 *
 * The ids and the snippets land TOGETHER, atomically: one answer, one
 * state object — a row's rank and its snippet can never come from two
 * different queries.
 *
 * The instant engine stays primary (SPEC §5.1 — no debounce): metadata
 * results render immediately; the ids merge into the candidate pool at
 * the note tier the moment Go answers. Each keystroke bumps a sequence
 * number — a stale answer (the user kept typing) is discarded, so only
 * the LAST query's answer ever merges.
 *
 * The gate is the whole point of the setting: with "Redact content from
 * search" ON (enabled = false) the hook NEVER calls the backend and
 * holds nothing — today's §59 metadata-only behavior, by construction
 * (and the service answers nothing on that seam either, the S3
 * server-side belt to these braces). A filter-only query (#tag / @folder)
 * has no words to content-match: no call either.
 */
import { useEffect, useRef, useState } from "react";
import type { CallFn, ContentSnippetPayload } from "@/lib/clavis/client";
import { parseQuery } from "@/lib/clavis/search";

/** The one answer the hook exposes: the ids (for the ranking merge) and
 * the snippets (for the content-only rows' rendering), always from the
 * SAME query's response. */
export interface ContentMatchesState {
  ids: ReadonlySet<string>;
  snippets: ReadonlyMap<string, ContentSnippetPayload>;
}

/**
 * useContentMatches — the live content answer for the current query.
 *
 * @param query   the raw search-box text (same string the engine ranks).
 * @param enabled the scope gate: false when settings.searchRedact is ON —
 *                then the backend is never asked and the hook always
 *                answers null (byte-identical §59 behavior).
 * @param call    the component's call() seam (Dispatch → Go).
 * @returns the ids + snippets Go answered for the CURRENT query, or null
 *          when disabled / no words / no answer yet (merge is a no-op).
 */
export function useContentMatches(
  query: string,
  enabled: boolean,
  call: CallFn
): ContentMatchesState | null {
  const [answer, setAnswer] = useState<ContentMatchesState | null>(null);
  const seq = useRef(0);

  useEffect(() => {
    /* The scope gate: ON (enabled = false) never calls the backend — and
     * never keeps a stale answer from an earlier query or scope. */
    if (!enabled) {
      seq.current += 1;
      setAnswer(null);
      return;
    }
    /* A filter-only query (#tag / @folder) has no content words — the
     * metadata engine already handled it; no call, no answer. An empty
     * query is the default list; same. */
    if (parseQuery(query).words.length === 0) {
      seq.current += 1;
      setAnswer(null);
      return;
    }
    const mine = ++seq.current;
    let cancelled = false;
    call("contentMatches", { query })
      .then((res) => {
        /* A newer keystroke landed (or the scope flipped): discard. */
        if (cancelled || seq.current !== mine) return;
        if (!res.ok || !res.ids) {
          setAnswer(null);
          return;
        }
        const snippets = new Map<string, ContentSnippetPayload>();
        if (res.snippets) {
          for (const [id, sn] of Object.entries(res.snippets)) {
            if (sn && typeof sn.text === "string" && Array.isArray(sn.ranges)) {
              snippets.set(id, sn);
            }
          }
        }
        setAnswer({ ids: new Set(res.ids), snippets });
      })
      .catch(() => {
        if (!cancelled && seq.current === mine) setAnswer(null);
      });
    return () => {
      cancelled = true;
    };
  }, [query, enabled, call]);

  return answer;
}
