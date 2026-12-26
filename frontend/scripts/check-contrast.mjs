#!/usr/bin/env node
/**
 * CLAVIS — contrast checker (UI-audit round 1, Phase 12, F-016).
 *
 * Parses `src/design-tokens.css` `:root` and `html.solid` overrides and
 * checks the WCAG AA contrast ratio for an explicit list of foreground
 * /background pairs that the app actually uses. Fails if any pair misses
 * 4.5:1 (normal text) or 3:1 (large text — bold ≥18.66px or regular
 * ≥24px). All Clavis text is at most --text-lg (16px) so the script uses
 * 4.5:1 as the threshold for every pair by default; large-text pairs can
 * be added with a `large: true` flag that loosens to 3:1. UX Round 3 S3
 * (U24): the flag also carries NON-TEXT UI-component pairs (WCAG
 * 1.4.11 — icon fills such as the pinned star, 3:1 against their
 * surface); those pairs say so in their label.
 *
 * The script owns the "color-contrast" axe rule's job (axe can't measure
 * it in jsdom). The pair list lives here — add a pair whenever a new
 * text/background combination lands in the design tokens.
 *
 * v1.3.1 hardening: the list grew from 12 to 15 pairs per theme (30 total),
 * covering the selected-row surface (--glass-bg-selected), the app canvas
 * (--backdrop-base) and the button hover states (danger → danger-text,
 * primary → primary-strong). A pair that resolves to anything other than a
 * hex literal now FAILS loudly: rgb()/rgba() tints (like --glass-bg-hover)
 * composite over an unknown base, so the script cannot measure them — such
 * a pair is a real coverage gap, never a silent pass.
 *
 * D1 (2026-12-27, the design-system program's token round): the list grew
 * 61 → 81 — every surface D1 touched or created is gated now: the three
 * subtle status backgrounds (--status-*-subtle-bg) in BOTH themes, and the
 * D0-audit coverage gaps on the dark side: the member well (--well-bg),
 * the faded editor fill (--surface-editor-faded, light + dark) and the
 * raised surface (--solid-surface-raised, dark). Dark pairs resolve against
 * the html.solid block alone — the parser's standalone-hex rule, which is
 * why the D1 dark tokens are literal hex definitions in design-tokens.css.
 *
 * Usage:
 *   node scripts/check-contrast.mjs
 *
 * Exit codes: 0 = all pairs pass; 1 = at least one pair fails.
 */
import { readFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const TOKENS_PATH = resolve(__dirname, "..", "src", "design-tokens.css");

/* ---- tiny CSS value parser --------------------------------------------- */

/**
 * Parse a CSS file's :root and html.solid blocks into two maps of
 * `--token-name → value`. Only `--*` custom properties are captured; the
 * rest of the file is ignored. var() references in the values are NOT
 * resolved here — `resolveVar` does it on demand so the dark-theme block
 * can override only the tokens it actually changes.
 */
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

/**
 * Resolve a CSS value (like `var(--gray-200)` or `#FFFFFF` or
 * `var(--color-primary)`) against a token map, recursively. Returns the
 * hex literal it resolves to, or throws if it can't. v1.3.1: only hex
 * literals are accepted as final values — rgb()/rgba()/named colors fail
 * loudly (see the header comment for why).
 */
function resolveVar(value, tokens, seen = new Set()) {
  if (seen.has(value)) throw new Error(`circular reference: ${value}`);
  seen.add(value);
  const v = value.trim();
  // Direct hex literal — the only final value the math below understands.
  if (/^#[0-9a-fA-F]{3,8}$/.test(v)) return v;
  // var(--name, fallback?)
  const varMatch = v.match(/^var\(\s*(--[A-Za-z0-9_-]+)\s*(?:,\s*([^)]+))?\)$/);
  if (varMatch) {
    const [, name, fallback] = varMatch;
    const next = tokens[name] ?? fallback;
    if (!next) throw new Error(`unresolved: ${name}`);
    return resolveVar(next, tokens, seen);
  }
  // Anything else (rgb()/rgba() tints, transparent, none, named colors)
  // cannot be measured — fail loudly instead of passing silently.
  throw new Error(`non-hex value: ${value}`);
}

/* ---- color math --------------------------------------------------------- */

function hexToRgb(hex) {
  let h = hex.replace(/^#/, "");
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  if (h.length === 4) h = h.slice(1); // strip alpha for #RRGGBBAA-style 4-char
  if (h.length === 8) h = h.slice(0, 6); // ignore alpha channel for contrast
  const n = parseInt(h, 16);
  return [(n >> 16) & 0xff, (n >> 8) & 0xff, n & 0xff];
}

function parseColor(raw) {
  if (raw.startsWith("#")) return hexToRgb(raw);
  const rgb = raw.match(/rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)/i);
  if (rgb) return [parseInt(rgb[1], 10), parseInt(rgb[2], 10), parseInt(rgb[3], 10)];
  throw new Error(`unparseable color: ${raw}`);
}

/** WCAG relative luminance. */
function luminance([r, g, b]) {
  const lin = ([x]) => x / 255;
  const trans = (c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * trans(r) + 0.7152 * trans(g) + 0.0722 * trans(b);
  void lin;
}

/** WCAG contrast ratio — always ≥ 1. */
function contrast(fg, bg) {
  const L1 = luminance(fg);
  const L2 = luminance(bg);
  return (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
}

/* ---- pair list & runner ------------------------------------------------- */

/**
 * The pairs the app actually uses — 81 total after D1 (40 light + 41 dark).
 * Surfaces: panels (--glass-bg), selected rows (--glass-bg-selected), the
 * canvas (--backdrop-base), primary buttons normal + hover, danger buttons
 * normal + hover, the D1 subtle status backgrounds, and the D0-audit gap
 * surfaces (the faded editor fill both themes, the dark member well and
 * raised keycap surface). Add a pair whenever a new text/background
 * combination lands in the design tokens. `large: true` loosens the
 * threshold from 4.5:1 to 3:1 (WCAG AA large-text definition: ≥24px
 * regular, or ≥18.66px bold). Clavis body text is at most --text-lg
 * (16px), so every pair is treated as normal text by default.
 */
const PAIRS = [
  // Light theme
  { theme: "root",  fg: "--text",                  bg: "--glass-bg",          label: "text on panel (light)" },
  { theme: "root",  fg: "--text-muted",            bg: "--glass-bg",          label: "muted text on panel (light)" },
  // U14 (UX Round 2 S1): the row copy glyph rides accent blue on the plain
  // panel/row surface (the copied beat keeps success green — its own pair).
  { theme: "root",  fg: "--color-accent-text",     bg: "--glass-bg",          label: "row-copy ghost accent on panel (light)" },
  { theme: "root",  fg: "--text-on-primary",      bg: "--color-primary",     label: "header copy CTA white on primary (light)" },
  { theme: "root",  fg: "--text-on-primary",       bg: "--color-primary",     label: "button text on primary (light)" },
  { theme: "root",  fg: "--color-danger-text",     bg: "--glass-bg",          label: "danger text on panel (light)" },
  { theme: "root",  fg: "--color-warning-text",    bg: "--glass-bg",          label: "warning text on panel (light)" },
  { theme: "root",  fg: "--color-success-text",    bg: "--glass-bg",          label: "success text on panel (light)" },
  { theme: "root",  fg: "--text",                  bg: "--glass-bg-selected", label: "text on selected row (light)" },
  { theme: "root",  fg: "--text-muted",            bg: "--glass-bg-selected", label: "muted text on selected row (light)" },
  { theme: "root",  fg: "--color-accent-text",     bg: "--glass-bg-selected", label: "accent text on selected row (light)" },
  { theme: "root",  fg: "--text",                  bg: "--backdrop-base",     label: "text on canvas (light)" },
  { theme: "root",  fg: "--text-muted",            bg: "--backdrop-base",     label: "muted text on canvas (light)" },
  { theme: "root",  fg: "--color-accent-text",     bg: "--backdrop-base",     label: "accent text on canvas (light)" },
  { theme: "root",  fg: "--color-danger-text",     bg: "--danger-soft-bg",     label: "danger button text (light)" },
  // S3 (2026-12-17): the search-match highlight fill — text AND muted
  // text (note snippets render muted) must both hold AA on it.
  { theme: "root",  fg: "--text",                  bg: "--match-hl-bg",        label: "highlighted match text (light)" },
  { theme: "root",  fg: "--text-muted",            bg: "--match-hl-bg",        label: "muted snippet text on highlight (light)" },
  // U10 (UX Round 2 S4): the solid danger fill is the erase trigger's
  // RESTING state now (the pastel family's hover shared it before) —
  // and the solid family's hover deepens to danger-fill-strong.
  { theme: "root",  fg: "--text-on-primary",       bg: "--color-danger-fill",  label: "danger-solid button text (light)" },
  { theme: "root",  fg: "--text-on-primary",       bg: "--color-danger-fill-strong", label: "danger-solid button text, hover (light)" },
  // U6 (UX Round 2 S4): the near-white card surface (#FCFCFD on the
  // #F3F6F9 canvas) — the panel pairs above measure it through
  // --glass-bg's var(); these pin the new --surface-card token directly
  // so it can never silently diverge from the gated panel surface.
  { theme: "root",  fg: "--text",                  bg: "--surface-card",       label: "text on near-white card (light)" },
  { theme: "root",  fg: "--text-muted",            bg: "--surface-card",       label: "muted text on near-white card (light)" },
  { theme: "root",  fg: "--color-accent-text",     bg: "--surface-card",       label: "accent text on near-white card (light)" },
  // U6/U12 (UX Round 2 S4): the success fill family — the Save-family
  // CTAs and the green update verb, resting + hover, both themes.
  { theme: "root",  fg: "--text-on-success",       bg: "--color-success-fill",  label: "success button text (light)" },
  { theme: "root",  fg: "--text-on-success",       bg: "--color-success-fill-strong", label: "success button text, hover (light)" },
  { theme: "root",  fg: "--text-on-primary",       bg: "--color-primary-strong", label: "button text on primary, hover (light)" },
  // UX Round 3 S3 (U26): the pastel active-mode family — the settings
  // tabs, preset chips and selector pressed states. Resting + hover,
  // text pair on its own fill, deep brand-blue text.
  { theme: "root",  fg: "--text-on-active",        bg: "--color-active-soft",        label: "active chip text (light)" },
  { theme: "root",  fg: "--text-on-active-strong", bg: "--color-active-soft-strong",  label: "active chip text, hover (light)" },
  // U24: the pinned star's pastel fill — a NON-TEXT UI pair (WCAG
  // 1.4.11, 3:1) against the row/card surface.
  { theme: "root",  fg: "--color-active-icon",     bg: "--glass-bg",                 label: "pinned star fill on panel (light) — non-text", large: true },
  // UX Round 11: the content-level highlight palette — the ONE dark ink
  // (--hl-ink) forced on top of each pastel fill must hold AA (the fills
  // are :root-only, theme-constant content colors).
  { theme: "root",  fg: "--hl-ink",                bg: "--hl-yellow",                label: "highlight ink on yellow fill (light)" },
  { theme: "root",  fg: "--hl-ink",                bg: "--hl-green",                 label: "highlight ink on green fill (light)" },
  { theme: "root",  fg: "--hl-ink",                bg: "--hl-blue",                  label: "highlight ink on blue fill (light)" },
  { theme: "root",  fg: "--hl-ink",                bg: "--hl-pink",                  label: "highlight ink on pink fill (light)" },
  { theme: "root",  fg: "--hl-ink",                bg: "--hl-orange",                label: "highlight ink on orange fill (light)" },
  { theme: "root",  fg: "--hl-ink",                bg: "--hl-purple",                label: "highlight ink on purple fill (light)" },
  // UX Round 4 S4 (U45) planted the switch pairs; UX Round 5 (U50,
  // DECISIONS §157) retired the secret-red track at the owner's green
  // ask — the knob against the one green on-fill, a NON-TEXT UI pair
  // (WCAG 1.4.11, 3:1) like the pinned star's. The off-state keeps the
  // neutral --control-track (bounded by the glass border, never gated).
  { theme: "root",  fg: "--color-switch-knob",     bg: "--color-switch-on",          label: "toggle knob on green track (light) — non-text", large: true },
  // D1 (2026-12-27): the subtle status surfaces, light side — text and
  // muted text must hold AA on each (no consumer yet; the gate owns them
  // from birth so a future seat can never land ungated).
  { theme: "root",  fg: "--text",                  bg: "--status-success-subtle-bg",  label: "text on success subtle surface (light)" },
  { theme: "root",  fg: "--text-muted",           bg: "--status-success-subtle-bg",  label: "muted text on success subtle surface (light)" },
  { theme: "root",  fg: "--text",                  bg: "--status-warning-subtle-bg",  label: "text on warning subtle surface (light)" },
  { theme: "root",  fg: "--text-muted",           bg: "--status-warning-subtle-bg",  label: "muted text on warning subtle surface (light)" },
  { theme: "root",  fg: "--text",                  bg: "--status-info-subtle-bg",      label: "text on info subtle surface (light)" },
  { theme: "root",  fg: "--text-muted",           bg: "--status-info-subtle-bg",      label: "muted text on info subtle surface (light)" },
  // D1: the faded editor fill as a background, light side (the D0 audit's
  // coverage gap #2 — editor text pairs measured the card, not the fill).
  { theme: "root",  fg: "--text",                  bg: "--surface-editor-faded",      label: "text on faded editor fill (light)" },
  { theme: "root",  fg: "--text-muted",            bg: "--surface-editor-faded",      label: "muted text on faded editor fill (light)" },
  // Dark theme
  { theme: "solid", fg: "--text",                  bg: "--glass-bg",          label: "text on panel (dark)" },
  { theme: "solid", fg: "--text-muted",            bg: "--glass-bg",          label: "muted text on panel (dark)" },
  { theme: "solid", fg: "--color-accent-text",     bg: "--glass-bg",          label: "row-copy ghost accent on panel (dark)" },
  { theme: "solid", fg: "--text-on-primary",      bg: "--color-primary",     label: "header copy CTA white on primary (dark)" },
  { theme: "solid", fg: "--text-on-primary",       bg: "--color-primary",     label: "button text on primary (dark)" },
  { theme: "solid", fg: "--color-danger-text",    bg: "--glass-bg",          label: "danger text on panel (dark)" },
  { theme: "solid", fg: "--color-warning-text",   bg: "--glass-bg",          label: "warning text on panel (dark)" },
  { theme: "solid", fg: "--color-success-text",   bg: "--glass-bg",          label: "success text on panel (dark)" },
  { theme: "solid", fg: "--text",                  bg: "--glass-bg-selected", label: "text on selected row (dark)" },
  { theme: "solid", fg: "--text-muted",            bg: "--glass-bg-selected", label: "muted text on selected row (dark)" },
  { theme: "solid", fg: "--color-accent-text",     bg: "--glass-bg-selected", label: "accent text on selected row (dark)" },
  { theme: "solid", fg: "--text",                  bg: "--backdrop-base",     label: "text on canvas (dark)" },
  { theme: "solid", fg: "--text-muted",            bg: "--backdrop-base",     label: "muted text on canvas (dark)" },
  { theme: "solid", fg: "--color-accent-text",     bg: "--backdrop-base",     label: "accent text on canvas (dark)" },
  { theme: "solid", fg: "--color-danger-text",     bg: "--danger-soft-bg",     label: "danger button text (dark)" },
  // S3: the highlight fill, dark theme — same two pairs as light.
  { theme: "solid", fg: "--text",                  bg: "--match-hl-bg",        label: "highlighted match text (dark)" },
  { theme: "solid", fg: "--text-muted",            bg: "--match-hl-bg",        label: "muted snippet text on highlight (dark)" },
  // U10 (S4): the solid danger resting + hover, dark theme.
  { theme: "solid", fg: "--text-on-primary",       bg: "--color-danger-fill",  label: "danger-solid button text (dark)" },
  { theme: "solid", fg: "--text-on-primary",       bg: "--color-danger-fill-strong", label: "danger-solid button text, hover (dark)" },
  // U6/U12 (S4): the success fill family, dark theme (the lightened
  // green fill + the dark on-text, the dark primary pattern).
  { theme: "solid", fg: "--text-on-success",       bg: "--color-success-fill",  label: "success button text (dark)" },
  { theme: "solid", fg: "--text-on-success",       bg: "--color-success-fill-strong", label: "success button text, hover (dark)" },
  { theme: "solid", fg: "--text-on-primary",       bg: "--color-primary-strong", label: "button text on primary, hover (dark)" },
  // UX Round 3 S3 (U26): the pastel active-mode family, dark theme —
  // the desaturated brand-navy fill with light pastel-blue text.
  { theme: "solid", fg: "--text-on-active",        bg: "--color-active-soft",        label: "active chip text (dark)" },
  { theme: "solid", fg: "--text-on-active-strong", bg: "--color-active-soft-strong",  label: "active chip text, hover (dark)" },
  // U24: the pinned star's pastel fill on the dark panel — non-text 3:1.
  { theme: "solid", fg: "--color-active-icon",     bg: "--glass-bg",                 label: "pinned star fill on panel (dark) — non-text", large: true },
  // UX Round 5 (U50): the dark theme's one green on-fill pair (the
  // secret-red track died with the token — DECISIONS §157).
  { theme: "solid", fg: "--color-switch-knob",     bg: "--color-switch-on",          label: "toggle knob on green track (dark) — non-text", large: true },
  // D1 (2026-12-27): the D0-audit coverage gaps, dark side — the member
  // well (#2), the faded editor fill (#2) and the raised keycap surface
  // (#3) as backgrounds, plus the subtle status surfaces (light's mirrors
  // above). Every pair resolves in-block: the D1 dark tokens are standalone
  // hex definitions (the parser's rule).
  { theme: "solid", fg: "--text",                  bg: "--well-bg",                  label: "text on member well (dark)" },
  { theme: "solid", fg: "--text-muted",            bg: "--well-bg",                  label: "muted text on member well (dark)" },
  { theme: "solid", fg: "--text",                  bg: "--surface-editor-faded",      label: "text on faded editor fill (dark)" },
  { theme: "solid", fg: "--text-muted",            bg: "--surface-editor-faded",      label: "muted text on faded editor fill (dark)" },
  { theme: "solid", fg: "--text",                  bg: "--solid-surface-raised",      label: "text on raised surface (dark)" },
  { theme: "solid", fg: "--text-muted",            bg: "--solid-surface-raised",      label: "muted text on raised surface (dark)" },
  { theme: "solid", fg: "--text",                  bg: "--status-success-subtle-bg",  label: "text on success subtle surface (dark)" },
  { theme: "solid", fg: "--text-muted",           bg: "--status-success-subtle-bg",  label: "muted text on success subtle surface (dark)" },
  { theme: "solid", fg: "--text",                  bg: "--status-warning-subtle-bg",  label: "text on warning subtle surface (dark)" },
  { theme: "solid", fg: "--text-muted",           bg: "--status-warning-subtle-bg",  label: "muted text on warning subtle surface (dark)" },
  { theme: "solid", fg: "--text",                  bg: "--status-info-subtle-bg",      label: "text on info subtle surface (dark)" },
  { theme: "solid", fg: "--text-muted",           bg: "--status-info-subtle-bg",      label: "muted text on info subtle surface (dark)" },
  /* D4 (2026-12-26, §189) — the composite-alpha pairs the parser could
     never measure (the D0-audit gap #1). The rgba() focus ring composites
     to FIXED hexes against its real surfaces at the D4 alpha (0.75 both
     themes): these pins carry the composited value so the gate owns the
     ring's change-of-appearance floor (≥3:1, the 2.4.7/2.4.11 honest
     reading) forever. If --focus-ring's alpha or hue changes, the pin's
     composited hex must be recomputed and re-pinned here — the pair FAILS
     LOUDLY on drift (that is the point). */
  { theme: "root",  fg: "#5085E4",  bg: "--glass-bg",          label: "focus-ring composite on panel (light) — non-text", large: true },
  { theme: "root",  fg: "#4E83E3",  bg: "--backdrop-base",     label: "focus-ring composite on canvas (light) — non-text", large: true },
  { theme: "root",  fg: "#487FE3",  bg: "--glass-bg-selected", label: "focus-ring composite on selected row (light) — non-text", large: true },
  { theme: "solid", fg: "#6282BB",  bg: "--glass-bg",          label: "focus-ring composite on panel (dark) — non-text", large: true },
  { theme: "solid", fg: "#5F7EB6",  bg: "--backdrop-base",     label: "focus-ring composite on canvas (dark) — non-text", large: true },
  { theme: "solid", fg: "#6287C8",  bg: "--glass-bg-selected", label: "focus-ring composite on selected row (dark) — non-text", large: true },
];

function main() {
  const css = readFileSync(TOKENS_PATH, "utf-8");
  const blocks = parseTokens(css);
  let failed = 0;
  const rows = [];
  for (const p of PAIRS) {
    const tokens = blocks[p.theme] ?? {};
    let fgRaw, bgRaw;
    try {
      fgRaw = resolveVar(tokens[p.fg] ?? p.fg, tokens);
      bgRaw = resolveVar(tokens[p.bg] ?? p.bg, tokens);
    } catch (e) {
      rows.push({ ...p, ratio: null, ok: false, note: `resolve error: ${e.message}` });
      failed++;
      continue;
    }
    let ratio;
    try {
      ratio = contrast(parseColor(fgRaw), parseColor(bgRaw));
    } catch (e) {
      rows.push({ ...p, ratio: null, ok: false, note: `parse error: ${e.message}` });
      failed++;
      continue;
    }
    const threshold = p.large ? 3.0 : 4.5;
    const ok = ratio >= threshold;
    if (!ok) failed++;
    rows.push({ ...p, fgRaw, bgRaw, ratio, ok, threshold });
  }

  /* Pretty-print the report. */
  const pad = (s, n) => (s + " ".repeat(n)).slice(0, n);
  console.log("contrast pairs — WCAG AA (≥4.5:1 normal, ≥3:1 large)\n");
  console.log(
    pad("theme", 6) +
    pad("label", 38) +
    pad("fg", 14) +
    pad("bg", 14) +
    pad("ratio", 8) +
    pad("min", 6) +
    "result"
  );
  console.log("-".repeat(94));
  for (const r of rows) {
    const ratioStr = r.ratio != null ? r.ratio.toFixed(2) + ":1" : "?";
    console.log(
      pad(r.theme, 6) +
      pad(r.label, 38) +
      pad(r.fgRaw ?? "-", 14) +
      pad(r.bgRaw ?? "-", 14) +
      pad(ratioStr, 8) +
      pad(r.threshold?.toFixed(1) ?? "-", 6) +
      (r.ok ? "OK" : (r.note ?? "FAIL"))
    );
  }

  if (failed > 0) {
    console.log(`\nFAIL: ${failed} pair${failed === 1 ? "" : "s"} below AA.`);
    process.exit(1);
  }
  console.log(`\nOK: all ${rows.length} pair${rows.length === 1 ? "" : "s"} meet WCAG AA.`);
}

main();
