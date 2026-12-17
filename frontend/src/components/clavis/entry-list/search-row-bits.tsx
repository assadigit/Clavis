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
