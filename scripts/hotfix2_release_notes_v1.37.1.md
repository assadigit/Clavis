# v1.37.1 release notes — FLOWN (Hotfix 2, the owner's icon-border round, 2026-12-23)

> **FLIGHT STATUS (2026-12-23, the flight record — FLOWN, read me first):**
> **v1.37.1 IS LIVE** (Release 494835413, releases/latest → v1.37.1). The
> flight, in order: the hotfix commit 8f177a4 + the five-place stamp e5a7a4f
> (the full gate set green on the stamped tree: tsc+vite, vitest 678/678,
> token lint, contrast 53/53, string lint 106/0) → CI GREEN (run
> 51372944838) → the annotated tag v1.37.1 at e5a7a4f (the doubled-word
> check clean) pushed → the Release workflow GREEN (run 51373646040) → both
> artifacts re-downloaded and byte-verified against GitHub's own digests
> (Clavis-Portable-1.37.1.exe 14,584,320 bytes sha256 ee154b33…4222b7e1,
> PE32+ GUI x86-64; Clavis-Setup-1.37.1.exe 8,037,655 bytes sha256
> e2b78592…7da0df67, NSIS) → the release title + body patched from this
> draft → releases/latest → v1.37.1. §165's asks live in v1.37.1; the
> phone's §146 audit needed nothing.

Title (for the release's name field):

# v1.37.1 — Hotfix: square copy icons, no borders on the small icons, and the full-screen icon is gone

## Body (for the release's notes field):

The icon round you asked for, the day you asked for it. **Nothing about
your data changes: no migration, no format change, every existing vault
and backup opens exactly as before.**

## What's new

- **The copy icon's border is a SQUARE now.** It was a wide rectangle
  (the 36px button floor made it wider than tall) — every copy button
  now carries a true square outline fitted to the glyph.
- **The small icons lost their borders.** The pin, the "…" folder
  menus, the expand/collapse chevrons (sidebar + tree), the favorite
  star, and the small remove-field icon — all bare now, the way they
  were before the border round. Labeled buttons (Cancel, disclosure
  rows, "Full editor") keep their outlines.
- **The full-screen icon is gone from the rows.** It was redundant —
  clicking the row itself (or Enter, or double-click) opens the item;
  the detail panel's "Full editor" button stays as the way to the big
  window.

## Device checklist (the spot checks)

- Hover a row: the copy mark's outline is square; no full-screen icon
  next to it; the star and (on hover) the drag grip show bare.
- The sidebar: the folder pin, the "…" menu, and the expand chevrons
  have no boxes around them.
- Open an item: the detail's Copy keeps its square outline (labeled
  family); the editor's favorite star is bare.
- Both themes: labeled buttons still carry their hairline borders.

## Honest notes

- The square copy outline is 27×27 px — inside the 36px touch floor
  the labeled buttons keep. If your finger wants a bigger hit area on
  the row's copy, that's one line.
- The phone needs nothing this round: its small icons were already
  bare and it never had the full-screen icon (its audit is recorded).
