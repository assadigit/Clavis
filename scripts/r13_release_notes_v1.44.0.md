# v1.44.0 release notes — FLOWN (Round 13 §172's release, 2026-12-24)

> **FLIGHT STATUS (2026-12-24, the flight record — FLOWN, read me first):**
> **v1.44.0 IS LIVE** (Release 496113580, releases/latest → v1.44.0). The
> flight, in order: the code commits (43d324b · 032a6dc · 63c9df1 · a4f8c5c)
> pushed, CI GREEN (run 51587535963); the five-place stamp applied FRESH via
> `scripts/r13_version_stamp.py` (the §125 byte-safe pattern — the git diff
> showed exactly the five version lines) on a tree with the FULL gate set
> green (tsc+vite, vitest 713/713, token lint, contrast 61/61, string lint
> 110/0, gofmt, GOOS=windows vet, go test ./internal/...); the stamp 4f3043b
> pushed, CI GREEN again (run 51588438928); the annotated tag v1.44.0 AT THE
> STAMP → the Release workflow GREEN (run 51588884055) → both artifacts
> re-downloaded and byte-verified against GitHub's own digests (Portable
> 14,600,704 B sha256 5b9e89bd…34549; Setup 8,044,756 B sha256
> 8186a6c7…e3777) → releases/latest → v1.44.0 → the title + full notes
> patched via the API (the owner-voiced device checklist + the honest notes
> below).

## The notes (to patch to the release)

**UX Round 13 — the layout rebalance + the clear-recents button (2026-12-24).**

**What you'll notice**

- **The sidebar is wider and the middle list is narrower.** Your report: "the width of the sidebar is too narrow… we need to alternate that space with sidebar: sidebar has more width and central part less." The sidebar grows from 224px to 280px (folder names stop truncating, and you can now drag it up to 340px if you want it even wider), the middle list yields from 416px to 336px — and the editor on the right gains the difference.
- **The horizontal scrollbar under the editor's toolbar is gone.** The diagnosis: that scrollbar was the formatting toolbar's own overflow — the toolbar's tool set had grown to 14 tools and needed 445px, but the column only had 326px, so the last tools (emoji, undo, redo) sat off-screen behind a scrollbar. The toolbar now fits its row in one line at the default window size — every tool visible, no scrolling — while keeping the full-size 16px icons. The editor itself never needed to scroll; its toolbar did.
- **The Recent view has a Clear button, next to New.** Click it and the recents list empties (a small "Recents cleared." toast confirms). The next copy re-stamps what you use, so the list rebuilds itself with real use. Your per-item "times used" counts are kept — only the recency stamps are cleared.

**Device checklist (the owner's usual quick pass)**
1. Open the app at the default window size → the left sidebar is noticeably wider, the middle list narrower, the editor roomier.
2. Open any item with rich text (a prompt or note) → the formatting toolbar (B, I, U, S, alignment, lists, highlight, emoji, undo, redo, clear) shows ALL tools in one row — no horizontal scrollbar under it.
3. Grab the divider between the sidebar and the list and drag → the sidebar can now go up to 340px. Double-click the divider to return to the new defaults (280/336).
4. Click **Recent** in the sidebar → a **Clear** button sits next to **New** → click it → the list empties, the sidebar's Recent count drops to 0, the toast confirms.
5. Copy any item → it re-appears in Recent (one use re-stamps it).

**Honest notes**
- If you ever dragged the columns before, your saved widths still apply — double-click the divider between the columns to jump to the new defaults.
- Below the minimum window width (800px), the toolbar keeps its scroll floor as a last resort — at every normal width it fits whole.
- The clear keeps each entry's lifetime "times used" count (a fact about the entry, not the list); only the recency stamps die.
- The toolbar's icons stay at the full 16px — the row compacted its spacing, not its readability.

**Gates:** tsc+vite, vitest 713/713, token lint, contrast 61/61, string lint 110/0, gofmt, GOOS=windows vet, go test ./internal/... — all green on the stamped tree; harness-verified with the before/after layout probe (BEFORE: toolbar 445px in a 326px column, overflowing; AFTER: 336px in 350px, fits with 14px slack) and captures.

**Artifacts (byte-verified on re-download):**
- `Clavis-Portable-1.44.0.exe` — 14,600,704 bytes, sha256 `5b9e89bd…34549` (PE32+ GUI x86-64, verified on the re-downloaded file)
- `Clavis-Setup-1.44.0.exe` — 8,044,756 bytes, sha256 `8186a6c7…e3777` (NSIS, verified on the re-downloaded file)
