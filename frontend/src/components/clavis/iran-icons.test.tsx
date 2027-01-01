/**
 * The Iran Icons division's pins (the owner's 2027-01-01 order — the
 * mobile round's pack, ported whole; the brand-icons.test.tsx pattern).
 */
import { describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { EntryTile, resolveIranSlug } from "./icons";
import { IRAN_CATEGORIES, IRAN_LOOKUP, IRAN_NAME_SET, IRAN_PREFIX, iranSearch } from "./editors/iran-pack";
import { IconPicker } from "./editors/icon-picker";

vi.mock("@wailsio/runtime", () => ({
  Call: { ByName: vi.fn(async () => ({})) },
  Events: { On: vi.fn(() => () => {}) },
}));

/* ---- pack invariants ---- */
describe("the Iran pack invariants", () => {
  it("70 marks; every slug unique kebab, a Persian + Latin label, and a paint per path", () => {
    expect(IRAN_LOOKUP.size).toBe(70);
    const seen = new Set<string>();
    for (const [slug, icon] of IRAN_LOOKUP) {
      expect(seen.has(slug)).toBe(false);
      seen.add(slug);
      expect(slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
      expect(icon.labelFa.trim()).not.toBe("");
      expect(icon.labelEn.trim()).not.toBe("");
      if (icon.png !== undefined) {
        expect(icon.paths).toEqual([]);
        expect(icon.png).toBe(`/iran-icons/${slug}.png`);
        continue;
      }
      expect(icon.paths.length).toBeGreaterThan(0);
      for (const p of icon.paths) {
        expect(p.d.length).toBeGreaterThan(8);
        expect(p.fill !== undefined || p.stroke !== undefined).toBe(true);
        expect(p.fill !== undefined && p.stroke !== undefined).toBe(false);
        if (p.fill !== undefined) expect(p.fill).toMatch(/^[0-9a-f]{6}$/);
        if (p.stroke !== undefined) expect(p.stroke ?? "").toMatch(/^[0-9a-f]{6}$/);
        expect(p.flip === true || p.flip === false || p.flip === "paper").toBe(true);
      }
    }
  });

  it("the raster fallback stays the rare exception (≤ 10 of 70)", () => {
    const raster = [...IRAN_LOOKUP.values()].filter((i) => i.png !== undefined);
    expect(raster.length).toBeLessThanOrEqual(10);
    /* UX Round 17 D3 (re-aimed by name from 8 — the mobile's §196 orphan
       find): the Tapsi mark is the VECTOR wordmark now (tapsi.svg rode in;
       the stray "2021 globe" that sat under its name is gone), so the
       seven real rasters remain: Sepah, Tejarat, Keshavarzi, MCI,
       CafeBazaar, MobinNet, Dolateman. */
    expect(raster.length).toBe(7);
    expect(raster.map((i) => i.slug).sort()).toEqual(
      ["bank-keshavarzi", "bank-sepah", "bank-tejarat", "cafebazaar", "dolateman", "mci", "mobinnet"],
    );
    expect(IRAN_LOOKUP.get("tapsi")?.png).toBeUndefined();
    expect(IRAN_LOOKUP.get("tapsi")?.paths.length).toBeGreaterThan(0);
  });

  it("the banks ride first, then the payment services, then the organizations", () => {
    const slugs = IRAN_CATEGORIES[0].icons;
    expect(slugs[0]).toBe("bank-melli");
    expect(slugs.indexOf("bank-markazi")).toBeLessThan(slugs.indexOf("shaparak"));
    expect(slugs.indexOf("shaparak")).toBeLessThan(slugs.indexOf("tci"));
    expect(slugs).toContain("tapsi"); // «تبسی» read as تپسی — the owner's A/B answer
    expect(slugs).toContain("bank-mellat");
    expect(slugs).toContain("snapp");
    expect(slugs).toContain("dolateman");
    expect(slugs.length).toBe(IRAN_LOOKUP.size);
  });

  it("no slug collides with the brand namespace or lucide's PascalCase", () => {
    for (const slug of IRAN_NAME_SET) {
      expect(slug).not.toContain(":");
      expect(/^[A-Z]/.test(slug)).toBe(false);
    }
  });
});

/* ---- the render gate ---- */
describe("the iran: render gate", () => {
  it("iran:<slug> resolves; unknowns, brands and lucide names fall through", () => {
    expect(IRAN_PREFIX).toBe("iran:");
    expect(resolveIranSlug("iran:bank-mellat")).toBe("bank-mellat");
    expect(resolveIranSlug("iran:snapp")).toBe("snapp");
    expect(resolveIranSlug("iran:unknown-bank")).toBeUndefined();
    expect(resolveIranSlug("brand:gmail")).toBeUndefined();
    expect(resolveIranSlug("Key")).toBeUndefined();
    expect(resolveIranSlug("")).toBeUndefined();
    expect(resolveIranSlug(undefined)).toBeUndefined();
  });

  it("EntryTile renders the Iran mark FIRST (ahead of brand → lucide → emoji → type)", () => {
    const { container, rerender } = render(
      <EntryTile kind="item" isSecret={false} iconName="iran:bank-mellat" />,
    );
    expect(container.querySelector(".clavis-iran-glyph")).toBeTruthy();
    rerender(<EntryTile kind="item" isSecret={false} iconName="brand:gmail" />);
    expect(container.querySelector(".clavis-iran-glyph")).toBeNull();
    expect(container.querySelector(".clavis-brand-glyph")).toBeTruthy();
  });
});

/* ---- the search ---- */
describe("the both-script search", () => {
  it("Persian and Latin both find their mark; the Arabic-letter + ZWNJ normalization holds", () => {
    expect(iranSearch("ملت")).toContain("bank-mellat");
    expect(iranSearch("mellat")).toContain("bank-mellat");
    expect(iranSearch("اسنپ")).toContain("snapp");
    expect(iranSearch("snapp")).toContain("snapp");
    expect(iranSearch("ديجي كالا")).toContain("digikala"); // Arabic ي/ك
    expect(iranSearch("")).toEqual([]);
    expect(iranSearch("zzz-nonexistent")).toEqual([]);
  });
});

/* ---- the picker integration ---- */
describe("the picker's Iran tab", () => {
  it("the twelfth tab rides LAST; the pick commits iran:<slug>; the a11y name is the fa label", async () => {
    const user = userEvent.setup();
    const picked: string[] = [];
    const { container } = render(<IconPicker onPick={(n) => picked.push(n)} />);

    const tabs = within(container).getAllByRole("tab");
    expect(tabs.length).toBe(12);
    expect(tabs[11].textContent).toBe("Iran Icons");

    await user.click(tabs[11]);
    const mellat = await within(container).findByRole("option", { name: "بانک ملت icon" });
    expect(mellat).toBeTruthy();
    await user.click(mellat);
    expect(picked).toContain("iran:bank-mellat");

    /* the search spans the pack: «ملت» in the box surfaces the same cell */
    const box = container.querySelector<HTMLInputElement>('input[type="search"]')!;
    await user.type(box, "ملت");
    expect(await screen.findByRole("option", { name: "بانک ملت icon" })).toBeTruthy();
  });
});
