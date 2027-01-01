# Iran Icons — the vendored sources

The "Iran Icons" pack's source files (the 2027-01-01 round, the owner's
order). `scripts/generate-iran-pack.mjs` reads `<slug>.svg` (preferred),
`<slug>-color.svg` (the multicolor variant, tried first), or `<slug>.png`
(the raster fallback — the rare logo whose only usable source is a
designed raster) and emits `frontend/src/components/clavis/editors/iran-pack.ts`.
NEVER edit the generated module by hand — rerun the script.

All logos are trademarks of their owners, shown for identification inside
a password manager (the bill-matching use). The app is not affiliated
with any of them.

## The sources

- **The MIT bank pack** — [houtanrocky/iranian-banks-react-icons](https://github.com/houtanrocky/iranian-banks-react-icons)
  (npm `@iran-utils/iranian-banks-icons-core@1.0.5`), MIT license: the
  48×48 color + mono variants of most banks and payment services
  (ملی، ملت، صادرات، سپه، تجارت، رفاه، مسکن، پارسیان، کارآفرین، سامان،
  سینا، خاورمیانه، اقتصاد نوین، پست‌بانک، توسعه صادرات/تعاون، مهر ایران،
  رسالت، سرمایه، شهر، دی، ایران زمین، انصار، قوامین، حکمت، کوثر، مهر
  اقتصاد، نور، کاسپین، گردشگری، ایران اروپه، ایران ونزوئلا، مرکزی،
  بلوبانک، بانکینو، فیوچربانک، آینده، شپرک، آسان‌پرداخت، سداد،
  زرین‌پال، پی‌پینگ، آی‌دی‌پی، زیبال، نکست‌پی، وندر، حسابیت، دیجی‌پی).
  NOTE: several of its marks are phototraces; this repo replaces the
  unreadable ones (below).
- **The MIT Iran Logo Kit** — [matrixteam403-hash/iran-logo-kit](https://github.com/matrixteam403-hash/iran-logo-kit)
  ("Persian Labs contributors", MIT license): tci (مخابرات), iran-post
  (پست), tipax (تیپاکس), gaz (گاز), barq (برق), ab-o-fazilab (آب و
  فاضلاب), mci (همراه اول), and the hand-vectorized bank variants that
  replaced five unreadable traces (parsian, karafarin, kosar, sarmayeh,
  caspian) + snapppay + cafebazaar's mono + aparat + myket.
- **The research agent's verified official-site files**: irancell.svg
  (irancell.ir — the yellow oval; its paint rides a CSS `<style>` class,
  which the generator resolves), myket.svg (myket.ir), digikala.svg,
  snapp.svg, tapsi.svg (worldvectorlogo), aparat.svg.
- **The designed app icons (raster fallbacks)** — Cafe Bazaar CDN, the
  banks'/brands' own published app icons: bank-sepah.png (همراه بانک
  سپه), bank-tejarat.png (تجارت), bank-keshavarzi.png (کشاورزی),
  mci.png (my mci), cafebazaar.png (کافه‌بازار), mobinnet.png
  (mobinnet.ir), dolateman.png (دولت‌من).
- **The orphan (UX Round 17's desktop half, 2027-01-01 — the mobile's §196
  twin):** a `tapsi.png` stood in the list above; the file was NOT the
  Tapsi logo (an unrelated "2021" globe graphic). On this repo the vector
  `tapsi.svg` was MISSING, so the globe was the mark the app showed for
  تپسی — worse than the mobile, where it was never consumed. Both copies
  deleted; the real `tapsi.svg` (worldvectorlogo — the mobile's shipped
  vector) now rides, so the pack's Tapsi mark is the wordmark. Six more
  UNUSED source rasters went with it — earlier downloads that the MIT-kit
  vectors later replaced (ab-o-fazilab, gaz, iran-post, tci, tipax — each
  with its .svg twin — and cafebazaar-color.png, the pre-trim Cafe Bazaar
  icon; all correct logos, none ever consumed). The generator now refuses
  any source raster no emitted raster owns and any shipped asset without
  an owner (the orphan class); the vitest pin holds the same invariant:
  the sources dir and the assets dir carry exactly the seven raster marks.
- **The white-space trim (UX Round 17 D3 — 2027-01-01)**: every raster
  above now rides `scripts/iran-trim.mjs` before it ships — content bbox
  (alpha < 10 or rgb ≥ 245 = whitespace) + 2% margin IN TOTAL onto a
  transparent 512 square; tejarat is full-bleed and passes through
  byte-untouched, the other six are trimmed (mci 69.1%×44.7% →
  98.8%×64.3%; cafebazaar 66.0%×69.1% → 94.7%×99.2%; sepah 69.9%×75.2% →
  91.4%×97.9%; keshavarzi 94.9%×62.7% → 98.0%×64.5%; dolateman
  95.9%×62.5% → 98.8%×64.5%; mobinnet 800×514 → a 512×512 square at
  98.4%×63.5%). Provenance unchanged — the same sources, trimmed; a raster
  under 96% post-trim coverage on its longer axis refuses the run. **The
  white paper becomes transparent** (the owner's order, 2027-01-02 — both
  apps): every pixel the trim calls paper is written transparent INSIDE the
  mark's box too, so mci / Sepah / Keshavarzi (marks designed on white) carry
  no white patch into the dark theme; the full-bleed tejarat is untouched.
  The seven shipped files are byte-identical to the mobile's (the module's
  encoder reproduces the mobile's pngjs recipe).
- **NOT FOUND this round**: سامانه ثنا (sana) — every reachable source
  is geo-blocked (sana.adliran.ir), rate-limited (Wikimedia, this
  sandbox's shared IP) or a third-party app's own art; shipping a wrong
  judiciary mark is worse than none. The row returns the day a source
  lands (one line in the generator's manifest + one file here).
  Dropped as unreadable-at-24px wordmarks: pay-ir, saman-kish.

## Licensing notes for the owner

1. Trademark use for identification (the bill-matching use) is standard;
   the app carries no affiliation claim.
2. The two icon packs are MIT — their license notices ride this file.
3. The research round flagged Tipax's Commons file as CC BY 4.0 — the
   file SHIPPED here is the MIT kit's variant instead (no attribution
   obligation beyond the kit's MIT notice).
4. The en-wikipedia TCI fair-use PNG was considered and NOT used — the
   MIT kit's vector is the shipped source.

## Replacing a source

1. Drop the new file in as `<slug>.svg` (or `<slug>.png` for a raster).
2. `node scripts/generate-iran-pack.mjs` — it refuses on any problem
   (gradients, partial clips, unparsable paints, >250KB output, a raster
   under the 96% post-trim coverage floor, an orphan raster or a stale
   asset) so a bad source never ships.
3. `cd frontend && bunx vitest run src/components/clavis/iran-trim.test.ts
   src/components/clavis/iran-icons.test.tsx` — the data contract pins.
4. The icon picker's «نمادهای ایرانی» tab renders every mark for an
   eyeball pass.
