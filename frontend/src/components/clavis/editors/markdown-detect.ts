/**
 * CLAVIS — "Is this document Markdown?" — the pure detection layer of the
 * styled Markdown view (markdown-import-and-preview.md §6, session S2;
 * DECISIONS §217). One module, three exports, no React, no strings, no
 * side effects — the same rules will be ported to mobile (M1) later, so
 * everything here is plain text-in / boolean-out.
 *
 * D7: NO new stored fields — Markdown is detected from the content,
 * every time the document is read. Nothing here ever touches the store
 * or converts the stored text (D4: styling is display only).
 *
 * PUBLIC CONTRACT (fixed by the lead before the build — the panel, the
 * full editor and markdown-view.tsx all import exactly this):
 *   MARKDOWN_PREVIEW_LIMIT_BYTES — the tested size from §6's measurement
 *   isMarkdownDoc(text) — §6 "Is Markdown"
 *   splitFrontMatter(text) — the leading `---` block for the quiet
 *     "Properties" render, plus the byte-exact body for the renderer
 */
"use client";

import { isRichDoc } from "./rich-text";

/** §6's "above a tested size, open in Source with a 'Show preview'
 *  button" — 100 KB (102_400 UTF-8 bytes), the measured instant line
 *  (DECISIONS §217: a full styled mount of ~91 KB costs ~534 ms in
 *  Chromium; ~183 KB ~856 ms; the freeze zone starts around 366 KB /
 *  ~2 s). A 200 KB document therefore opens in Source. */
export const MARKDOWN_PREVIEW_LIMIT_BYTES = 100 * 1024;

/* ---- §6 "Is Markdown" — the detector rules, in the spec's order ---- */

/** A dotenv `KEY=value` line (§6's .env case): a key of letters, digits,
 *  `_`, `.`, `-` (first char a letter or `_`), optional spaces, then `=`. */
const KEY_VALUE_LINE = /^\s*[A-Za-z_][A-Za-z0-9_.-]*\s*=/;

/** An ATX heading line: up to 3 leading spaces, `#` to `######`, one
 *  space, then non-space content. `#nospace`, `####### seven` and
 *  `    # four spaces` are all NOT headings (§6 counts ATX only — a
 *  setext underline `=====` never matches). */
const ATX_HEADING = /^ {0,3}#{1,6} \S/;

/** A fenced-code line: up to 3 leading spaces, then ``` or ~~~ — "a line
 *  starting with", so an info string after the fence is allowed and an
 *  unclosed fence still signals Markdown. */
const FENCE_LINE = /^ {0,3}(?:```|~~~)/;

/** A list-item line: up to 3 leading spaces, then an unordered marker
 *  (`-`/`*`/`+`) or an ordered marker (digits + `.` or `)`, a space, then
 *  non-space content. `1.5 miles` is not an item (no space after the
 *  dot); `***` is not an item (no space after the marker). */
const LIST_ITEM = /^ {0,3}(?:[-*+] |[0-9]{1,9}[.)] )\S/;

/** A `**text**` pair with non-empty content, on one line. The content may
 *  not contain the delimiter char itself, so a horizontal rule (`***`,
 *  `_____`) or bare `**` never reads as a false bold. */
const BOLD_STAR = /\*\*[^*]+\*\*/;

/** The `__text__` twin of BOLD_STAR (underscore-strong). */
const BOLD_UNDERSCORE = /__[^_]+__/;

/** A blockquote line: up to 3 leading spaces, then `>` (§6 requires only
 *  "starting with" — `>quoted` with no space still quotes). */
const QUOTE_LINE = /^ {0,3}>/;

/** An inline text link `[text](url)`: non-empty bracket content, non-empty
 *  url, and the `[` not preceded by `!` — `![alt](url)` is an image, and
 *  an image carries no styling weight here. */
const INLINE_LINK = /(?:^|[^!])\[[^\]]+\]\([^)]+\)/;

/** A GFM table delimiter row: every non-space character of the line is
 *  `-`, `:` or `|`, with at least one dash and at least one pipe — so
 *  `---` (a rule, no pipe) and `|` (no dash) are not tables, but
 *  `| - | - |` and `---|---` are. */
function isTableDelimiterRow(line: string): boolean {
  const dense = line.replace(/\s/g, "");
  return dense.includes("-") && dense.includes("|") && /^[-:|]+$/.test(dense);
}

/** Detection lines: split on "\n" and drop one trailing "\r" per line, so
 *  a CRLF document is judged by the same rules as an LF one (CommonMark
 *  also reads `\r` as a line ending). splitFrontMatter does NOT do this —
 *  its body must stay byte-exact. */
function detectionLines(text: string): string[] {
  return text.split("\n").map((line) => line.replace(/\r$/, ""));
}

/** The five §6 "signs" of Markdown, counted DISTINCT (two list blocks are
 *  one sign; a list plus a bold is two). */
type MarkdownSign = "list" | "bold" | "quote" | "table" | "link";

/** §6's KEY=value block (the .env case): at least 2 `KEY=value` lines AND
 *  every non-empty line is a KEY=value line, a `#` comment, or blank. The
 *  strictness is the point — a Markdown document that merely embeds
 *  KEY=value lines inside prose or a fence has non-conforming lines, so
 *  it is NOT env-style and the heading/fence rules win for it, while a
 *  real .env file (keys + comments + blanks) is. */
export function isEnvStyleBlock(text: string): boolean {
  let keyValueCount = 0;
  for (const line of detectionLines(text)) {
    if (KEY_VALUE_LINE.test(line)) {
      keyValueCount += 1;
      continue;
    }
    const trimmed = line.trim();
    if (trimmed === "") continue; // blank
    if (trimmed.startsWith("#")) continue; // comment
    return false; // any other line (prose, fence, heading) breaks the block
  }
  return keyValueCount >= 2;
}

/** §6 "Is Markdown" — stubbed by the lead; filled in by S2 sub-agent A.
 *  Rules (the spec's words): true when the text is not rich, is not a
 *  KEY=value block, and has at least one heading (`#` to `######`
 *  followed by a space) or a fenced code block — or at least two
 *  different signs among list, bold, quote, table, link. */
export function isMarkdownDoc(text: string): boolean {
  if (text.length === 0) return false; // §6: empty is not Markdown
  if (isRichDoc(text)) return false; // rule 1 — rich documents are never Markdown
  if (isEnvStyleBlock(text)) return false; // rule 2 — the .env case
  const signs = new Set<MarkdownSign>();
  for (const line of detectionLines(text)) {
    if (ATX_HEADING.test(line)) return true; // rule 3 — one heading is enough
    if (FENCE_LINE.test(line)) return true; // rule 4 — one fence is enough
    if (LIST_ITEM.test(line)) signs.add("list");
    if (BOLD_STAR.test(line) || BOLD_UNDERSCORE.test(line)) signs.add("bold");
    if (QUOTE_LINE.test(line)) signs.add("quote");
    if (isTableDelimiterRow(line)) signs.add("table");
    if (INLINE_LINK.test(line)) signs.add("link");
  }
  return signs.size >= 2; // rule 5 — two or more DIFFERENT signs
}

/** The leading front-matter block (Obsidian-style `---` fences), for the
 *  quiet "Properties" render — stubbed by the lead; filled in by S2
 *  sub-agent A. `front` is the block BETWEEN the fences (null when the
 *  document does not start with a `---` fence or the block never
 *  closes); `body` is everything after the closing fence, byte-exact,
 *  or the whole text when there is no front matter. */
export function splitFrontMatter(text: string): { front: string | null; body: string } {
  // Split ONLY on "\n" — "\r" characters stay inside the lines so the
  // body (and front) round-trip byte-exact; nothing is ever trimmed off
  // either side of the body.
  const lines = text.split("\n");
  if ((lines[0] ?? "").trim() !== "---") {
    return { front: null, body: text }; // no opening fence — not front matter
  }
  let close = -1;
  for (let i = 1; i < lines.length; i += 1) {
    if (lines[i].trim() === "---") {
      close = i;
      break;
    }
  }
  if (close === -1) {
    // An unclosed `---` block is NOT front matter — the whole text is body.
    return { front: null, body: text };
  }
  const frontLines = lines.slice(1, close);
  return {
    // Empty front (the fences sit directly on each other) reads as null —
    // no Properties to show; a blank line between them is "".
    front: frontLines.length > 0 ? frontLines.join("\n") : null,
    body: lines.slice(close + 1).join("\n"),
  };
}
