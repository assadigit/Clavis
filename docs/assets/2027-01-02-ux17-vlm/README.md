# UX Round 17 (desktop) — the VLM pass on the changed seats (2027-01-02)

The reviewer's record, the mobile §195 precedent: the prompts (summarized), the raw
responses (`*.json`, glm-5.3-flash through `z-ai vision`), and the lead's reading of
each. The inputs are the harness captures beside this folder
(`docs/assets/2027-01-02-ux17-*.png`, light/dark × en/fa, fake data).

## 1. The editor tile — `editor-tile.json`

**Prompt:** three captures of the detail panel (light, dark, fa/RTL), the 98px tile
with the trimmed mci mark; crispness, proportions, centering, clipping, overlap, the
Farsi mirroring, and whether the three show the same geometry.

**Reading:** crisp, proportioned, centered, no clipping or overlap, the tile aligned
with the title in all three; **the same geometry across the themes, a correct
horizontal mirror in Farsi.** Two notes, neither a defect of this round:
- the first run judged the light shot's mark "small-ish, ~50–60 % of the tile" while
  judging the two geometrically identical dark/Farsi shots "fills most of the tile" —
  model variance on one geometry. The fill is the spec's own ladder (a 60px glyph in
  the 98px seat, §238); a bigger glyph is one token if the owner wants it.
- **the dark theme shows a white patch behind the mci wordmark** — real, and by
  design of the shared rule: the mci / sepah / keshavarzi sources are marks on WHITE
  app-icon backgrounds; the trim crops to the mark's box ("white is whitespace") but
  the white INSIDE that box stays opaque, exactly as on the mobile (the files are
  byte-identical; the mobile's recorded boundary: "the raster marks render their
  designed colors and cannot take the ink flips"). The trim already shrank that patch
  from the whole tile (the untrimmed source was a white square) to the wordmark's box.
  A white-to-transparent interior pass would fork the shared rule on both apps at
  once — the owner's call, recorded in DECISIONS §239.

## 2. The picker grid — `picker.json`

**Prompt:** the Iran Icons tab in light and dark: consistent logo sizes, blur or
distortion, clipping, the scroll edge, overlapping text or tab misalignment,
contrast.

**Reading:** consistent sizing, no blur or distortion, no clipping, a clean scroll
with a partially visible last row, tabs and text aligned; **VERDICT: OK** in both
themes. One minor note: a few dark-coloured official marks read slightly low-contrast
on the dark background (their designed colors — the recorded boundary above).

## 3. The folder editor — `folder-editor.json`

**Prompt:** the "New folder" dialog in en and fa/RTL: the tile aligned with the name
field, the mirroring, the balance, any clipping or overlap.

**First run — DEFECTS, and they were real capture findings:** the 98px tile sat
flush under the dialog header (the Modal shell's body carries no top padding; the
old 38px input never showed it), and a lingering toast covered the name field in
the shot. **Fixed:** the folder editor body takes its own 16px top step (the inline
editors' value); the capture order was changed so no toast rides the shot.
**Second run — VERDICT: OK** in both directions: the tile and the field in one row
with clear space below the title, a correct mirror, balanced, no defect.

## 4. The pin cap toast — `pin-toast.json`

**Prompt:** the cap toast in en and fa: readable and intact, the Farsi joining,
whether starred rows group at the top of their section, other defects.

**Reading:** the toast readable with its icon and text intact, the Farsi text
correctly right-to-left with proper joining, **starred rows at the top of each
folder section above the unstarred ones**. The "defects" listed are the harness's
own furniture, not the app's: a toast overlaps the UI beneath it (how toasts work),
the harness's debug bar ("Dark · Simulate update · Update: failed") covers the last
rows (harness-only controls), and row names truncate in the harness's narrow list
column (the list column's floor). None is a product defect; none changed.
