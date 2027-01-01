/**
 * UX Round 17 — D3, the intelligent white-space trim's pins (the owner's
 * ask: "most of the picture is white space with a cyan logo in center").
 *
 * The trim is a GENERATOR pass (scripts/iran-trim.mjs — the mobile's
 * tools/iran-trim.mjs ported; Clavis-mobile DECISIONS §195), so these pins
 * re-measure the SHIPPED files with the SAME functions the generator ran:
 * an untrimmed or wrongly-cropped raster can never ship again. The
 * measured table (the audit's §6 + the mobile's §195) is the fixture.
 *
 * Node-pure by construction (no React, no jsdom needed) — the module is
 * plain ESM over node:zlib; the declaration beside it types the surface.
 */
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { TRIM, coverageOf, decodePng, encodePng, isFullBleed, isWhitespace, opaquePaperCount, trimRaster } from "../../../../scripts/iran-trim.mjs";

const SOURCES = "../scripts/iran-icons"; // from the vitest root (frontend/)
const ASSETS = "public/iran-icons";

/** The seven raster marks, with the audit's BEFORE coverage and the mobile's
 *  §195 AFTER coverage (the same sources, the same algorithm). */
const TABLE: ReadonlyArray<{ slug: string; before: [number, number]; after: [number, number] }> = [
  { slug: "mci", before: [69.1, 44.7], after: [98.8, 64.3] },
  { slug: "cafebazaar", before: [66.0, 69.1], after: [94.7, 99.2] },
  { slug: "bank-sepah", before: [69.9, 75.2], after: [91.4, 97.9] },
  { slug: "mobinnet", before: [86.3, 86.4], after: [98.4, 63.5] },
  { slug: "bank-keshavarzi", before: [94.9, 62.7], after: [98.0, 64.5] },
  { slug: "dolateman", before: [95.9, 62.5], after: [98.8, 64.5] },
  { slug: "bank-tejarat", before: [100, 100], after: [100, 100] },
];

/** The cross-repo contract: the seven shipped files carry the mobile's
 *  bytes (the module's encoder reproduces the mobile's pngjs recipe, so one
 *  source yields the same bytes on both repos). Re-aimed 2027-01-02 after
 *  the white-paper pass (the owner's order — both apps together). */
const MOBILE_DIGESTS: Readonly<Record<string, string>> = {
  "mci.png": "2b9fa8131f9c4a34",
  "cafebazaar.png": "a51f809dcbb2b75f",
  "bank-sepah.png": "27599c2a05ae4774",
  "mobinnet.png": "e2d89504a75f8e5b",
  "bank-keshavarzi.png": "f202c5a9904acc22",
  "dolateman.png": "62561293ef3288fb",
  "bank-tejarat.png": "0195cfe66ae9a067",
};

const pct = (v: number) => Math.round(v * 1000) / 10;
const near = (a: number, b: number, eps = 0.15) => Math.abs(a - b) <= eps;
const shipped = (slug: string) => readFileSync(`${ASSETS}/${slug}.png`);
const source = (slug: string) => readFileSync(`${SOURCES}/${slug}.png`);
const sha = (b: Uint8Array) => createHash("sha256").update(b).digest("hex").slice(0, 16);

/** A synthetic RGBA raster: a solid coloured rect on white paper. */
function paperWithMark(width: number, height: number, x0: number, y0: number, w: number, h: number, rgba = [0, 170, 200, 255]): Uint8Array {
  const data = new Uint8Array(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    data[i * 4] = 255;
    data[i * 4 + 1] = 255;
    data[i * 4 + 2] = 255;
    data[i * 4 + 3] = 255;
  }
  for (let y = y0; y < y0 + h; y++) {
    for (let x = x0; x < x0 + w; x++) {
      const i = (y * width + x) * 4;
      data.set(rgba, i);
    }
  }
  return data;
}

describe("the trim's rules (the spec's words)", () => {
  it("whitespace = alpha < 10 or rgb all ≥ 245; full-bleed = ≥ 99% on both axes", () => {
    expect(TRIM.alpha).toBe(10);
    expect(TRIM.luma).toBe(245);
    expect(TRIM.margin).toBe(0.01); // 1% a side = the 2% IN TOTAL
    expect(TRIM.canvas).toBe(512);
    expect(TRIM.coverageMin).toBe(0.96);
    expect(isWhitespace(255, 255, 255, 255)).toBe(true);
    expect(isWhitespace(245, 250, 244, 255)).toBe(false); // one channel under 245 = ink
    expect(isWhitespace(0, 0, 0, 9)).toBe(true); // transparent black
    expect(isWhitespace(0, 0, 0, 10)).toBe(false);
    expect(isFullBleed({ w: 0.995, h: 1 })).toBe(true);
    expect(isFullBleed({ w: 0.995, h: 0.989 })).toBe(false);
  });

  it("the codec round-trips raw RGBA (the pin's own fixtures ride it)", () => {
    const data = paperWithMark(37, 23, 5, 7, 11, 9);
    const back = decodePng(encodePng(37, 23, data));
    expect(back.width).toBe(37);
    expect(back.height).toBe(23);
    expect(Array.from(back.data)).toEqual(Array.from(data));
  });

  it("the decoder reads the PALETTE + tRNS lane (mci's source is one) to the audit's BEFORE coverage", () => {
    const cov = coverageOf(decodePng(source("mci")));
    expect(near(pct(cov.w), 69.1)).toBe(true);
    expect(near(pct(cov.h), 44.7)).toBe(true);
  });

  it("a padded mark is trimmed onto a 512 square with ~98% on its longer axis (the 2% total margin)", () => {
    const pass = trimRaster(encodePng(512, 512, paperWithMark(512, 512, 80, 140, 350, 230)));
    expect(pass.mode).toBe("trimmed");
    expect(pass.width).toBe(512);
    expect(pass.height).toBe(512);
    const longer = Math.max(pass.after.w, pass.after.h);
    expect(longer).toBeGreaterThanOrEqual(TRIM.coverageMin);
    /* the 1%-a-side margin survives the resample's soft edge: the mark
       fills ~98.8% of the longer axis (mci's own number), never 100% */
    expect(pct(pass.after.w)).toBeGreaterThan(97.5);
    expect(pct(pass.after.w)).toBeLessThan(99.5);
  });

  it("non-square content letterboxes centered on the square (mobinnet's case)", () => {
    const pass = trimRaster(encodePng(800, 514, paperWithMark(800, 514, 100, 100, 600, 314)));
    expect(pass.width).toBe(512);
    expect(pass.height).toBe(512);
    const img = decodePng(pass.png!);
    /* The longer axis fills the canvas (~98%); the shorter one is centred
       with equal transparent bands above and below (±2 px of rounding). */
    expect(pct(pass.after.w)).toBeGreaterThan(97.5);
    expect(pct(pass.after.w)).toBeLessThan(99.5);
    expect(pass.after.h).toBeLessThan(pass.after.w);
    const box = { top: -1, bottom: -1 };
    for (let y = 0; y < 512 && box.bottom < 0; y++) {
      let ink = false;
      for (let x = 0; x < 512 && !ink; x++) ink = img.data[(y * 512 + x) * 4 + 3] > TRIM.alpha;
      if (ink && box.top < 0) box.top = y;
      if (!ink && box.top >= 0 && box.bottom < 0) box.bottom = y - 1;
    }
    const above = box.top;
    const below = 511 - box.bottom;
    expect(Math.abs(above - below)).toBeLessThanOrEqual(2);
  });

  it("a full-bleed raster passes through untouched (the tejarat rule)", () => {
    const full = encodePng(64, 64, paperWithMark(64, 64, 0, 0, 64, 64, [200, 30, 30, 255]));
    const pass = trimRaster(full);
    expect(pass.mode).toBe("passthrough");
    expect(pass.png).toBeNull();
    expect(pass.after).toEqual({ w: 1, h: 1 });
  });

  it("an all-whitespace raster answers 'unchanged' (the generator's own refusal)", () => {
    const blank = encodePng(16, 16, new Uint8Array(16 * 16 * 4).fill(255));
    const pass = trimRaster(blank);
    expect(pass.mode).toBe("unchanged");
    expect(pass.after).toEqual({ w: 0, h: 0 });
  });
});

describe("the shipped rasters (the measured table is the fixture)", () => {
  for (const row of TABLE) {
    it(`${row.slug}: ${row.before[0]}%×${row.before[1]}% → ${row.after[0]}%×${row.after[1]}%, ≥ 96% on the longer axis, 512×512`, () => {
      const before = coverageOf(decodePng(source(row.slug)));
      expect(near(pct(before.w), row.before[0])).toBe(true);
      expect(near(pct(before.h), row.before[1])).toBe(true);
      const img = decodePng(shipped(row.slug));
      const after = coverageOf(img);
      expect(near(pct(after.w), row.after[0])).toBe(true);
      expect(near(pct(after.h), row.after[1])).toBe(true);
      expect(Math.max(after.w, after.h)).toBeGreaterThanOrEqual(TRIM.coverageMin);
      expect(img.width).toBe(512);
      expect(img.height).toBe(512);
    });
  }

  it("the full-bleed guard: tejarat ships byte-identical to its source", () => {
    expect(shipped("bank-tejarat").equals(source("bank-tejarat"))).toBe(true);
  });

  it("the cross-repo contract: the seven shipped files carry the mobile's v0.51.0 bytes", () => {
    for (const [name, digest] of Object.entries(MOBILE_DIGESTS)) {
      expect(sha(readFileSync(`${ASSETS}/${name}`)), name).toBe(digest);
    }
  });

  it("the white paper becomes transparent (the owner's order, 2027-01-02 — both apps): every TRIMMED raster carries zero opaque paper; tejarat keeps its own", () => {
    for (const row of TABLE.filter((r) => r.slug !== "bank-tejarat")) {
      expect(opaquePaperCount(decodePng(shipped(row.slug)).data), row.slug).toBe(0);
    }
    /* the full-bleed icon's white is the DESIGN's (its Persian text on blue) */
    expect(opaquePaperCount(decodePng(shipped("bank-tejarat")).data)).toBeGreaterThan(0);
  });

  it("the trimmed files are NOT their sources (six regenerated, one passed through)", () => {
    for (const row of TABLE) {
      const same = shipped(row.slug).equals(source(row.slug));
      expect(same, row.slug).toBe(row.slug === "bank-tejarat");
    }
  });
});

describe("the orphan class stays gone (the mobile's §196 lesson)", () => {
  const RASTER_SLUGS = TABLE.map((r) => r.slug);

  it("the sources dir carries exactly the seven rasters — no stray beside a vector", () => {
    const pngs = readdirSync(SOURCES).filter((n) => n.endsWith(".png")).map((n) => n.slice(0, -4)).sort();
    expect(pngs).toEqual([...RASTER_SLUGS].sort());
    for (const slug of RASTER_SLUGS) {
      expect(readdirSync(SOURCES).includes(`${slug}.svg`), `${slug} carries a vector too`).toBe(false);
    }
  });

  it("the assets dir carries exactly the seven shipped rasters — no stale asset", () => {
    const pngs = readdirSync(ASSETS).filter((n) => n.endsWith(".png")).map((n) => n.slice(0, -4)).sort();
    expect(pngs).toEqual([...RASTER_SLUGS].sort());
  });

  it("the generator refuses the floor and both orphan classes (the source carries the guards)", () => {
    const gen = readFileSync("../scripts/generate-iran-pack.mjs", "utf8");
    expect(gen).toContain("longer < TRIM.coverageMin");
    expect(gen).toContain("ORPHAN RASTER:");
    expect(gen).toContain("STALE ASSET:");
    expect(gen).toContain('from "./iran-trim.mjs"');
  });
});
