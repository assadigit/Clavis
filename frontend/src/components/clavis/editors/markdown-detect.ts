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

/** §6's "above a tested size, open in Source with a 'Show preview'
 *  button" — 100 KB (102_400 UTF-8 bytes), the measured instant line
 *  (DECISIONS §217: a full styled mount of ~91 KB costs ~534 ms in
 *  Chromium; ~183 KB ~856 ms; the freeze zone starts around 366 KB /
 *  ~2 s). A 200 KB document therefore opens in Source. */
export const MARKDOWN_PREVIEW_LIMIT_BYTES = 100 * 1024;

/** §6 "Is Markdown" — stubbed by the lead; filled in by S2 sub-agent A.
 *  Rules (the spec's words): true when the text is not rich, is not a
 *  KEY=value block, and has at least one heading (`#` to `######`
 *  followed by a space) or a fenced code block — or at least two
 *  different signs among list, bold, quote, table, link. */
export function isMarkdownDoc(_text: string): boolean {
  return false; // S2 sub-agent A fills this in
}

/** The leading front-matter block (Obsidian-style `---` fences), for the
 *  quiet "Properties" render — stubbed by the lead; filled in by S2
 *  sub-agent A. `front` is the block BETWEEN the fences (null when the
 *  document does not start with a `---` fence or the block never
 *  closes); `body` is everything after the closing fence, byte-exact,
 *  or the whole text when there is no front matter. */
export function splitFrontMatter(_text: string): { front: string | null; body: string } {
  return { front: null, body: _text }; // S2 sub-agent A fills this in
}
