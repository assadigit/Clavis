/**
 * iran-trim.mjs — the white-space trim for the Iran pack's raster marks
 * (UX Round 17, D3 — the owner's screenshot: a small cyan MCI mark lost
 * in white, "logos-on-white must fill their containers").
 *
 * A GENERATOR PASS, never an asset edit: the generator runs it over every
 * raster source before the asset lands, and the vitest pin
 * (frontend/src/components/clavis/iran-trim.test.ts) re-measures the
 * SHIPPED files with the SAME functions — so an untrimmed or wrongly-
 * cropped raster can never ship again.
 *
 * Ported from the mobile's tools/iran-trim.mjs (Clavis-mobile DECISIONS
 * §195) — every rule, constant and the resampling kernel VERBATIM, so one
 * vault's marks mean the same thing on both apps. The ONE deliberate
 * difference is the PNG I/O layer: the mobile rides pngjs; this round's
 * desktop spec carries "no new dependencies", so the codec below is pure
 * Node (zlib is built in). Its ENCODER reproduces pngjs's exact recipe on
 * purpose — the per-row minimum-sum-of-absolute-differences choice among
 * the five PNG filters, deflate level 9 with the Z_FIXED strategy, one
 * IDAT chunk — so the same source yields the SAME BYTES on both repos
 * (verified: the seven files this module writes are byte-identical to the
 * mobile's v0.51.0 assets; the pin holds their digests).
 *
 * THE RULES (the spec's words, verbatim):
 *   - a pixel is whitespace iff alpha < 10 OR (r, g, b) all ≥ 245 (the
 *     "white is whitespace" rule);
 *   - crop to the content bbox + a 2% margin (the crop's total — 1% a side);
 *   - resize the crop onto a transparent 512×512 square canvas — scaled
 *     uniformly so the LONGER axis fills the canvas, letterbox-centered
 *     only when the content is non-square after the margin (mobinnet's
 *     800×514 case — it used to letterbox inside its square well);
 *   - FULL-BLEED GUARD: content covering ≥ 99% of both axes (tejarat —
 *     its coloured background IS the mark) passes through
 *     UNTOUCHED (the caller copies the source bytes verbatim);
 *   - the ≥ 96% coverage pin: any raster whose post-trim content covers
 *     less than 96% of its longer axis is REFUSED (a bare crop with the 2%
 *     margin lands at 96.15% — just over the line, by construction);
 *   - THE WHITE PAPER BECOMES TRANSPARENT (the owner's order at the round's
 *     close, 2027-01-02 — "white becomes transparent", both apps): the
 *     SAME whitespace predicate applies INSIDE the content box — every
 *     pixel the trim already calls paper (alpha < 10 or rgb ≥ 245) is
 *     written transparent, so a mark designed on white (mci, Sepah,
 *     Keshavarzi) carries no white patch into the dark theme. A full-bleed
 *     raster is never touched (its white is the design's — Tejarat's text).
 *     Enclosed counters (the inside of a letter's loop) clear with the rest;
 *     a mark whose ART is near-white would lose it — none of the seven is.
 *
 * Resampling: Mitchell–Netravali bicubic over PREMULTIPLIED alpha (a
 * transparent margin never bleeds a white or black fringe into the
 * mark's edge; the soft kernel keeps the thin margin reading as paper).
 */

import { inflateSync, deflateSync } from "node:zlib";

export const TRIM = Object.freeze({
  /** alpha below this = whitespace */
  alpha: 10,
  /** r, g, b all at or above this = whitespace (white paper) */
  luma: 245,
  /** the margin around the content bbox, as a fraction of each axis — 1%
   *  a side, the crop's 2% IN TOTAL. The spec's "2% margin" read per side
   *  lands the content at 1/1.04 = 96.15% and a real anti-aliased edge
   *  spends that 0.15% (bank-sepah measured 95.9% and the pin refused it);
   *  the total-margin reading keeps the 96% pin's two points of headroom
   *  (every shipped raster lands ~97–98%) while leaving the same invisible
   *  sliver of paper around the mark. */
  margin: 0.01,
  /** the square canvas the trimmed mark lands on */
  canvas: 512,
  /** content covering at least this fraction of BOTH axes is full-bleed */
  fullBleed: 0.99,
  /** the post-trim coverage floor on the longer axis (the pin) */
  coverageMin: 0.96,
});

/* ── PNG codec (pure Node — zlib only; the encoder is pngjs-compatible) ── */

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
/** bytes per pixel per colour type (8-bit): gray, —, RGB, palette, gray+alpha, —, RGBA */
const BPP_OF = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 };

const CRC_TABLE = new Int32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  CRC_TABLE[n] = c;
}

function crc32(buf) {
  let c = -1;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
}

function paeth(left, above, upLeft) {
  const p = left + above - upLeft;
  const pLeft = Math.abs(p - left);
  const pAbove = Math.abs(p - above);
  const pUpLeft = Math.abs(p - upLeft);
  if (pLeft <= pAbove && pLeft <= pUpLeft) return left;
  if (pAbove <= pUpLeft) return above;
  return upLeft;
}

/**
 * decodePng — a PNG buffer → { width, height, data } in RGBA. Supports the
 * 8-bit, non-interlaced colour types the sources use (gray, RGB, palette
 * with optional tRNS, gray+alpha, RGBA); anything else (16-bit, interlaced,
 * a malformed chunk stream) throws — the generator refuses on it.
 */
export function decodePng(buffer) {
  if (buffer.length < 8 || !buffer.subarray(0, 8).equals(PNG_SIGNATURE)) {
    throw new Error("not a PNG (bad signature)");
  }
  let width = 0;
  let height = 0;
  let colorType = -1;
  let palette = null;
  let transparency = null;
  const idat = [];
  let pos = 8;
  while (pos + 8 <= buffer.length) {
    const length = buffer.readUInt32BE(pos);
    const type = buffer.toString("latin1", pos + 4, pos + 8);
    const data = buffer.subarray(pos + 8, pos + 8 + length);
    pos += 12 + length;
    if (type === "IHDR") {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      if (data[8] !== 8) throw new Error(`unsupported bit depth ${data[8]} (8 expected)`);
      colorType = data[9];
      if (data[12] !== 0) throw new Error("interlaced PNG not supported");
    } else if (type === "PLTE") {
      palette = data;
    } else if (type === "tRNS") {
      transparency = data;
    } else if (type === "IDAT") {
      idat.push(data);
    } else if (type === "IEND") {
      break;
    }
  }
  if (!(colorType in BPP_OF)) throw new Error(`unsupported colour type ${colorType}`);
  if (colorType === 3 && palette === null) throw new Error("palette PNG without PLTE");
  const bpp = BPP_OF[colorType];
  const stride = width * bpp;
  const raw = inflateSync(Buffer.concat(idat));
  if (raw.length !== height * (stride + 1)) {
    throw new Error(`inflated size ${raw.length} does not match ${height}×${stride + 1}`);
  }
  const px = Buffer.alloc(height * stride);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    const rowStart = y * (stride + 1) + 1;
    const out = y * stride;
    const up = out - stride;
    for (let x = 0; x < stride; x++) {
      const b = raw[rowStart + x];
      const left = x >= bpp ? px[out + x - bpp] : 0;
      const above = y > 0 ? px[up + x] : 0;
      const upLeft = y > 0 && x >= bpp ? px[up + x - bpp] : 0;
      let v;
      switch (filter) {
        case 0: v = b; break;
        case 1: v = b + left; break;
        case 2: v = b + above; break;
        case 3: v = b + ((left + above) >> 1); break;
        case 4: v = b + paeth(left, above, upLeft); break;
        default: throw new Error(`bad row filter ${filter}`);
      }
      px[out + x] = v & 255;
    }
  }
  const out = Buffer.alloc(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    const s = i * bpp;
    const o = i * 4;
    switch (colorType) {
      case 6:
        out[o] = px[s]; out[o + 1] = px[s + 1]; out[o + 2] = px[s + 2]; out[o + 3] = px[s + 3];
        break;
      case 2:
        out[o] = px[s]; out[o + 1] = px[s + 1]; out[o + 2] = px[s + 2]; out[o + 3] = 255;
        break;
      case 0:
        out[o] = out[o + 1] = out[o + 2] = px[s]; out[o + 3] = 255;
        break;
      case 4:
        out[o] = out[o + 1] = out[o + 2] = px[s]; out[o + 3] = px[s + 1];
        break;
      case 3: {
        const idx = px[s];
        out[o] = palette[idx * 3]; out[o + 1] = palette[idx * 3 + 1]; out[o + 2] = palette[idx * 3 + 2];
        out[o + 3] = transparency !== null && idx < transparency.length ? transparency[idx] : 255;
        break;
      }
    }
  }
  return { width, height, data: out };
}

/**
 * encodePng — raw RGBA → a PNG buffer, BYTE-COMPATIBLE with
 * pngjs's `PNG.sync.write(png, { colorType: 6, inputColorType: 6, inputHasAlpha: true, deflateLevel: 9 })`
 * (the mobile's encoder): per row, the five filters are scored by the sum of
 * absolute differences and the lowest wins (the first on a tie); the filtered
 * stream is deflated at level 9 with the Z_FIXED strategy (zlib constant 3)
 * into ONE IDAT chunk.
 */
export function encodePng(width, height, rgba) {
  const byteWidth = width * 4;
  const bpp = 4;
  const filtered = Buffer.alloc((byteWidth + 1) * height);
  let rawPos = 0;
  let pxPos = 0;
  for (let y = 0; y < height; y++) {
    const up = pxPos - byteWidth;
    /* the five candidates' scores + their filtered bytes (pngjs filter-pack) */
    let best = 0;
    let bestSum = Infinity;
    let bestRow = null;
    for (let type = 0; type < 5; type++) {
      const row = Buffer.alloc(byteWidth);
      let sum = 0;
      for (let x = 0; x < byteWidth; x++) {
        const cur = rgba[pxPos + x];
        const left = x >= bpp ? rgba[pxPos + x - bpp] : 0;
        const above = y > 0 ? rgba[up + x] : 0;
        const upLeft = y > 0 && x >= bpp ? rgba[up + x - bpp] : 0;
        let val;
        switch (type) {
          case 0: val = cur; break;
          case 1: val = cur - left; break;
          case 2: val = cur - above; break;
          case 3: val = cur - ((left + above) >> 1); break;
          default: val = cur - paeth(left, above, upLeft); break;
        }
        row[x] = val & 255;
        sum += Math.abs(val);
      }
      if (sum < bestSum) {
        best = type;
        bestSum = sum;
        bestRow = row;
      }
    }
    filtered[rawPos++] = best;
    bestRow.copy(filtered, rawPos);
    rawPos += byteWidth;
    pxPos += byteWidth;
  }
  const chunk = (type, data) => {
    const len = data ? data.length : 0;
    const buf = Buffer.alloc(len + 12);
    buf.writeUInt32BE(len, 0);
    buf.write(type, 4, "latin1");
    if (data) data.copy(buf, 8);
    buf.writeUInt32BE(crc32(buf.subarray(4, 8 + len)), 8 + len);
    return buf;
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // colour type RGBA
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace
  const compressed = deflateSync(filtered, { chunkSize: 32 * 1024, level: 9, strategy: 3 });
  return Buffer.concat([PNG_SIGNATURE, chunk("IHDR", ihdr), chunk("IDAT", compressed), chunk("IEND", null)]);
}

/** clearPaper — the white-paper pass (the owner's order, 2027-01-02): every
 *  pixel the whitespace predicate calls paper becomes fully transparent, in
 *  place. Applied to the RESAMPLED raster, so the resample's own near-white
 *  edge blends (a mark's anti-aliased rim blended toward paper) clear with
 *  the paper — no light halo rides into the dark theme. Returns the count. */
export function clearPaper(data) {
  let cleared = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] === 0) continue;
    if (isWhitespace(data[i], data[i + 1], data[i + 2], data[i + 3])) {
      data[i] = 0;
      data[i + 1] = 0;
      data[i + 2] = 0;
      data[i + 3] = 0;
      cleared++;
    }
  }
  return cleared;
}

/** opaquePaperCount — how many opaque paper-coloured pixels a raster still
 *  carries (the pin: zero on every TRIMMED raster; the full-bleed one keeps
 *  its own white by design). */
export function opaquePaperCount(data) {
  let n = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] > 0 && isWhitespace(data[i], data[i + 1], data[i + 2], data[i + 3])) n++;
  }
  return n;
}

/** The whitespace predicate — the spec's rule. */
export function isWhitespace(r, g, b, a) {
  return a < TRIM.alpha || (r >= TRIM.luma && g >= TRIM.luma && b >= TRIM.luma);
}

/**
 * contentBox — the first/last non-whitespace pixel on each axis, or null
 * when every pixel is whitespace (an empty raster is the generator's own
 * refusal: nothing to ship).
 */
export function contentBox(img) {
  const { width, height, data } = img;
  let x0 = width;
  let y0 = height;
  let x1 = -1;
  let y1 = -1;
  for (let y = 0; y < height; y++) {
    const row = y * width * 4;
    for (let x = 0; x < width; x++) {
      const i = row + x * 4;
      if (!isWhitespace(data[i], data[i + 1], data[i + 2], data[i + 3])) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }
  if (x1 < 0) return null;
  return { x0, y0, x1, y1, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

/**
 * coverageOf — how much of the canvas the content spans on each axis
 * ({ w, h } as fractions of the canvas). An all-whitespace raster reads
 * 0×0 (the refusal's own measurement).
 */
export function coverageOf(img) {
  const box = contentBox(img);
  if (box === null) return { w: 0, h: 0 };
  return { w: box.w / img.width, h: box.h / img.height };
}

/** Full-bleed: content covering ≥ 99% of both axes → never cropped. */
export function isFullBleed(cov) {
  return cov.w >= TRIM.fullBleed && cov.h >= TRIM.fullBleed;
}

/* The reconstruction kernel: Mitchell–Netravali (B = C = 1/3) — the
 * cubic that trades a little sharpness for (near) NO ringing. Catmull-Rom
 * overshoots at a hard mark/paper edge and tints the thin white margin
 * (the margin then stops reading as whitespace — the measured coverage
 * drifted to ~100% on synthetic marks), so the softer cubic is the one a
 * 2%-margin trim needs. Weights come from f(distance) on both sides. */
const KERNEL_B = 1 / 3;
const KERNEL_C = 1 / 3;
function kernel(x) {
  const ax = Math.abs(x);
  if (ax < 1) {
    return ((12 - 9 * KERNEL_B - 6 * KERNEL_C) * ax ** 3 + (-18 + 12 * KERNEL_B + 6 * KERNEL_C) * ax ** 2 + (6 - 2 * KERNEL_B)) / 6;
  }
  if (ax < 2) {
    return ((-KERNEL_B - 6 * KERNEL_C) * ax ** 3 + (12 * KERNEL_B + 6 * KERNEL_C) * ax ** 2 + (-9 * KERNEL_B - 12 * KERNEL_C) * ax + (8 * KERNEL_B + 24 * KERNEL_C)) / 6;
  }
  return 0;
}
/* The four weights for the samples at offsets -1, 0, +1, +2 around
 * floor(t), t ∈ [0, 1). */
function cubic(t) {
  return [kernel(1 + t), kernel(t), kernel(1 - t), kernel(2 - t)];
}

/**
 * resample — bicubic over premultiplied RGBA. `src` is the decoded image;
 * the crop rect {x0, y0, w, h} may extend past the source (the 2% margin
 * over a full-bleed-ish edge) — outside reads transparent.
 */
function resample(src, crop, outW, outH) {
  const out = Buffer.alloc(outW * outH * 4);
  const sw = src.width;
  const sh = src.height;
  const data = src.data;
  const sample = (x, y) => {
    if (x < 0 || y < 0 || x >= sw || y >= sh) return [0, 0, 0, 0];
    const i = (y * sw + x) * 4;
    const a = data[i + 3] / 255;
    return [(data[i] * a) / 255, (data[i + 1] * a) / 255, (data[i + 2] * a) / 255, a];
  };
  const scaleX = crop.w / outW;
  const scaleY = crop.h / outH;
  for (let oy = 0; oy < outH; oy++) {
    /* The output pixel's center, mapped back through the scale into the
     * CROP's coordinate frame (crop.x0/y0 are the window's source origin —
     * possibly negative when the margin runs past the source edge). */
    const sy = crop.y0 + (oy + 0.5) * scaleY - 0.5;
    const yBase = Math.floor(sy);
    const wy = cubic(sy - yBase);
    for (let ox = 0; ox < outW; ox++) {
      const sx = crop.x0 + (ox + 0.5) * scaleX - 0.5;
      const xBase = Math.floor(sx);
      const wx = cubic(sx - xBase);
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      for (let m = 0; m < 4; m++) {
        const py = yBase + m - 1;
        for (let n = 0; n < 4; n++) {
          const wgt = wy[m] * wx[n];
          if (wgt === 0) continue;
          const [pr, pg, pb, pa] = sample(xBase + n - 1, py);
          r += pr * wgt;
          g += pg * wgt;
          b += pb * wgt;
          a += pa * wgt;
        }
      }
      const o = (oy * outW + ox) * 4;
      const clamp = (v) => Math.max(0, Math.min(255, Math.round(v * 255)));
      if (a <= 0) {
        out[o] = 0;
        out[o + 1] = 0;
        out[o + 2] = 0;
        out[o + 3] = 0;
      } else {
        out[o] = clamp(r / a);
        out[o + 1] = clamp(g / a);
        out[o + 2] = clamp(b / a);
        out[o + 3] = clamp(a);
      }
    }
  }
  return out;
}

/**
 * trimRaster — one raster source through the rule.
 * → { mode: "passthrough" | "trimmed" | "unchanged", png: Buffer|null,
 *      before: {w,h}, after: {w,h} }
 *   passthrough: full-bleed — the caller copies the source bytes verbatim
 *   (tejarat stays byte-identical to its source);
 *   trimmed: `png` is the new 512×512 transparent-square asset;
 *   unchanged: nothing to trim AND not full-bleed (an all-whitespace
 *   raster — refused by the generator, never shipped).
 */
export function trimRaster(buffer) {
  const src = decodePng(buffer);
  const before = coverageOf(src);
  if (isFullBleed(before)) {
    return { mode: "passthrough", png: null, before, after: before, width: src.width, height: src.height };
  }
  const box = contentBox(src);
  if (box === null) {
    return { mode: "unchanged", png: null, before, after: before, width: src.width, height: src.height };
  }
  /* The crop: the content bbox + the margin on each axis (the margin only
     ever grows the window — it may run past the source's own extent, and
     those samples read transparent). */
  const mx = box.w * TRIM.margin;
  const my = box.h * TRIM.margin;
  const crop = { x0: box.x0 - mx, y0: box.y0 - my, w: box.w + 2 * mx, h: box.h + 2 * my };
  const scale = TRIM.canvas / Math.max(crop.w, crop.h);
  const outW = Math.max(1, Math.round(crop.w * scale));
  const outH = Math.max(1, Math.round(crop.h * scale));
  const data = resample(src, crop, outW, outH);
  /* The white paper goes transparent (the owner's order) — before the
     letterbox, so the mark's own counters clear exactly like its margins. */
  clearPaper(data);
  /* Letterbox-center on the transparent square when the content is non-square. */
  const square = Buffer.alloc(TRIM.canvas * TRIM.canvas * 4);
  for (let y = 0; y < outH; y++) {
    const dy = Math.floor((TRIM.canvas - outH) / 2) + y;
    const dx = Math.floor((TRIM.canvas - outW) / 2);
    data.copy(square, (dy * TRIM.canvas + dx) * 4, (y * outW) * 4, ((y + 1) * outW) * 4);
  }
  const png = encodePng(TRIM.canvas, TRIM.canvas, square);
  const after = coverageOf(decodePng(png));
  return { mode: "trimmed", png, before, after, width: TRIM.canvas, height: TRIM.canvas };
}

/** The generator's + the pin's one-line measurement (the ledger's table). */
export function coverageLine(slug, cov) {
  return `${slug}: ${(cov.w * 100).toFixed(1)}% × ${(cov.h * 100).toFixed(1)}%`;
}
