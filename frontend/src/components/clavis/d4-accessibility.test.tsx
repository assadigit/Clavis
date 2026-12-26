/**
 * CLAVIS — D4 pins (the design-system program's verification round,
 * 2026-12-26): the accessibility fixes + the visible-comment regression.
 *
 * 1. The owner's urgent report (987.png — "a weird text on the bottom of
 *    the folder dropdown"): a JSX comment written in CHILDREN position
 *    without braces renders as literal visible text ("/* UX Round 11 …").
 *    The seat was category-select.tsx's add-category row. Fixed by
 *    bracing the comment; this pin freezes the fix and guards the whole
 *    class through the AST scanner (scripts/find-bare-jsx-comments.mjs,
 *    wired below so vitest owns it, not just an optional CI step).
 * 2. The D4 fixes: the focus-ring alpha re-pin (0.25/0.40 → 0.75 both
 *    themes — measured ≥3:1 change-of-appearance on every real surface)
 *    and the disabled-dim floor (0.5 → 0.7 on buttons/menu items/toggle).
 */
import { describe, expect, it } from "vitest";
import { execFileSync } from "node:child_process";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const FRONTEND = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");

async function read(rel: string): Promise<string> {
  const fs = await import("fs");
  return fs.readFileSync(resolve(FRONTEND, rel), "utf8");
}

describe("D4 — the visible-comment bug class stays dead", () => {
  it("category-select's add-category row carries NO bare JSX comment (the 987.png regression)", async () => {
    const src = await read("src/components/clavis/ui/category-select.tsx");
    for (const s of [src, src.replace(/\r?\n/g, "\r\n")] as const) {
      /* The bug shape: a comment starting at line start between two JSX
         elements — the fixed file must carry the BRACED form only. */
      expect(s).not.toMatch(/^\s+\/\*\s*UX Round 11[^\n]*\n[^{]*<button/m);
      expect(s).toMatch(/\{\/\* UX Round 11: the bordered icon-only family[^}]*\*\/\}/);
    }
  });

  it("the whole frontend tree passes the bare-JSX-comment AST scan (the bug class guard)", () => {
    /* The scanner (TypeScript AST): any JsxText node whose text IS a
     * comment — i.e. a comment the runtime would RENDER. Exit 0 = clean. */
    let out = "";
    try {
      out = execFileSync("node", [resolve(FRONTEND, "scripts/find-bare-jsx-comments.mjs")], {
        encoding: "utf8",
        timeout: 120000,
      });
    } catch (e) {
      throw new Error(`bare JSX comment found — a comment in children position renders as visible text:\n${(e as { stdout?: string }).stdout ?? ""}`);
    }
    expect(out).toContain("no bare JSX-position comments found");
  });
});

describe("D4 — the accessibility fixes are pinned", () => {
  it("the focus ring's alpha is the measured 0.75 in both themes", async () => {
    const css = await read("src/design-tokens.css");
    const solid = css.split("html.solid {")[1] ?? "";
    for (const s of [css, css.replace(/\r?\n/g, "\r\n")] as const) {
      expect(s).toMatch(/--focus-ring:\s*0 0 0 3px rgba\(23, 93, 220, 0\.75\);/);
    }
    for (const s of [solid, solid.replace(/\r?\n/g, "\r\n")] as const) {
      expect(s).toMatch(/--focus-ring:\s*0 0 0 3px rgba\(121, 161, 233, 0\.75\);/);
    }
  });

  it("the disabled dim rides the 0.7 legibility floor (btn, menu item, toggle)", async () => {
    const css = await read("src/globals.css");
    const toggle = await read("src/components/clavis/ui/toggle.tsx");
    for (const s of [css, css.replace(/\r?\n/g, "\r\n")] as const) {
      expect(s).toMatch(/\.clavis-btn:disabled\s*\{\s*[^}]*opacity:\s*0\.7;/);
      expect(s).toMatch(/\.clavis-menu-item:disabled\s*\{\s*opacity:\s*0\.7;/);
    }
    expect(toggle).toMatch(/opacity:\s*disabled\s*\?\s*0\.7\s*:\s*1/);
  });
});
