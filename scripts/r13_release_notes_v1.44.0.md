# v1.44.0 release notes — FLIGHT IN PROGRESS (Round 13 §172's release, 2026-12-24)

> **FLIGHT STATUS (2026-12-24 — this block is updated at the flight's close):**
> see the final HANDOFF block for the record. The shape, per the §125 ritual:
> the code commits pushed → CI green; the five-place stamp applied FRESH via
> `scripts/r13_version_stamp.py` (the §125 byte-safe pattern — the git diff
> shows exactly the five version lines) on a tree with the FULL gate set
> green; the stamp pushed, CI green again; the annotated tag v1.44.0 AT THE
> STAMP → the Release workflow → both artifacts re-downloaded and
> byte-verified → releases/latest → v1.44.0 → the title + full notes patched
> via the API.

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
- `Clavis-Portable-1.44.0.exe` — (filled at the flight)
- `Clavis-Setup-1.44.0.exe` — (filled at the flight)
