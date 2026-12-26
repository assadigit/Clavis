/**
 * CLAVIS — one entry row in the manager's list column: the entry, shared
 * marker, instant-copy button (with its ✓ feedback beat) and pin toggle.
 * Moved move-only from entry-list.tsx in UI-audit round 1 Phase 11 (F-026);
 * the per-row copy feedback moved with it (identical behavior — only one
 * row is ever in the copied state, and the 1400 ms beat is unchanged).
 *
 * v1.13.0 (DECISIONS §55): item rows carry a full-editor launch button
 * (retired by Hotfix 2: the row's own open carries it) — the row
 * from the list opens the item in the big modal editor, no detour through
 * the tight inline editor first.
 *
 * S5 (2026-12-17, MASTER-SPEC "Manager hierarchy and item rows"): the
 * ACTION hierarchy lands here — Copy and Expand stay always-visible
 * (the plain clavis-row-action quiet-at-idle treatment, §129 R5, kept);
 * the Favorite joins the drag grip as a RARE action (clavis-row-rare):
 * transparent at idle with its space reserved (no layout shift), revealed
 * by globals.css on row hover, row focus-within (arrow-key focus lands
 * on the row div), row selection and the button's own keyboard focus —
 * keyboard-reachable by construction (pointer-events never gate focus).
 * The flat/search rows share this component; the S3 match-context
 * rendering (chips, highlighting, snippets) is untouched.
 *
 * UX Round 3 S4 (U33, spec §3.12): the QUERY row becomes the Obsidian
 * two-line shape — line 1: the name (highlighted, flexing) with the
 * match label at its END (quiet, shrinking first); line 2: the snippet
 * (content, note, or document) with the doc-group's "document · N
 * chars" count at the END (the §144 squeeze dies — the count and the
 * label never eat the name's width). A pure name match stays ONE line.
 * The plain flat rows (no query) and the tree rows stay byte-identical.
 *
 * HOTFIX U58 (2026-12-22, the owner's 447.png — DECISIONS §160): the
 * TREE rows join the ONE-LINE shape. The old demotion second line (U7's
 * count/chip home, U49's whisper home) RESERVED its space below the
 * name, so the two-line block centered on the row's cross axis and the
 * NAME rode ~8px ABOVE the icon tile's midline (measured live: −7.88px
 * on every group row, −11.19px on a shared item; folder rows and
 * tag-less item rows measured 0) — the owner's "project headings are
 * top aligned" find. One line everywhere in the tree: the group count
 * rides INLINE after the name (the folder rows' own "· N entries"
 * idiom), the item meta rides inline (the flat U37 idiom), and the
 * shared chip rides the name line like the flat rows — every heading
 * centers on its icon's midline BY CONSTRUCTION. The U49 whisper
 * semantics survive byte-identically (hover-only, 0.85 reveal, space
 * reserved inline — no layout shift); the QUERY rows keep their
 * two-line shape (the snippet line is content, U33's own rule).
 */
"use client";

import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { Check, Copy, Link2, Star } from "lucide-react";
import { EntryTile, Ix } from "../icons";
import { AnchoredSnippet, HighlightText, MatchChip } from "./search-row-bits";
import { useLocale, useStrings } from "@/lib/clavis/i18n";

/** The v1.18.0 tree hooks (§61): when present, the row renders as a flat-
 *  ARIA treeitem (role/level/expanded), gains the leading cluster (chevron
 *  + grip) and the indent, and mirrors the live drag state. Absent → the
 *  flat list row, byte-for-byte today's rendering. */
export interface TreeRowHooks {
  level: number;
  expanded?: boolean;
  leading?: ReactNode;
  indent: number;
  dragging?: boolean;
  droptarget?: boolean;
  transform?: string;
  transition?: string;
  /** D2 (the spacing round): this row starts a SECTION (folder, top-level
   *  group header, or the first row after a member run) — the 12px group
   *  separation (--space-3) rides its block start, logical so RTL mirrors. */
  sectionStart?: boolean;
}

/** UX Round 15 (the owner's ask — "the name should have been able to rename
 *  inline on the main list"): the row's inline rename state, owned by the
 *  list (EntryList) and threaded to the row; when the id matches, the row's
 *  name column renders an input in place of the name (Enter commits,
 *  Escape cancels, blur commits — the sidebar folder's own U39 pattern). */
export interface RowRenameState {
  kind: "item" | "group" | "folder";
  id: string;
  /** The right-clicked row's OWN DOM id (clavis-list-row-N) — an item can
   *  render TWICE in the tree (a folder child AND a group member); the
   *  rename belongs to the ONE row the owner right-clicked, so the input
   *  renders on that instance alone (two autoFocus inputs would steal
   *  each other's focus and the blur-commit would cancel the edit). */
  domId: string;
  draft: string;
  onChange: (v: string) => void;
  onCommit: () => void;
  onCancel: () => void;
}

/** The rename input — one shape for the entry rows and the tree's folder
 *  rows (the sidebar's U39 inline-title pattern, same-row swap). */
export function RowRenameInput({ rename, ariaLabel }: { rename: RowRenameState; ariaLabel: string }) {
  return (
    <input
      autoFocus
      className="glass-input"
      value={rename.draft}
      dir="auto"
      spellCheck={false}
      aria-label={ariaLabel}
      title={ariaLabel}
      style={{ fontSize: "var(--text-sm)", padding: "var(--space-1) var(--space-2)", minWidth: 0, flex: "1 1 auto" }}
      /* The row root's onMouseDown preventDefault would steal the focus —
         the input swallows the event first (the copy button's own trick). */
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      onFocus={(e) => e.target.select()}
      onChange={(e) => rename.onChange(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          rename.onCommit();
        } else if (e.key === "Escape") {
          e.preventDefault();
          rename.onCancel();
        }
      }}
      onBlur={() => rename.onCommit()}
    />
  );
}

export interface EntryRowData {
  kind: "item" | "group";
  id: string;
  name: string;
  meta: string;
  isSecret: boolean;
  pinned: boolean;
  shared: number;
  /** v1.6.0 (DECISIONS §44): a shared credential — defined once, added to
   *  any number of project groups (distinct from `shared`, the group-usage
   *  count). */
  isShared?: boolean;
  memberCount?: number;
  /** Document groups (§40) show their size instead of a member count. */
  isDocument?: boolean;
  docChars?: number;
  /** §128 W5: the picked emoji (§88) — rendered in the row's lead tile
   *  instead of the type glyph when present. */
  icon?: string;
  /** UX Round 2 §3.16/U21: the curated lucide name — renders ahead of
   *  the emoji in the lead tile (unknown names fall back silently). */
  iconName?: string;
  /** S3 (2026-12-17) + UX Round 2 S3 (U18/U19): the search-match context
   *  — present ONLY in the Manager's search-results state (the tree and
   *  the plain flat rows pass nothing and render byte-for-byte as
   *  before). Derived by lib/clavis/search-match.ts from the snapshot's
   *  own public fields plus — for non-secret, displayable content-only
   *  hits — the GO-derived snippet (bounded server text); a secret or
   *  masked content hit carries the neutral label, never matched text. */
  match?: {
    nameRanges: { start: number; end: number }[];
    snippet: string | null;
    snippetRanges: { start: number; end: number }[];
    fieldKind: "name" | "key" | "note" | "category" | "tag" | "fieldName" | "content" | null;
    /** U18/U19's split: the snippet is Go-derived content text — rendered
     *  INSTEAD of the match-type chip (the snippet is the story). */
    contentSnippet: boolean;
  };
}

/** UX Round 3 S4 M3 (U33, the VLM re-check's find): the shared chip
 *  itself — rendered identically at its four homes (the browse row's
 *  name line, the tree row's demoted second line, and — M3 — the flat
 *  QUERY row's second line, below the snippet or the meta), so the chip
 *  never again fights the name for line 1's width. */
function SharedChip({ t }: { t: ReturnType<typeof useStrings> }) {
  return (
    <span
      className="glass-chip inline-flex items-center"
      title={t.listRow.sharedTitle}
      style={{ gap: "calc(var(--space-1) / 2)", padding: "calc(var(--space-1) / 2) var(--space-2)", fontSize: "var(--text-xs)", color: "var(--brand-foreground)", minWidth: 0, overflow: "hidden", lineHeight: 1.2 }}
    >
      <Ix icon={Link2} size="sm" style={{ width: "var(--text-xs)", height: "var(--text-xs)", flexShrink: 0 }} />
      {/* D5 (§190, the VLM round's genuine find): the chip YIELDS before the
          name dies. At the default 336px list the chip's old shrink-0 (71px
          never-yield) + the meta's 100-weight shrink starved the name span
          to 0px — the shared item's row rendered with NO name text at all
          (measured: name w=0, chip overflows its own lane 7px; present in
          the D0 baseline — pre-existing since U58's one-line rework). The
          chip now shrinks gracefully (its label truncates, the icon never
          yields) and the name keeps its identity. */}
      <span className="truncate" style={{ minWidth: 0 }}>{t.listRow.shared}</span>
    </span>
  );
}

export function EntryListRow({
  row,
  index,
  selected,
  readOnly,
  registerRef,
  onSelect,
  copyEntry,
  togglePin,
  tree,
  rename,
}: {
  row: EntryRowData;
  index: number;
  selected: boolean;
  readOnly: boolean;
  /** The row registers itself so arrow-key navigation can focus it. */
  registerRef: (el: HTMLDivElement | null) => void;
  onSelect: (sel: { kind: "item" | "group"; id: string }) => void;
  /** Instant copy: returns true when the value reached the clipboard. */
  copyEntry: (kind: "item" | "group", id: string) => Promise<boolean>;
  togglePin: (kind: "item" | "group", id: string, pinned: boolean) => void;
  /** v1.13.0 (§55): open this item in the full-modal editor. Provided for
   *  item rows only — group rows never see the button. */
  /** v1.18.0 (§61): the tree rendering hooks — absent in the flat list. */
  tree?: TreeRowHooks;
  /** UX Round 15: this row's inline rename state (present only when THIS
   *  row is the one being renamed). */
  rename?: RowRenameState;
}) {
  const t = useStrings();
const { digits } = useLocale();
  const [copied, setCopied] = useState(false);
  /* The ✓ feedback beat (1400 ms) — moved verbatim from the list. */
  useEffect(() => {
    if (!copied) return;
    const t = window.setTimeout(() => setCopied(false), 1400);
    return () => window.clearTimeout(t);
  }, [copied]);

  const rowStyle: CSSProperties = {
    gap: "var(--space-3)",
    /* D2 (the spacing round): the TREE rows' vertical padding halves
       (space-2 → space-1) so the content stack (tile + padding + 1px
       borders) sits UNDER the height floors below — rows render the
       token height deterministically in long lists AND short ones (the
       pre-D2 squeeze — rows shrinking to the floor when the list
       scrolled, growing to natural ~54px when it didn't — dies with the
       floor-bigger-than-content construction). The FLAT rows keep their
       byte-identical 8px/12px padding (a different surface, the D0
       audit's own boundary). */
    padding: tree ? "var(--space-1) var(--space-3)" : "var(--space-2) var(--space-3)",
    /* U7 (UX Round 2, S2): the indent step halves (space-2 → space-1 per
       level) with a floor at depth 3 — a two-word name (~14 chars) at
       depth 1 buys back the width it needs at the default 1000×680. The
       flat rows (no tree hooks) keep their plain padding, byte-identical. */
    paddingInlineStart:   /* logical (§120): the tree indent mirrors in RTL */
      tree && tree.indent > 0
        ? `calc(var(--space-3) + ${Math.min(tree.indent, 3)} * var(--space-1))`
        : undefined,
    /* D2: the tree's two-tier heights — the group HEADER rows ride
       --tree-header-min-h (the pack's ~42px header target, content stack
       32px tile + 2×4 padding + 2px border = 42 exactly, deterministic)
       and the ITEM rows ride --tree-row-min-h (46; the 34px --tree-tile
       stack = 44 ≤ 46). The flat list's rows stay exactly as they were
       (the tree-only hooks carry the change; §129 R5's taller-tree
       intent, now two-tier). */
    minHeight: tree
      ? row.kind === "group"
        ? "var(--tree-header-min-h)"
        : "var(--tree-row-min-h)"
      : "calc(var(--space-4) + var(--space-4))",
    /* D2: the section separation — 12px (--space-3) above section-start
       rows (folders, group headers, the first row after a member run);
       the rows within a group stay flush with their 1px hairlines. */
    ...(tree?.sectionStart ? { marginBlockStart: "var(--space-3)" } : {}),
    borderRadius: 0,
    transform: tree?.transform,
    transition: tree?.transition,
    opacity: tree?.dragging ? 0.85 : undefined,
  };

  return (
    <div
      ref={registerRef}
      id={`clavis-list-row-${index}`}
      /* UX Round 14 (A7): the delegated context menu reads the row's
         identity from the DOM (the list container owns the handler;
         TreeView's internal row order never reaches the parent). */
      data-clavis-kind={row.kind}
      data-clavis-id={row.id}
      role={tree ? "treeitem" : "listitem"}
      aria-level={tree?.level}
      aria-expanded={tree?.expanded}
      aria-current={selected ? "true" : undefined}
      tabIndex={-1}
      data-selected={selected ? "true" : "false"}
      data-droptarget={tree?.droptarget ? "true" : undefined}
      data-dragging={tree?.dragging ? "true" : undefined}
      className="glass-row clavis-focusable flex cursor-pointer items-center"
      style={rowStyle}
      onMouseDown={(e) => e.preventDefault()}
      onClick={() => onSelect({ kind: row.kind, id: row.id })}
    >
      {tree?.leading}
      {/* D2 (the spacing round): the tree's ITEM rows grow the tile to the
          pack's ~34px entry-icon target (--tree-tile) — the roomier step
          that centers in the 46px row (5px air a side). GROUP header rows
          keep the shared 32px family tile (their 42px header stack lands
          exactly), and the FLAT rows keep it byte-identically (a different
          surface, the D0 audit's own boundary) — a per-seat style pass,
          never a global .clavis-icon-tile change. */}
      <EntryTile
        kind={row.kind}
        isSecret={row.isSecret}
        icon={row.icon}
        iconName={row.iconName}
        style={tree && row.kind === "item" ? { width: "var(--tree-tile)", height: "var(--tree-tile)" } : undefined}
      />
      {rename ? (
        /* UX Round 15 (the owner's ask): the row's OWN inline rename — the
           name column swaps for the input (Enter commits, Escape cancels,
           blur commits; the chips/counts hide while renaming). */
        <RowRenameInput rename={rename} ariaLabel={t.common.rename} />
      ) : (
      <span
        className="flex min-w-0 flex-1 flex-col"
        style={{
          /* The column's 2px inner rhythm — the FLAT QUERY rows' two
             lines (U33's name + snippet) own it now; the tree rows are
             ONE line since HOTFIX U58 (the demotion second line that
             pushed the name off the icon's midline is retired). */
          gap: "calc(var(--space-1) / 2)",
          minWidth: 0,
        }}
      >
        <span className="flex items-center" style={{ gap: "var(--space-1)", minWidth: 0 }}>
          <span
            className="truncate"
            dir="auto"
            style={{
              fontSize: "var(--text-sm)",
              fontWeight: "var(--weight-medium)",
              /* S4 M3: shrink 0 + max-width 100% — the flex shrink
                 distribution left the name ~0.3px short of its content
                 and the ellipsis engaged on that hair ("FAKE GitHub
                 tok…" at the DEFAULT list width — the re-VLM's find,
                 pixel-verified at 6x). With shrink 0 the name's box never
                 drops below its content (the label wrapper's 100-weight
                 shrink absorbs the deficit), and max-width 100% keeps the
                 pathological over-long name truncating WITH the ellipsis
                 (the box caps at the line, the content overflows it). */
              flex: row.match ? "1 0 auto" : tree ? "1 1 auto" : "0 1 auto",
              minWidth: 0,
              maxWidth: "100%",
            }}
          >
            {/* S3: in the search-results state the name's matched runes
                carry the amber wash (HighlightText); otherwise the plain
                name, byte-for-byte today's rendering. UX Round 3 S4: the
                name FLEXES and the label shrinks first (the Obsidian row
                breathes — the name is the row's identity; the §144
                squeeze dies with the count re-homed below). */}
            {row.match ? (
              <HighlightText text={row.name} ranges={row.match.nameRanges} />
            ) : (
              row.name
            )}
          </span>
          {/* U7 (UX Round 2, S2) demoted the chip to a second line on
              tree rows; HOTFIX U58 (2026-12-22) SUPERSEDED that — the
              reserved second line pushed the name ~8px off the icon's
              midline, so the chip rides the name line in BOTH browse
              homes (flat + tree, the flat row's own shape since S2).
              An active state is information, not noise (the pinned
              star's own rule) — always visible, never whispered. The
              QUERY rows keep the UX Round 3 S4 M3 demotion below (the
              §144 squeeze). */}
          {row.isShared && !row.match ? (
            <SharedChip t={t} />
          ) : null}
          {/* HOTFIX U58: the tree group's count rides INLINE after the
              name — the folder rows' own "· N entries" idiom, mirrored
              (the middot is punctuation only, aria-hidden like the
              folder row's own) — as a reserved-width clavis-row-meta
              whisper (U49's hover-only semantics byte-identical; the
              reveal paints in place, no layout shift). The count never
              yields (shrink 0, nowrap) — the name truncates around it,
              exactly like the folder rows above.
              UX Round 6 (A2, the owner's ask): the DOCUMENT group's
              character meta DIES — no "document · N chars" in any tree
              row, any state (idle, hover, selected); a member group
              keeps its "N items" count, a folder keeps its entries. */}
          {/* Round 9 (xx.png, the owner's ask): a memberless group shows
              NO count — "0 items" is noise; the count renders only when
              something is there to count. */}
          {tree && row.kind === "group" && !row.isDocument && (row.memberCount ?? 0) > 0 ? (
            <span
              className="t-muted clavis-row-meta"
              dir="auto"
              style={{
                fontSize: "var(--text-2xs)",
                lineHeight: "var(--leading-2xs)",
                flexShrink: 0,
                whiteSpace: "nowrap",
              }}
            >
              <span aria-hidden>·</span>{" "}
              {t.common.itemsCount(row.memberCount ?? 0)}
            </span>
          ) : null}
          {/* UX Round 4 S2 (U37): the browse rows' meta rides INLINE with
              the name — the meta (folder · tags) trails the name (and the
              shared chip when present) on ONE line at the 11px muted
              tier, marginInlineStart space-2 (literally "closer to the
              heading"), truncating FIRST via the high shrink weight — so
              the single line centers on the icon's midline BY
              CONSTRUCTION (the gg.png find: the two-line stack centered
              as a block and rode the title ~7px high). HOTFIX U58: the
              TREE rows join this inline shape — their meta keeps U49's
              hover whisper (clavis-row-meta; the flat rows' inline meta
              stays always-visible, byte-identical); the QUERY rows keep
              U33's two-line shape (the snippet line is content). */}
          {!row.match && row.meta !== "" ? (
            <span
              className={`truncate t-muted${tree ? " clavis-row-meta" : ""}`}
              dir="auto"
              style={{
                fontSize: "var(--text-2xs)",
                lineHeight: "var(--leading-2xs)",
                marginInlineStart: "var(--space-2)",
                flex: "0 100 auto",
                minWidth: 0,
              }}
            >
              {row.meta}
            </span>
          ) : null}
          {/* S3: the match-type chip. UX Round 3 S4 (U33): the label
              rides the END of line 1, quiet and SHRINKING FIRST (margin-
              InlineStart:auto pushes it to the row's end; the name flexes)
              — the Obsidian row shape: the name owns line 1. S4 M3: the
              shrink weight is 100 (vs the name's 1) and the pill itself
              ellipsizes — the label yields its width before the name
              truncates (the re-VLM's find at the default list width). The
              chip still never renders beside a content snippet (the
              snippet is the story — S3's rule); the doc-group's trailing
              count moved to line 2's end below (the §144 lever cashed).
              Absent in browse mode. */}
          {row.match && row.match.fieldKind && !row.match.contentSnippet ? (
            <span style={{ marginInlineStart: "auto", flexShrink: 100, minWidth: 0, display: "flex" }}>
              <MatchChip kind={row.match.fieldKind} />
            </span>
          ) : null}
        </span>
        {row.match && row.match.snippet !== null ? (
          /* S3: the safe snippet — the note plain text (search-match.ts
             draws it from the snapshot's own note), or — UX Round 2 S3
             (U18/U19) + Round 3 S4's widening (U33: secret values and
             document bodies included) — the bounded GO-derived content
             snippet. UX Round 3 S4: this is the Obsidian SECOND LINE —
             the doc-group's count re-homes to this line's END (after a
             truncatable snippet), so the count never eats the name's
             width again (the §144 squeeze); a member group keeps its
             count on the line too (the flat row's trailing count moved
             HERE from the name's line). */
          <span className="flex min-w-0 items-center" style={{ gap: "var(--space-2)" }}>
            {/* S4 M3: the ANCHORED snippet (search-row-bits) — the keyword
                rides a shrink-0 mark and stays VISIBLE at every width
                (the plain truncate clipped the window BEFORE the keyword
                at the default list width — the mark laid out at x=502
                inside a 127px span; the re-VLM's pixel catch). */}
            <AnchoredSnippet
              text={row.match.snippet}
              ranges={row.match.snippetRanges}
              className="t-muted"
              style={{ fontSize: "var(--text-xs)", flex: "1 1 auto", minWidth: 0 }}
            />
            {row.kind === "group" && !row.isDocument && (row.memberCount ?? 0) > 0 ? (
              /* UX Round 6 (A2): the doc group's character meta dies in
                 query rows too — a member group keeps its item count
                 (Round 9: never "0 items"). */
              <span className="t-muted" style={{ fontSize: "var(--text-2xs)", lineHeight: "var(--leading-2xs)", flexShrink: 0 }}>
                {t.common.itemsCount(row.memberCount ?? 0)}
              </span>
            ) : null}
            {/* S4 M3: the flat query row's shared chip demotes to the
                SNIPPET line's end (the same flexShrink:0 guarantee, after
                the truncatable snippet — the name's line stays chip-free). */}
            {row.isShared && !tree ? (
              <SharedChip t={t} />
            ) : null}
          </span>
        ) : row.kind === "group" && !tree && row.match && (row.memberCount ?? 0) > 0 ? (
          /* UX Round 3 S4: a QUERY group row with NO snippet (a pure name
             match) still re-homes its count to the second line's end —
             the count never returns to the name's line in query mode
             (the §144 rule is the QUERY row's width budget); the second
             line exists because the count rides it, with the meta line's
             folder/tags leading it (truncatable). */
          <span className="flex min-w-0 items-center" style={{ gap: "var(--space-2)" }}>
            {row.meta !== "" ? (
              <span className="truncate t-muted" style={{ fontSize: "var(--text-xs)", flex: "1 1 auto", minWidth: 0 }}>
                {row.meta}
              </span>
            ) : null}
            <span className="t-muted" style={{ fontSize: "var(--text-2xs)", lineHeight: "var(--leading-2xs)", flexShrink: 0 }}>
              {t.common.itemsCount(row.memberCount ?? 0)}
            </span>
          </span>
        ) : row.match && row.isShared && !tree ? (
          /* UX Round 3 S4 M3: the flat QUERY row's shared chip — a name
             match without a snippet re-homes it to a meta-led second
             line (exactly the tree row's demotion shape): the
             category·tags preview truncates ahead of the chip, so the
             name's line carries ONLY the name + the match label — the
             squeeze the VLM re-check caught at the default list width
             ("FAKE GI…") dies by construction. */
          <span className="flex min-w-0 items-center" style={{ gap: "var(--space-2)", fontSize: "var(--text-xs)" }}>
            {row.meta !== "" ? (
              <span className="truncate t-muted" style={{ fontSize: "var(--text-xs)", flex: "1 1 auto", minWidth: 0 }}>
                {row.meta}
              </span>
            ) : null}
            <SharedChip t={t} />
          </span>
        ) : null}
      </span>
      )}
      {row.shared > 0 ? (
        <span
          className="flex items-center t-muted"
          style={{ gap: "calc(var(--space-1) / 2)", fontSize: "var(--text-xs)", flexShrink: 0 }}
          title={t.listRow.usedInGroups(row.shared)}
        >
          <Ix icon={Link2} size="sm" />
          {digits(row.shared)}
        </span>
      ) : null}
      {row.kind === "group" && !tree && !row.match && (row.memberCount ?? 0) > 0 ? (
        /* U7 (UX Round 2, S2): the group's trailing count keeps its spot
            on the NAME's line only in the plain flat rows — tree rows
            demote it to the second line, and (UX Round 3 S4) QUERY rows
            re-home it to the snippet line's end (the §144 squeeze: the
            count never eats the name's width beside the match label).
            UX Round 4 S2 (U37): the flat row is ONE line now (the meta
            inline beside the name) — the trailing count rides that same
            line at the 11px tier, vertically centered with it. */
        <span
          className="t-muted"
          style={{
            fontSize: "var(--text-2xs)",
            lineHeight: "var(--leading-2xs)",
            flexShrink: 0,
            /* §129 R5: the trailing gap — meta/counts never touch the
               row-action icons (logical, so it trails in RTL too). */
            marginInlineEnd: "var(--space-2)",
          }}
        >
          {t.common.itemsCount(row.memberCount ?? 0)}
        </span>
      ) : null}

      {/* Hotfix 2 (the owner's ask): the full-screen affordance is REMOVED
          from the row — redundant beside the row's own open (click, Enter,
          double-click all open the editor). The copy button (square now)
          is the row's one bordered icon action. */}
      {/* Instant copy — one click, no round-trip through the editor.
          U14 (UX Round 2): the glyph reads ACCENT BLUE in both themes (the
          row's one colored action — grey read as disabled next to the
          accent star); the copied ✓ keeps its success-green beat and the
          S5 quiet-at-idle treatment is untouched (§129 R5). UX Round 15
          (the owner's shadow sweep): A1's --shadow-action elevation died
          — the row stays flat (the ONE shadowed button in the app is the
          detail heading cluster's Copy). */}
      <button
        type="button"
        className="clavis-btn clavis-btn-ghost clavis-focusable clavis-row-action clavis-btn-icon"
        aria-label={copied ? t.listRow.copiedAria(row.name) : row.kind === "group" ? t.listRow.copyAriaGroup(row.name) : t.listRow.copyAriaItem(row.name)}
        title={row.kind === "group" ? t.listRow.copyBlockTitle : t.listRow.copyTitle}
        style={{
          /* D2 (the design-system program's spacing round): the copy box
             steps DOWN to the pack's 32px visual control — --space-6,
             the scale's own 32 — with the md glyph centered (8px air a
             side, the Windows-standard 32px command square) and the
             COMPACT padding (space-1) so the stack (4+16+4+2px borders =
             26) sits under the box: the 32px box is honest, not
             overridden by its own padding. The whole square stays the
             hit target. UX Round 14 (A1, 1.png) drew the 36px square
             against the 36px row ("never exceed the row height") — the
             D2 rows are 46px, so the 32px box clears that ceiling with
             room to spare; the rows' breathing room now comes from the
             height floors, not the button box. The ghost/bare siblings
             (favorite, chevron) stay flat and untouched. */
          padding: "var(--space-1)",
          minWidth: "var(--space-6)",
          minHeight: "var(--space-6)",
          color: copied ? "var(--color-success-text)" : "var(--color-accent-text)",
          flexShrink: 0,
        }}
        onMouseDown={(e) => e.stopPropagation()}
        onClick={(e) => {
          e.stopPropagation();
          if (copied) return;
          void copyEntry(row.kind, row.id).then((ok) => {
            if (ok) setCopied(true);
          });
        }}
      >
        {/* UX Round 14 (A1): the glyph rides the md step — the box's own
            tier (md = 16px centered in the 32px square; the ✓ beat and the
            accent-blue reading are unchanged). */}
        <Ix icon={copied ? Check : Copy} size="md" />
      </button>
      {/* Favorite toggle (the pinned flag — SPEC §5.1 ranking + the
          Favorites view). S5: a RARE action — clavis-row-rare reveals on
          hover/focus/selection (globals.css); the PINNED state stays
          visible always (an active state is information, not noise — the
          pastel star reads at full strength, the selected-row precedent).
          Still role=switch + aria-checked, still keyboard-focusable when
          transparent (focus needs no pointer-events). */}
      <button
        type="button"
        className="clavis-btn clavis-btn-ghost clavis-focusable clavis-row-action clavis-row-rare clavis-btn-bare"
        role="switch"
        aria-checked={row.pinned}
        aria-label={row.pinned ? t.listRow.favoriteOff(row.name) : t.listRow.favoriteOn(row.name)}
        title={row.pinned ? t.listRow.unfavoriteTitle : t.listRow.favoriteTitle}
        disabled={readOnly}
        style={{
          padding: "var(--space-1)",
          flexShrink: 0,
          color: row.pinned ? "var(--color-active-icon)" : "var(--text-muted)",
        }}
        onMouseDown={(e) => e.stopPropagation()}
        onClick={(e) => {
          e.stopPropagation();
          togglePin(row.kind, row.id, !row.pinned);
        }}
      >
        {/* U5 (UX Round 2): the glyph FILLS when active — lucide's
            hardcoded fill="none" used to beat the old CSS fill on the
            button element, so a favorited star read as an outline.
            U24 (S3): the fill is the round's pastel active blue
            (--color-active-icon), not the CTA accent — a mode, not an
            action. Outline when inactive, filled when pinned. */}
        <Ix icon={Star} size="sm" fill={row.pinned ? "var(--color-active-icon)" : undefined} />
      </button>
    </div>
  );
}
