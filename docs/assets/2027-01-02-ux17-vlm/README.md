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
  model variance on one geometry. The fill was the spec's own ladder (a 60px glyph
  in the 98px seat, §238); the owner's verdict on the capture — "it's small, make it
  much bigger" — moved the glyph to **80px** (§240; the second pass below).
- **the dark theme shows a white patch behind the mci wordmark** — real, and by
  design of the shared rule: the mci / sepah / keshavarzi sources are marks on WHITE
  app-icon backgrounds; the trim crops to the mark's box ("white is whitespace") but
  the white INSIDE that box stays opaque, exactly as on the mobile (the files are
  byte-identical; the mobile's recorded boundary: "the raster marks render their
  designed colors and cannot take the ink flips"). The trim already shrank that patch
  from the whole tile (the untrimmed source was a white square) to the wordmark's box.
  A white-to-transparent interior pass would fork the shared rule on both apps at
  once — the owner's call, recorded in DECISIONS §239. **The owner ordered it**
  ("a 'white becomes transparent' pass on both apps together") — done, §240; the
  second pass below reads the result.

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

## 5. The second pass — the 80px picture and the transparent paper (`editor-tile-80.json`, `picker-paper.json`, `folder-editor-80.json`)

The captures beside this folder are the SECOND walk (the same driver, the same
seats): the 80px glyph in the 98px seat (the owner's "make it much bigger") and the
white paper gone (the owner's order). The measures: the heading glyph and the
picked picture both **80×80** in the 98×98 seat, in all four themes; zero page
errors; the cap toast in both languages.

**The editor tile (`editor-tile-80.json`)** — four captures (the light header with
a lucide mark; the mci wordmark in dark, in light and in Farsi/RTL). **Reading:**
every image **OK** — the icon "fills the 98px tile well"; in dark "the blue
wordmark sits directly on the dark tile with **no white rectangle or white patch
behind it**"; crisp, centered, no clipping, clear of the title. One note: on the
dark tile the mci mark reads "only slightly small relative to the tile, but
acceptable" — the mark is a wide wordmark in a square (the ≥96 % pin is on its
LONGER axis; the short axis follows the mark's own proportions).

**The picker grid in dark (`picker-paper.json`)** — **VERDICT: DEFECT on image 1
(dark), and the defects were checked one by one against the DOM — none is the
paper pass's:** the reviewer saw "a white square behind a logo" and a "white-boxed"
mark. The cells were enumerated (`aria-label` per cell, raster vs vector): the
only white shapes in the dark grid are **vector marks whose own ink is white**
(Saderat, Mellat, Refah, Karafarin — their own colors) and **Tejarat's designed
blue square** (the full-bleed passthrough, by the shared rule — its white
circle sits INSIDE the blue square). Every one of the six TRIMMED rasters carries
**zero opaque paper** (`opaquePaperCount` = 0, pinned on both apps). What stays by
design: a mark's own light-gray ink — Sepah's silver crest keeps 38 % of its
opaque pixels in the 200–244 range (its designed tones, below the paper
threshold) — and the dark wordmarks (MobinNet) stay hard to read in dark mode
(the recorded boundary). The low-contrast note ("dark outlines are faint") is the
same boundary.

**The folder dialog (`folder-editor-80.json`)** — **OK in English**; in Farsi/RTL
the reviewer judged the tile "overflowing the dialog's right edge". **Measured
against the DOM: false** — the tile's right edge sits **25 px** inside the
dialog's right edge in RTL, exactly the mirror of the LTR layout (25 px from the
left edge), 81 px below the header in both. The reviewer's reading of the
mirroring itself ("correct") stands; nothing changed.
