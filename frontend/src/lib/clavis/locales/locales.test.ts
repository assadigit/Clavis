/**
 * The dictionary-completeness gate (§120 §7.1): fa must mirror en's key
 * tree EXACTLY — every leaf present, no extras, function shapes match.
 * The compile-time `fa: Strings` check catches the same class of drift at
 * build time; this walk is the runtime mirror (and the shape the mobile's
 * packages/strings completeness vitest will share when it lands).
 */
import { describe, expect, it } from "vitest";
import { en } from "@/lib/clavis/locales/en";
import { fa } from "@/lib/clavis/locales/fa";

const keyTree = (node: unknown, prefix = ""): string[] => {
  if (typeof node === "string" || typeof node === "function") return [prefix];
  if (node === null || typeof node !== "object") return [];
  return Object.entries(node as Record<string, unknown>).flatMap(([k, v]) =>
    keyTree(v, prefix === "" ? k : `${prefix}.${k}`)
  );
};

const leafType = (node: unknown): string =>
  typeof node === "function" ? "fn" : typeof node;

const shapeTree = (node: unknown): Record<string, string> => {
  if (node === null || typeof node !== "object") return {};
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(node as Record<string, unknown>)) {
    out[k] = typeof v === "object" && v !== null ? "obj" : leafType(v);
  }
  return out;
};

describe("the fa/en dictionary (§120)", () => {
  it("fa carries every en key — no missing, no extras", () => {
    const enKeys = keyTree(en).sort();
    const faKeys = keyTree(fa).sort();
    expect(faKeys).toEqual(enKeys);
  });

  it("every leaf's shape matches (string vs function)", () => {
    const walk = (enNode: unknown, faNode: unknown, path: string) => {
      if (typeof enNode === "string" || typeof enNode === "function") {
        expect(`${path}: ${leafType(faNode)}`, `leaf ${path}`).toBe(`${path}: ${leafType(enNode)}`);
        return;
      }
      if (enNode === null || typeof enNode !== "object") return;
      const enShape = shapeTree(enNode);
      const faShape = shapeTree(faNode);
      expect(Object.keys(faShape).sort(), `section ${path}`).toEqual(Object.keys(enShape).sort());
      for (const k of Object.keys(enShape)) {
        walk((enNode as Record<string, unknown>)[k], (faNode as Record<string, unknown>)[k], `${path}.${k}`);
      }
    };
    walk(en, fa, "root");
  });

  it("no empty values anywhere (a blank key is a runtime missing string)", () => {
    const walk = (node: unknown, path: string) => {
      if (typeof node === "string") {
        expect(node.length > 0, `empty leaf at ${path}`).toBe(true);
        return;
      }
      if (typeof node === "function") {
        // Call with plausible filler args; the result must be a non-empty string.
        const out = (node as (...a: unknown[]) => string)(
          ...(node.length >= 2 ? ["FAKE", 2, "FAKE", 2].slice(0, node.length) : ["FAKE", 2, "FAKE", 2]),
        );
        expect(typeof out === "string" && out.length > 0, `fn leaf at ${path}`).toBe(true);
        return;
      }
      if (node === null || typeof node !== "object") return;
      for (const [k, v] of Object.entries(node as Record<string, unknown>)) walk(v, `${path}.${k}`);
    };
    walk(en, "en");
    walk(fa, "fa");
  });

  it("fa's number functions speak Farsi digits (the §120 chrome rule)", () => {
    expect(fa.common.itemsCount(3)).toBe("۳ آیتم");
    expect(fa.tree.folderCount(5)).toBe("۵ ورودی");
    expect(fa.common.entriesCount(12)).toBe("۱۲ ورودی");
  });
});

describe("the S10 unused-key sweep (2026-12-19)", () => {
  /* The program's standing cleanup list, executed: three dictionary keys
     whose last consumers retired in S6 (the quiet Saved, which dropped
     savedNoChanges/noChangesYet) and S7 (the orange export hint, which
     dropped export.containsValue), plus the two verbose custom-fields
     keys S7 retired when the empty state compacted to customFieldsNone,
     are REMOVED from both locales. A key here must never come back
     unless a surface consumes it again — the parity walk above would
     pass either way, this pin is the guard. */
  it("the five swept keys are absent from both dictionaries", () => {
    const enKeys = keyTree(en);
    const faKeys = keyTree(fa);
    expect(enKeys).not.toContain("export.containsValue");
    expect(faKeys).not.toContain("export.containsValue");
    expect(enKeys).not.toContain("editorFields.savedNoChanges");
    expect(faKeys).not.toContain("editorFields.savedNoChanges");
    expect(enKeys).not.toContain("editorFields.noChangesYet");
    expect(faKeys).not.toContain("editorFields.noChangesYet");
    expect(enKeys).not.toContain("editorFields.customFieldsHint");
    expect(faKeys).not.toContain("editorFields.customFieldsHint");
    expect(enKeys).not.toContain("editorFields.customFieldsEmpty");
    expect(faKeys).not.toContain("editorFields.customFieldsEmpty");
  });
});

describe("the Round 11 sweep (2026-12-24)", () => {
  /* The owner's two removals took their keys with them: the value field's
     richHint sentence (the ask named it verbatim) and the document Secret
     toggle's docSecretNote caption (the toggle AND the clipboard-history
     function died with it). A swept key never returns unless a surface
     consumes it again — the parity walk above would pass either way, this
     pin is the guard. */
  it("richHint and docSecretNote are absent from both dictionaries", () => {
    const enKeys = keyTree(en);
    const faKeys = keyTree(fa);
    expect(enKeys).not.toContain("valueField.richHint");
    expect(faKeys).not.toContain("valueField.richHint");
    expect(enKeys).not.toContain("groupEditor.docSecretNote");
    expect(faKeys).not.toContain("groupEditor.docSecretNote");
  });

  it("the highlight family rides both dictionaries (six fills + none + panel)", () => {
    for (const key of ["highlight", "highlightPanelAria", "highlightNone", "hlYellow", "hlGreen", "hlBlue", "hlPink", "hlOrange", "hlPurple"]) {
      expect(keyTree(en)).toContain(`richText.${key}`);
      expect(keyTree(fa)).toContain(`richText.${key}`);
    }
  });
});

describe("the U4 sweep (UX Round 2 S2, 2026-12-19)", () => {
  /* The sidebar's redundant footer counts line ("8 items · 6 groups") is
     retired with its whole status div; the key went with it — the S10
     precedent: a swept key never returns unless a surface consumes it
     again, and this pin is the guard. */
  it("sidebar.countsLine is absent from both dictionaries", () => {
    const enKeys = keyTree(en);
    const faKeys = keyTree(fa);
    expect(enKeys).not.toContain("sidebar.countsLine");
    expect(faKeys).not.toContain("sidebar.countsLine");
  });
});
