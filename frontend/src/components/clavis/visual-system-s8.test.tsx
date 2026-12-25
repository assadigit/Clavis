/**
 * CLAVIS — visual system S8 pins (2026-12-17; MASTER-SPEC "Visual system",
 * the Light + Dark pass — see docs/audits/2026-12-17-s8-visual-audit.md).
 * One fact per test, all SOURCE-PINNED the §71 W3 / S5 way: jsdom cannot
 * compute CSS, so the guarantees are pinned at the source. \s*
 * separators keep every regex CRLF-proof (the Windows CI runner checks
 * out with \r\n — DECISIONS §138's lesson), and the CRLF self-proof
 * runs the same regexes against a Windows-shaped copy of each file so
 * the pins can never lie on CI.
 *
 * The five pinned facts (the session's tuning list):
 *  - THE DRAG CHIP HAS A REAL SURFACE: its §71-W3-era background/text rode
 *    two tokens that never existed (--color-surface / --text-primary),
 *    so the chip rendered transparent and the rows behind bled through
 *    it (the light-theme VLM's "glass translucency" — a dangling-token
 *    bug, not translucency). It now rides --glass-bg / --text like every
 *    menu and modal, and its grip glyph --text-muted (AA both themes).
 *  - THE REVEALED GRIP READS: the grip's glyph rode --text-faint, which
 *    measures 2.24:1 (light) / 2.83:1 (dark) over the selection tint —
 *    below WCAG 1.4.11's 3:1 for a visible component glyph in BOTH
 *    themes. The rare-action opacity-0 idle already carries the
 *    "whisper", so the revealed glyph rides --text-muted (4.68:1 /
 *    4.78:1 on a selected row — the star's own treatment).
 *  - THE DARK MUTED LIFT: dark --text-muted lifts #97A8C5 → #A0B2CF
 *    (5.35:1 on selected rows / 6.98:1 on panels — the "dim but
 *    legible" VLM note). The contrast gate alone cannot guard this
 *    (the old value was also AA at 4.78:1), so the token value is
 *    pinned: a revert must be a conscious change.
 *  - THE TITLE RING'S CLEARANCE: the S6 title input's 3px focus halo sat
 *    9px from the flanking header buttons; both flanks gain a constant
 *    --space-1 margin (13px clearance) — a box-shadow halo, never a
 *    layout shift, and the margin is state-constant.
 *  - THE VAULT LIST'S CAP IS REAL: the Manage-vaults list's maxHeight
 *    rode a --space-12 token that does not exist (the whole calc was
 *    invalid, so the cap never applied); the intended 48px reserve is
 *    expressed with real tokens.
 *
 * The not-match pins guard USAGE (`var(--dead-token)`), never the
 * comments: the fix's own documentation legitimately names the dead
 * tokens so the lesson stays readable.
 *
 * Fake data only (FAKE-* values). These pins are source reads, so no
 * vault data and no Wails runtime are touched.
 */
import { describe, expect, it, vi } from "vitest";

/** Read a repo file from the vitest root (frontend/). */
async function read(rel: string): Promise<string> {
  const fs = await vi.importActual<typeof import("fs")>("fs");
  return fs.readFileSync(rel, "utf8");
}

/** §138's CRLF self-proof: the regex must match the same content with
 *  Windows line endings too — a pin that only matches the local LF
 *  checkout can lie on the Windows CI runner. */
function crlfProof(source: string): string {
  return source.replace(/\r?\n/g, "\r\n");
}

describe("S8 the drag chip has a real surface (the dangling-token repair)", () => {
  it("the overlay chip rides --glass-bg / --text and its grip --text-muted — never the dead pre-Bitwarden token names", async () => {
    const src = await read("src/components/clavis/entry-list/tree-view.tsx");
    /* The chip's own surface + text. */
    expect(src).toMatch(/background:\s*"var\(--glass-bg\)"/);
    expect(src).toMatch(/color:\s*"var\(--text\)"/);
    /* The chip's grip glyph (JSX braces included — the real shape). */
    expect(src).toMatch(
      /icon=\{GripVertical\}\s*size="sm"\s*style=\{\{\s*color:\s*"var\(--text-muted\)"\s*\}\}/,
    );
    /* The dead token NAMES never come back as usages — the sweep's
       regression guard (a dangling var() silently renders transparent or
       inherits; the comments may still name them for the record). */
    expect(src).not.toMatch(/var\(--color-surface\)/);
    expect(src).not.toMatch(/var\(--text-primary\)/);
    /* CRLF self-proof (§138). */
    const win = crlfProof(src);
    expect(win).toMatch(/background:\s*"var\(--glass-bg\)"/);
    expect(win).toMatch(
      /icon=\{GripVertical\}\s*size="sm"\s*style=\{\{\s*color:\s*"var\(--text-muted\)"\s*\}\}/,
    );
  });
});

describe("S8 the revealed grip reads (WCAG 1.4.11, both themes)", () => {
  it("the grip's glyph rides --text-muted, never a var(--text-faint) usage", async () => {
    const src = await read("src/components/clavis/entry-list/tree-row.tsx");
    expect(src).toMatch(/color:\s*"var\(--text-muted\)"/);
    /* Usage guard only — the comment names --text-faint for the record. */
    expect(src).not.toMatch(/var\(--text-faint\)/);
    /* CRLF self-proof. */
    expect(crlfProof(src)).toMatch(/color:\s*"var\(--text-muted\)"/);
  });
  it("the dead-faint token is GONE (S10's sweep removed it) and nothing may consume it", async () => {
    /* S10's sweep (2026-12-19) removed the token from design-tokens.css
       — it had zero consumers since S8's grip repair, and if something
       new reaches for it, that is a 2.24:1/2.83:1 glyph waiting to
       happen again. The walk stays as the no-consumers guard; the
       definition-absence assertion pins the removal itself. */
    const fs = await vi.importActual<typeof import("fs")>("fs");
    const tokens = fs.readFileSync("src/design-tokens.css", "utf8");
    expect(tokens.includes("--text-faint")).toBe(false);
    const walk = (dir: string, out: string[] = []) => {
      for (const name of fs.readdirSync(dir)) {
        const p = `${dir}/${name}`;
        const st = fs.statSync(p);
        if (st.isDirectory()) {
          if (name === "node_modules" || name === "dist") continue;
          walk(p, out);
        } else if (/\.(tsx|ts|css)$/.test(name) && !/\.test\./.test(name)) {
          out.push(p);
        }
      }
      return out;
    };
    for (const file of walk("src")) {
      if (file.endsWith("design-tokens.css")) continue; /* the definition itself */
      expect(
        fs.readFileSync(file, "utf8").includes("var(--text-faint)"),
        `${file} still consumes var(--text-faint)`,
      ).toBe(false);
    }
  });
});

describe("S8 the dark muted lift (the 'dim but legible' note, pinned because AA alone cannot guard it)", () => {
  it("dark --text-muted = #A0B2CF in design-tokens.css (light's --text-muted untouched at #57647F)", async () => {
    const css = await read("src/design-tokens.css");
    /* The dark block's lift (the block is html.solid — parsed the same
       way by check-contrast.mjs, which recomputes every pair from it). */
    expect(css).toMatch(/--text-muted:\s*#A0B2CF/);
    /* Light's muted is unchanged (AA 4.68:1 on selected, the BW token). */
    expect(css).toMatch(/--text-muted:\s*#57647F/);
    /* CRLF self-proof. */
    expect(crlfProof(css)).toMatch(/--text-muted:\s*#A0B2CF/);
  });
});

describe("S8 the title ring's clearance (the S6 'tight, not overlapping' note)", () => {
  it("both header buttons flanking the S6 title gain a constant --space-1 margin", async () => {
    /* UX Round 5 (U53): the left flank is the ONE unified trigger now —
       the margin rides entry-icon-picker.tsx's trigger (both editors share
       it, one definition). */
    const pickerSrc = await read("src/components/clavis/editors/entry-icon-picker.tsx");
    /* UX Round 14 (A2, 2.png): the trigger's padding stepped to --space-2
       (the ~34px square beside the lg tile's 48 — the avatar ladder); the
       RING-CLEARANCE margin is the intent that survives, still constant. */
    expect(pickerSrc).toMatch(
      /style=\{\{ padding: "var\(--space-2\)", flexShrink: 0, marginInlineEnd: "var\(--space-1\)" \}\}/,
    );
    const src = await read("src/components/clavis/item-editor.tsx");
    /* The open-full-editor button (right flank, marginInlineStart). U2
       (UX Round 2 S1) reshaped the button into the labeled glass Btn —
       the ring-clearance INTENT is what is pinned now (the constant
       --space-1 margin survives the reshaping, still state-constant).
       UX Round 4 S4 (U48) retired the button's flexShrink: 0 — the
       header row's own budget now yields here (the label ellipsizes,
       the U36 fallback shape; the copy button joined the row) — the
       margin rides unchanged, and the yield itself is pinned in
       ux-round4-s4.test.tsx (the S4 session's own suite). */
    expect(src).toMatch(
      /style=\{\{ minWidth: 0, marginInlineStart: "var\(--space-1\)" \}\}/,
    );
    /* CRLF self-proof. */
    const win = crlfProof(pickerSrc + src);
    expect(win).toMatch(/marginInlineEnd: "var\(--space-1\)"/);
    expect(win).toMatch(/marginInlineStart: "var\(--space-1\)"/);
  });
});

describe("S8 the vault list's cap is real (the --space-12 repair)", () => {
  it("the maxHeight reserve is expressed with real tokens, never a var(--space-12) usage", async () => {
    const src = await read("src/components/clavis/vault-manage-modal.tsx");
    expect(src).toMatch(
      /maxHeight:\s*"calc\(var\(--clavis-modal-vh, 100dvh\)\s*-\s*var\(--space-6\)\s*-\s*var\(--space-4\)\)"/,
    );
    /* Usage guard only — the comment names --space-12 for the record. */
    expect(src).not.toMatch(/var\(--space-12\)/);
    /* CRLF self-proof. */
    expect(crlfProof(src)).toMatch(/var\(--space-6\)\s*-\s*var\(--space-4\)/);
  });
});
