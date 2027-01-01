# The v1.59.1 walk-fix round — the VLM pass (2027-01-02)

The owner's walk report of v1.59.0 (three findings) is filed beside this folder as
`docs/assets/2027-01-02-v1591-walk-report-47.png` (the red square on it set the
picture's new size). The inputs are the harness captures beside it
(`2027-01-02-v1591-*.png`, fake data); the raw responses (`seats.json`,
`footer.json`, `footer-strip.json` when present) and the lead's reading of each.

## 1. The three seats — `seats.json`

**Prompt:** the mini window's footer (light), the clipboard-history list with its
new second-speaking ages, and the entry page's picture box (Farsi/dark).

**Reading:** the list **OK** — "the age labels read exact seconds ('3 sec ago',
'28 sec ago') … no clipping, overlap, or misalignment; the truncated row ends with
an ellipsis properly." The picture box **OK** — "fully contained … nicely
centered with even padding on all sides … proportionate to the container." The
footer image was shot wrong (the viewport capture caught the harness's own
controls bar, not the popup) — re-shot below.

## 2. The footer — `footer.json`

Three runs, two of them capture artefacts worth recording:

1. **The first two shots were the HARNESS's furniture, not the app** — the
   viewport shot cut the footer below the fold, and the panel shot caught the
   harness's controls bar (in `?mode=popup` the popup rides as a fixed overlay
   whose stage sits over the controls — a harness quirk, not an app defect; the
   driver now hides every harness control and clips to the popup's own panel).
2. **The clean shot** read the family right — "similar pill-shaped styling with
   icon+label", "icons roughly similar in size" — but judged the footer "clipped
   by the bottom edge". **Measured against the DOM: false.** All three buttons
   measure identically — top 849, bottom 885, height **36px**, icon **14px** —
   with **5px of panel below every button** and the label text 9px above its
   button's bottom edge; the footer ends 1px above the panel's bottom. Nothing
   is cut; the reviewer misread the tight 4–5px bottom padding of the footer's
   own design (the same padding it had before this round). Nothing changed.

**The decisive numbers for the owner's ask ("the same size as the others"), from
the DOM at every UI scale and both directions:** Normal (en, ltr): Edit 55×36 ·
Clipboard History 134×36 · Open Clavis 103×36, icons 14px — the footer's scroll
width equals its client width (438 = 438 of 440, no overflow). Farsi/RTL Normal:
70/116/106 × 36, icons 14px, no overflow. Small (×0.9): 61.8/105.8/96.8 × 32.4,
icons 12.6, no overflow (panel 396). Large (×1.1): 75.2/130.2/118.2 × 39.6,
icons 15.4, no overflow (panel 484). The full table lives in the session's
measures log (the walk driver `ux18-capture.mjs`'s output).

## 3. The ticking seconds (no image needed — the DOM)

Seeded copies, then a fresh one ~25 s later: the rows read "FAKE-fresh-copy-1 ·
**0 sec ago**" and "FAKE-api-key… · **25 sec ago**" at t0; 2.3 s later the same
rows read "**3 sec ago**" and "**28 sec ago**" — the labels count up live at the
second's own pace (the re-render beat moved from 30 s to 1 s). The owner's exact
case — 20 seconds must read apart from 50 — is pinned verbatim in
`popup/clipboard-history.test.tsx` (en "20 sec ago"/"50 sec ago", fa
«۲۰ ثانیه پیش»/«۵۰ ثانیه پیش»).
