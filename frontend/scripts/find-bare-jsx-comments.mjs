#!/usr/bin/env node
/* Find bare /* ... *​/ comments in JSX *children position* — the
   category-select bug class: a comment written between two JSX elements
   without { } braces renders as literal visible text in the running app.
   Approach: for each .tsx file, feed the source through the TypeScript
   compiler API and walk the AST looking for the pattern the TS parser
   itself produces for that mistake: sibling JsxText nodes whose text
   (trimmed) is non-empty AND starts with "/*". A legit comment inside
   braces is a JsxExpression — it never produces JsxText. */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const frontendDir = join(root, "src");

// The TypeScript compiler lives in the frontend's node_modules.
const tsPath = join(root, "node_modules", "typescript", "lib", "typescript.js");
/* D5r (the release round): a bare absolute path breaks Node's ESM loader on
   Windows (ERR_UNSUPPORTED_ESM_URL_SCHEME "Received protocol 'd:'") — the
   CI runner is windows-latest and the vitest pin spawns this script. A
   pathToFileURL conversion is the portable form; on POSIX it is the same
   file URL the loader already accepted (the CI red on 7ff4d9b was this). */
const { pathToFileURL } = await import("node:url");
const ts = (await import(pathToFileURL(tsPath).href)).default;

function walkDir(dir, out) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) walkDir(p, out);
    else if (name.endsWith(".tsx")) out.push(p);
  }
  return out;
}

const files = walkDir(frontendDir, []);
let findings = 0;
for (const file of files) {
  const source = readFileSync(file, "utf8");
  const sf = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const walk = (node) => {
    if (ts.isJsxText(node)) {
      const t = node.getText(sf).trim();
      // The rendered bug: JSX text that IS a comment (starts with /* or //).
      if (t.startsWith("/*") || t.startsWith("//")) {
        const { line } = sf.getLineAndCharacterOfPosition(node.getStart(sf));
        const short = t.replace(/\s+/g, " ").slice(0, 90);
        console.log(`${file}:${line + 1}: VISIBLE COMMENT → "${short}"`);
        findings++;
      }
      return;
    }
    ts.forEachChild(node, walk);
  };
  walk(sf);
}
console.log(findings === 0 ? "\nOK: no bare JSX-position comments found." : `\n${findings} finding(s).`);
process.exit(findings === 0 ? 0 : 1);
