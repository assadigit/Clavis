> Agents: read AGENTS.md in the repo root first, and follow it for this whole task.

# Spec: batch import of .md / .txt files, with a styled Markdown view

Date: 2026-12-30 · Owner: Ali · Order: **desktop first (S1–S3), then mobile (M1–M2)**
Repos: `assadigit/Clavis` (desktop), `assadigit/clavis-mobile`

## 1. Problem

The owner keeps prompts as Markdown files. Getting 10 of them into a folder such as "prompt" is manual, and headings, lists and code blocks show as raw symbols.

From reading the code: `internal/store/import.go` sends `.md` files to `exchange.ParseMarkdown`, which returns `ErrNotClavisMarkdown` unless line 1 is `---`. So an ordinary `.md` file is skipped today. **S1 must reproduce this with a failing test before changing it.**

## 2. Decisions

| # | Decision | By |
|---|---|---|
| D1 | A document that looks like Markdown shows **styled** in the side panel | Owner |
| D2 | Full editor: **Edit is raw text, Preview is styled** | Owner |
| D3 | Duplicate names are decided in the **review list** | Owner |
| D4 | Styling is display only. Stored text is never converted. Copy returns the original, with `#` and `**` | Recommended default, owner may change |
| D5 | Full editor opens on Preview for a Markdown document, on Edit for an empty one | Recommended default |
| D6 | Each imported file becomes one **document entry** (`mode: document`) in the chosen folder, named after the file without its extension | Recommended default |
| D7 | **No new stored fields, no vault format change.** The other app strips fields it does not know, so Markdown is detected from the content | Engineering |

## 3. Out of scope

Live styling while typing · converting Markdown to Rich text · styling item values, notes or custom fields · subfolder import · export changes · syntax colouring in code blocks · loading images.

## 4. Import rules

1. Accepts `.md` and `.txt`, many at once. Limits: 100 files, 10 MB in total (reuse `importFolderMaxBytes`).
2. Text is stored as read. Only a UTF-8 BOM is removed. CRLF, blank lines and trailing newlines are kept.
3. A file that is empty, not valid text (contains NUL or U+FFFD after decoding) or over the limit is listed as "Can't import" with the reason. It never blocks the others.
4. A file with a valid Clavis header (`type: item` or `type: group`) is imported as that item or group (existing parser), into the chosen folder. The header's category is ignored here.
5. Any other front matter (for example Obsidian's) is part of the document and is kept.
6. In folder import, `.txt` always becomes a document, even if it looks like `KEY=value` lines.
7. **Settings → Data → Import**: a plain `.md` now imports as a document instead of being skipped. A file with a Clavis `type:` header that is broken is still reported, not silently turned into a document. All other behaviour there is unchanged.

### Duplicates
A duplicate is a live entry in the **same folder** with the same name, ignoring case. Two picked files with the same name also count.

| Case | Choices in the review list | Default |
|---|---|---|
| Same name, identical text | Skip · Keep both | Skip |
| Same name, different text, existing is a document | Skip · Replace · Keep both | Keep both |
| Same name, existing is not a document | Skip · Keep both | Keep both |

"Keep both" names the new one `name (2)`, `(3)`, and so on. "Replace" changes only the document text and `updatedAt`; icon, tags and pin stay. Add "apply to all duplicates".

### Safety
One pre-import backup, then one save for the whole batch: all or nothing. Read-only vaults cannot import. The app lock applies as it does to existing import verbs. File contents are never logged.

## 5. Desktop screens

**Where Import lives:** a button in the folder view header, and "Import files…" in the folder's right-click menu. P1: drag files from Explorer onto a folder (check that Wails 3.0.0-beta.33 supports file drop first; if it does not work reliably, record that and leave it out).

**Review window:** title "Import into <folder>"; one row per file (name, size, status: New / Duplicate / Can't import) with the duplicate choice on the row; primary button "Import N files"; Cancel. When there are no problems the window still shows, so the owner sees what will happen. After import: a toast with added, replaced, skipped. Picker cancelled: nothing happens.

**Side panel** (`group-editor/document-panel.tsx`), Markdown documents only:
- A `Preview | Source` switch, Preview by default, beside the Full editor button.
- Preview shows the **whole** document styled, scrolling inside the panel. It replaces the 2-paragraph preview.
- Source shows the raw editable text with Save and Cancel, at any length. The existing Plain/Rich switch appears only inside Source.

**Full editor** (`group-editor/document-full-editor.tsx`): `Edit | Preview` switch. Preview renders the current unsaved draft. Switching never changes or saves the text. The unsaved-changes guard still works.

Plain (non-Markdown) and Rich documents behave exactly as today.

## 6. Markdown detection and rendering

**Is Markdown** when the document is not rich, not a `KEY=value` block, and has at least one heading (`#` to `######` followed by a space) or fenced code block, or at least two different signs among: list, bold, quote, table, link. One pure function, unit tested, same rules on mobile.

**Renderer:** `react-markdown` + `remark-gfm` + `remark-breaks`, pinned versions released at least 14 days ago. New component `editors/markdown-view.tsx`. Record the dependency in `docs/DECISIONS.md`.

Must render: headings, bold, italic, strikethrough, ordered, unordered and task lists, quotes, inline code, fenced code (monospace, scrolls sideways, has its own copy button), tables, horizontal rules, front matter as a quiet "Properties" block.

Must hold:
- **XML-style tags such as `<instructions>` stay visible as text.** Prompts depend on this. Never render raw HTML; do not add `rehype-raw`; no `dangerouslySetInnerHTML`.
- Single line breaks show as line breaks.
- No network: images show their alt text; links show their address and do not navigate the app.
- Persian and English: each block uses `dir="auto"`, code blocks are always left to right, list and quote spacing uses logical (start/end) properties.
- Design tokens only; light and dark; `lint:tokens` and `check:contrast` pass.
- All new UI strings in `locales/en.ts` and `locales/fa.ts`.
- A 200 KB document opens without freezing. Measure it; above a tested size, open in Source with a "Show preview" button.

## 7. Sessions

Each session: one lead agent, sub-agents with separate files, then an **independent reviewer sub-agent** that did not write the code and checks every done-criterion. The lead fixes findings before closing. Commit and push after each milestone.

### S1 — Import engine (Go)
- Sub-agent A: parsing and limits in `internal/exchange` and a new `internal/store/folderimport.go`.
- Sub-agent B: new verbs `importFolderPreview` and `importFolderApply` (folder id, files, per-file choice) in `internal/service`.
- Sub-agent C: tests.
- Done when: the skip bug is reproduced then fixed; every row of §4 has a test; a 10-file batch makes exactly one backup and one save; imported text copies back identical; `go test ./internal/...` and vet pass.

### S2 — Styled view
- Sub-agent A: detection function and tests. Sub-agent B: `markdown-view.tsx` and styles. Sub-agent C: side panel and full editor wiring.
- Done when: §5 panel and editor rules and all of §6 pass, including tests for `<instructions>` tags, mixed Persian/English, a `.env`-style block not being styled, and unchanged behaviour for Plain and Rich documents.

### S3 — Import screens and release
- Sub-agent A: review window (new file, do not grow `manager.tsx`). Sub-agent B: header button, folder menu, strings. Sub-agent C: drag-and-drop (P1).
- Done when: importing 10 real-looking `.md` files into a folder works end to end; keyboard and axe tests pass; screenshots in light, dark and RTL are checked; all CI checks pass; version bumped in the five places; released per AGENTS.md.

### M1 — Mobile import (starts after S3)
- First: read `HANDOFF.md` and `DECISIONS.md` in clavis-mobile, copy this spec into `docs/`, and check where the redesign in `docs/redesign/SPEC.md` stands. Build on it, do not undo it.
- Port the §4 rules to `packages/core` with the same test cases as desktop (shared fixtures).
- Import button on the folder screen, reusing `expo-document-picker` and the pattern in `FilesImportSheet.tsx`.
- Done when: same rules, same results as desktop for the same files; the mobile repo's checks pass.

### M2 — Mobile styled view and release
- Parse with the same Markdown library family (`remark-parse` + `remark-gfm`) and draw with React Native components; no WebView. Check it runs under Hermes before building on it.
- Preview/Source on the document screen, Edit/Preview in `DocumentEditorSheet.tsx`, all §6 rules.
- Done when: verified in the harness in light, dark and RTL; say clearly what still needs a check on the real phone. Follow the mobile repo's own release rule (release only on the owner's word).

## 8. How we know it worked
- 10 prompt files are in the "prompt" folder in under 30 seconds.
- Copying any of them gives exactly the file's text.
- No `<tag>` or line of a prompt disappears in Preview.
