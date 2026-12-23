/**
 * CLAVIS — S3 (2026-12-17): the search-row presentation bits.
 *
 * `HighlightText` renders one string with rune ranges painted in the
 * amber wash (`clavis-hl`, the Obsidian-style highlight). PURE
 * presentation: it receives already-safe text (a name, or a note
 * snippet derived by search-match.ts from the snapshot's own note plain
 * text) — it never derives anything itself, so nothing secret-derived
 * can reach the DOM through it.
 *
 * `MatchChip` is the quiet match-type label (Name / Key / Note / Folder /
 * Tag / Custom field — or the neutral "Matched in secret value" for
 * content-only hits; the label is the dictionary's, never the matched
 * text).
 */
"use client";

import type { CSSProperties } from "react";
import { useStrings } from "@/lib/clavis/i18n";
import type { HlRange, MatchFieldKind } from "@/lib/clavis/search-match";

/** Render `text` with `ranges` (rune indices) highlighted. */
export function HighlightText({ text, ranges }: { text: string; ranges: HlRange[] }) {
  if (ranges.length === 0 || text === "") return <>{text}</>;
  const runes = [...text];
  const parts: Array<string | { runes: string }> = [];
  /* Merge overlapping ranges so adjacent word highlights don't double-paint. */
  const sorted = [...ranges].sort((a, b) => a.start - b.start);
  const merged: HlRange[] = [];
  for (const r of sorted) {
    const last = merged[merged.length - 1];
    if (last && r.start <= last.end) last.end = Math.max(last.end, r.end);
    else merged.push({ ...r });
  }
  let cursor = 0;
  for (const r of merged) {
    if (r.start > cursor) parts.push(runes.slice(cursor, r.start).join(""));
    parts.push({ runes: runes.slice(r.start, r.end).join("") });
    cursor = r.end;
  }
  if (cursor < runes.length) parts.push(runes.slice(cursor).join(""));
  return (
    <>
      {parts.map((p, i) =>
        typeof p === "string" ? (
          <span key={i}>{p}</span>
        ) : (
          <mark key={i} className="clavis-hl">
            {p.runes}
          </mark>
        ),
      )}
    </>
  );
}

const CHIP_KINDS: readonly { kind: MatchFieldKind; key: keyof ReturnType<typeof useStrings>["search"]["matchedIn"] }[] = [
  { kind: "name", key: "name" },
  { kind: "key", key: "key" },
  { kind: "note", key: "note" },
  { kind: "category", key: "category" },
  { kind: "tag", key: "tag" },
  { kind: "fieldName", key: "fieldName" },
  { kind: "content", key: "content" },
];

/** The quiet match-type label beside a search result's name. */
export function MatchChip({ kind }: { kind: MatchFieldKind }) {
  const t = useStrings();
  const row = CHIP_KINDS.find((c) => c.kind === kind);
  const label = row ? (t.search.matchedIn[row.key] as string) : null;
  if (label === null) return null;
  return (
    <span
      className="clavis-match-chip"
      /* The aria label speaks the chip's own text only — for a
         content-only hit that is the NEUTRAL label by construction
         (never the matched text, MASTER-SPEC "Secret handling"). */
      title={kind === "content" ? undefined : label}
      data-match-kind={kind}
    >
      {label}
    </span>
  );
}

/** UX Round 3 S4 M3 (U33): the ANCHORED snippet render — the keyword is
 *  the story and must stay VISIBLE at every width. The re-VLM's catch:
 *  a plain truncating span clipped the ±32-rune window BEFORE the
 *  keyword at the default list width (the mark laid out at x=502 inside
 *  a 127px span — the a11y text read "right" while the paint showed
 *  only the '=' run). The single-range window splits into
 *  prefix / keyword / suffix: the keyword rides a flex-shrink:0 mark
 *  (never clipped, never paid), the flanks truncate on their own
 *  ellipses — Obsidian's own row shape (the matched line, the match
 *  always in view). Multi-range input (defensive only — the Go envelope
 *  answers ONE first-match range, pinned) falls back to the whole-text
 *  HighlightText inside one truncating flank. PURE presentation, same
 *  safety contract as HighlightText. */
export function AnchoredSnippet({
  text,
  ranges,
  className,
  style,
}: {
  text: string;
  ranges: HlRange[];
  className?: string;
  style?: CSSProperties;
}) {
  if (ranges.length !== 1) {
    return (
      <span className={className ? `truncate ${className}` : "truncate"} dir="auto" style={style}>
        <HighlightText text={text} ranges={ranges} />
      </span>
    );
  }
  const r = ranges[0];
  const runes = [...text];
  const prefix = runes.slice(0, r.start).join("");
  const keyword = runes.slice(r.start, r.end).join("");
  const suffix = runes.slice(r.end).join("");
  return (
    <span className="flex min-w-0 items-center" dir="auto" style={style}>
      {prefix !== "" ? (
        <span className="truncate" dir="auto" style={{ flexShrink: 1, minWidth: 0 }}>
          {prefix}
        </span>
      ) : null}
      <mark className="clavis-hl" style={{ flexShrink: 0 }}>
        {keyword}
      </mark>
      {suffix !== "" ? (
        <span className="truncate" dir="auto" style={{ flex: "1 1 auto", minWidth: 0 }}>
          {suffix}
        </span>
      ) : null}
    </span>
  );
}
