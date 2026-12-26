/**
 * CLAVIS — UX Round 2 S1 pins, part 1 (M1: U5/U8 filled active icons;
 * M2: U15 the "T" note glyph). One fact per test. Fake data only
 * (FAKE-* values); Wails runtime mocked (the in-file pattern of
 * manager-s5.test.tsx).
 *
 * The DOM half of U5/U8: jsdom cannot compute the rendered fill of a
 * lucide <svg>, so the FACT is pinned two ways —
 *  - the BEHAVIOR: the rendered <svg> carries fill="var(--color-active-icon)"
 *    (U24, S3: the pastel active blue — was the CTA accent blue)
 *    when the switch is on and fill="none" (lucide's own default) when off
 *    (jsdom does apply the React props, so the attribute IS inspectable);
 *  - the SOURCE (the §71 W3 precedent): icons.tsx forwards the fill prop
 *    and the two call sites pass it on the active state only, CRLF-proven
 *    (§138) so the pins cannot lie on the Windows CI runner.
 */
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { Ix, EntryTypeIcon } from "./icons";
import { EntryListRow } from "./entry-list/entry-list-row";
import { Pin, Star } from "lucide-react";

vi.mock("@wailsio/runtime", () => ({
  Call: { ByName: vi.fn(async () => ({})) },
  Events: { On: vi.fn(() => () => {}) },
}));

vi.mock("sonner", () => ({
  Toaster: () => null,
  toast: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn(), dismiss: vi.fn() }),
}));

/* ---- fake data (FAKE-* only) ---- */

/* A minimal flat-row harness: the EntryListRow renders standalone with no
   tree hooks (the flat list shape), which is all the star needs. */
function renderRow(pinned: boolean, readOnly = false) {
  render(
    <EntryListRow
      row={{
        kind: "item",
        id: "fake-item-1",
        name: "FAKE GitHub token",
        meta: "",
        isSecret: true,
        pinned,
        shared: 0,
      }}
      index={0}
      selected={false}
      readOnly={readOnly}
      registerRef={() => {}}
      onSelect={vi.fn()}
      copyEntry={vi.fn(async () => true)}
      togglePin={vi.fn()}
    />,
  );
}

/** §138's CRLF self-proof. */
function crlfProof(source: string): string {
  return source.replace(/\r?\n/g, "\r\n");
}

async function read(rel: string): Promise<string> {
  const fs = await vi.importActual<typeof import("fs")>("fs");
  return fs.readFileSync(rel, "utf8");
}

beforeEach(() => vi.clearAllMocks());
afterEach(() => cleanup());

describe("S1 M1 (U5): the favorited star renders a FILLED glyph", () => {
  it("the pinned star's <svg> carries fill=var(--color-active-icon) — the outline default is overridden", () => {
    renderRow(true);
    const star = screen.getByRole("switch", { name: "Unfavorite FAKE GitHub token" });
    const svg = star.querySelector("svg");
    expect(svg).not.toBeNull();
    /* The whole point of the fix: the fill lands ON the svg element
       (lucide's Icon wrapper spreads rest props after its hardcoded
       fill="none"), so the glyph paints solid, not outline. */
    expect(svg!.getAttribute("fill")).toBe("var(--color-active-icon)");
    /* The stroke keeps the pastel blue too — color sits on the button and
       stroke resolves currentColor (unchanged behavior). */
    expect(star.style.color).toBe("var(--color-active-icon)");
  });

  it("the UNpinned star keeps lucide's outline default (fill=none — no accidental fill at idle)", () => {
    renderRow(false);
    const star = screen.getByRole("switch", { name: "Favorite FAKE GitHub token" });
    const svg = star.querySelector("svg");
    expect(svg).not.toBeNull();
    /* No fill prop is passed when inactive, so lucide's own default
       survives — the outline star. An explicit fill={undefined} would
       DROP the attribute (React omits it), and an attribute-less svg
       paints solid black — the reason Ix spreads the prop only when
       set. */
    expect(svg!.getAttribute("fill")).toBe("none");
    /* The pre-S1 shape (a CSS fill rule on the button) never returns. */
    expect(star.style.fill).toBe("");
  });

  it("the hover texts stay byte-identical (the existing affordances, untouched)", () => {
    renderRow(true);
    expect(screen.getByTitle("Unfavorite — remove from Favorites")).toBeTruthy();
    renderRow(false);
    expect(screen.getByTitle("Favorite — show in Favorites")).toBeTruthy();
  });
});

describe("S1 M1 (U8): the sidebar folder pin renders a FILLED glyph when pinned", () => {
  it("the pinned pin's <svg> carries fill=var(--color-accent-text); unpinned keeps the outline default", () => {
    const { rerender } = render(
      <Ix icon={Pin} size="sm" fill="var(--color-accent-text)" />,
    );
    expect(document.querySelector("svg")!.getAttribute("fill")).toBe("var(--color-accent-text)");
    /* The inactive shape: no fill prop — lucide's own "none". */
    rerender(<Ix icon={Pin} size="sm" />);
    expect(document.querySelector("svg")!.getAttribute("fill")).toBe("none");
    /* Ix without fill (every other icon in the app) is unchanged:
       lucide's default, not a hardcoded "none" from our side. */
    rerender(<Ix icon={Star} size="sm" />);
    expect(document.querySelector("svg")!.getAttribute("fill")).toBe("none");
  });

  it("the SOURCE pins (the §71 W3 way, CRLF-proof): Ix forwards the prop; both call sites pass it on active only", async () => {
    const icons = await read("src/components/clavis/icons.tsx");
    /* The forwarding seam exists — the prop is spread only when set
       (an explicit undefined would strip lucide's fill="none" and paint
       the glyph black). */
    expect(icons).toMatch(/\{\.\.\.\(fill !== undefined \? \{ fill \} : \{\}\)\}/);
    expect(icons).toMatch(/fill\?: string/);
    const row = await read("src/components/clavis/entry-list/entry-list-row.tsx");
    /* The star call site: active → fill, inactive → undefined (lucide's
       own default). */
    expect(row).toMatch(/fill=\{row\.pinned \? "var\(--color-active-icon\)" : undefined\}/);
    /* The pre-S1 shape (CSS fill on the button) never comes back — it
       never worked (lucide's hardcoded fill="none" beat it). */
    expect(row).not.toMatch(/fill: row\.pinned/);
    const sidebar = await read("src/components/clavis/sidebar.tsx");
    expect(sidebar).toMatch(/fill=\{isPinned \? "var\(--color-accent-text\)" : undefined\}/);
    /* CRLF self-proofs (§138): each regex must match the Windows-shaped
       file too. */
    expect(crlfProof(row)).toMatch(/fill=\{row\.pinned \? "var\(--color-active-icon\)" : undefined\}/);
    expect(crlfProof(sidebar)).toMatch(/fill=\{isPinned \? "var\(--color-accent-text\)" : undefined\}/);
    expect(crlfProof(icons)).toMatch(/fill !== undefined \? \{ fill \} : \{\}/);
  });
});

describe("S1 M2 (U15): the plain-note glyph is the T (Type), not the lines", () => {
  it("a non-secret item's type icon renders lucide's Type glyph; secrets keep Key", () => {
    /* DOM: the rendered svg carries lucide's own class names —
       lucide-type for the note, lucide-key for the secret. (SVG elements
       expose className as an object in jsdom, so the class is read
       through getAttribute; each render is cleaned before the next so
       document.querySelector sees exactly one svg.) */
    const glyphOf = (el: React.ReactElement) => {
      const { unmount } = render(el);
      const cls = document.querySelector("svg")!.getAttribute("class") ?? "";
      unmount();
      return cls;
    };
    expect(glyphOf(<EntryTypeIcon kind="item" isSecret={false} />)).toContain("lucide-type");
    expect(glyphOf(<EntryTypeIcon kind="item" isSecret />)).toContain("lucide-key");
    /* Groups (Layers) and categories (Folder) are untouched. */
    expect(glyphOf(<EntryTypeIcon kind="group" isSecret={false} />)).toContain("lucide-layers");
    expect(glyphOf(<EntryTypeIcon kind="category" isSecret={false} />)).toContain("lucide-folder");
  });

  it("the SOURCE pin (CRLF-proof): icons.tsx imports Type for the note glyph and AlignLeft is gone from the seam", async () => {
    const icons = await read("src/components/clavis/icons.tsx");
    expect(icons).toMatch(/import \{ Folder, Key, Layers, Type \} from "lucide-react"/);
    expect(icons).toMatch(/return <Ix icon=\{Type\} size=\{size\} style=\{style\} \/>/);
    /* AlignLeft never comes back to the type seam (the rich editor's
       toolbar keeps its own AlignLeft — that one is the alignment
       button, not the type glyph). */
    expect(icons).not.toMatch(/AlignLeft/);
    expect(crlfProof(icons)).toMatch(/icon=\{Type\}/);
    /* The one remaining AlignLeft in the app is the rich editor's
       justifyLeft toolbar button, nothing else. */
    const rte = await read("src/components/clavis/editors/rich-text-editor.tsx");
    expect(rte).toContain("AlignLeft");
    const walk = async (dir: string): Promise<string[]> => {
      const fs = await vi.importActual<typeof import("fs")>("fs");
      const out: string[] = [];
      for (const name of fs.readdirSync(dir)) {
        const p = `${dir}/${name}`;
        const st = fs.statSync(p);
        if (st.isDirectory()) {
          if (name === "node_modules" || name === "dist") continue;
          out.push(...(await walk(p)));
        } else if (/\.(tsx|ts)$/.test(name) && !/\.test\./.test(name)) {
          out.push(p);
        }
      }
      return out;
    };
    const files = await walk("src");
    const offenders: string[] = [];
    for (const f of files) {
      const fs = await vi.importActual<typeof import("fs")>("fs");
      const src = fs.readFileSync(f, "utf8");
      if (src.includes("AlignLeft") && !f.endsWith("rich-text-editor.tsx")) offenders.push(f);
    }
    expect(offenders).toEqual([]);
  });
});

/* The unused-import guard: EntryListRow's Star import is still needed
   (the glyph itself), and this file's own helpers stay honest. */
describe("S1 M1: the flat row still renders its whole action cluster", () => {
  it("copy + favorite both render on the standalone flat row (the M1 change touched only the star's fill)", () => {
    renderRow(false);
    expect(screen.getByTitle("Copy to clipboard instantly")).toBeTruthy();
    expect(screen.getByRole("switch", { name: "Favorite FAKE GitHub token" })).toBeTruthy();
  });
});

describe("S1 M3 (U14): the row copy buttons read ACCENT BLUE in both themes", () => {
  it("the copy button's resting color is the accent token; the copied ✓ keeps its success green", () => {
    /* The color rides the button's inline style (jsdom-inspectable):
       resting = --color-accent-text (the blue the owner asked for),
       copied = --color-success-text (the ✓ beat — its own semantics,
       unchanged). The S5 quiet-at-idle treatment (clavis-row-action)
       is untouched. */
    renderRow(false);
    const copy = screen.getByTitle("Copy to clipboard instantly") as HTMLElement;
    expect(copy.className).toContain("clavis-row-action");
    /* Round 10 (xxxxxxxxxxxxxx.png, the owner's correction): the ROW copy
       button reverts to U14's own shape — the ghost family + the accent
       TEXT color (no fill); the CTA family (blue fill, white glyph)
       lives in the EDITOR HEADER (the xff.png seat), pinned in the
       group-editor's own round-10 test. The copied ✓ beat keeps its
       success green. */
    expect(copy.style.color).toBe("var(--color-accent-text)");
    expect(copy.style.background).toBe("");
  });

  it("the SOURCE + GATE pins (CRLF-proof): the accent pair is linted in check-contrast for BOTH themes", async () => {
    const row = await read("src/components/clavis/entry-list/entry-list-row.tsx");
    expect(row).toMatch(/color: copied \? "var\(--color-success-text\)" : "var\(--color-accent-text\)"/);
    expect(crlfProof(row)).toMatch(/color: copied \? "var\(--color-success-text\)" : "var\(--color-accent-text\)"/);
    /* Round 10: the row is a ghost again — the accent pair on the panel
       owns AA (U14's own gate lines); the header CTA's white-on-primary
       pair is gated in the group-editor round-10 pin. */
    const gate = await read("scripts/check-contrast.mjs");
    expect(gate).toMatch(/label: "row-copy ghost accent on panel \(light\)"/);
    expect(gate).toMatch(/label: "row-copy ghost accent on panel \(dark\)"/);
  });
});

describe("S1 M4 (U1): the Value field's Plain/Rich toggle", () => {
  /* The full editor round-trip pins (mode derived from the stored string,
     the strip guard, the masked-plain preview, the save patch) live in
     item-editor.test.tsx's U1 block; these pins guard the VALUE FIELD's
     own surface + the consumer derivations. */
  it("the value field renders the DocModeToggle beside the label (both modes derive from the stored string)", async () => {
    const vf = await read("src/components/clavis/editors/value-field.tsx");
    /* The §57 sentinel convention — no second format flag. */
    expect(vf).toMatch(/const mode: DocMode = isRichDoc\(value\) \? "rich" : "plain"/);
    /* The toggle + both surfaces. */
    expect(vf).toMatch(/<DocModeToggle mode=\{mode\} onChange=\{switchMode\} disabled=\{disabled\} \/>/);
    expect(vf).toMatch(/<RichTextEditor/);
    /* The masked preview masks the PLAIN text, never the markup. */
    expect(vf).toMatch(/maskValue\(richPlainText\(value\), showLast4\)/);
    expect(crlfProof(vf)).toMatch(/maskValue\(richPlainText\(value\), showLast4\)/);
  });

  it("the Go consumer derivations are pinned in tests (the audit §2 table)", async () => {
    /* Copy derives plain text. */
    const store = await read("../internal/store/store.go");
    expect(store).toMatch(/CopyResult\{Text: DocumentPlainText\(item\.Value\)/);
    expect(store).toMatch(/Value: DocumentPlainText\(m\.Item\.Value\)/);
    /* The search content pass indexes plain text. */
    const search = await read("../internal/search/search.go");
    expect(search).toMatch(/store\.DocumentPlainText\(it\.Value\)/);
    /* The envelope's hints + full-visibility crossing derive plain. */
    const service = await read("../internal/service/service.go");
    expect(service).toMatch(/if store\.IsRichDocument\(v\) \{\s*\n\s*v = store\.DocumentPlainText\(v\)/);
    /* Exports. */
    const imp = await read("../internal/store/import.go");
    expect(imp).toMatch(/Value: DocumentPlainText\(item\.Value\)/);
    expect(imp).toMatch(/exchange\.ExportItemText\(DocumentPlainText\(item\.Value\)\)/);
  });

  it("the strip guard words exist in BOTH dictionaries (en + fa parity)", async () => {
    const en = await read("src/lib/clavis/locales/en.ts");
    const fa = await read("src/lib/clavis/locales/fa.ts");
    /* UX Round 11: richHint retired for good — the key is swept from both
       dictionaries (the locales sweep pin carries the guard); only the
       strip-guard words remain pinned here. */
    for (const key of ["stripTitle", "stripKeep", "stripConfirm"]) {
      expect(en).toMatch(new RegExp(`${key}:`));
      expect(fa).toMatch(new RegExp(`${key}:`));
    }
    expect(en).toMatch(/stripBody: \(name: string\) =>/);
    expect(fa).toMatch(/stripBody: \(name: string\) =>/);
  });
});

describe("S1 M5 (U2 → UX Round 15): the launch is the header cluster's icon-only Pen", () => {
  it("the header affordance is the icon-only Pen; the labeled shapes and the footer launch are gone", async () => {
    const editor = await read("src/components/clavis/item-editor.tsx");
    /* The icon-only Pen rides the heading cluster; its words live on the
       fullEditorTitle tooltip (ghj.png — the owner's ask). */
    expect(editor).toMatch(/icon=\{Pencil\}/);
    expect(editor).not.toMatch(/fullscreenEdit/);
    expect(editor).not.toMatch(/Maximize2/);
    /* Hotfix 2 stays: the ROW affordance is RETIRED. */
    const row = await read("src/components/clavis/entry-list/entry-list-row.tsx");
    expect(row).not.toMatch(/openFullAria/);
    expect(row).not.toMatch(/Maximize2/);
    /* CRLF self-proofs. */
    expect(crlfProof(editor)).not.toMatch(/label=\{t\.editorFields\.fullscreenEdit\}/);
    expect(crlfProof(row)).not.toMatch(/Maximize2/);
  });

  it("the labeled keys left BOTH dictionaries (en + fa) with the round's sweep", async () => {
    const en = await read("src/lib/clavis/locales/en.ts");
    const fa = await read("src/lib/clavis/locales/fa.ts");
    expect(en).not.toMatch(/fullscreenEdit/);
    expect(fa).not.toMatch(/fullscreenEdit/);
    expect(en).toMatch(/fullEditorTitle: "Open the full editor — every field, more room",/);
    expect(fa).toMatch(/fullEditorTitle: "باز کردن ویرایشگر کامل — همهٔ فیلدها، جای بیشتر",/);
  });
});
