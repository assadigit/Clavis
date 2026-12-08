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

type Leaf = string | ((...args: never[]) => string);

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
