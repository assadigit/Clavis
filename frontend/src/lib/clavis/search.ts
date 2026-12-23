/**
 * CLAVIS — search & ranking (SPEC §5.1).
 *
 * THE documented algorithm (frontend-side, runs on an in-memory snapshot):
 *
 * 1. The query is split on whitespace into tokens. A token starting with
 *    "#" restricts to entries whose tags match (case-insensitive); a token
 *    starting with "@" restricts to a category name; any other token is a
 *    plain word. ALL tokens must match (AND).
 * 2. A plain word matches when it is a case-insensitive PREFIX of, or a
 *    fuzzy SUBSEQUENCE of, any of: name, key, note, category name, tag.
 *    ("ghtk" finds "GitHub token.") S2 (2026-12-17, the semantics repair)
 *    adds two guards to that rule, identically in the Go mirror:
 *      a. SHORT-WORD GUARD — a word of 1–2 runes matches only as a name
 *         PREFIX (or an exact name); the subsequence tier stays open to
 *         words of 3+ runes. A single letter was a subsequence of nearly
 *         every row, so "f" matched everything and the palette stopped
 *         being a filter.
 *      b. COVERAGE FLOOR — a subsequence match must cover at least a
 *         quarter of the field's runes (runes(field) ≤ 4 × runes(word));
 *         "gh" inside "GitHub token" covers 2 of 12 runes and stops
 *         matching, while "ghtk" covers 4 of 12 and still finds it.
 * 3. Secret values are NEVER matched — they are not part of the index.
 * 4. Ranking: exact name match first, then name prefix, then anything
 *    else; within the same tier: pinned, then useCount, then lastUsedAt.
 * 5. Empty query: the popup shows the 10 most recently used/copied entries
 *    first (items AND groups — copying a whole group counts as using it),
 *    topped up with pinned/most-used entries when fewer than 10 exist.
 */

import type { VaultData } from "./types";
/* v1.30.1 (§130): rich note matching — the pure converter from the shared
 *  rich-text module (no React, no DOM events on these paths). */
import { richPlainText } from "@/components/clavis/editors/rich-text";

export interface SearchEntry {
  kind: "item" | "group" | "category";
  id: string;
  name: string;
  key: string; // "" for groups and categories
  note: string; // "" for groups and categories
  categoryName: string; // "" when no category (folders are not "in" one)
  /** Parent category id for kind "category" ("" = top level); "" for
   *  items and groups. Read by the palette's folder navigation (v1.11.0,
   *  DECISIONS.md §51) — see buildLocationRows. */
  parentId: string;
  tags: string[];
  /** The item's custom-field NAMES (v1.17.0 §59) — matched like note;
   *  field VALUES are never in the index. */
  fieldNames: string[];
  pinned: boolean;
  useCount: number;
  lastUsedAt: number; // epoch ms; 0 when never used
}

export function buildSearchEntries(data: VaultData): SearchEntry[] {
  const catNames = new Map(data.categories.map((c) => [c.id, c.name]));
  const entries: SearchEntry[] = [];
  for (const it of data.items) {
    if (it.deletedAt) continue;
    entries.push({
      kind: "item",
      id: it.id,
      name: it.name,
      key: it.key,
      /* v1.30.1 (§130): a note that used formatting stores the rich-doc
         sentinel + HTML; matching runs on its PLAIN text (the words, never
         the markup) — the same rule the Go index applies. The module is
         the shared pure converter (no React, no DOM events in these
         paths), imported here for the one seam that needs it. */
      note: richPlainText(it.note),
      categoryName: it.categoryId ? catNames.get(it.categoryId) ?? "" : "",
      parentId: "",
      tags: it.tags,
      fieldNames: (it.fields ?? []).map((f) => f.name), // v1.17.0 §59: names only
      pinned: it.pinned,
      useCount: it.useCount,
      lastUsedAt: it.lastUsedAt ? Date.parse(it.lastUsedAt) || 0 : 0,
    });
  }
  for (const g of data.groups) {
    if (g.deletedAt) continue;
    entries.push({
      kind: "group",
      id: g.id,
      name: g.name,
      key: "",
      note: "",
      categoryName: g.categoryId ? catNames.get(g.categoryId) ?? "" : "",
      parentId: "",
      tags: g.tags,
      fieldNames: [],
      pinned: g.pinned,
      useCount: g.useCount,
      lastUsedAt: g.lastUsedAt ? Date.parse(g.lastUsedAt) || 0 : 0,
    });
  }
  /* v1.11.0 (DECISIONS.md §51): folders are searchable by name — typing
   * "pro" finds the Prompts folder so you can drill into its subtree.
   * Folders have no category of their own and no usage tracking, so
   * @category and #tag restrictions exclude them, and ranking treats them
   * as never-used entries (pinning is what puts one on the home list). */
  for (const c of data.categories) {
    entries.push({
      kind: "category",
      id: c.id,
      name: c.name,
      key: "",
      note: "",
      categoryName: "",
      parentId: c.parentId ?? "",
      tags: [],
      fieldNames: [],
      pinned: c.pinned ?? false,
      useCount: 0,
      lastUsedAt: 0,
    });
  }
  return entries;
}

/**
 * The palette's default-list pool (v1.11.0 §51): every live item and group
 * plus the PINNED folders. Unpinned folders stay out of the default palette
 * — they are still found by typing their name (searchEntries), but the home
 * list stays curated: recents plus pinned/most-used, never a wall of every
 * folder the user ever made.
 */
export function homeEntries(entries: SearchEntry[]): SearchEntry[] {
  return entries.filter((e) => e.kind !== "category" || e.pinned);
}

interface ParsedQuery {
  words: string[];
  tags: string[];
  cats: string[];
}

export function parseQuery(query: string): ParsedQuery {
  const words: string[] = [];
  const tags: string[] = [];
  const cats: string[] = [];
  for (const token of query.trim().split(/\s+/)) {
    if (token === "") continue;
    if (token.startsWith("#") && token.length > 1) {
      tags.push(token.slice(1).toLowerCase());
    } else if (token.startsWith("@") && token.length > 1) {
      cats.push(token.slice(1).toLowerCase());
    } else {
      words.push(token.toLowerCase());
    }
  }
  return { words, tags, cats };
}

/**
 * S2 (2026-12-17): the two subsequence guards, shared by the Go mirror.
 * Both are computed on runes, not bytes.
 */
export const SHORT_WORD_MAX = 2; // words of 1–2 runes: name prefix/exact only
export const SUBSEQ_COVER_DIVISOR = 4; // subsequence must cover ≥ 1/4 of field runes

function isSubsequence(word: string, field: string): boolean {
  let i = 0;
  for (const ch of field) {
    if (i < word.length && ch === word[i]) i++;
  }
  return i === word.length;
}

/** S2: may `word` subsequence-match `field`? The short-word guard closes
 * the fuzzy tier to 1–2 rune words entirely (they match only as a name
 * prefix/exact — see wordTier), and the coverage floor demands the word
 * cover at least a quarter of the field's runes (field ≤ 4 × word), so a
 * 4-rune subsequence of a 400-rune document is not a match anyone asked
 * for while "ghtk" still covers a third of "GitHub token". */
function subsequenceAllowed(word: string, field: string): boolean {
  if ([...word].length <= SHORT_WORD_MAX) return false;
  return [...field].length <= [...word].length * SUBSEQ_COVER_DIVISOR;
}

/** 0 = no match, 1 = fuzzy/other field, 2 = name prefix, 3 = exact name */
function wordTier(word: string, entry: SearchEntry): number {
  const name = entry.name.toLowerCase();
  if (name === word) return 3;
  if (name.startsWith(word)) return 2;
  /* S2 (2026-12-17) short-word guard: a 1–2 rune word matches ONLY as a
   * name prefix or exact name — every other field is closed to it (a
   * single letter used to subsequence-match nearly every row). */
  if ([...word].length <= SHORT_WORD_MAX) return 0;
  const fields = [
    name,
    entry.key.toLowerCase(),
    entry.note.toLowerCase(),
    entry.categoryName.toLowerCase(),
    ...entry.tags.map((t) => t.toLowerCase()),
    // v1.17.0 §59: custom-field NAMES match like note; values never do.
    ...entry.fieldNames.map((f) => f.toLowerCase()),
  ];
  for (const f of fields) {
    if (f.startsWith(word)) return 1;
    if (subsequenceAllowed(word, f) && isSubsequence(word, f)) return 1;
  }
  return 0;
}

/** The shared order for fill rows (and the empty-query default):
 *  pinned first, then most-used. */
export function compareEntries(a: SearchEntry, b: SearchEntry): number {
  if (b.pinned !== a.pinned) return b.pinned ? 1 : -1;
  if (b.useCount !== a.useCount) return b.useCount - a.useCount;
  if (b.lastUsedAt !== a.lastUsedAt) return b.lastUsedAt - a.lastUsedAt;
  return a.name.localeCompare(b.name);
}

/** Recency order (§5.1): most recently used/copied first — the popup's
 *  "Recent" list. Never-used entries never reach this comparator. */
export function compareRecent(a: SearchEntry, b: SearchEntry): number {
  if (b.lastUsedAt !== a.lastUsedAt) return b.lastUsedAt - a.lastUsedAt;
  if (b.useCount !== a.useCount) return b.useCount - a.useCount;
  return a.name.localeCompare(b.name);
}

/** Rank with tier first (3 > 2 > 1), then the shared comparator. */
function compareRanked(a: Tiered, b: Tiered): number {
  if (b.tier !== a.tier) return b.tier - a.tier;
  return compareEntries(a.entry, b.entry);
}

interface Tiered {
  tier: number;
  entry: SearchEntry;
}

/**
 * searchEntries — the instant engine (SPEC §5.1: no debounce). Metadata
 * matching and ranking are UNCHANGED (name/key/note/category/tag/
 * fieldNames, tiers 3/2/1).
 *
 * S2 (2026-12-17): the content merge (§71 W2) also gates on the query
 * BEFORE it can add anything — see the comment below.
 *
 * §71 W2 (v1.26.0 — the §59 amendment, search-only): `contentIds` — the
 * Go ContentMatches result (ids only, never snippets) — merges into the
 * candidate pool at the note tier: an entry the metadata pass did NOT
 * fully match joins at tier 1 when its id is in the set (a content hit
 * ranks exactly like a note hit). Names keep their tiers: an entry the
 * metadata pass matched at 3/2 keeps that tier even when its id is also in
 * the content set (the seen-dedupe below). #tag / @folder filters stay
 * frontend-side and untouched — they already ran over `entries` before
 * the merge, so a content id that fails them can never join. With
 * `contentIds` omitted (the "Redact content from search" toggle ON — or
 * any pre-W2 caller), the loop is byte-identical to today's behavior.
 */
export function searchEntries(
  query: string,
  entries: SearchEntry[],
  contentIds?: ReadonlySet<string> | null
): SearchEntry[] {
  const { words, tags, cats } = parseQuery(query);

  // Tag restrictions (#word)
  if (tags.length > 0) {
    entries = entries.filter((e) => {
      const et = e.tags.map((t) => t.toLowerCase());
      return tags.every((t) => et.some((x) => x.includes(t)));
    });
  }
  // Category restrictions (@word)
  if (cats.length > 0) {
    entries = entries.filter((e) => {
      const c = e.categoryName.toLowerCase();
      return cats.every((cat) => c.includes(cat));
    });
  }

  if (words.length === 0) {
    // Empty (or filter-only) query: pinned first, then most-used.
    return [...entries].sort(compareEntries);
  }

  const tiered: Tiered[] = [];
  /* §71 W2: the dedupe keeps the metadata tier for entries both passes
   * found (names keep 3/2 — the content merge never demotes them). */
  const merged = new Set<string>();
  for (const e of entries) {
    let tier = Infinity;
    let ok = true;
    for (const w of words) {
      const t = wordTier(w, e);
      if (t === 0) {
        ok = false;
        break;
      }
      tier = Math.min(tier, t);
    }
    if (ok) {
      tiered.push({ tier, entry: e });
      merged.add(e.id);
      continue;
    }
    // §71 W2: the content merge — Go's ids join at the note tier.
    if (contentIds != null && contentIds.has(e.id) && !merged.has(e.id)) {
      tiered.push({ tier: 1, entry: e });
      merged.add(e.id);
    }
  }
  tiered.sort(compareRanked);
  return tiered.map((t) => t.entry);
}
