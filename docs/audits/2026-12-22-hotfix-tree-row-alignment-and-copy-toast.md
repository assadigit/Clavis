# HOTFIX 1 — the tree's headings sit level; the copy toast stops hanging (2026-12-22)

> Agents: read AGENTS.md in the repo root first, and follow it for this whole task.

The owner's two-ask hotfix (their message + the 447.png screenshot, kept OUT of git per AGENTS §7; the findings live here, DECISIONS §160, and the re-shot captures in docs/assets/2026-12-22-hf1-*):

- **U58** "See the alignment of item headings. For example 'Github Token' is almost on middle align (relative to its icons) but project headings are top aligned, we need to make those consistent and middle aligned, so it looks more tidy."
- **U59** "the modal that shows for example 'copied clavis' after user copies something hangs there too much, it should show shorter."

## U58 — the mechanism (reproduced first, measured, then fixed)

**The screenshot's read (VLM, zoomed crops of 447.png).** Every PROJECT/GROUP row (Hibana, Currena, SportSignal, Elixir, Scribo, Second Brain, Clavis) showed its heading riding clearly ABOVE its icon tile's midline with dead space below; the ITEM rows (Github Token, the prompt rows) matched their icon's center. The one outlier reading — the folder rows' text "slightly below" — was resolution noise; the DOM measurement below is the truth.

**The geometry (harness, `?mode=manager`, 1000×680, measured live per row: name box center − icon box center).**

| Row kind | BEFORE | AFTER |
| --- | --- | --- |
| Folder ("Credentials") | 0.00 | 0.00 |
| Group ("FAKE Deploy set") | **−7.88** | **0.00** |
| Document group ("FAKE Credentials file") | **−7.88** | **0.00** |
| Item with tags ("FAKE GitHub token") | **−7.88** | **0.00** |
| Shared item (chip + tag) | **−11.19** | **0.00** |
| Item without meta ("FAKE Grafana token", "FAKE Mainframe") | 0.00 | 0.00 |

**Why:** the tree rows reserved a SECOND LINE below the name — the group rows ALWAYS (the member/document count, U7's demotion; U49 made it a hover whisper that keeps its space), the item rows whenever `meta` (folder · tags) was non-empty, the shared items for the chip. The row is `flex items-center`, so the TWO-LINE BLOCK centered on the row's cross axis — and the name line, occupying the block's top half, rode (second line + 2px gap) / 2 ≈ 7.9px above the icon tile's midline. The owner's "Github Token" (a folder item with no tags → `meta === ""` per tree.ts's §129 R5 folder suppression) had NO second line, so IT centered — hence "almost middle" on items vs "top aligned" on every project.

**Options considered:** (a) center the name and let the whisper line overflow below (overlaps the next row — rejected); (b) grow the row so both center (inconsistent row heights — rejected); (c) absolute-position the whisper (paints over the neighbor — rejected); (d) **ONE-LINE TREE ROWS** — the count rides INLINE after the name (the folder rows' own "· N entries" idiom), the meta rides inline (U37's flat-browse idiom, whispered per U49), the shared chip rides the name line (the flat rows' own shape since S2; an active state is information, the pinned star's rule) — the name then centers on the icon's midline BY CONSTRUCTION, every row kind identical. Chosen.

**The fix (entry-list-row.tsx):** the demotion second-line branches (U7's `tree && (group || isShared)` line, U37's tree meta line) are DELETED; the name line gains (1) the shared chip for every BROWSE home (`row.isShared && !row.match` — the QUERY rows keep the S4 M3 demotion, the §144 squeeze), (2) the tree group's count as a `clavis-row-meta` whisper span — "· N items" / "· document · N chars", the middot aria-hidden like the folder rows', `nowrap` + `shrink 0` so the count never yields (the folder rows' own guards), (3) the meta span for every browse home — the tree's copy carries the U49 whisper class, the flat's stays bare (byte-identical U37). The U49 reveal rules in globals.css are untouched (hover/focus-within/selection → 0.85, space reserved INLINE now — still zero layout shift). Folder rows, flat browse rows and flat query rows are byte-identical.

**Supersessions, on the record:** U7's demotion (UX Round 2 S2) — retired for the tree's counts/chips; U37's "tree rows keep the demotion second line" — retired; U49's whisper HOME moves from a second line to the inline spans (semantics identical). The tree's shared chip becomes always-visible (was whispered below) — the flat row's own idiom.

**Verification:** every AFTER delta 0.00 (15 rows, all kinds); hover probe — the count span "· 2 items" at computed opacity 0.85, 11px, SAME LINE as the name (both midlines 211.5px); captures light idle + light hover + dark idle + dark hover + the toast (docs/assets/2026-12-22-hf1-*), VLM-verified (centered, name-only at idle, the inline reveal, no layout jump, dark legible). One honest note: the harness's Rocket glyph (FAKE Deploy set) reads bottom-heavy INSIDE its 16px lucide box — an optical trait of that glyph, not the row layout (the box centers are identical by measurement; the same row's pre-fix capture rode 7.88px high as a SYSTEM, not a glyph trait).

## U59 — the copy toast's life

The "Copied Clavis." family (sonner toasts) rode the manager Toaster's 4000ms default. The fix: every copy-confirmation toast carries its own `{ duration: 1600 }` — the app's existing copied-feedback rhythm (the popup's 1600ms copied-state beat, the row buttons' 1400ms ✓ beat). Nine call sites: the manager's row copy (copiedEntry/copiedEntryLines — the owner's own example), the group editor's copy block / copy document (U52's corner button) / copy markdown, the item editor's copy, the member row's and the popup's secret-note copy, and the full document editor's formatted copy + its fallback. Errors and every other toast keep the Toaster defaults (4000 manager / 2500 popup) — measured live: the toast appears in 15ms and is GONE in 1875ms (1600 + sonner's ~275ms exit animation), down from ~4.3s.

## Gates

tsc + vite clean · vitest **678/678** (was 671 — +7 hotfix1 pins; the five superseded U7 pins and the U37/U49 pin comments reworked in place, the §138 convention; the five toast-arity assertions updated) · token lint clean · contrast 53/53 · string lint 106/0 · zero Go files in the diff (§143: CI's Windows leg covers the Go gates). No new UI strings (zero dictionary changes). Version: v1.35.1 (the §125 five-place stamp).
