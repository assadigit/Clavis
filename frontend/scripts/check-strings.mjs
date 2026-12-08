#!/usr/bin/env node
/**
 * check-strings.mjs — the zero-English-literals gate (the bilingual fa/en
 * round, §120; the mobile spec's §7.2 — the §119 wiring-pin shape: a
 * checked-in, CI-enforced script with a PINNED allowlist, so every new
 * English literal is a conscious decision, never an accident).
 *
 * WHAT IT CHECKS: every component (.tsx) under src/components plus the three
 * entry files must carry NO English sentence literals — text-carrying
 * attributes (label/title/aria-label/ariaLabel/placeholder/hint/note/
 * triggerTitle), JSX text, and toast(...) first arguments all come from the
 * dictionary through useStrings()/currentStrings().
 *
 * WHAT IT DELIBERATELY DOES NOT FLAG (each with its reason, kept honest by
 * the allowlist at the bottom):
 *  - the locale files themselves (en.ts/fa.ts) — the only place literals
 *    may live (the D47 exemption shape);
 *  - values with no letters (symbols, punctuation, CSS vars, ids);
 *  - tree.ts's two Go-parity store constants (§8.1: core error strings
 *    never localize);
 *  - emoji-picker.tsx's CLDR GROUP_TABS + dataset-derived per-emoji
 *    title/aria — the dataset's own English names are data, like the search
 *    index they feed;
 *  - test files — they assert English bytes ON PURPOSE (§7.3 snapshot
 *    sanity).
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const ROOT = new URL("..", import.meta.url).pathname; // frontend/
const SCAN_ROOTS = ["src/components", "src"];
const SKIP_FILES = new Set([
  // the seam itself (locale keys live here by design)
  "src/lib/clavis/locales/en.ts",
  "src/lib/clavis/locales/fa.ts",
  "src/lib/clavis/i18n.tsx",
  "src/lib/clavis/i18n-core.ts",
  // pure Go-parity refusals (§8.1) — never localized
  "src/components/clavis/entry-list/tree.ts",
  // the dev harness: its FAKE data is USER-CONTENT simulation — the
  // dir=auto material the spec never translates; its own chrome rides the
  // real components it mounts (manager/popup), which ARE scanned
  "src/dev-harness-entry.tsx",
]);

/** Pinned exceptions: [file, needle, reason]. Adding one is a decision. */
const ALLOWLIST = [
  ["emoji-picker.tsx", 'title: "Smileys & Emotion"', "CLDR dataset group names — data, not chrome (documented in the file header)"],
  ["emoji-picker.tsx", 'short: "Smileys"', "CLDR dataset short tab — data"],
  ["emoji-picker.tsx", "GROUP_TABS", "the whole CLDR tab table rides one needle (all nine groups)"],
  ["emoji-picker.tsx", "${e.name} emoji", "dataset-derived per-emoji aria — the name is dataset data"],
  ["popup-root.tsx", "#clavis-popup-search", "a stable DOM id, not UI text"],
  ["popup.tsx", "Esc", "the Esc key's printed name — hardware, like an icon glyph; the → key beside it has no letters"],
];

/** Candidates that smell like CODE (TS generics, viewport math), not JSX
 *  text — the `>…<` regex catches those too; real UI sentences here carry
 *  no parentheses, semicolons, colons or arrows. */
const looksLikeCode = (s) => /[()();]|=>|: /.test(s);

/** Text-carrying attributes we scan (plain string values only). */
const TEXT_ATTRS = [
  "label",
  "title",
  "aria-label",
  "ariaLabel",
  "placeholder",
  "hint",
  "note",
  "triggerTitle",
];

const hasLetters = (s) => /[A-Za-z]/.test(s);

const findings = [];
const scanned = [];

function walk(dir) {
  let entries;
  try {
    entries = readdirSync(dir);
  } catch {
    return;
  }
  for (const name of entries) {
    const full = join(dir, name);
    let st;
    try {
      st = statSync(full);
    } catch {
      continue;
    }
    if (st.isDirectory()) {
      walk(full);
    } else if (name.endsWith(".tsx")) {
      if (/\.(test|stories)\./.test(name)) continue; // tests assert English bytes by design
      const rel = relative(ROOT, full);
      if (SKIP_FILES.has(rel)) continue;
      scanFile(full, rel);
    }
  }
}

function allowed(rel, needle) {
  return ALLOWLIST.some(([file, n]) => rel.endsWith(file) && needle.includes(n));
}

function scanFile(full, rel) {
  const text = readFileSync(full, "utf8");
  scanned.push(rel);
  const lines = text.split("\n");
  lines.forEach((line, i) => {
    const lineno = i + 1;
    const trimmed = line.trim();

    // 1) text-carrying attributes with a literal value: attr="…"
    for (const attr of TEXT_ATTRS) {
      // plain attribute="value" (skip expression values attr={…})
      const re = new RegExp(`\\b${attr}="([^"]*)"`, "g");
      let m;
      while ((m = re.exec(line)) !== null) {
        const value = m[1];
        if (!hasLetters(value)) continue;
        if (allowed(rel, value)) continue;
        findings.push({ rel, lineno, kind: `attribute ${attr}`, sample: value, line: trimmed });
      }
    }

    // 2) toast("…") / toast.success("…") / toast.error("…") literal arguments
    const toastRe = /\btoast(?:\.(?:success|error|info|warning))?\(\s*(['"`])([^'"`]+)\1/g;
    let tm;
    while ((tm = toastRe.exec(line)) !== null) {
      if (!hasLetters(tm[2])) continue;
      if (allowed(rel, tm[2])) continue;
      findings.push({ rel, lineno, kind: "toast argument", sample: tm[2], line: trimmed });
    }

    // 3) JSX text children: >English words< between tags. The >…< regex
    //    also catches TS generics and comparison operators — filter those:
    //    real JSX text never rides a statement line (ends with ";" or
    //    starts with a keyword), and UI sentences carry no code grammar.
    const isStatement =
      /;\s*$/.test(trimmed) ||
      /^(if|for|while|const|let|var|function|return|type|interface|import|export|async|class)\b/.test(trimmed);
    if (!isStatement) {
      const jsxRe = />([^<>{}]+)</g;
      let jm;
      while ((jm = jsxRe.exec(line)) !== null) {
        const inner = jm[1].trim();
        if (!hasLetters(inner)) continue;
        if (looksLikeCode(inner)) continue;
        if (line.trimStart().startsWith("//") || line.trimStart().startsWith("*") || line.trimStart().startsWith("/*")) continue;
        if (allowed(rel, inner)) continue;
        findings.push({ rel, lineno, kind: "JSX text", sample: inner, line: trimmed });
      }
    }
  });
}

for (const root of SCAN_ROOTS) walk(join(ROOT, root));

// de-duplicate (a line may hit twice: attr + JSX on the same line)
const seen = new Set();
const unique = findings.filter((f) => {
  const key = `${f.rel}:${f.lineno}:${f.kind}:${f.sample}`;
  if (seen.has(key)) return false;
  seen.add(key);
  return true;
});

if (unique.length > 0) {
  console.error(`✗ lint:strings — ${unique.length} English literal(s) in components:\n`);
  for (const f of unique) {
    console.error(`  ${f.rel}:${f.lineno}  (${f.kind})`);
    console.error(`    ${f.line.slice(0, 110)}`);
    console.error("");
  }
  console.error("Every user-facing string must live in locales/en.ts and read through useStrings().");
  console.error("If one of these is genuinely data (not chrome), add it to the allowlist in scripts/check-strings.mjs WITH a reason.");
  process.exit(1);
}

console.log(`✓ lint:strings — ${scanned.length} component files carry zero English sentence literals (allowlist: ${ALLOWLIST.length} pinned entries)`);
