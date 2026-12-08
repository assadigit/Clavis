/**
 * CLAVIS — the Release-notes glossary generator (v1.22.0's gen_glossary
 * shape, rewritten for v1.23.0 — the sandbox recycle took the original;
 * the pattern is the §66 record: import the LIVE dictionaries, no
 * re-parsing drift). Run with bun (TS imports natively):
 *
 *   cd frontend && bunx bun ../scripts/gen_glossary.ts > /tmp/glossary.md
 *
 * Function leaves render their template shape with placeholder arguments
 * (so the owner reviews sentence patterns, not just words).
 */
import { en } from "../frontend/src/lib/clavis/locales/en";
import { fa } from "../frontend/src/lib/clavis/locales/fa";

type Leaf = string | number | boolean | ((...a: string[]) => string);
type Node = Leaf | { [k: string]: unknown } | undefined;

function renderLeaf(v: Node): string {
  if (typeof v === "function") {
    // placeholder arguments sized to the arity (the template's shape)
    const n = Math.min(v.length, 3);
    const args = Array.from({ length: n }, (_, i) => `«${i + 1}»`);
    try {
      return v(...args);
    } catch {
      return "(function)";
    }
  }
  return String(v ?? "");
}

function esc(s: string): string {
  return s.replace(/\|/g, "\\|").replace(/\n/g, "<br>").replace(/\r/g, "");
}

function walk(enNode: Node, faNode: Node, prefix: string, out: string[]) {
  if (typeof enNode === "object" && enNode !== null && !Array.isArray(enNode)) {
    const enObj = enNode as Record<string, unknown>;
    const faObj = (typeof faNode === "object" && faNode !== null ? faNode : {}) as Record<string, unknown>;
    for (const key of Object.keys(enObj)) {
      walk(enObj[key], faObj[key], prefix ? `${prefix}.${key}` : key, out);
    }
    return;
  }
  out.push(`| \`${esc(prefix)}\` | ${esc(renderLeaf(enNode))} | ${esc(renderLeaf(faNode))} |`);
}

const lines: string[] = [];
walk(en as unknown as Node, fa as unknown as Node, "", lines);
console.log(`| key | English | فارسی |
|---|---|---|`);
console.log(lines.join("\n"));
console.error(`glossary: ${lines.length} leaves`);
