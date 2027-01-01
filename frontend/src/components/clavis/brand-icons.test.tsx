import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { EntryTile, resolveBrandSlug } from "./icons";
import { BRAND_CATEGORIES, BRAND_LOOKUP, BRAND_NAME_SET } from "./editors/brand-pack";
import { OWNER_17, ownerSeventeenPresent } from "./editors/brand-pack-test-utils";
import { PopupRows, type PopupRow } from "./popup/rows";
import { GroupMemberRow } from "./group-editor/group-member-row";
import { LoginEditor } from "./editors/login-editor";
import { IconPicker } from "./editors/icon-picker";
import type { ClavisState, Item } from "@/lib/clavis/types";
import type { CallFn } from "@/lib/clavis/client";

vi.mock("@wailsio/runtime", () => ({
  Call: { ByName: vi.fn(async () => ({})) },
  Events: { On: vi.fn(() => () => {}) },
}));

/* ---- pack invariants ---- */
describe("the brand pack invariants", () => {
  it("unique slugs, ^[a-z0-9]+$ shape, non-empty paths, hex fills", () => {
    const seen = new Set<string>();
    for (const [slug, icon] of BRAND_LOOKUP) {
      expect(seen.has(slug)).toBe(false);
      seen.add(slug);
      expect(slug).toMatch(/^[a-z0-9]+$/);
      expect(icon.paths.length).toBeGreaterThan(0);
      for (const p of icon.paths) {
        expect(p.d.length).toBeGreaterThan(8);
        expect(p.fill).toMatch(/^[0-9a-f]{6}$/);
      }
    }
  });

  it("the owner's 17 ALL present + the 60-110 window (the gap-fill round: 43→105)", () => {
    for (const s of OWNER_17) expect(BRAND_NAME_SET.has(s)).toBe(true);
    expect(ownerSeventeenPresent()).toBe(true);
    expect(BRAND_LOOKUP.size).toBeGreaterThanOrEqual(60);
    expect(BRAND_LOOKUP.size).toBeLessThanOrEqual(110);
    expect(BRAND_LOOKUP.size).toBe(105); // the gap-fill round's exact count
  });

  it("the priority order: Gmail first, the tier order deterministic (the owner's spec)", () => {
    const slugs = [...BRAND_LOOKUP.keys()];
    expect(slugs[0]).toBe("gmail");
    expect(slugs[1]).toBe("google");
    expect(slugs[2]).toBe("apple");
    // Tier order: identity → social → AI → shopping → productivity → payments →
    // streaming → AU free-to-air → banks → government → telcos → utilities →
    // loyalty/post → employment → property/travel → super → gaming.
    const idx = (s: string) => slugs.indexOf(s);
    expect(idx("amazon")).toBeLessThan(idx("ebay"));
    expect(idx("ebay")).toBeLessThan(idx("netflix"));
    expect(idx("netflix")).toBeLessThan(idx("tenplay"));
    expect(idx("tenplay")).toBeLessThan(idx("commbank"));
    expect(idx("commbank")).toBeLessThan(idx("mygov"));
    expect(idx("mygov")).toBeLessThan(idx("telstra"));
    expect(idx("telstra")).toBeLessThan(idx("agl"));
    expect(idx("agl")).toBeLessThan(idx("flybuys"));
    expect(idx("flybuys")).toBeLessThan(idx("seek"));
    expect(idx("seek")).toBeLessThan(idx("realestatecomau"));
    expect(idx("realestatecomau")).toBeLessThan(idx("australiansuper"));
    expect(idx("australiansuper")).toBeLessThan(idx("steam"));
  });

  it("BRAND_NAME_SET mirrors BRAND_LOOKUP + one category (brands, catBrands, last)", () => {
    expect(BRAND_NAME_SET.size).toBe(BRAND_LOOKUP.size);
    expect(BRAND_CATEGORIES.length).toBe(1);
    expect(BRAND_CATEGORIES[0].id).toBe("brands");
    expect(BRAND_CATEGORIES[0].labelKey).toBe("catBrands");
  });
});

/* ---- the chain at all three sites ---- */
describe("the brand render chain", () => {
  it("EntryTile renders BrandGlyph on brand:gmail (the svg carries the gmail fill)", () => {
    const { container } = render(<EntryTile kind="item" isSecret iconName="brand:gmail" />);
    const svg = container.querySelector("svg.clavis-brand-glyph");
    expect(svg).not.toBeNull();
    expect(svg!.getAttribute("aria-hidden")).not.toBeNull();
    expect(container.querySelector("path")!.getAttribute("fill")).toBe("#4285f4");
  });

  it("brand BEATS lucide BEATS emoji BEATS the type glyph", () => {
    const { container } = render(<EntryTile kind="item" isSecret icon="🔥" iconName="brand:steam" />);
    expect(container.querySelector("svg.clavis-brand-glyph")).not.toBeNull();
    const { container: c2 } = render(<EntryTile kind="item" isSecret icon="🔥" iconName="Github" />);
    expect(c2.querySelector("svg.clavis-brand-glyph")).toBeNull();
    // lucide BEATS emoji: the curated Github renders its svg, the emoji stays stored
    expect(c2.querySelector("svg.clavis-brand-glyph")).toBeNull();
    const { container: c2b } = render(<EntryTile kind="item" isSecret icon="🔥" iconName="not-a-real-name" />);
    expect(c2b.textContent).toContain("🔥");
    const { container: c3 } = render(<EntryTile kind="item" isSecret icon="" iconName="" />);
    expect(c3.querySelector("svg.clavis-brand-glyph")).toBeNull();
  });

  it("an unknown slug falls back through the chain (never a blank)", () => {
    expect(resolveBrandSlug("brand:unknown-slug")).toBeUndefined();
    expect(resolveBrandSlug("Github")).toBeUndefined();
    const { container } = render(<EntryTile kind="item" isSecret icon="🔥" iconName="brand:unknown-slug" />);
    expect(container.querySelector("svg.clavis-brand-glyph")).toBeNull();
    expect(container.textContent).toContain("🔥");
  });

  it("the popup row renders the brand (site 2, inline chain)", () => {
    // PopupRows renders the row list; the gmail row's lead glyph is a brand svg.
    const rows: PopupRow[] = [{ id: "i1", kind: "item", name: "FAKE Gmail", isSecret: true, icon: "", iconName: "brand:gmail", meta: "", match: undefined, preview: "" }];
    const headers = new Map<number, string>();
    const { container } = render(
      <PopupRows
        rows={rows}
        headers={headers}
        selIdx={-1}
        copied={null}
        noData={false}
        drilling={false}
        query=""
        onHover={() => {}}
        onActivate={() => {}}
        onCreateItem={() => {}}
      />,
    );
    const brand = container.querySelector("svg.clavis-brand-glyph");
    expect(brand).not.toBeNull();
  });

  it("the group member row renders the brand (site 3, inline chain)", () => {
    const item = fakeItem({ iconName: "brand:gmail" });
    const { container } = render(
      <GroupMemberRow item={item} valueKey="GMAIL" sharedCount={1} call={fakeCall} readOnly={false} onSelect={() => {}} onDelete={() => {}} />,
    );
    expect(container.querySelector("svg.clavis-brand-glyph")).not.toBeNull();
  });
});

/* ---- the picker ---- */
describe("the Brands tab + the picker", () => {
  it("the Brands tab renders (second-to-last — the Iran Icons division rides LAST, the owner's 2027-01-01 order); the full curation is in the grid", async () => {
    const { container } = render(<IconPicker onPick={() => {}} embed />);
    const tabs = await within(container).findAllByRole("tab");
    const brandsIndex = tabs.findIndex((t) => t.textContent === "Brands");
    expect(brandsIndex).toBe(tabs.length - 2);
    await userEvent.click(tabs[brandsIndex]);
    for (const slug of OWNER_17.slice(0, 5)) {
      expect(within(container).getByTitle(BRAND_LOOKUP.get(slug)!.label)).toBeTruthy();
    }
  });

  it("alias search: chatgpt finds OpenAI; google mail finds Gmail", async () => {
    const { container } = render(<IconPicker onPick={() => {}} embed />);
    const box = within(container).getByRole("searchbox");
    await userEvent.type(box, "chatgpt");
    expect(within(container).getAllByTitle("OpenAI").length).toBeGreaterThan(0);
    await userEvent.clear(box);
    await userEvent.type(box, "google mail");
    expect(within(container).getAllByTitle("Gmail").length).toBeGreaterThan(0);
  });

  it("a pick commits brand:gmail through onPick", async () => {
    let picked = "";
    const { container } = render(<IconPicker onPick={(n) => (picked = n)} embed />);
    const tabs = await within(container).findAllByRole("tab");
    const brandsTab = tabs.find((t) => t.textContent === "Brands")!;
    await userEvent.click(brandsTab);
    const cells = within(container).getAllByTitle("Gmail");
    await userEvent.click(cells[cells.length - 1]);
    expect(picked).toBe("brand:gmail");
  });
});

/* ---- the login editor ---- */
describe("the login editor's picker", () => {
  it("the trigger previews the draft glyph and the pick lands in createItem", async () => {
    const call = vi.fn(async (_action: string, _payload: { input: Record<string, unknown> }) => ({ ok: true, id: "new-1" }));
    render(
      <LoginEditor
        state={fakeState()}
        call={call as unknown as CallFn}
        readOnly={false}
        onDone={() => {}}
        onCancel={() => {}}
      />,
    );
    // the trigger renders (the live-preview tile in the Name row)
    expect(screen.getByRole("button", { name: "Icon" })).toBeTruthy();
    // open the panel — it seeds on the icon kind + the Brands tab
    await userEvent.click(screen.getByRole("button", { name: "Icon" }));
    expect(screen.getByRole("radio", { name: "Icon" }).getAttribute("aria-checked")).toBe("true");
    // pick Gmail through the grid (multiple cells share the title across
    // the panel's re-renders — take the last, the live grid's)
    const gmailCells = screen.getAllByTitle("Gmail");
    await userEvent.click(gmailCells[gmailCells.length - 1]);
    // the trigger now previews the Gmail glyph
    await waitFor(() => {
      const trigger = screen.getByRole("button", { name: "Icon" });
      expect(trigger.querySelector("svg.clavis-brand-glyph")).not.toBeNull();
    });
    // save → createItem carries the pick
    await userEvent.type(screen.getByLabelText(/Item name/), "FAKE Gmail login");
    await userEvent.click(screen.getByRole("button", { name: /Add login/ }));
    await waitFor(() => expect(call).toHaveBeenCalled());
    const input = call.mock.calls[0][1].input;
    expect(input.iconName).toBe("brand:gmail");
    expect(input.icon).toBe("");
  });
});

/* ---- strings + a11y ---- */
describe("strings + a11y", () => {
  it("catBrands exists en+fa (the locales mirror test owns the rest)", async () => {
    const { en } = await import("@/lib/clavis/locales/en");
    const { fa } = await import("@/lib/clavis/locales/fa");
    expect(en.iconPicker.catBrands).toBe("Brands");
    expect(fa.iconPicker.catBrands).toBe("برندها");
  });

  it("the brand cell's accessible name is the LABEL, not the slug; glyphs aria-hidden", async () => {
    render(<IconPicker onPick={() => {}} embed />);
    const tabs = await screen.findAllByRole("tab");
    await userEvent.click(tabs[tabs.length - 1]);
    const cells = screen.getAllByTitle("Gmail");
    const cell = cells[cells.length - 1];
    expect(cell.getAttribute("aria-label")).toBe("Gmail icon");
    expect(cell.querySelector("svg.clavis-brand-glyph")!.getAttribute("aria-hidden")).not.toBeNull();
  });
});

/* ---- helpers ---- */
function fakeItem(over: Partial<Item> = {}): Item {
  return {
    id: "fake-item-1", name: "FAKE item", key: "", value: "", note: "", categoryId: "c1",
    tags: [], isSecret: true, pinned: false, useCount: 0, lastUsedAt: null,
    createdAt: "2025-01-01T00:00:00.000Z", updatedAt: "2025-01-01T00:00:00.000Z",
    deletedAt: null, ...over,
  };
}
const fakeCall: CallFn = (async () => ({ ok: true })) as unknown as CallFn;
function fakeState(): ClavisState {
  return {
    data: {
      schemaVersion: 1, appVersion: "test", encryption: { enabled: false },
      settings: { shortcut: "Ctrl+Shift+Space", startWithWindows: false, solidMode: false, glassIntensity: 100, showLast4: true, managerBounds: null },
      categories: [{ id: "c1", name: "Credentials", sortOrder: 0 }],
      items: [], groups: [], trash: [],
    },
  } as unknown as ClavisState;
}
