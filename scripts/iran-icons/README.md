# Iran Icons — the vendored sources

The "Iran Icons" pack's source files (the 2027-01-01 round, the owner's
order). `tools/generate-iran-pack.mjs` reads `<slug>.svg` (preferred),
`<slug>-color.svg` (the multicolor variant, tried first), or `<slug>.png`
(the raster fallback — the rare logo whose only usable source is a
designed raster) and emits `packages/app/src/ui/iran-pack.ts`. NEVER edit
the generated module by hand — rerun the script.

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
  mci.png (my mci), tapsi.png (تپسی), cafebazaar.png (کافه‌بازار),
  mobinnet.png (mobinnet.ir), dolateman.png (دولت‌من).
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
2. `node tools/generate-iran-pack.mjs` — it refuses on any problem
   (gradients, partial clips, unparsable paints, >250KB output) so a bad
   source never ships.
3. `bunx vitest run packages/app/src/core/iranPack.test.ts` — the data
   contract pins.
4. The harness `?stage=irancontact` page renders every mark on both
   wells for an eyeball pass.
