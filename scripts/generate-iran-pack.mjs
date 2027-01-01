#!/usr/bin/env node
/**
 * generate-iran-pack.mjs — the "Iran Icons" pack generator (the
 * 2027-01-01 round, the owner's order: a new icon division tailored for
 * Iranian users — every Iranian bank + the named organizations).
 *
 * THE SHAPE mirrors the brand pack (ui/brand-pack.ts, the desktop's
 * §173 generation-time discipline): flat path arrays normalized to the
 * 24×24 canvas, fills stored WITHOUT the "#" (the token lint's hex rule
 * passes by construction — the renderer adds it at draw time), one
 * dark-flip flag for near-black monochrome marks. The one extension: a
 * path may carry a STROKE instead of a fill (stroke-drawn logos keep
 * their stroke + width; the renderer draws both kinds).
 *
 * THE RASTER LANE (the raster fallback for the marks whose only source is
 * a designed raster — see the RASTER FALLBACK note below) rides the
 * WHITE-SPACE TRIM pass (UX Round 17 D3, scripts/iran-trim.mjs — the
 * mobile's tools/iran-trim.mjs ported, its encoder byte-compatible): a
 * pixel is whitespace iff alpha < 10 or (r,g,b) all >= 245; the content
 * bbox + a 2% margin (IN TOTAL) is rescaled onto a transparent 512x512
 * square (the longer axis fills the canvas; non-square content
 * letterboxes centered — mobinnet's 800x514); a FULL-BLEED raster
 * (content >= 99% on both axes — tejarat: the coloured background IS the
 * mark) passes through byte-untouched; any raster whose post-trim
 * coverage is < 96% of its longer axis REFUSES the run (an untrimmed
 * file can never ship again). The vitest pin
 * (frontend/src/components/clavis/iran-trim.test.ts) re-measures the
 * SHIPPED assets with the same module.
 *
 * THE ORPHAN GUARD (the mobile's §196 lesson): the raster lane only runs
 * when a slug carries NO vector, so a <slug>.png beside a <slug>.svg is
 * never consumed — it can only sit under a mark's name as a stray file
 * (a wrong "2021 globe" download sat under the Tapsi name for a whole
 * round). The run REFUSES any source raster no emitted raster owns and
 * any shipped asset without an owner.
 *
 * THE SOURCES live in scripts/iran-icons/<slug>.svg (vendored, one file
 * per mark, provenance + license in scripts/iran-icons/README.md). The
 * generator VALIDATES and NORMALIZES each source:
 *   - shapes → paths (rect/circle/ellipse/polygon/polyline/line, arcs
 *     pre-converted to cubic beziers),
 *   - group transforms composed and applied to every coordinate,
 *   - the union bounding box scaled + centered into 24×24 (each logo's
 *     own geometry decides — a trusted viewBox never centers an
 *     off-center mark),
 *   - fills/strokes inherited down the group stack, normalized to
 *     6-hex without '#'; named colors resolved from the small table;
 *     gradient/defs/use references REFUSED (the file is reported for
 *     manual treatment — the generator never guesses a color).
 *
 * Run from the repo root:   node scripts/generate-iran-pack.mjs
 * (or: bun scripts/generate-iran-pack.mjs)
 * The output is checked in (offline builds, no codegen in CI); rerun
 * only when re-curating the pack or replacing a source file.
 */

import { readdirSync, readFileSync, statSync, writeFileSync, copyFileSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { trimRaster, coverageLine, TRIM } from "./iran-trim.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const SRC_DIR = join(HERE, "iran-icons");
/* The raster marks (the honest fallback: the rare logo with NO reachable
 * vector source) land here as Metro-bundled assets — the generated
 * module carries their STATIC imports (Metro does not do dynamic
 * requires; the generator emits the import per PNG mark). */
/* The raster marks land in the frontend's public/ tree — the web answer
 * (the mobile's Metro static-import answer does not apply here): the
 * generated module carries the URL path, <img src> renders it. */
const PNG_ASSET_DIR = new URL("../frontend/public/iran-icons/", import.meta.url);
const OUT = new URL("../frontend/src/components/clavis/editors/iran-pack.ts", import.meta.url);

/* ── the curation table ─────────────────────────────────────────────────
 * slug → the Persian label (the a11y name + the primary search word),
 * the Latin label (the latin twin), the aliases (both languages). The
 * source resolution: scripts/iran-icons/<slug>-color.svg first (the
 * multicolor mark), scripts/iran-icons/<slug>.svg as the fallback (the
 * monochrome mark — the generator refuses gradients, so a gradient
 * color file falls back here). The Banks ride first, then the payment
 * services, then the organizations — the picker's single Iran chip
 * walks this order. Provenance (the URL each SVG came from) + license
 * notes live in scripts/iran-icons/README.md, keyed by slug. The set is
 * the pack the research round found (its MANIFEST.md is the map) —
 * banks incl. the digital banks + the 2025 merged-into-Sepah five
 * (their marks stay recognizable picks), the central bank, the national
 * payment network, and the owner's organization list («تبسی» read as
 * «تپسی» Tapsi — the owner confirmed at the round's A/B ask). */
const BANKS = [
  ["bank-melli", "بانک ملی ایران", "Bank Melli Iran", ["melli", "ملی", "bmi"]],
  ["bank-sepah", "بانک سپه", "Bank Sepah", ["sepah", "سپه"]],
  ["bank-saderat", "بانک صادرات ایران", "Bank Saderat Iran", ["saderat", "صادرات", "bsi"]],
  ["bank-tejarat", "بانک تجارت", "Tejarat Bank", ["tejarat", "تجارت"]],
  ["bank-mellat", "بانک ملت", "Mellat Bank", ["mellat", "mellet", "ملت", "bmeli"]],
  ["bank-refah", "بانک رفاه کارگران", "Refah Bank", ["refah", "رفاه", "رفاه کارگران"]],
  ["bank-maskan", "بانک مسکن", "Bank Maskan", ["maskan", "مسکن"]],
  ["bank-parsian", "بانک پارسیان", "Parsian Bank", ["parsian", "پارسیان"]],
  ["bank-pasargad", "بانک پاسارگاد", "Pasargad Bank", ["pasargad", "پاسارگاد"]],
  ["bank-karafarin", "بانک کارآفرین", "Karafarin Bank", ["karafarin", "کارآفرین"]],
  ["bank-saman", "بانک سامان", "Saman Bank", ["saman", "سامان"]],
  ["bank-sina", "بانک سینا", "Sina Bank", ["sina", "سینا"]],
  ["bank-khavarmianeh", "بانک خاورمیانه", "Middle East Bank", ["khavarmianeh", "khavar mianeh", "خاورمیانه"]],
  ["bank-eghtesad-novin", "بانک اقتصاد نوین", "Eghtesad Novin Bank", ["eghtesad novin", "eghtesad", "اقتصاد نوین", "en bank"]],
  ["bank-tose-saderat", "بانک توسعه صادرات", "Export Development Bank", ["tose saderat", "توسعه صادرات", "edbi"]],
  ["bank-tose-taavon", "بانک توسعه تعاون", "Tose Taavon Bank", ["tose taavon", "tosee taavon", "توسعه تعاون"]],
  ["bank-taavon-eslami", "بانک تعاون اسلامی", "Tose Eslami Bank", ["taavon eslami", "تعاون اسلامی"]],
  ["bank-keshavarzi", "بانک کشاورزی", "Keshavarzi Bank", ["keshavarzi", "کشاورزی", "agriculture bank"]],
  ["bank-sanat-madan", "بانک صنعت و معدن", "Sanat o Madan Bank", ["sanat madan", "sanat o madan", "صنعت و معدن", "صنعت"]],
  ["bank-mehr-iran", "قرض‌الحسنه مهر ایران", "Mehr Iran Bank", ["mehr iran", "mehr", "مهر", "قرض الحسنه", "qarz al hasaneh"]],
  ["bank-resalat", "قرض‌الحسنه رسالت", "Resalat Bank", ["resalat", "رسالت", "قرض الحسنه"]],
  ["bank-sarmayeh", "بانک سرمایه", "Sarmayeh Bank", ["sarmayeh", "سرمایه"]],
  ["bank-shahr", "بانک شهر", "Shahr Bank", ["shahr", "شهر"]],
  ["bank-post", "پست بانک ایران", "Post Bank of Iran", ["post bank", "پست بانک", "پست‌بانک"]],
  ["bank-day", "بانک دی", "Day Bank", ["day", "dey", "دی"]],
  ["bank-iran-zamin", "بانک ایران زمین", "Iran Zamin Bank", ["iran zamin", "ایران زمین"]],
  ["bank-ansar", "بانک انصار", "Ansar Bank", ["ansar", "انصار"]],
  ["bank-ghavamin", "بانک قوامین", "Ghavamin Bank", ["ghavamin", "قوامین"]],
  ["bank-hekmat", "بانک حکمت", "Hekmat Bank", ["hekmat", "حکمت"]],
  ["bank-kosar", "بانک کوثر", "Kosar Bank", ["kosar", "کوثر"]],
  ["bank-mehr-eghtesad", "بانک مهر اقتصاد", "Mehr Eghtesad Bank", ["mehr eghtesad", "مهر اقتصاد"]],
  ["bank-noor", "مؤسسه اعتباری نور", "Noor Credit Institution", ["noor", "نور"]],
  ["bank-caspian", "مؤسسه اعتباری کاسپین", "Caspian Credit Institution", ["caspian", "کاسپین"]],
  ["bank-gardeshgari", "بانک گردشگری", "Tourism Bank", ["gardeshgari", "tourism", "گردشگری"]],
  ["bank-iran-europe", "بانک ایران اروپه", "Iran Europe Bank", ["iran europe", "iran eorope", "ایران اروپه"]],
  ["bank-iran-venezuela", "بانک ایران و ونزوئلا", "Iran Venezuela Bank", ["iran venezuela", "ایران و ونزوئلا"]],
  ["bank-ayandeh", "بانک آینده", "Ayandeh Bank", ["ayandeh", "آینده"]],
  ["bank-markazi", "بانک مرکزی", "Central Bank of Iran", ["markazi", "central bank", "مرکزی"]],
  ["blu-bank", "بلوبانک", "Blubank", ["blu", "blu bank", "بلو بانک", "بلوبانک"]],
  ["bankino", "بانکینو", "Bankino", ["bankino", "بانکینو"]],
  ["futurebank", "فیوچربانک", "Future Bank", ["future bank", "futurebank", "فیوچر بانک", "فیوچربانک"]],
];

/* The payment + financial services (the national network and the
 * well-known PSPs/gateways — the same Iranian user's daily marks). */
const FINTECH = [
  ["shaparak", "شپرک", "Shaparak", ["shaparak", "شپرک", "شتاب", "شبکه پرداخت"]],
  ["asan-pardakht", "آسان‌پرداخت", "Asan Pardakht", ["asan pardakht", "آسان پرداخت", "آسان‌پرداخت"]],
  ["sadad", "سداد", "Sadad", ["sadad", "سداد"]],
  ["pasargad-pep", "پرداخت الکترونیک پاسارگاد", "Pasargad Electronic Payment", ["pasargad pep", "pep", "پرداخت الکترونیک پاسارگاد"]],
  ["zarrinpal", "زرین‌پال", "ZarinPal", ["zarinpal", "zarin pal", "زرین پال", "زرین‌پال"]],
  ["payping", "پی‌پینگ", "PayPing", ["payping", "pay ping", "پی پینگ", "پی‌پینگ"]],
  ["idpay", "آی‌دی‌پی", "IDPay", ["idpay", "id pay", "آی دی پی", "آی‌دی‌پی"]],
  ["zibal", "زیبال", "Zibal", ["zibal", "زیبال"]],
  ["next-pay", "نکست‌پی", "NextPay", ["next pay", "nextpay", "نکست پی", "نکست‌پی"]],
  ["vandar", "وندر", "Vandar", ["vandar", "وندر"]],
  ["hesabit", "حسابیت", "Hesabit", ["hesabit", "حسابیت"]],
];

/* The organizations (the owner's list, 2027-01-01). The three utilities
 * carry their most recognizable national form. */
const ORGS = [
  ["tci", "مخابرات ایران", "Telecommunication Co. of Iran", ["mokhaberat", "telecom iran", "tci", "مخابرات", "تله‌کام"]],
  ["irancell", "ایرانسل", "Irancell", ["irancell", "اپراتور"]],
  ["mci", "همراه اول", "MCI Hamrahe Aval", ["mci", "hamrahe aval", "همراه اول", "اپراتور همراه"]],
  ["iran-post", "پست ایران", "Iran Post", ["post", "پست"]],
  ["tipax", "تیپاکس", "Tipax", ["tipax", "تیپاکس", "پست پیشرو"]],
  ["digikala", "دیجی‌کالا", "Digikala", ["digikala", "دیجی کالا", "دیجی‌کالا"]],
  ["digipay", "دیجی‌پی", "Digipay", ["digipay", "دیجی پی", "دیجی‌پی", "پرداخت"]],
  ["snapp", "اسنپ", "Snapp", ["snapp", "اسنپ", "تاکسی اینترنتی"]],
  ["snapppay", "اسنپ‌پی", "SnappPay", ["snapp pay", "snapppay", "اسنپ پی", "اسنپ‌پی"]],
  ["tapsi", "تپسی", "Tapsi", ["tapsi", "تپسی", "تبسی", "تاکسی اینترنتی"]],
  ["cafebazaar", "کافه‌بازار", "Cafe Bazaar", ["bazaar", "cafe bazaar", "کافه بازار", "کافه‌بازار", "بازار"]],
  ["myket", "مایکت", "Myket", ["myket", "مایکت"]],
  ["aparat", "آپارات", "Aparat", ["aparat", "آپارات", "ویدیو"]],
  ["ab-o-fazilab", "شرکت آب و فاضلاب", "Water & Wastewater Co.", ["ab fazilab", "water wastewater", "آب فاضلاب", "آبفا", "آب"]],
  ["barq", "شرکت برق", "Electricity Distribution Co.", ["barq", "tavanir", "electricity", "برق", "توانیر"]],
  ["gaz", "شرکت گاز", "National Iranian Gas Co.", ["gaz", "gas", "nigc", "گاز"]],
  ["mobinnet", "مبین‌نت", "MobinNet", ["mobinnet", "mobin net", "مبین نت", "مبین‌نت", "اینترنت"]],
  ["dolateman", "دولت‌من", "Dolateman", ["dolateman", "dolat man", "دولت من", "دولت‌من", "خدمات دولت"]],
  /* سامانه ثنا (the judiciary e-notification system): NOT FOUND this
   * round — every reachable source is geo-blocked (sana.adliran.ir),
   * rate-limited (Wikimedia, this sandbox's shared IP) or a third-party
   * app's own art (the Cafe Bazaar «آموزش ثنا» icons) — shipping a wrong
   * judiciary mark is worse than none. The row returns the day a source
   * lands (one line here + one file in iran-icons/). */
];

const MANIFEST = [...BANKS, ...FINTECH, ...ORGS];

/* ── tiny SVG normalizer ──────────────────────────────────────────────── */

/** Named colors the sources actually use (everything else must be hex). */
const NAMED = {
  black: "000000", white: "ffffff", red: "ff0000", blue: "0000ff", green: "008000",
  navy: "000080", gold: "ffd700", orange: "ffa500", gray: "808080", grey: "808080",
  silver: "c0c0c0", yellow: "ffff00", none: "none",
};

function toHex(color) {
  if (color === undefined || color === null) return undefined;
  let c = String(color).trim().toLowerCase();
  if (c === "" || c === "none") return "none";
  if (NAMED[c] && NAMED[c] !== "none") return NAMED[c];
  if (NAMED[c] === "none") return "none";
  if (c.startsWith("#")) {
    c = c.slice(1);
    if (c.length === 3) return c.split("").map((x) => x + x).join("");
    if (c.length === 6) return c;
    if (c.length === 8) return c.slice(0, 6); // drop alpha
  }
  if (c.startsWith("rgb")) {
    const m = c.match(/rgba?\(([^)]+)\)/);
    if (m) {
      const parts = m[1].split(",").map((x) => parseFloat(x));
      return parts.slice(0, 3).map((x) => Math.round(x).toString(16).padStart(2, "0")).join("");
    }
  }
  return undefined; // gradient() / currentColor / unknown → caller refuses
}

/* … matrix algebra (column vectors, SVG convention: [a c e; b d f; 0 0 1]) */
const IDENT = [1, 0, 0, 1, 0, 0];
function mul(m1, m2) {
  // apply m1 THEN m2  →  m2 × m1
  return [
    m2[0] * m1[0] + m2[2] * m1[1],
    m2[1] * m1[0] + m2[3] * m1[1],
    m2[0] * m1[2] + m2[2] * m1[3],
    m2[1] * m1[2] + m2[3] * m1[3],
    m2[0] * m1[4] + m2[2] * m1[5] + m2[4],
    m2[1] * m1[4] + m2[3] * m1[5] + m2[5],
  ];
}
function apply(m, x, y) {
  return [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
}
function parseTransform(str) {
  let m = IDENT;
  const re = /(matrix|translate|scale|rotate|skewX|skewY)\s*\(([^)]*)\)/g;
  let hit;
  while ((hit = re.exec(str || "")) !== null) {
    const args = hit[2].split(/[\s,]+/).filter((s) => s !== "").map(Number);
    let t = IDENT;
    if (hit[1] === "matrix") t = [args[0], args[1], args[2], args[3], args[4], args[5]];
    else if (hit[1] === "translate") t = [1, 0, 0, 1, args[0] || 0, args[1] || 0];
    else if (hit[1] === "scale") t = [args[0] ?? 1, 0, 0, (args.length > 1 ? args[1] : args[0]) ?? 1, 0, 0];
    else if (hit[1] === "rotate") {
      const r = ((args[0] || 0) * Math.PI) / 180, cs = Math.cos(r), sn = Math.sin(r);
      const rm = [cs, sn, -sn, cs, 0, 0];
      if (args.length > 2) {
        t = mul(mul([1, 0, 0, 1, args[1], args[2]], rm), [1, 0, 0, 1, -args[1], -args[2]]);
      } else t = rm;
    } else if (hit[1] === "skewX") t = [1, 0, Math.tan(((args[0] || 0) * Math.PI) / 180), 1, 0, 0];
    else if (hit[1] === "skewY") t = [1, Math.tan(((args[0] || 0) * Math.PI) / 180), 0, 1, 0, 0];
    m = mul(m, t);
  }
  return m;
}

/* … path data → absolute cubic-bezier point list (arcs converted) */
function arcToCubics(x0, y0, rx, ry, phiDeg, largeArc, sweep, x1, y1) {
  // the standard endpoint→center parameterization (SVG F.6.5)
  if (rx === 0 || ry === 0) return [{ c: [x0, y0], m: [(x0 + x1) / 2, (y0 + y1) / 2], e: [x1, y1] }];
  const phi = (phiDeg * Math.PI) / 180;
  const cosP = Math.cos(phi), sinP = Math.sin(phi);
  const dx2 = (x0 - x1) / 2, dy2 = (y0 - y1) / 2;
  const x1p = cosP * dx2 + sinP * dy2, y1p = -sinP * dx2 + cosP * dy2;
  rx = Math.abs(rx); ry = Math.abs(ry);
  const lam = (x1p * x1p) / (rx * rx) + (y1p * y1p) / (ry * ry);
  if (lam > 1) { const s = Math.sqrt(lam); rx *= s; ry *= s; }
  let sign = largeArc !== sweep ? 1 : -1;
  const num = rx * rx * ry * ry - rx * rx * y1p * y1p - ry * ry * x1p * x1p;
  const den = rx * rx * y1p * y1p + ry * ry * x1p * x1p;
  const co = sign * Math.sqrt(Math.max(0, num / den));
  const cxp = (co * rx * y1p) / ry, cyp = (-co * ry * x1p) / rx;
  const cx = cosP * cxp - sinP * cyp + (x0 + x1) / 2;
  const cy = sinP * cxp + cosP * cyp + (y0 + y1) / 2;
  const ang = (ux, uy, vx, vy) => {
    const d = Math.hypot(ux, uy) * Math.hypot(vx, vy);
    let a = (ux * vy - uy * vx) / d;
    a = Math.acos(Math.min(1, Math.max(-1, a)));
    return ux * vy - uy * vx < 0 ? -a : a;
  };
  const th1 = ang(1, 0, (x1p - cxp) / rx, (y1p - cyp) / ry);
  let dth = ang((x1p - cxp) / rx, (y1p - cyp) / ry, (-x1p - cxp) / rx, (-y1p - cyp) / ry);
  if (!sweep && dth > 0) dth -= 2 * Math.PI;
  else if (sweep && dth < 0) dth += 2 * Math.PI;
  const K = (4 / 3) * Math.tan(dth / 4);
  /* the point map + its θ-derivative (unit circle space → canvas) */
  const map = (x, y) => [cosP * x * rx - sinP * y * ry + cx, sinP * x * rx + cosP * y * ry + cy];
  const mapD = (x, y) => [cosP * x * rx - sinP * y * ry, sinP * x * rx + cosP * y * ry];
  const u1 = [Math.cos(th1), Math.sin(th1)];
  const um = [Math.cos(th1 + dth / 2), Math.sin(th1 + dth / 2)];
  const u3 = [Math.cos(th1 + dth), Math.sin(th1 + dth)];
  const p1 = map(u1[0], u1[1]), pm = map(um[0], um[1]), p3 = map(u3[0], u3[1]);
  const d1 = mapD(-u1[1], u1[0]), dm = mapD(-um[1], um[0]), d3 = mapD(-u3[1], u3[0]);
  const c1 = [p1[0] + K * d1[0], p1[1] + K * d1[1]];
  const c2 = [pm[0] - K * dm[0], pm[1] - K * dm[1]];
  const c3 = [pm[0] + K * dm[0], pm[1] + K * dm[1]];
  const c4 = [p3[0] - K * d3[0], p3[1] - K * d3[1]];
  return [{ c: c1, m: c2, e: pm }, { c: c3, m: c4, e: p3 }];
}

function parsePathData(d) {
  const out = [];
  let cx = 0, cy = 0, sx = 0, sy = 0, pc = null, pcx = 0, pcy = 0;
  const re = /([MmLlHhVvCcSsQqTtAaZz])([^MmLlHhVvCcSsQqTtAaZz]*)/g;
  let hit;
  const nums = (s) => (s.match(/-?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g) || []).map(Number);
  while ((hit = re.exec(d)) !== null) {
    const cmd = hit[1], raw = nums(hit[2]);
    let i = 0;
    const next = () => raw[i++];
    switch (cmd) {
      case "M": case "m": {
        while (i < raw.length) {
          let x = next(), y = next();
          if (cmd === "m") { x += cx; y += cy; }
          if (i > 2) out.push({ c: "L", p: [x, y] }); else out.push({ c: "M", p: [x, y] });
          sx = x; sy = y; cx = x; cy = y;
        }
        break;
      }
      case "L": case "l": {
        while (i < raw.length) {
          let x = next(), y = next();
          if (cmd === "l") { x += cx; y += cy; }
          out.push({ c: "L", p: [x, y] }); cx = x; cy = y;
        }
        break;
      }
      case "H": case "h": {
        while (i < raw.length) {
          let x = next(); if (cmd === "h") x += cx;
          out.push({ c: "L", p: [x, cy] }); cx = x;
        }
        break;
      }
      case "V": case "v": {
        while (i < raw.length) {
          let y = next(); if (cmd === "v") y += cy;
          out.push({ c: "L", p: [cx, y] }); cy = y;
        }
        break;
      }
      case "C": case "c": {
        while (i + 5 < raw.length + 1 && i < raw.length) {
          let x1 = next(), y1 = next(), x2 = next(), y2 = next(), x = next(), y = next();
          if (cmd === "c") { x1 += cx; y1 += cy; x2 += cx; y2 += cy; x += cx; y += cy; }
          out.push({ c: "C", p: [x1, y1, x2, y2, x, y] }); cx = x; cy = y; pc = "C"; pcx = x2; pcy = y2;
        }
        break;
      }
      case "S": case "s": {
        while (i + 3 < raw.length + 1 && i < raw.length) {
          let x2 = next(), y2 = next(), x = next(), y = next();
          if (cmd === "s") { x2 += cx; y2 += cy; x += cx; y += cy; }
          const x1 = pc === "C" ? 2 * cx - pcx : cx, y1 = pc === "C" ? 2 * cy - pcy : cy;
          out.push({ c: "C", p: [x1, y1, x2, y2, x, y] }); cx = x; cy = y; pc = "C"; pcx = x2; pcy = y2;
        }
        break;
      }
      case "Q": case "q": {
        while (i + 3 < raw.length + 1 && i < raw.length) {
          let x1 = next(), y1 = next(), x = next(), y = next();
          if (cmd === "q") { x1 += cx; y1 += cy; x += cx; y += cy; }
          // quad → cubic
          const c1x = cx + (2 / 3) * (x1 - cx), c1y = cy + (2 / 3) * (y1 - cy);
          const c2x = x + (2 / 3) * (x1 - x), c2y = y + (2 / 3) * (y1 - y);
          out.push({ c: "C", p: [c1x, c1y, c2x, c2y, x, y] }); cx = x; cy = y; pc = "Q"; pcx = x1; pcy = y1;
        }
        break;
      }
      case "T": case "t": {
        while (i + 1 < raw.length + 1 && i < raw.length) {
          let x = next(), y = next();
          if (cmd === "t") { x += cx; y += cy; }
          const x1 = pc === "Q" ? 2 * cx - pcx : cx, y1 = pc === "Q" ? 2 * cy - pcy : cy;
          const c1x = cx + (2 / 3) * (x1 - cx), c1y = cy + (2 / 3) * (y1 - cy);
          const c2x = x + (2 / 3) * (x1 - x), c2y = y + (2 / 3) * (y1 - y);
          out.push({ c: "C", p: [c1x, c1y, c2x, c2y, x, y] }); cx = x; cy = y; pc = "Q"; pcx = x1; pcy = y1;
        }
        break;
      }
      case "A": case "a": {
        while (i + 6 < raw.length + 1 && i < raw.length) {
          const rx = next(), ry = next(), rot = next(), la = next(), sw = next();
          let x = next(), y = next();
          if (cmd === "a") { x += cx; y += cy; }
          const segs = arcToCubics(cx, cy, rx, ry, rot, la, sw, x, y);
          for (const s of segs) out.push({ c: "C", p: [s.c[0], s.c[1], s.m[0], s.m[1], s.e[0], s.e[1]] });
          cx = x; cy = y; pc = null;
        }
        break;
      }
      case "Z": case "z": {
        out.push({ c: "Z", p: [] }); cx = sx; cy = sy; pc = null;
        break;
      }
    }
  }
  return out;
}

function shapeToSegments(tag, attrs) {
  const n = (s) => (s === undefined ? undefined : Number(s));
  const w = n(attrs.width) || 0, h = n(attrs.height) || 0;
  switch (tag) {
    case "rect": {
      const x = n(attrs.x) || 0, y = n(attrs.y) || 0, r = n(attrs.rx) ?? n(attrs.ry) ?? 0;
      const W = w || (n(attrs.width) || 0), H = h;
      if (r > 0) {
        const rr = Math.min(r, W / 2, H / 2);
        const K = 0.5523 * rr;
        return [
          { c: "M", p: [x + rr, y] },
          { c: "L", p: [x + W - rr, y] },
          { c: "C", p: [x + W - rr + K, y, x + W, y + rr - K, x + W, y + rr] },
          { c: "L", p: [x + W, y + H - rr] },
          { c: "C", p: [x + W, y + H - rr + K, x + W - rr + K, y + H, x + W - rr, y + H] },
          { c: "L", p: [x + rr, y + H] },
          { c: "C", p: [x + rr - K, y + H, x, y + H - rr + K, x, y + H - rr] },
          { c: "L", p: [x, y + rr] },
          { c: "C", p: [x, y + rr - K, x + rr - K, y, x + rr, y] },
          { c: "Z", p: [] },
        ];
      }
      return [
        { c: "M", p: [x, y] }, { c: "L", p: [x + W, y] },
        { c: "L", p: [x + W, y + H] }, { c: "L", p: [x, y + H] }, { c: "Z", p: [] },
      ];
    }
    case "circle": case "ellipse": {
      const cx = n(attrs.cx) || 0, cy = n(attrs.cy) || 0;
      const rx = tag === "circle" ? n(attrs.r) : n(attrs.rx), ry = tag === "circle" ? n(attrs.r) : n(attrs.ry);
      if (!rx || !ry) return [];
      const K = 0.5523;
      return [
        { c: "M", p: [cx + rx, cy] },
        { c: "C", p: [cx + rx, cy + K * ry, cx + K * rx, cy + ry, cx, cy + ry] },
        { c: "C", p: [cx - K * rx, cy + ry, cx - rx, cy + K * ry, cx - rx, cy] },
        { c: "C", p: [cx - rx, cy - K * ry, cx - K * rx, cy - ry, cx, cy - ry] },
        { c: "C", p: [cx + K * rx, cy - ry, cx + rx, cy - K * ry, cx + rx, cy] },
        { c: "Z", p: [] },
      ];
    }
    case "polygon": case "polyline": {
      const pts = (attrs.points || "").trim().split(/[\s,]+/).map(Number).filter((x) => !Number.isNaN(x));
      const segs = [];
      for (let k = 0; k + 1 < pts.length; k += 2) {
        segs.push({ c: k === 0 ? "M" : "L", p: [pts[k], pts[k + 1]] });
      }
      if (tag === "polygon" && segs.length > 0) segs.push({ c: "Z", p: [] });
      return segs;
    }
    case "line": {
      return [{ c: "M", p: [n(attrs.x1) || 0, n(attrs.y1) || 0] }, { c: "L", p: [n(attrs.x2) || 0, n(attrs.y2) || 0] }];
    }
    default:
      return null;
  }
}

/* … a minimal well-formed-enough XML scanner for the tag/attr shapes the
 * sources actually carry (no CDATA, no comments-with-tags). */
function scanTags(xml) {
  const tags = [];
  const re = /<\/?([a-zA-Z][\w:-]*)((?:\s+[\w:-]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>/g;
  let hit;
  while ((hit = re.exec(xml)) !== null) {
    const closing = hit[0][1] === "/";
    const name = hit[1];
    const attrs = {};
    const are = /([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
    let a;
    while ((a = are.exec(hit[2])) !== null) attrs[a[1]] = a[2] ?? a[3] ?? "";
    tags.push({ name, attrs, closing, self: hit[3] === "/" });
  }
  return tags;
}

/** Converts one source SVG into the pack's flat path array (or throws
 *  with a reason for the manual pile). `precision` is the coordinate
 *  rounding (2 → 1 on the oversized retry — at the 24-unit canvas a
 *  0.1 step is a subpixel). */
function normalizeSvg(xml, slug, precision = 2) {
  if (/<(text|tspan|use|image|font|script)\b/i.test(xml)) {
    throw new Error(`${slug}: unsupported element (text/use/image) — needs a manual source`);
  }
  if (/(linearGradient|radialGradient)\b/i.test(xml)) {
    throw new Error(`${slug}: gradients are refused by the flat-path contract — needs a manual source`);
  }
  /* CSS <style> blocks: the official-site exports (Irancell's yellow
   * oval rides .cls-1{fill:#fc0}) paint through class rules — resolve
   * them into a class → {fill, stroke} map the walk consults. */
  const classStyles = new Map();
  for (const block of xml.match(/<style[^>]*>([\s\S]*?)<\/style>/gi) ?? []) {
    for (const rule of block.match(/\.([\w-]+)\s*\{([^}]*)\}/g) ?? []) {
      const m = rule.match(/\.([\w-]+)\s*\{([^}]*)\}/);
      const decls = {};
      for (const d of m[2].split(";")) {
        const [k, v] = d.split(":").map((s) => s?.trim());
        if (k === "fill" || k === "stroke") decls[k] = v;
      }
      classStyles.set(m[1], { ...(classStyles.get(m[1]) ?? {}), ...decls });
    }
  }
  const tags = scanTags(xml);

  /* the canvas: the clip heuristic's reference (viewBox or width/height) */
  const svgTag = tags.find((t) => t.name === "svg");
  let canvas = null;
  if (svgTag) {
    const vb = (svgTag.attrs.viewBox || "").trim().split(/[\s,]+/).map(Number);
    if (vb.length === 4 && vb.every((n) => !Number.isNaN(n))) canvas = { w: vb[2], h: vb[3] };
    else {
      const w = parseFloat(svgTag.attrs.width), h = parseFloat(svgTag.attrs.height);
      if (w > 0 && h > 0) canvas = { w, h };
    }
  }

  /* PASS 1 — collect the clipPath/mask shapes (their bboxes, in their
   * own coordinate space): the icon-pack export pattern is a FULL-BLEED
   * rounded-rect/circle clip around the whole canvas (Figma's
   * `clip0_…`); such a clip only trims the avatar's corners, which the
   * tile's own well draws — dropping it keeps the mark whole. A PARTIAL
   * clip changes the geometry and stays refused (honest over wrong). */
  const clips = new Map(); // id → {w, h} of the clip shape's bbox
  {
    let inClip = false, clipId = null, clipBbox = null, clipDepth = 0;
    for (const tag of tags) {
      if (!inClip && (tag.name === "clipPath" || tag.name === "mask") && !tag.closing && !tag.self) {
        inClip = true;
        clipId = (tag.attrs.id || "").trim();
        clipBbox = null;
        clipDepth = 0;
        continue;
      }
      if (inClip) {
        if (tag.closing && (tag.name === "clipPath" || tag.name === "mask")) {
          if (clipId) clips.set(clipId, clipBbox ?? { w: Infinity, h: Infinity });
          inClip = false;
          continue;
        }
        if (tag.closing || tag.self) continue;
        const segs =
          tag.name === "path" ? parsePathData(tag.attrs.d || "")
          : ["rect", "circle", "ellipse"].includes(tag.name) ? (shapeToSegments(tag.name, tag.attrs) ?? [])
          : null;
        if (segs !== null && segs.length > 0) {
          let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
          const m = parseTransform(tag.attrs.transform);
          for (const s of segs) {
            const pts = s.c === "C" ? [[s.p[0], s.p[1]], [s.p[2], s.p[3]], [s.p[4], s.p[5]]] : s.c === "Z" ? [] : [[s.p[0], s.p[1]]];
            for (const [x, y] of pts) {
              const [tx, ty] = apply(m, x, y);
              if (tx < minX) minX = tx; if (tx > maxX) maxX = tx;
              if (ty < minY) minY = ty; if (ty > maxY) maxY = ty;
            }
          }
          const w = maxX - minX, h = maxY - minY;
          if (clipBbox === null || w * h > clipBbox.w * clipBbox.h) clipBbox = { w, h };
        }
        clipDepth++;
      }
    }
  }
  /** A clip id that covers the canvas → droppable; unknown/partial → refuse. */
  const clipDroppable = (ref) => {
    const id = (ref || "").match(/url\(#([^)]+)\)/);
    if (!id) return false;
    const box = clips.get(id[1]);
    if (box === undefined) return false; // unknown clip — refuse
    if (box.w === Infinity) return true; // a clip we could not read: full-bleed by absence of shapes
    if (canvas === null) return false;
    return box.w >= canvas.w * 0.95 && box.h >= canvas.h * 0.95;
  };

  const paths = [];
  /* the inherited stack: transform + fill + stroke + stroke-width */
  const stack = [{ m: IDENT, fill: "#000000", stroke: "none", sw: 1 }];
  for (const tag of tags) {
    if (tag.name === "svg" || tag.name === "defs" || tag.name === "title" || tag.name === "desc" || tag.name === "metadata" || tag.name === "clipPath" || tag.name === "mask" || tag.name === "style") {
      if (tag.name !== "svg" && !tag.closing && !tag.self) stack.push({ m: stack[stack.length - 1].m, fill: "none", stroke: "none", sw: 1, passthrough: true });
      else if (tag.closing && stack.length > 1) stack.pop();
      continue;
    }
    if (tag.closing) { if (stack.length > 1) stack.pop(); continue; }
    const ctx = stack[stack.length - 1];
    if (ctx.passthrough) continue; // inside defs/clipPath — never rendered
    const m = mul(ctx.m, parseTransform(tag.attrs.transform));
    /* the clip rule: a FULL-BLEED clip (the avatar-corner trim) drops;
     * anything partial stays refused (the flat-path contract). */
    const clipRef = tag.attrs["clip-path"] ?? tag.attrs.mask;
    if (clipRef !== undefined && !clipDroppable(clipRef)) {
      throw new Error(`${slug}: a partial clipPath/mask is refused by the flat-path contract — needs a manual source`);
    }
    /* the paint resolution order: the element's OWN attr, its CLASS
     * rule (the CSS block above), the inherited stack value. */
    const cls = (tag.attrs.class || "").split(/\s+/).filter((c) => c !== "");
    const classFill = cls.map((c) => classStyles.get(c)?.fill).find((v) => v !== undefined);
    const classStroke = cls.map((c) => classStyles.get(c)?.stroke).find((v) => v !== undefined);
    const fill = tag.attrs.fill !== undefined ? tag.attrs.fill : classFill !== undefined ? classFill : ctx.fill;
    const stroke = tag.attrs.stroke !== undefined ? tag.attrs.stroke : classStroke !== undefined ? classStroke : ctx.stroke;
    const sw = tag.attrs["stroke-width"] !== undefined ? tag.attrs["stroke-width"] : ctx.sw;
    let segments = null;
    if (tag.name === "path") segments = parsePathData(tag.attrs.d || "");
    else if (["rect", "circle", "ellipse", "polygon", "polyline", "line"].includes(tag.name)) {
      const shape = shapeToSegments(tag.name, tag.attrs);
      segments = shape ?? [];
    } else if (["g", "a", "switch"].includes(tag.name)) {
      stack.push({ m, fill, stroke, sw });
      continue;
    } else {
      throw new Error(`${slug}: unknown element <${tag.name}> — needs a manual source`);
    }
    if (tag.self || tag.name !== "g") {
      const fillHex = toHex(fill);
      const strokeHex = toHex(stroke);
      const swNum = parseFloat(sw) || 0;
      const hasFill = fillHex !== undefined && fillHex !== "none" && segments.some((s) => s.c === "Z" || s.c === "C" || true);
      const hasStroke = strokeHex !== undefined && strokeHex !== "none" && swNum > 0;
      if (!hasFill && !hasStroke) {
        if (fillHex === undefined) throw new Error(`${slug}: unparsable fill '${fill}' — needs a manual source`);
        if (stroke !== undefined && stroke !== "none" && strokeHex === undefined) throw new Error(`${slug}: unparsable stroke '${stroke}' — needs a manual source`);
        /* an explicitly UNPAINTED path (fill:none and no stroke — the
         * construction lines CSS classes sometimes carry) draws nothing:
         * dropped, never emitted. */
        continue;
      }
      /* fill-rule rides the path: evenodd holes (Maskan's white
       * chevron, Parsian's cut-outs) punch through ONLY under the even
       * nonzero rule — the default would fill them solid. */
      const fr = (tag.attrs["fill-rule"] ?? tag.attrs["clip-rule"]) === "evenodd" ? "evenodd" : undefined;
      paths.push({ segments, m, fill: hasFill ? fillHex : "none", stroke: hasStroke ? strokeHex : "none", sw: hasStroke ? swNum : 0, fr });
    }
  }
  if (paths.length === 0) throw new Error(`${slug}: no drawable paths found`);

  /* union bbox over the transformed endpoints + controls */
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const p of paths) {
    for (const s of p.segments) {
      const pts = s.c === "C" ? [[s.p[0], s.p[1]], [s.p[2], s.p[3]], [s.p[4], s.p[5]]] : s.c === "Z" ? [] : [[s.p[0], s.p[1]]];
      for (const [x, y] of pts) {
        const [tx, ty] = apply(p.m, x, y);
        if (tx < minX) minX = tx; if (tx > maxX) maxX = tx;
        if (ty < minY) minY = ty; if (ty > maxY) maxY = ty;
      }
    }
  }
  const PAD = 1.5, SIZE = 24;
  const w = maxX - minX, h = maxY - minY;
  if (!(w > 0) || !(h > 0)) throw new Error(`${slug}: degenerate bounding box`);
  const s = Math.min((SIZE - 2 * PAD) / w, (SIZE - 2 * PAD) / h);
  const tx = (SIZE - s * w) / 2 - s * minX, ty = (SIZE - s * h) / 2 - s * minY;
  const norm = [s, 0, 0, s, tx, ty];

  /* the monochrome flags (the BrandGlyph dark-flip rule, both edges):
   *  - flip:true  — a NEAR-BLACK mark (lum < 0.18): invisible on the
   *    dark well → the renderer draws the INK token on dark.
   *  - flip:"paper" — a NEAR-WHITE mark (lum > 0.82, e.g. Cafe Bazaar's
   *    white glyph): invisible on the LIGHT well → the renderer draws
   *    the INK token on light, the mark's own white on dark. */
  const lum = (hex) => {
    const r = parseInt(hex.slice(0, 2), 16) / 255, g = parseInt(hex.slice(2, 4), 16) / 255, b = parseInt(hex.slice(4, 6), 16) / 255;
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const paintOf = (p) => (p.fill !== "none" ? p.fill : p.stroke);
  const lumLike = (lo, hi) => paths.every((p) => { const l = lum(paintOf(p)); return l >= lo && l <= hi; });
  const monoBlack = lumLike(0, 0.3);
  const monoWhite = lumLike(0.82, 1.01);
  const flipFlag = monoBlack ? true : monoWhite ? "paper" : false;

  const out = [];
  for (const p of paths) {
    const m = mul(p.m, norm);
    const d = p.segments.map((sg) => {
      if (sg.c === "Z") return "Z";
      const pts = sg.p.map((v, k) => (k % 2 === 0 ? apply(m, v, sg.p[k + 1])[0] : apply(m, sg.p[k - 1], v)[1]));
      const r = (x) => Math.round(x * 10 ** precision) / 10 ** precision;
      if (sg.c === "C") return `C${r(pts[0])} ${r(pts[1])} ${r(pts[2])} ${r(pts[3])} ${r(pts[4])} ${r(pts[5])}`;
      return `${sg.c}${r(pts[0])} ${r(pts[1])}`;
    }).join("");
    if (d === "") continue;
    const entry = { d };
    if (p.fr === "evenodd") entry.fr = "evenodd";
    if (p.fill !== "none") { entry.fill = p.fill; entry.flip = flipFlag; }
    else if (p.stroke !== "none") { entry.stroke = p.stroke; entry.sw = Math.round(p.sw * s * 10 ** precision) / 10 ** precision; entry.flip = flipFlag; }
    out.push(entry);
  }
  if (out.length === 0) throw new Error(`${slug}: every path collapsed`);
  return out;
}

/* ── validation + emission ────────────────────────────────────────────── */

/* A debugging aid: `--smoke <file>.svg` normalizes ONE source file and
 * prints the emitted path array (the round's own unit probe — run it on
 * any new source before adding it to the manifest). */
const smoke = process.argv.indexOf("--smoke");
if (smoke > 0 && process.argv[smoke + 1]) {
  const xml = readFileSync(process.argv[smoke + 1], "utf8");
  const paths = normalizeSvg(xml, "(smoke)");
  console.log(JSON.stringify(paths, null, 1).slice(0, 2000));
  console.log(`… ${paths.length} paths, ${new TextEncoder().encode(JSON.stringify(paths)).length} bytes`);
  process.exit(0);
}

const problems = [];
const seenSlugs = new Set();
const emitted = [];
/* UX Round 17 D3: the white-space trim's measured table (printed at the end). */
const trimLog = [];

for (const [slug, fa, en, aliases] of MANIFEST) {
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) { problems.push(`BAD SLUG: ${slug}`); continue; }
  if (seenSlugs.has(slug)) { problems.push(`DUPLICATE SLUG: ${slug}`); continue; }
  if (!fa || fa.trim() === "") { problems.push(`EMPTY FA LABEL: ${slug}`); continue; }
  seenSlugs.add(slug);
  /* the color variant first (the multicolor mark), the plain file as the
   * fallback (a gradient color file is refused → its monochrome twin),
   * then the raster fallback (the rare logo with no reachable vector
   * source — copied to the app's assets, rendered through <Image>). */
  const colorFile = join(SRC_DIR, `${slug}-color.svg`);
  const plainFile = join(SRC_DIR, `${slug}.svg`);
  const pngFile = join(SRC_DIR, `${slug}.png`);
  const hasPng = statSync(pngFile, { throwIfNoEntry: false }) !== undefined;
  let file = statSync(colorFile, { throwIfNoEntry: false }) ? colorFile : plainFile;
  if (!statSync(file, { throwIfNoEntry: false }) && hasPng) {
    /* vector absent → the raster mark rides (png true). UX Round 17 D3:
     * the white-space trim pass runs FIRST — the trimmed 512 square
     * replaces the asset, a full-bleed raster copies byte-untouched, and a
     * raster under the 96% coverage floor refuses the whole run. */
    try {
      mkdirSync(fileURLToPath(PNG_ASSET_DIR), { recursive: true });
      const dest = new URL(`${slug}.png`, PNG_ASSET_DIR).pathname;
      const pass = trimRaster(readFileSync(pngFile));
      if (pass.mode === "unchanged") {
        throw new Error(`${slug}: the raster has no content (every pixel reads as whitespace)`);
      }
      if (pass.mode === "passthrough") {
        copyFileSync(pngFile, dest);
      } else {
        writeFileSync(dest, pass.png);
        const longer = Math.max(pass.after.w, pass.after.h);
        if (longer < TRIM.coverageMin) {
          throw new Error(
            `${slug}: post-trim coverage ${(longer * 100).toFixed(1)}% is under the ${TRIM.coverageMin * 100}% floor (${coverageLine(slug, pass.after)})`,
          );
        }
      }
      trimLog.push(`${slug}: ${pass.mode} — before ${coverageLine(slug, pass.before)} → after ${coverageLine(slug, pass.after)} (${pass.width}×${pass.height})`);
      emitted.push({ slug, fa, en, aliases, paths: [], png: `/iran-icons/${slug}.png` });
    } catch (e) {
      problems.push(`${slug}: raster pass failed: ${String(e.message || e)}`);
    }
    continue;
  }
  if (!statSync(file, { throwIfNoEntry: false })) {
    problems.push(`MISSING SOURCE: ${plainFile}${hasPng ? " (and the .png was consumed? — impossible)" : ""}`);
    continue;
  }
  try {
    const sizeOf = (p) => new TextEncoder().encode(JSON.stringify(p)).length;
    /* The candidates, in order: the color file, its leaner monochrome
     * twin; each at precision 2, then 1 (the 24-unit canvas makes a 0.1
     * step a subpixel — the intricate marks keep their shape at half
     * the bytes). A REFUSED candidate (gradients, partial clips…) falls
     * to the next; the first that fits the 90KB cap ships. */
    const candidates = statSync(colorFile, { throwIfNoEntry: false }) ? [colorFile, plainFile] : [plainFile];
    let paths = null;
    let lastErr = null;
    outer: for (const cand of candidates) {
      if (!statSync(cand, { throwIfNoEntry: false })) continue;
      const candXml = readFileSync(cand, "utf8");
      try {
        let p = normalizeSvg(candXml, slug, 2);
        /* the lean threshold: a mark over 40KB re-emits at precision 1
         * (the 24-unit canvas makes 0.1 a subpixel — the intricate
         * wordmark marks keep their shape at ~40% fewer bytes) */
        if (sizeOf(p) > 40000) {
          const lean = normalizeSvg(candXml, slug, 1);
          if (sizeOf(lean) < sizeOf(p)) p = lean;
        }
        if (sizeOf(p) <= 250000) {
          paths = p;
          file = cand;
          break outer;
        }
        lastErr = new Error(`${slug}: OVERSIZED (250KB cap)`);
      } catch (e) {
        lastErr = e;
      }
    }
    if (paths === null) throw lastErr ?? new Error(`${slug}: no usable source`);
    emitted.push({ slug, fa, en, aliases, paths });
  } catch (e) {
    problems.push(String(e.message || e));
  }
}

/* UX Round 17 (the mobile's §196 orphan find): the ORPHAN guard. The raster
   lane only runs when a slug carries NO vector — so a <slug>.png beside a
   <slug>.svg is never consumed; it can only sit under a mark's name as a
   stray file (a wrong download sat under the Tapsi name beside the shipped
   assets — on this repo it WAS the shown mark, no vector existed yet). The
   run refuses any such source and any shipped asset no emitted raster owns. */
const emittedRasters = new Set(emitted.filter((e) => typeof e.png === "string").map((e) => e.slug));
for (const name of readdirSync(SRC_DIR)) {
  if (!name.endsWith(".png") || emittedRasters.has(name.slice(0, -4))) continue;
  problems.push(
    `ORPHAN RASTER: scripts/iran-icons/${name} — its slug carries a vector (or no manifest entry); the raster lane never consumes it. Delete it.`,
  );
}
if (statSync(PNG_ASSET_DIR, { throwIfNoEntry: false }) !== undefined) {
  for (const name of readdirSync(PNG_ASSET_DIR)) {
    if (name.endsWith(".png") && !emittedRasters.has(name.slice(0, -4))) {
      problems.push(`STALE ASSET: frontend/public/iran-icons/${name} — no emitted raster owns it. Delete it.`);
    }
  }
}

if (problems.length > 0) {
  console.error("iran-pack generation REFUSED — fix the sources first:");
  for (const p of problems) console.error("  - " + p);
  process.exit(1);
}

/* the header comment records the round + the run's numbers */
const pngMarks = emitted.filter((e) => typeof e.png === "string");
const svgMarks = emitted.filter((e) => e.png === undefined);
const banner = `/**
 * CLAVIS (desktop) — the "Iran Icons" pack (the owner's 2027-01-01 order:
 * "make sure both clavis mobile, pc will benefit from them" — the mobile
 * round's pack, ported whole; the pack list rides the mobile's DECISIONS
 * §192 and this repo's own round record). GENERATED by
 * scripts/generate-iran-pack.mjs from the vendored sources in
 * scripts/iran-icons/ (provenance + license notes in
 * scripts/iran-icons/README.md) — do not edit this file by hand; rerun the
 * script instead (the brand-pack precedent).
 *
 * The pack is the iconName namespace's THIRD member: a stored Iran pick
 * is \`iconName: "iran:<slug>"\` (e.g. iran:bank-mellat), disjoint from
 * lucide's PascalCase set and the brand: prefix by construction.
 * IRAN_NAME_SET is the render gate — an unknown slug falls back through
 * the chain (iran → brand → lucide → emoji → the type glyph) exactly
 * like a stray brand slug today; old vaults never break.
 *
 * The shape mirrors brand-pack.ts (flat fill-path arrays normalized to
 * 24×24, fills WITHOUT the "#" — the renderer adds it at draw time, the
 * token lint's rule passes by construction) with ONE extension: a path
 * may carry a stroke (stroke-drawn logos keep their width). The flip
 * flag marks a NEAR-BLACK MONOCHROME mark (the BrandGlyph dark-flip
 * rule: such a logo renders the INK token on the dark well). The fa
 * label is the a11y name and the primary search word; the en label and
 * the aliases (both languages) join the search — data, in every locale.
 *
 * THE RASTER FALLBACK (${pngMarks.length} of ${emitted.length} marks): the rare logo with
 * NO usable vector source (the phototrace problem, the mobile round's
 * find) ships its own designed 512px app icon — the generator copies it
 * to frontend/public/iran-icons/ and the module carries its URL; an
 * <img> renders it. A raster mark cannot take the ink flips (the
 * recorded boundary, the mobile's §192).
 *
 * PURE DATA + PURE FUNCTIONS ONLY (the brand-pack discipline). Generated ${emitted.length} marks (${svgMarks.length} vector, ${pngMarks.length} raster) —
 * the banks first (${BANKS.length}), then the payment services
 * (${FINTECH.length}), then the organizations (${ORGS.length}); the
 * generator refuses on any problem (a bad source never ships).
 */

/** One Iran mark: flat path array on the 24×24 canvas (fill XOR stroke
 *  per path; a stroked path carries its scaled width), or — when no
 *  usable vector source exists — a raster asset in the public tree
 *  (png: its URL; paths empty). */
export interface IranIcon {
  slug: string;
  /** The Persian label — the a11y name + the primary search word. */
  labelFa: string;
  /** The Latin label — the latin twin of the search. */
  labelEn: string;
  /** Aliases, both languages, lowercase. */
  aliases: string[];
  paths: { d: string; fr?: "evenodd"; fill?: string; stroke?: string; sw?: number; flip: boolean | "paper" }[];
  /** The raster fallback's public URL (absent on vector marks). */
  png?: string;
}

/** The single Iran category (labelKey typed against the iconPicker
 *  dictionary block — a missing key is a compile error). */
export interface IranCategory {
  id: "iran";
  labelKey: "catIran";
  icons: string[];
}

/** The Iran tab rides AFTER Brands in the unified picker's Icon grid */
export const IRAN_CATEGORIES: readonly IranCategory[] = [
  { id: "iran", labelKey: "catIran", icons: [${emitted.map((e) => JSON.stringify(e.slug)).join(", ")}] },
];

/** slug → glyph (the render lookup). */
export const IRAN_LOOKUP: ReadonlyMap<string, IranIcon> = new Map([
${emitted.map((e) => typeof e.png === "string"
  ? `  [${JSON.stringify(e.slug)}, { slug: ${JSON.stringify(e.slug)}, labelFa: ${JSON.stringify(e.fa)}, labelEn: ${JSON.stringify(e.en)}, aliases: ${JSON.stringify(e.aliases)}, paths: [], png: ${JSON.stringify(e.png)} }],`
  : `  [${JSON.stringify(e.slug)}, { slug: ${JSON.stringify(e.slug)}, labelFa: ${JSON.stringify(e.fa)}, labelEn: ${JSON.stringify(e.en)}, aliases: ${JSON.stringify(e.aliases)}, paths: ${compactPaths(e.paths)} }],`).join("\n")}
]);

/** Every slug the pack carries (the render gate's set). */
export const IRAN_NAME_SET: ReadonlySet<string> = new Set(IRAN_LOOKUP.keys());
`;

function compactPaths(paths) {
  return JSON.stringify(paths)
    .replace(/\{"d":/g, '{ d:')
    .replace(/,"fill":/g, ', fill:')
    .replace(/,"stroke":/g, ', stroke:')
    .replace(/,"sw":/g, ', sw:')
    .replace(/,"flip":/g, ', flip:');
}

writeFileSync(OUT, banner);

/* ── the pure functions (hand-written, stable) ────────────────────────── */
writeFileSync(OUT, readFileSync(OUT, "utf8") + `
/** The iran: namespace gate — the chain's FIRST step (ahead of brand:).
 *  Pure: a valid \`iran:<slug>\` answers its slug; anything else (an
 *  unknown slug, a brand name, "" / undefined) answers undefined, so
 *  the caller falls through to brand → lucide → emoji → the type glyph.
 *  The vault still stores the stray value verbatim (the presentation
 *  seam, not a storage rule). */
export const IRAN_PREFIX = "iran:";

/** Strip the namespace and answer the slug IF it is a valid, renderable
 *  Iran pick (undefined otherwise). */
export function resolveIranIcon(iconName?: string): string | undefined {
  if (iconName === undefined || !iconName.startsWith(IRAN_PREFIX)) return undefined;
  const slug = iconName.slice(IRAN_PREFIX.length);
  return IRAN_NAME_SET.has(slug) ? slug : undefined;
}

/** Persian text normalization for the search: the Arabic ی/ك unify with
 *  their Persian forms and the ZWNJ collapses, so «پست بانک», «پست‌بانک»
 *  and a stray Arabic yeh all find their mark. */
function faNorm(text: string): string {
  return text
    .toLowerCase()
    .replace(/\\u064A/g, "\\u06CC")
    .replace(/\\u0643/g, "\\u06A9")
    .replace(/\\u200C/g, " ");
}

/** The search (the picker's engine, pure so it pins node-pure): a query
 *  matches a mark on its FA label, EN label or ALIASES —
 *  case-insensitive substring on the normalized text, BOTH scripts at
 *  once («ملت» finds Mellat, "mellat" finds ملت). Answers the slugs in
 *  the table's own order. */
export function iranSearch(query: string): string[] {
  const q = faNorm(query.trim());
  if (q === "") return [];
  const out: string[] = [];
  for (const icon of IRAN_LOOKUP.values()) {
    if (
      faNorm(icon.labelFa).includes(q) ||
      faNorm(icon.labelEn).includes(q) ||
      icon.aliases.some((a) => faNorm(a).includes(q))
    ) {
      out.push(icon.slug);
    }
  }
  return out;
}
`);

console.log(`iran-pack.ts: ${emitted.length} marks emitted (banks ${BANKS.length}, fintech ${FINTECH.length}, orgs ${ORGS.length}); ${problems.length} problems.`);
/* UX Round 17 D3: the white-space trim's measured table. */
if (trimLog.length > 0) {
  console.log("raster white-space trim (scripts/iran-trim.mjs):");
  for (const line of trimLog) console.log("  - " + line);
}
