/**
 * CLAVIS — the §71 W2 content-ids hook (v1.26.0, the §59 amendment,
 * SEARCH-ONLY).
 *
 * Per keystroke, when the scope allows it, the frontend asks Go for the
 * full-content pass: `call("contentMatches", { query })` → the ids of the
 * entries whose CONTENT (item values, custom-field values, group
 * documents) matches — ids only, never snippets (§59's envelope is not
 * even crossed; the Go side reads the decrypted vault in-process).
 *
 * The instant engine stays primary (SPEC §5.1 — no debounce): metadata
 * results render immediately; the ids merge into the candidate pool at
 * the note tier the moment Go answers. Each keystroke bumps a sequence
 * number — a stale answer (the user kept typing) is discarded, so only
 * the LAST query's ids ever merge.
 *
 * The gate is the whole point of the setting: with "Redact content from
 * search" ON (enabled = false) the hook NEVER calls the backend and holds
 * no ids — today's §59 metadata-only behavior, by construction. A
 * filter-only query (#tag / @folder) has no words to content-match: no
 * call either.
 */
import { useEffect, useRef, useState } from "react";
import type { CallFn } from "@/lib/clavis/client";
import { parseQuery } from "@/lib/clavis/search";

/**
 * useContentIds — the live content-id set for the current query.
 *
 * @param query   the raw search-box text (same string the engine ranks).
 * @param enabled the scope gate: false when settings.searchRedact is ON —
 *                then the backend is never asked and the hook always
 *                answers null (byte-identical §59 behavior).
 * @param call    the component's call() seam (Dispatch → Go).
 * @returns the ids Go content-matched for the CURRENT query, or null when
 *          disabled / no words / no answer yet (merge is a no-op then).
 */
export function useContentIds(
  query: string,
  enabled: boolean,
  call: CallFn
): ReadonlySet<string> | null {
  const [ids, setIds] = useState<ReadonlySet<string> | null>(null);
  const seq = useRef(0);

  useEffect(() => {
    /* The scope gate: ON (enabled = false) never calls the backend — and
     * never keeps stale ids from an earlier query or an earlier scope. */
    if (!enabled) {
      seq.current += 1;
      setIds(null);
      return;
    }
    /* A filter-only query (#tag / @folder) has no content words — the
     * metadata engine already handled it; no call, no ids. An empty
     * query is the default list; same. */
    if (parseQuery(query).words.length === 0) {
      seq.current += 1;
      setIds(null);
      return;
    }
    const mine = ++seq.current;
    let cancelled = false;
    call("contentMatches", { query })
      .then((res) => {
        /* A newer keystroke landed (or the scope flipped): discard. */
        if (cancelled || seq.current !== mine) return;
        if (!res.ok || !res.ids) {
          setIds(null);
          return;
        }
        setIds(new Set(res.ids));
      })
      .catch(() => {
        if (!cancelled && seq.current === mine) setIds(null);
      });
    return () => {
      cancelled = true;
    };
  }, [query, enabled, call]);

  return ids;
}
