# The visual-identity asset commission (UX Round 14 / A9 — the list for the visual artist)

This is the repo's copy of the spec's Appendix A (`docs/specs/ux-round-14.md`). The artist draws to this list; a later round lands the assets here (`docs/assets/artist/`) and swaps them into the empty-state components in place.

## The style constants (every asset obeys these — the visual identity's contract)

- **Palette**: the app's own tokens — accent `#3B82F6` (the blue family), success `#10B981`, warning `#F59E0B`, danger `#EF4444`, the neutral grays of the light theme (`#F5F5F7` background family) — delivered as TWO sets: full-color (light backgrounds) + the dark-theme pair (brighter lines, the same hues).
- **Line weight**: 2px stroke on a 24-grid (the lucide family's own weight — the set must sit beside lucide icons without a weight clash).
- **Canvas**: the empty-state illustrations at 240×160 (3:2); the header/inline marks at 24×24 and 48×48.
- **Background: transparent, always** (the states sit on the app's own surfaces; no boxed backgrounds).
- **Format**: SVG (source) + a 2× PNG export per asset; both themes' line colors named in the file names (`-light`/`-dark`).

## The commission

| # | Seat | Subject | Canvas | Notes |
|---|------|---------|--------|-------|
| 1 | Empty TRASH view | a trash can, lid ajar, a card slipping in (the "gone but restorable" feel) | 240×160 | the current SVG's subject, redrawn |
| 2 | Empty FAVORITES view | a star, upright, a small sparkle companion | 240×160 | the current subject |
| 3 | Empty SHARED view | two cards overlapping, a share-arrow between | 240×160 | the owner's own example seat |
| 4 | Empty RECENT view | a clock face, hands at "just now", a card edge behind | 240×160 | |
| 5 | Empty SEARCH view | a magnifier over a card stack, the "nothing found" tilt | 240×160 | |
| 6 | Empty FOLDERS (new — the sidebar's empty tree) | an open folder, one card floating in | 240×120 | a NEW seat (today's sidebar has no empty state) |
| 7 | Empty NOTES (new) | a note card with a folded corner, a pencil resting | 240×160 | rides the note indicator's identity |
| 8 | The note indicator glyph (the meta mark) | a sticky-note silhouette, corner folded | 24×24 | must read at 12px in the meta line |
| 9 | The vault-locked / vault-closed marks | a vault door, closed (locked state) | 48×48 + 24×24 | the vault-switcher's states |
| 10 | The generate-password affordance | a wand + card, the spark | 24×24 | the editors' generate seats |
| 11 | The onboarding hero (new) | the app's key + card, one composition | 480×240 | the first-run pane (a future round's seat) |

*(Numbers 1–5 replace the current inline SVGs in place — the shipped set stays until this commission lands; 6–11 are new seats the code does not yet draw. The list serves both apps: the phone's empty states ride the same five subjects and will swap the same set in its own round.)*
