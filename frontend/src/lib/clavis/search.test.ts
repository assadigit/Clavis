/**
 * CLAVIS — search & ranking tests (SPEC §5.1), the documented algorithm.
 */
import { describe, expect, it } from "vitest";
import {
  buildSearchEntries,
  compareEntries,
  compareRecent,
  homeEntries,
  parseQuery,
  searchEntries,
} from "./search";
import type { VaultData } from "./types";

function vault(): VaultData {
  return {
    schemaVersion: 1,
    appVersion: "test",
    encryption: { enabled: false },
    settings: {
      shortcut: "Ctrl+Shift+Space",
      startWithWindows: false,
      solidMode: false,
      glassIntensity: 100,
      showLast4: true,
      managerBounds: null,
    },
    categories: [
      { id: "c1", name: "Credentials", sortOrder: 0 },
      { id: "c2", name: "Prompts", sortOrder: 1 },
    ],
    items: [
      {
        id: "i1", name: "GitHub token", key: "GITHUB_TOKEN", value: "", note: "",
        categoryId: "c1", tags: ["github", "ci"], isSecret: true, pinned: false,
        useCount: 3, lastUsedAt: "2025-01-02T00:00:00.000Z",
        createdAt: "2025-01-01T00:00:00.000Z", updatedAt: "2025-01-01T00:00:00.000Z", deletedAt: null,
      },
      {
        id: "i2", name: "Grafana token", key: "", value: "",
        /* §130: a FORMATTED note — the rich-doc sentinel + HTML. Matching
           must run on its plain text ("graf panel link"), never the markup. */
        note: "<!--clavis-rich--><div><b>graf</b> panel link</div>",
        categoryId: "c1", tags: [], isSecret: true, pinned: true,
        useCount: 1, lastUsedAt: null,
        createdAt: "2025-01-01T00:00:00.000Z", updatedAt: "2025-01-01T00:00:00.000Z", deletedAt: null,
      },
      {
        id: "i3", name: "Standup prompt", key: "", value: "", note: "",
        categoryId: "c2", tags: ["work"], isSecret: false, pinned: false,
        useCount: 9, lastUsedAt: "2025-01-05T00:00:00.000Z",
        createdAt: "2025-01-01T00:00:00.000Z", updatedAt: "2025-01-01T00:00:00.000Z", deletedAt: null,
      },
      {
        id: "i4", name: "Deleted thing", key: "", value: "", note: "",
        categoryId: null, tags: [], isSecret: false, pinned: false,
        useCount: 0, lastUsedAt: null,
        createdAt: "2025-01-01T00:00:00.000Z", updatedAt: "2025-01-01T00:00:00.000Z",
        deletedAt: "2025-01-03T00:00:00.000Z", // soft-deleted: never searchable
      },
    ],
    groups: [
      {
        id: "g1", name: "Acme API credentials", categoryId: "c1", tags: ["acme"],
        itemIds: ["i1"], pinned: false, useCount: 2, lastUsedAt: "2025-01-04T00:00:00.000Z",
        createdAt: "2025-01-01T00:00:00.000Z", updatedAt: "2025-01-01T00:00:00.000Z", deletedAt: null,
      },
    ],
  };
}

const entries = () => buildSearchEntries(vault());

describe("parseQuery", () => {
  it("splits words, #tags and @categories", () => {
    expect(parseQuery("ghtk #prod @cred")).toEqual({
      words: ["ghtk"],
      tags: ["prod"],
      cats: ["cred"],
    });
  });

  it("treats bare # and @ as words", () => {
    expect(parseQuery("# @ x")).toEqual({ words: ["#", "@", "x"], tags: [], cats: [] });
  });
});

describe("searchEntries", () => {
  it("finds the spec example: ghtk → GitHub token", () => {
    const got = searchEntries("ghtk", entries());
    expect(got[0]?.name).toBe("GitHub token");
  });

  it("ranks exact name above everything else", () => {
    const got = searchEntries("GitHub token", entries());
    expect(got[0]?.id).toBe("i1"); // exact name = top tier
  });

  it("same tier: pinned first, then useCount", () => {
    // "token" is a fuzzy match on both names (tier 1); Grafana is pinned.
    const got = searchEntries("token", entries());
    expect(got.map((e) => e.id)).toEqual(["i2", "i1"]);
  });

  it("matches name, key, note, category and tags (AND across words)", () => {
    /* S2 (2026-12-17): 1–2 rune words match only as name prefixes — "ci"
       no longer matches the tag (a 2-rune word); a 3-rune tag word does. */
    expect(searchEntries("github ci", entries())).toHaveLength(0);
    expect(searchEntries("GITHUB_TOKEN", entries())[0]?.id).toBe("i1"); // key
    expect(searchEntries("graf", entries()).map((e) => e.id)).toContain("i2"); // note (its PLAIN text — §130)
    expect(searchEntries("@prompts", entries()).map((e) => e.id)).toEqual(["i3"]);
    expect(searchEntries("#acme", entries()).map((e) => e.id)).toEqual(["g1"]);
  });

  it("§130: a formatted note matches on its words — never on its markup", () => {
    /* The plain words of i2's rich note: "graf panel link". */
    expect(searchEntries("panel", entries()).map((e) => e.id)).toContain("i2");
    expect(searchEntries("graf panel", entries()).map((e) => e.id)).toContain("i2");
    /* The markup is not words: "div" and "b" find nothing. */
    expect(searchEntries("div", entries())).toHaveLength(0);
    expect(searchEntries("clavis-rich", entries())).toHaveLength(0);
    /* And the index entry carries the PLAIN text, not the stored form. */
    const i2 = entries().find((e) => e.id === "i2");
    expect(i2?.note).toBe("graf panel link");
  });

  it("never returns soft-deleted entries", () => {
    expect(searchEntries("deleted", entries())).toHaveLength(0);
    expect(entries().map((e) => e.id)).not.toContain("i4");
  });

  it("empty query: pinned first, then most-used", () => {
    const got = searchEntries("", entries());
    expect(got[0]?.id).toBe("i2"); // pinned beats useCount
    expect(got[1]?.id).toBe("i3"); // useCount 9
  });

  it("never matches values — they are not part of the index", () => {
    // (values are redacted to "" in state anyway; the index never sees them)
    const all = searchEntries("", entries());
    for (const e of all) {
      expect((e as unknown as { value?: string }).value).toBeUndefined();
    }
  });

  it("unicode: subsequence over Farsi names", () => {
    const v = vault();
    v.items.push({
      ...v.items[0], id: "i5", name: "توکن گیت‌هاب", key: "", note: "", tags: [],
      pinned: false, useCount: 0, lastUsedAt: null,
    });
    const got = searchEntries("توگ", buildSearchEntries(v));
    expect(got.map((e) => e.id)).toEqual(["i5"]);
  });
});

describe("compareRecent", () => {
  it("orders by most recent use first", () => {
    const es = entries();
    const recent = es.filter((e) => e.lastUsedAt > 0).sort(compareRecent);
    expect(recent.map((e) => e.id)).toEqual(["i3", "g1", "i1"]); // Jan 5 > Jan 4 > Jan 2
  });
});

/* -------- v1.11.0 (DECISIONS.md §51): folders in the search index -------- */

describe("folders in the search index", () => {
  it("buildSearchEntries includes every folder with its parent and pin", () => {
    const got = buildSearchEntries(vault());
    const folder = got.find((e) => e.kind === "category" && e.name === "Prompts");
    expect(folder).toBeTruthy();
    expect(folder?.parentId).toBe(""); // top level
    expect(folder?.pinned).toBe(false);
    expect(folder?.useCount).toBe(0);
    /* Items and groups carry parentId "" — only folders have one. */
    expect(got.find((e) => e.id === "i1")?.parentId).toBe("");
    expect(got.find((e) => e.id === "g1")?.parentId).toBe("");
  });

  it("typing finds folders by name", () => {
    const got = searchEntries("prom", buildSearchEntries(vault()));
    expect(got.map((e) => e.id)).toContain("c2"); // the Prompts folder, by name prefix
  });

  it("@category filters exclude the folder rows themselves", () => {
    // "@prompts" filters to the entries IN the Prompts category — the
    // folder's own row (categoryName "") must never match.
    const got = searchEntries("@prompts", buildSearchEntries(vault()));
    expect(got.map((e) => e.id)).toEqual(["i3"]);
  });

  it("homeEntries keeps unpinned folders out; pinned folders and entries ride", () => {
    const home = homeEntries(buildSearchEntries(vault())).map((e) => e.id);
    expect(home).not.toContain("c1");
    expect(home).not.toContain("c2");
    expect(home).toContain("i1");
    expect(home).toContain("g1");

    const v = vault();
    v.categories[1].pinned = true; // pin the Prompts folder
    const home2 = homeEntries(buildSearchEntries(v)).map((e) => e.id);
    expect(home2).toContain("c2"); // the pinned folder rides
    expect(home2).not.toContain("c1"); // the unpinned one still doesn't
  });
});

describe("compareEntries", () => {
  it("pinned beats useCount beats recency, name as final tiebreak", () => {
    const a = { ...entries()[0], pinned: false, useCount: 5, lastUsedAt: 100 };
    const b = { ...entries()[0], pinned: true, useCount: 0, lastUsedAt: 0 };
    expect(compareEntries(a, b)).toBeGreaterThan(0); // b first
  });
});

/* v1.17.0 (§59): custom-field NAMES join the index; VALUES never do. */
describe("custom field names in the search index (v1.17.0 §59)", () => {
  const data: import("./types").VaultData = {
    schemaVersion: 1,
    appVersion: "test",
    encryption: { enabled: false },
    settings: { shortcut: "s", startWithWindows: false, solidMode: false, glassIntensity: 100, showLast4: true, managerBounds: null },
    categories: [],
    items: [{
      id: "i1", name: "Postal", key: "", value: "", note: "", categoryId: null, tags: [],
      isSecret: false, pinned: false, useCount: 0, lastUsedAt: null,
      createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z", deletedAt: null,
      fields: [{ name: "Expiry city" }],
    }],
    groups: [],
  };
  it("matches a field name by prefix; short words stay prefix-tier only (S2)", () => {
    const entries = buildSearchEntries(data);
    expect(searchEntries("expiry", entries)).toHaveLength(1);
    /* S2 (2026-12-17): "ec" is a 2-rune word — the short-word guard
       closes the subsequence tier to it. */
    expect(searchEntries("ec", entries)).toHaveLength(0);
  });
  it("never matches field values (they are not in the index)", () => {
    const entries = buildSearchEntries(data);
    expect(searchEntries("tehran", entries)).toHaveLength(0);
  });
});
