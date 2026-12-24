/**
 * CLAVIS — popup result rows (SPEC §3.3b): the listbox, section headers,
 * the copied-row feedback state and the empty states. Moved move-only from
 * popup.tsx in UI-audit round 1 Phase 11 (F-026); popup.tsx stays the
 * palette controller (state, search, keyboard, copy orchestration).
 *
 * v1.9.0 compact palette (DECISIONS.md §49): rows are SINGLE-LINE — name
 * and category/tags share one baseline, the masked preview stays on the
 * right — so the mini window reads like a launcher palette (ueli/PowerToys
 * Run) instead of a vault table. Row height 48 → 28, window 640 → 440.
 *
 * v1.11.0 (DECISIONS.md §51): the drill-down became a navigation STACK of
 * folders and groups — "I pin some folders, then they have hierarchical
 * and nested access": Prompts → Image generation → Artistic Picture
 * Prompt. Folder rows ride the default list only while pinned (see
 * homeEntries); typing finds every folder by name. Inside a folder view
 * the SUBFOLDERS list first (file-manager convention), then the groups
 * and standalone items filed directly in it; inside a group the classic
 * member list (§3.3b) is unchanged. The row builders are pure functions
 * (buildTopRows / buildLocationRows) so back() can compute the parent
 * view's exact rows and restore the selection onto the row you left.
 *
 * S4 (2026-12-17): the COMPACT match context — a worded query renders
 * each row's S3 safe context in compact form (MASTER-SPEC "Mini-mode
 * search UI"): the name's matched runes carry the amber wash, the
 * match-type chip sits beside the name, and a NOTE snippet rides the
 * row's ONE context slot after the chip — while the folder/tags meta
 * yields in query mode (the Manager's S3 row likewise swaps its meta
 * line for the snippet). The EMPTY query renders byte-for-byte as
 * before: `match` is computed ONLY when the query carries a word, so
 * the Recent/Favorites rows paint exactly today's DOM (M1's red line).
 *
 * UX Round 3 S4 (U33, spec §3.12): the queried row becomes the Obsidian
 * TWO-LINE shape, sized to the compact panel — line 1: the name
 * (highlighted, flexing) + the match label at its END (shrinking
 * first); line 2: the snippet with the keyword in the amber wash, the
 * doc-group's "document · N chars" preview re-homed to the line's END
 * (the §144 squeeze never returns). Every hit shows WHERE the keyword
 * lives — secret values and document bodies included (Go's widened
 * answer, S4 M1). The empty-query rows stay byte-for-byte today's
 * single-line DOM; one-click copy and the keyboard path are untouched.
 */
"use client";

import { Fragment, useMemo } from "react";
import { Check, ChevronRight, Copy, Search } from "lucide-react";
import { compareEntries, compareRecent, homeEntries, searchEntries } from "@/lib/clavis/search";
import { useStrings } from "@/lib/clavis/i18n";
import { matchInfo, type MatchInfo } from "@/lib/clavis/search-match";
import type { ContentMatchesState } from "@/lib/clavis/content-search";
import type { SearchEntry } from "@/lib/clavis/search";
import type { Group, Item, VaultData } from "@/lib/clavis/types";
import { groupById, groupMemberKeys, metaLine, rowPreview, subtreeCounts } from "../derive";
import { BrandGlyph, EntryTypeIcon, Ix, resolveBrandSlug, resolveIconGlyph } from "../icons";
import { AnchoredSnippet, HighlightText, MatchChip } from "../entry-list/search-row-bits";

/** How many rows the default (empty-query) list shows. */
export const RECENT_LIMIT = 10;

/**
 * UX Round 4 S5 (U42, spec §3.9, DECISIONS §154/§156): how many rows a
 * WORDED query renders — the palette's own design budget (the §49 10-row
 * comment, made real). The uncapped list was defect #1 of the kkk.png
 * wall by construction: a common keyword ("github" hitting many names AND
 * content at once) painted every hit, and the two-line rows compressed
 * into single-line boxes collided (the S5 reproduction measured 24 rows
 * squeezed into 28px boxes in a 328px budget). The footer row says the
 * honest count of what the cap hid ("N more matches — keep typing to
 * narrow"). The empty-query list is UNTOUCHED (RECENT_LIMIT's own shape,
 * the M1 red line). The drill-down views (buildLocationRows) keep their
 * own bounding — the ask's surface was the top worded query; the
 * boundary is recorded in DECISIONS §156.
 */
export const POPUP_RESULTS_LIMIT = 10;

/**
 * S4: the compact match context for one entry under one query — computed
 * ONLY when the query carries a word (an empty query answers undefined, so
 * the default list's rows render byte-for-byte as before, and a
 * filter-only query (#tag/@folder) has no words to match either).
 * `content` is the live content answer (ids + the Go-derived snippets —
 * UX Round 2 S3); the envelope's red line rides inside matchInfo: a
 * content-only row either carries Go's snippet (non-secret, displayable —
 * rendered instead of the chip) or the neutral kind, never text derived
 * here. A worded query whose match carries NOTHING (no ranges, no
 * snippet, no field kind — the filter-only shape) also answers undefined,
 * so those rows keep today's name+meta+preview rendering exactly.
 */
function compactMatch(
  query: string,
  e: SearchEntry,
  content: ContentMatchesState | null | undefined
): MatchInfo | undefined {
  if (query.trim() === "") return undefined;
  const mi = matchInfo(query, e, content?.ids ?? null, content?.snippets);
  if (mi.nameRanges.length === 0 && mi.snippet === null && mi.fieldKind === null) return undefined;
  return mi;
}

/**
 * One step of the drill-down path (v1.11.0, DECISIONS.md §51): a folder
 * (category) or a group. The palette keeps a stack of these — Enter/→
 * pushes, Esc/←/Backspace-on-empty pops, exactly like the old single-level
 * group drill, just recursive.
 */
export interface NavLoc {
  kind: "category" | "group";
  id: string;
}

/**
 * Build the top-level (search or recent+pinned) rows. Pure core of
 * useTopRows — back() also calls it directly with query "" so it can land
 * the selection on the exact rows the home view will show.
 *
 * §71 W2 + UX Round 2 S3: `content` — Go's content answer (ids + the
 * Go-derived snippets) merges into the ranked pool at the note tier;
 * omitted (the scope toggle ON) leaves the ranking byte-identical to
 * today's.
 */
export function buildTopRows(
  query: string,
  entries: SearchEntry[],
  itemMap: Map<string, Item>,
  groupMap: Map<string, Group>,
  catCounts: Map<string, number>,
  content?: ContentMatchesState | null
): { rows: PopupRow[]; more: number } {
  /* v1.11.0 §51: the default list carries pinned folders; typing finds
   * every folder by name (unpinned folders stay out of the home pool). */
  const pool = query.trim() === "" ? homeEntries(entries) : entries;
  const results = searchEntries(query, pool, content?.ids ?? null);
  let list: SearchEntry[];
  let more = 0;
  if (query.trim() === "") {
    /* §5.1: the 10 most recently used/copied entries (items AND groups),
     * then pinned/most-used fill so the palette is never sparse. */
    const recent = results
      .filter((e) => e.lastUsedAt > 0)
      .sort(compareRecent)
      .slice(0, RECENT_LIMIT);
    const seen = new Set(recent.map((e) => `${e.kind}:${e.id}`));
    const fill = results
      .filter((e) => !seen.has(`${e.kind}:${e.id}`))
      .sort(compareEntries)
      .slice(0, Math.max(0, RECENT_LIMIT - recent.length));
    list = [...recent, ...fill];
  } else {
    /* UX Round 4 S5 (U42): the worded query renders the top
       POPUP_RESULTS_LIMIT rows; `more` carries the honest count the cap
       hid (the footer row's words) — zero when everything fit. */
    list = results.slice(0, POPUP_RESULTS_LIMIT);
    more = Math.max(0, results.length - list.length);
  }
  const rows = list.map((e) => entryToRow(e, itemMap, groupMap, catCounts, compactMatch(query, e, content)));
  return { rows, more };
}

/** Map one search entry to its palette row (shared by the home list and the
 *  folder views — the group member list keeps its own key-bearing mapping). */
function entryToRow(
  e: SearchEntry,
  itemMap: Map<string, Item>,
  groupMap: Map<string, Group>,
  catCounts: Map<string, number>,
  match?: MatchInfo
): PopupRow {
  if (e.kind === "category") {
    /* A folder row: there is nothing to copy — Enter/→ drills into it.
     * The preview counts every entry in its subtree, like the sidebar. */
    return {
      kind: "category" as const,
      id: e.id,
      name: e.name,
      meta: "folder",
      isSecret: false,
      preview: `${catCounts.get(e.id) ?? 0} entries`,
      match,
    };
  }
  if (e.kind === "group") {
    const g = groupMap.get(e.id);
    if (g && g.mode === "document") {
      /* Whole-document groups carry a file, not members (§40).
         UX Round 6 (A2): the "document · N chars" preview dies everywhere
         the wording lived (the tree row's meta AND this popup preview) —
         no character-count text in any row, any state. The preview falls
         back to the document kind marker the locale already owns. */
      return { kind: "group" as const, id: e.id, name: e.name, meta: metaLine(e.categoryName, e.tags), isSecret: g.isSecret ?? false, icon: g.icon, iconName: g.iconName, preview: "", match };
    }
    const count = g ? g.itemIds.filter((id) => itemMap.has(id)).length : 0;
    return { kind: "group" as const, id: e.id, name: e.name, meta: metaLine(e.categoryName, e.tags), isSecret: false, icon: g?.icon, iconName: g?.iconName, preview: `${count} items`, match };
  }
  const it = itemMap.get(e.id);
  return {
    kind: "item" as const,
    id: e.id,
    name: e.name,
    meta: metaLine(e.categoryName, e.tags),
    isSecret: it?.isSecret ?? false,
    icon: it?.icon,
    iconName: it?.iconName,
    // v1.17.0 §59: full items preview their value (the envelope exception);
    // partial items show dots + the gated hint.
    preview: rowPreview({ isSecret: it?.isSecret ?? false, valueLast4: it?.valueLast4, visibility: it?.visibility, value: it?.value }),
    match,
  };
}

/**
 * Build the rows of one drill-down location (v1.11.0 §51). A group view is
 * the classic member list (§3.3b, same search, the dotenv key as meta); a
 * folder view lists its SUBFOLDERS first — the file-manager convention:
 * you descend before you pick — then the groups and standalone items filed
 * directly in it. Pure core of useLocationRows; back() calls it directly
 * to restore the selection on the parent view.
 *
 * §71 W2 + UX Round 2 S3: `content` rides the same content merge — a
 * member whose value matched joins the member search at the note tier
 * (and carries Go's snippet when the item qualifies for one).
 */
export function buildLocationRows(
  loc: NavLoc,
  query: string,
  entries: SearchEntry[],
  itemMap: Map<string, Item>,
  groupMap: Map<string, Group>,
  data: VaultData,
  content?: ContentMatchesState | null
): PopupRow[] {
  if (loc.kind === "group") {
    const drillGroup = groupById(data, loc.id);
    if (!drillGroup) return [];
    const memberEntries = entries.filter(
      (e) => e.kind === "item" && drillGroup.itemIds.includes(e.id)
    );
    const results = searchEntries(query, memberEntries, content?.ids ?? null);
    const keyed = groupMemberKeys(drillGroup, data);
    const keyById = new Map(keyed.map((m) => [m.item.id, m.key]));
    return results.map((e) => {
      const it = itemMap.get(e.id);
      return {
        kind: "item" as const,
        id: e.id,
        name: e.name,
        meta: keyById.get(e.id) ?? it?.key ?? "",
        isSecret: it?.isSecret ?? false,
        icon: it?.icon,
        iconName: it?.iconName,
        preview: rowPreview({ isSecret: it?.isSecret ?? false, valueLast4: it?.valueLast4, visibility: it?.visibility, value: it?.value }),
        match: compactMatch(query, e, content),
      };
    });
  }
  /* Folder view: what lives directly inside this folder. */
  const inside = entries.filter((e) => {
    if (e.kind === "category") return e.parentId === loc.id;
    if (e.kind === "group") return groupMap.get(e.id)?.categoryId === loc.id;
    const it = itemMap.get(e.id);
    return it !== undefined && it.categoryId === loc.id;
  });
  const results = searchEntries(query, inside, content?.ids ?? null);
  /* Subfolders always first, search order preserved within each class. */
  const folders = results.filter((e) => e.kind === "category");
  const rest = results.filter((e) => e.kind !== "category");
  const counts = subtreeCounts(data);
  return [...folders, ...rest].map((e) => entryToRow(e, itemMap, groupMap, counts, compactMatch(query, e, content)));
}

export function useTopRows(
  query: string,
  entries: SearchEntry[],
  itemMap: Map<string, Item>,
  groupMap: Map<string, Group>,
  catCounts: Map<string, number>,
  content?: ContentMatchesState | null
): { rows: PopupRow[]; more: number } {
  return useMemo(
    () => buildTopRows(query, entries, itemMap, groupMap, catCounts, content),
    [query, entries, itemMap, groupMap, catCounts, content]
  );
}

export function useLocationRows(
  loc: NavLoc | null,
  query: string,
  entries: SearchEntry[],
  itemMap: Map<string, Item>,
  groupMap: Map<string, Group>,
  data: VaultData,
  content?: ContentMatchesState | null
): PopupRow[] {
  return useMemo(
    () => (loc ? buildLocationRows(loc, query, entries, itemMap, groupMap, data, content) : []),
    [loc, query, entries, itemMap, groupMap, data, content]
  );
}

export interface PopupRow {
  kind: "item" | "group" | "category";
  id: string;
  name: string;
  meta: string;
  isSecret: boolean;
  preview: string;
  /* §128 W5: the picked emoji (§88), rendered at the row's lead. */
  icon?: string;
  /* UX Round 2 §3.16/U21: the curated lucide name — the lead's first
   * choice (unknown names fall back to the emoji/type glyph). */
  iconName?: string;
  /* S4 (2026-12-17): the COMPACT match context — present ONLY under a
   * worded query (compactMatch guards it), so the empty-query rows
   * render byte-for-byte as before. Derived by lib/clavis/search-match
   * from the snapshot's own public fields + the ids-only content set;
   * a content-only hit carries the neutral label, never matched text. */
  match?: MatchInfo;
}

/** The copy-feedback state shown in place of the copied row. */
export type CopiedState = { rowKey: string; label: string } | null;

export const rowKeyOf = (row: PopupRow) => `${row.kind}:${row.id}`;

export function PopupRows({
  rows,
  headers,
  selIdx,
  copied,
  noData,
  drilling,
  query,
  moreCount = 0,
  onHover,
  onActivate,
  onCreateItem,
}: {
  rows: PopupRow[];
  headers: Map<number, string>;
  selIdx: number;
  copied: CopiedState;
  noData: boolean;
  /** Inside a drill-down location (a group or a folder) — the empty state
   *  says "Nothing found." instead of offering to create. */
  drilling: boolean;
  query: string;
  /** UX Round 4 S5 (U42): how many matches the POPUP_RESULTS_LIMIT cap hid
   *  (the top worded query only) — the quiet footer row says the honest
   *  count; zero renders nothing. */
  moreCount?: number;
  onHover: (i: number) => void;
  onActivate: (i: number) => void;
  /** Open the Manager's new-item form (optionally prefilled with the query). */
  onCreateItem: (prefillName?: string) => void;
}) {
  const t = useStrings();
  const renderRow = (row: PopupRow, i: number) => {
    const key = rowKeyOf(row);
    const isCopied = copied?.rowKey === key;
    if (isCopied) {
      return (
        <div
          key={key}
          role="option"
          aria-selected="true"
          data-selected="true"
          className="glass-row flex items-center justify-center clavis-copied"
          style={{ gap: "var(--space-2)", padding: "var(--space-1) var(--space-2)", minHeight: "var(--clavis-row-h)" }}
        >
          <Ix icon={Check} size="sm" />
          <span style={{ fontSize: "var(--text-sm)", fontWeight: "var(--weight-medium)" }}>{copied?.label}</span>
        </div>
      );
    }
    return (
      <div
        key={key}
        id={`clavis-pop-row-${i}`}
        role="option"
        aria-selected={i === selIdx}
        data-selected={i === selIdx ? "true" : "false"}
        className="glass-row flex cursor-pointer items-center"
        style={{ gap: "var(--space-2)", padding: "var(--space-1) var(--space-2)", minHeight: "var(--clavis-row-h)" }}
        onMouseEnter={() => onHover(i)}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => onActivate(i)}
      >
        {/* UX Round 2 §3.16/U21: EntryTile's order (iconName → emoji → type
            glyph) in the popup's own markup (its rows keep sm glyphs). The
            brand gate rides FIRST (the brand icon pack round) — all three
            render sites change together or the round fails its acceptance. */}
        {resolveBrandSlug(row.iconName) !== undefined ? (
          <BrandGlyph slug={resolveBrandSlug(row.iconName)!} size="sm" />
        ) : resolveIconGlyph(row.iconName) ? (
          <Ix icon={resolveIconGlyph(row.iconName)!} size="sm" />
        ) : row.icon ? (
          <span className="clavis-icon-tile">
            <span className="clavis-icon-emoji">{row.icon}</span>
          </span>
        ) : (
          <EntryTypeIcon kind={row.kind} isSecret={row.isSecret} size="sm" />
        )}
        {/* v1.9.0: name + meta on ONE baseline (was a two-line stack) — the
            meta shrinks after the name, the preview stays right-aligned.
            S4 COMPACT SLOT RULE (superseded for QUERY rows by UX Round 3
            S4 below): under a worded query the row's ONE context slot
            carried the match context — chip beside the name, snippet
            after it — while the folder/tags meta yielded.
            UX ROUND 3 S4 (U33): a queried row is the Obsidian TWO-LINE
            shape, sized to the compact panel — line 1: the name
            (highlighted, flexing) with the match label at its END (quiet,
            shrinking first); line 2: the snippet (content, note, or
            document) truncated, the folder/tags meta GONE in query mode
            (the snippet is the story). No `match` (the empty query, a
            filter-only query) → exactly today's spans, byte-for-byte. */}
        {!row.match ? (
          /* The EMPTY-QUERY row: v1.9.0's single-line shape, byte-for-byte
             (name + meta on one baseline, the preview right-aligned) —
             the Recent/Favorites list keeps today's DOM exactly. */
          <span className="flex min-w-0 flex-1 items-baseline" style={{ gap: "var(--space-2)" }}>
            <span
              className="truncate"
              style={{ fontSize: "var(--text-sm)", fontWeight: "var(--weight-semibold)", flex: "0 1 auto", minWidth: 0 }}
            >
              {row.name}
            </span>
            {row.meta !== "" ? (
              <span className="truncate t-muted" style={{ fontSize: "var(--text-xs)", flex: "0 1 auto", minWidth: 0 }}>
                {row.meta}
              </span>
            ) : null}
          </span>
        ) : (
          /* UX ROUND 3 S4 (U33): the queried row is the Obsidian TWO-LINE
             shape, sized to the compact panel — line 1: the name
             (highlighted, flexing) + the match label at its END (quiet,
             shrinking first; the chip still never renders beside a
             content snippet — S3's rule); line 2: the snippet with the
             keyword in the amber wash, the doc-group's "document · N
             chars" preview re-homed to the line's END (the §144 squeeze
             never returns). The folder/tags meta yields in query mode. */
          <span className="flex min-w-0 flex-1 flex-col" style={{ gap: "calc(var(--space-1) / 2)" }}>
            <span className="flex min-w-0 items-center" style={{ gap: "var(--space-2)" }}>
              <span
                className="truncate"
                style={{ fontSize: "var(--text-sm)", fontWeight: "var(--weight-semibold)", flex: "1 1 auto", minWidth: 0 }}
              >
                <HighlightText text={row.name} ranges={row.match.nameRanges} />
              </span>
              {row.match.fieldKind && !row.match.contentSnippet ? (
                <span style={{ marginInlineStart: "auto", flexShrink: 100, minWidth: 0, display: "flex" }}>
                  <MatchChip kind={row.match.fieldKind} />
                </span>
              ) : null}
              {row.kind !== "group" ? (
                /* The preview (the masked value / the folder's subtree
                   count — what a click copies or drills) stays on line 1's
                   end for item and folder rows, cap ×3 beside a chip (the
                   S4 compact rule); a GROUP row's preview re-homes to the
                   snippet line below. */
                <span
                  className="t-value t-muted truncate"
                  dir="auto"
                  style={{ fontSize: "var(--text-xs)", flexShrink: 1, maxWidth: "calc(var(--space-6) * 3)" }}
                >
                  {row.preview}
                </span>
              ) : null}
            </span>
            {row.match.snippet !== null ? (
              <span className="flex min-w-0 items-center" style={{ gap: "var(--space-2)" }}>
                {/* S4 M3: the ANCHORED snippet (search-row-bits, shared with
                    the manager's row) — the keyword rides a shrink-0 mark and
                    stays VISIBLE at every width (the plain truncate clipped
                    the window BEFORE the keyword — the pixel re-VLM catch);
                    the doc-group's count follows as fixed meta. */}
                <AnchoredSnippet
                  text={row.match.snippet}
                  ranges={row.match.snippetRanges}
                  className="t-muted"
                  style={{ fontSize: "var(--text-xs)", flex: "1 1 auto", minWidth: 0 }}
                />
                {row.kind === "group" && row.preview !== "" ? (
                  /* S4 M3 (the popup re-VLM's find): the doc-group's count
                     rides the snippet line's END as FIXED meta (flexShrink 0,
                     the manager's own rule) — the shrink+cap truncated
                     "document · 416 chars" to "document ·…" while the
                     snippet flexed past it. The snippet (flex 1 1 auto)
                     truncates first; the count never yields. */
                  <span className="t-value t-muted" dir="auto" style={{ fontSize: "var(--text-xs)", flexShrink: 0 }}>
                    {row.preview}
                  </span>
                ) : null}
              </span>
            ) : null}
          </span>
        )}
        {!row.match ? (
          <span
            className="t-value t-muted truncate"
            dir="auto"
            style={{ fontSize: "var(--text-xs)", maxWidth: "calc(var(--space-6) * 5)" }}
          >
            {row.preview}
          </span>
        ) : null}
        {/* Folders drill instead of copying (v1.11.0 §51) — the glyph says
            which: chevron for folders, clipboard for everything else. */}
        {row.kind === "category" ? (
          <Ix icon={ChevronRight} size="sm" style={{ color: i === selIdx ? "var(--color-accent-text)" : "var(--text-muted)" }} />
        ) : (
          /* UX Round 6 (A1): the conventional copy glyph (the overlapping
             squares) at the smPlus step — the glyph swap's third surface. */
          <Ix
            icon={Copy}
            size="smPlus"
            style={{ color: i === selIdx ? "var(--color-accent-text)" : "var(--text-muted)" }}
          />
        )}
      </div>
    );
  };

  return (
    <div
      id="clavis-popup-list"
      role="listbox"
      aria-label={t.quick.resultsAria}
      /* S4: the state marker (invisible, no chrome): "results" only while
         the query carries a word — the empty query renders the attribute
         away entirely, so the Recent/Favorites list keeps today's DOM
         byte-for-byte (M1). The pins and the VLM gates anchor on it. */
      data-clavis-search-state={query.trim() !== "" ? "results" : undefined}
      className="clavis-popup-rows clavis-scroll flex flex-col"
      style={{ gap: 0, padding: "0 var(--space-2) calc(var(--space-1) / 2)" }}
    >
      {rows.map((row, i) => (
        <Fragment key={rowKeyOf(row)}>
          {headers.get(i) ? (
            <div className="clavis-pop-header" role="presentation">
              {headers.get(i)}
            </div>
          ) : null}
          {renderRow(row, i)}
        </Fragment>
      ))}
      {/* UX Round 4 S5 (U42): the honest footer — the cap hid `more`
          matches and this line says so (presentation-only: never an
          option, never selectable, never in the keyboard's wrap). */}
      {moreCount > 0 ? (
        <div className="clavis-pop-more" role="presentation">
          {t.quick.moreMatches(moreCount)}
        </div>
      ) : null}
      {rows.length === 0 ? (
        noData ? (
          <button
            type="button"
            className="glass-row flex items-center"
            style={{ gap: "var(--space-2)", padding: "var(--space-1) var(--space-2)", minHeight: "var(--clavis-row-h)", cursor: "pointer" }}
            onClick={() => onCreateItem()}
          >
            <Ix icon={Search} size="sm" style={{ color: "var(--color-accent-text)" }} />
            <span className="t-muted" style={{ fontSize: "var(--text-sm)" }}>
              {t.nothing.emptyPopup}
            </span>
          </button>
        ) : drilling ? (
          <div className="flex items-center" style={{ gap: "var(--space-2)", padding: "var(--space-1) var(--space-2)", minHeight: "var(--clavis-row-h)" }}>
            <Ix icon={Search} size="sm" />
            <span className="t-muted" style={{ fontSize: "var(--text-sm)" }}>
              {t.nothing.found}
            </span>
          </div>
        ) : (
          <button
            type="button"
            className="glass-row flex items-center"
            /* S4: the queried zero-rows state carries its own marker — the
               pins and the VLM gates anchor on it (the create offer stays
               the popup's no-results affordance, untouched). */
            data-clavis-search-state={query.trim() !== "" ? "no-results" : undefined}
            style={{ gap: "var(--space-2)", padding: "var(--space-1) var(--space-2)", minHeight: "var(--clavis-row-h)", cursor: "pointer" }}
            onClick={() => onCreateItem(query.trim())}
          >
            <Ix icon={Search} size="sm" style={{ color: "var(--color-accent-text)" }} />
            <span className="t-muted" style={{ fontSize: "var(--text-sm)" }}>
              {t.nothing.foundCreate(query.trim())}
            </span>
          </button>
        )
      ) : null}
    </div>
  );
}
