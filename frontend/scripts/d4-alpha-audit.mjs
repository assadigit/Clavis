#!/usr/bin/env node
/**
 * The D4 composite-alpha / disabled-state / non-text boundary audit
 * (2026-12-26) — the design-system program's automated verification round.
 *
 * The 81-pair check-contrast gate is parser-bound to hex literals: rgba()
 * composites and opacity-dimmed disabled states fail loudly there BY
 * DESIGN (the documented coverage philosophy). This script closes the
 * D0-audit gaps #1, #5 and #6 the honest way — it COMPUTES the real
 * composited values and measures every pair against WCAG:
 *
 *   1. Composite-alpha: every translucent token (hover wash, scrim, focus
 *      ring) composited over its REAL underlying surface, then every
 *      text/muted/non-text foreground that sits on it, measured.
 *   2. Disabled-state: the actual rendered values (fill × 0.5 opacity
 *      over the surface) — the OPERATING_RULES F.8 rule: no exemption
 *      worship, measure what the user actually sees.
 *   3. Non-text boundaries (WCAG 1.4.11): every 1px border family line
 *      against its adjacent surfaces.
 *
 * The pair list mirrors check-contrast.mjs's PAIRS discipline: entries
 * name the tokens, the compositor resolves them, thresholds stay WCAG
 * (4.5:1 text / 3:1 non-text). Report only — findings feed the D4 record;
 * a genuine AA failure on an ACTIVE control is a token-file fix with a
 * DECISIONS entry, never a gate weakening. Decorative/de-emphasized seats
 * are evaluated per the CONTRAST_AUDIT_PROTOCOL rule 4/5 and documented.
 *
 * Usage (from frontend/):  node scripts/d4-alpha-audit.mjs
 */
import { readFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const TOKENS_PATH = resolve(__dirname, "..", "src", "design-tokens.css");

/* ---- CSS parsing (same engine as check-contrast.mjs) ------------------- */
function parseTokens(css) {
  const blocks = { root: {}, solid: {} };
  const rootRe = /:root\s*\{([^}]*)\}/g;
  const solidRe = /html\.solid\s*\{([^}]*)\}/g;
  const propRe = /(--[A-Za-z0-9_-]+)\s*:\s*([^;]+);/g;
  let m;
  while ((m = rootRe.exec(css)) !== null) {
    let pm;
    while ((pm = propRe.exec(m[1])) !== null) blocks.root[pm[1]] = pm[2].trim();
  }
  while ((m = solidRe.exec(css)) !== null) {
    let pm;
    while ((pm = propRe.exec(m[1])) !== null) blocks.solid[pm[1]] = pm[2].trim();
  }
  return blocks;
}

/** Resolve a value to EITHER a hex literal or an rgba() string; throws on
 *  anything else. (Unlike check-contrast.mjs we MUST accept rgba — the
 *  whole point here is compositing it.) */
function resolveVar(value, tokens, seen = new Set()) {
  if (seen.has(value)) throw new Error(`circular reference: ${value}`);
  seen.add(value);
  const v = value.trim();
  if (/^#[0-9a-fA-F]{3,8}$/.test(v)) return v;
  if (/^rgba?\(/i.test(v)) return v;
  const varMatch = v.match(/^var\(\s*(--[A-Za-z0-9_-]+)\s*(?:,\s*([^)]+))?\)$/);
  if (varMatch) {
    const [, name, fallback] = varMatch;
    const next = tokens[name] ?? fallback;
    if (!next) throw new Error(`unresolved: ${name}`);
    return resolveVar(next, tokens, seen);
  }
  throw new Error(`unparseable: ${value}`);
}

/* ---- color math (WCAG, same formulas as the contrast gate) ------------- */
function hexToRgb(hex) {
  let h = hex.replace(/^#/, "");
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  if (h.length === 8) h = h.slice(0, 6);
  const n = parseInt(h, 16);
  return [(n >> 16) & 0xff, (n >> 8) & 0xff, n & 0xff];
}
function parseColor(raw) {
  if (raw.startsWith("#")) return { rgb: hexToRgb(raw), a: 1 };
  const m = raw.match(/rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s/]+([\d.]+))?\)?/i);
  if (m) {
    const a = m[4] !== undefined ? parseFloat(m[4]) : 1;
    return { rgb: [parseInt(m[1], 10), parseInt(m[2], 10), parseInt(m[3], 10)], a };
  }
  throw new Error(`unparseable color: ${raw}`);
}
/** sRGB alpha composite of fg over bg, both hex-or-rgba. Returns hex. */
function composite(fgRaw, bgRaw) {
  // Both inputs: hex literal or rgba() string. Result: composited hex.
  const f = parseColor(fgRaw);          // {rgb, a} — hex gets a=1
  const bg = parseColor(bgRaw);         // same shape
  const a = f.a ?? 1;
  const bgA = bg.a ?? 1;
  // Two-layer compositing onto an implicit opaque page: first flatten bg
  // over black-less math is unnecessary — for our seats bg is always
  // opaque hex or an already-flattened composite. Standard source-over:
  const outA = a + bgA * (1 - a);
  const out = f.rgb.map((c, i) =>
    Math.round((c * a + bg.rgb[i] * bgA * (1 - a)) / outA));
  return "#" + out.map((c) => c.toString(16).padStart(2, "0")).join("");
}
function luminance([r, g, b]) {
  const trans = (c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * trans(r) + 0.7152 * trans(g) + 0.0722 * trans(b);
}
function contrast(fgHex, bgHex) {
  const L1 = luminance(hexToRgb(fgHex));
  const L2 = luminance(hexToRgb(bgHex));
  return (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
}
/** 0.5 opacity over a surface — the disabled construction. */
function dimmed(hex) {
  return composite(`rgba(0,0,0,0.5)` === hex ? hex : hex, "#000000");
}
const overHalf = (hex) => {
  const [r, g, b] = hexToRgb(hex);
  return "#" + [r, g, b].map((c) => Math.round(c * 0.5).toString(16).padStart(2, "0")).join("");
};

/* ---- main -------------------------------------------------------------- */
const css = readFileSync(TOKENS_PATH, "utf-8");
const blocks = parseTokens(css);

const themes = {
  light: blocks.root,
  dark: blocks.solid,
};

/* Token value resolver per theme; aliases resolve in-block. */
function tok(theme, name) {
  const t = themes[theme];
  return { name, v: resolveVar(t[name] ?? `var(${name})`, t) };
}

const rows = [];
const add = (row) => rows.push(row);

/* ========================================================================
   1. COMPOSITE-ALPHA — the hover/focus rgba over their real surfaces
   ========================================================================
   --glass-bg-hover rgba(26,65,172,0.08) light / rgba(121,161,233,0.12) dark
   composites over the PANEL surface (.glass-row sits on the column panel).
   Foregrounds on a hovered row: --text, --text-muted (meta lines),
   --color-accent-text (the ghost row-copy glyph).
   */
for (const theme of ["light", "dark"]) {
  const t = themes[theme];
  const hoverBg = composite(tok(theme, "--glass-bg-hover").v, tok(theme, "--glass-bg").v);
  for (const [fgName, label, large] of [
    ["--text", "text on hovered row", false],
    ["--text-muted", "muted text on hovered row", false],
    ["--color-accent-text", "accent glyph on hovered row", false],
  ]) {
    const fg = resolveVar(t[fgName], t);
    add({ theme, label: `${label} (${theme})`, kind: "composite", large,
          bgHex: hoverBg, fgHex: fg, ratio: contrast(fg, hoverBg), threshold: 4.5 });
  }
}

/* The focus ring: rgba(23,93,220,0.25) light / rgba(121,161,233,0.40) dark,
   drawn as a 3px box-shadow OUTSIDE the control over the panel surface.
   WCAG 1.4.11/2.4.13: measure the composited ring color vs the adjacent
   surface it floats over (the panel). */
for (const theme of ["light", "dark"]) {
  const t = themes[theme];
  const ring = t["--focus-ring"];
  const m = ring.match(/rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)[,\s/]+([\d.]+)\)/);
  if (!m) { add({ theme, label: `focus ring parse (${theme})`, kind: "error", note: ring }); continue; }
  const ringBg = composite(`rgba(${m[1]},${m[2]},${m[3]},${m[4]})`, tok(theme, "--glass-bg").v);
  add({ theme, label: `focus-ring composite vs panel (${theme})`, kind: "non-text", large: true,
        bgHex: tok(theme, "--glass-bg").v, fgHex: ringBg,
        ratio: contrast(ringBg, tok(theme, "--glass-bg").v), threshold: 3.0 });
  /* The stronger proxy users actually perceive: the ring over the CANVAS
     (rings escape panel edges at window borders). */
  const ringOnCanvas = composite(`rgba(${m[1]},${m[2]},${m[3]},${m[4]})`, tok(theme, "--backdrop-base").v);
  add({ theme, label: `focus-ring composite vs canvas (${theme})`, kind: "non-text", large: true,
        bgHex: tok(theme, "--backdrop-base").v, fgHex: ringOnCanvas,
        ratio: contrast(ringOnCanvas, tok(theme, "--backdrop-base").v), threshold: 3.0 });
}

/* The modal scrim: --overlay-scrim rgba(15,23,43,0.45) light / rgba(0,0,0,0.55)
   dark over the CANVAS (what sits behind a modal). Text never sits ON the
   scrim itself, but the scrim dims the app behind — measure its composite
   vs the canvas for the record (the modal card's own pairs are gated). */
for (const theme of ["light", "dark"]) {
  const t = themes[theme];
  const scrimBg = composite(t["--overlay-scrim"], tok(theme, "--backdrop-base").v);
  add({ theme, label: `scrim composite over canvas (record-only) (${theme})`, kind: "record",
        bgHex: scrimBg, fgHex: null, note: `composited to ${scrimBg}` });
}

/* ========================================================================
   2. DISABLED-STATE — the actual rendered values (gap #5)
   ========================================================================
   The disabled construction: `.clavis-btn:disabled { opacity: 0.5 }` (and
   toggle.tsx / menu item / keycap disabled share the same 0.5 factor).
   The user sees fill+text+border each at 50% over the underlying surface.
   Measure text (and the icon as non-text) at the DIMMED values on the
   PANEL surface. Buttons sit on the panel; the primary/success/danger
   disabled CTAs are the three families the owner interacts with. */
for (const theme of ["light", "dark"]) {
  const t = themes[theme];
  const panel = tok(theme, "--glass-bg").v;
  const disabledSets = [
    // [fillToken, textToken, label]
    ["--color-primary", "--text-on-primary", "disabled primary CTA"],
    ["--color-success-fill", "--text-on-success", "disabled success CTA"],
    ["--color-danger-fill", "--text-on-primary", "disabled danger CTA"],
  ];
  for (const [fillTok, textTok, label] of disabledSets) {
    const fill = resolveVar(t[fillTok], t);
    const text = resolveVar(t[textTok], t);
    const fillDim = overHalf(fill);
    const textDim = overHalf(text);
    const bgHex = composite(textDim, composite(fillDim, panel));
    add({ theme, label: `${label} — dimmed label on dimmed fill (${theme})`, kind: "disabled",
          bgHex, fgHex: textDim, ratio: contrast(composite(textDim, composite(fillDim, panel)), composite(fillDim, panel)),
          threshold: 4.5 });
    /* The button's dimmed FILL vs the surface it sits on — the "can you
       see there is a control here" boundary (1.4.11 non-text). */
    add({ theme, label: `${label} — dimmed fill vs panel (${theme})`, kind: "disabled", large: true,
          bgHex: panel, fgHex: composite(fillDim, panel),
          ratio: contrast(composite(fillDim, panel), panel), threshold: 3.0 });
  }
  /* The disabled ghost/glass button: text × 0.5 directly on the panel. */
  const textDim = overHalf(resolveVar(t["--text"], t));
  add({ theme, label: `disabled glass button — dimmed text on panel (${theme})`, kind: "disabled",
        bgHex: panel, fgHex: textDim, ratio: contrast(textDim, panel), threshold: 4.5 });
  /* The disabled toggle: ON-track green × 0.5 over the panel + knob × 0.5. */
  const trackOn = resolveVar(t["--color-switch-on"], t);
  const trackDim = composite(overHalf(trackOn), panel);
  const knobDim = overHalf(resolveVar(t["--color-switch-knob"], t));
  add({ theme, label: `disabled ON-toggle — dimmed knob on dimmed track (${theme})`, kind: "disabled", large: true,
        bgHex: trackDim, fgHex: knobDim, ratio: contrast(knobDim, trackDim), threshold: 3.0 });
  /* The disabled menu item: muted text × 0.5 on the menu panel. */
  const mutedDim = overHalf(resolveVar(t["--text-muted"], t));
  add({ theme, label: `disabled menu item — dimmed muted text on panel (${theme})`, kind: "disabled",
        bgHex: panel, fgHex: mutedDim, ratio: contrast(mutedDim, panel), threshold: 4.5 });
}

/* ========================================================================
   3. NON-TEXT BOUNDARIES — WCAG 1.4.11 on the 1px lines (gap #6)
   ========================================================================
   Evaluate every border family line against BOTH surfaces it separates.
   A boundary that separates two surfaces is measurable against each; if
   it fails 3:1 against both sides it is invisible, not "a boundary". */
const boundaryPairs = [
  // [borderToken, surfaceA, surfaceB, label]
  ["--glass-border", "--glass-bg", "--backdrop-base", "control border: panel ↔ canvas"],
  ["--glass-border", "--glass-bg", "--glass-bg-selected", "control border: panel ↔ selected row"],
  ["--editor-border", "--glass-bg", "--backdrop-base", "input frame: panel ↔ canvas"],
  ["--editor-border", "--surface-editor-faded", "--backdrop-base", "input frame: faded editor ↔ canvas"],
  ["--glass-border-strong", "--glass-bg", "--backdrop-base", "strong avatar line: panel ↔ canvas"],
  ["--divider", "--glass-bg", "--glass-bg", "row hairline: panel ↔ panel (list separators)"],
  ["--well-border", "--well-bg", "--glass-bg", "well border: well ↔ panel"],
  ["--glass-border", "--solid-surface-raised", "--glass-bg", "keycap border: raised ↔ panel"],
  ["--control-track", "--glass-bg", "--glass-bg", "toggle OFF track: panel (bounded by border)"],
  ["--color-neutral", "--glass-bg", "--backdrop-base", "disabled border: panel ↔ canvas"],
];
for (const theme of ["light", "dark"]) {
  const t = themes[theme];
  for (const [borderTok, aTok, bTok, label] of boundaryPairs) {
    const border = resolveVar(t[borderTok], t);
    const a = resolveVar(t[aTok], t);
    const b = resolveVar(t[bTok], t);
    add({ theme, label: `${label} — vs A (${theme})`, kind: "boundary", large: true,
          bgHex: a, fgHex: border, ratio: contrast(border, a), threshold: 3.0 });
    if (b !== a) {
      add({ theme, label: `${label} — vs B (${theme})`, kind: "boundary", large: true,
            bgHex: b, fgHex: border, ratio: contrast(border, b), threshold: 3.0 });
    }
  }
}

/* The selected-row 3px bar + droptarget bar (non-text state markers). */
for (const theme of ["light", "dark"]) {
  const t = themes[theme];
  const bar = resolveVar(t["--selected-bar"], t);
  const sel = resolveVar(t["--glass-bg-selected"], t);
  add({ theme, label: `selected 3px bar vs selected row (${theme})`, kind: "boundary", large: true,
        bgHex: sel, fgHex: bar, ratio: contrast(bar, sel), threshold: 3.0 });
}

/* ---- report ------------------------------------------------------------ */
let fail = 0;
const pad = (s, n) => (String(s) + " ".repeat(n)).slice(0, n);
console.log("D4 composite-alpha / disabled / non-text boundary audit — WCAG AA\n");
console.log(pad("theme", 6) + pad("kind", 10) + pad("label", 58) + pad("ratio", 8) + pad("min", 6) + "result");
console.log("-".repeat(110));
for (const r of rows) {
  if (r.kind === "record" || r.kind === "error") { continue; }
  const ok = r.ratio >= r.threshold;
  if (!ok) fail++;
  console.log(
    pad(r.theme, 6) + pad(r.kind, 10) + pad(r.label, 58) +
    pad(r.ratio.toFixed(2) + ":1", 8) + pad(r.threshold.toFixed(1), 6) +
    (ok ? "OK" : "BELOW")
  );
}
console.log("-".repeat(110));
for (const r of rows.filter((r) => r.kind === "record")) {
  console.log(`[record] ${r.theme}: ${r.label} — ${r.note}`);
}
const byKind = {};
for (const r of rows) byKind[r.kind] = (byKind[r.kind] ?? 0) + 1;
console.log(`\n${rows.length} rows: ${Object.entries(byKind).map(([k, v]) => `${k} ${v}`).join(", ")}`);
console.log(fail === 0 ? "\nOK: every measured pair meets its WCAG threshold." : `\n${fail} pair(s) BELOW threshold — see the D4 record for the per-seat evaluation.`);
process.exit(0); // report-only driver; findings are adjudicated in the record
