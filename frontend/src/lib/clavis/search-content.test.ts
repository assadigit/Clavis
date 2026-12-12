/**
 * CLAVIS — the §71 W2 content-merge tests (v1.26.0, the §59 amendment,
 * search-only). These pin searchEntries's third parameter — Go's
 * ContentMatches ids merging into the instant engine's candidate pool —
 * against the spec's desktop rules:
 *
 *  - a content id the metadata pass missed JOINS the results (the
 *    owner's Obsidian-style ask: a word that lives only inside a value
 *    finds its entry);
 *  - a content hit ranks at the note tier — a name hit always outranks
 *    it (names keep tiers 3/2);
 *  - an id both passes found keeps its metadata tier (the merge never
 *    demotes);
 *  - #tag / @folder filters stay frontend-side: a content id that fails
 *    them never joins;
 *  - with contentIds omitted/null — the "Redact content from search"
 *    toggle ON, or any pre-W2 caller — the ranking is byte-identical to
 *    today's §59 behavior.
 *
 * The §59 parity suite (search.test.ts) is untouched and stays green
 * beside this file — the metadata index itself never changed.
 */
import { describe, expect, it } from "vitest";
import { buildSearchEntries, searchEntries } from "./search";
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
    categories: [{ id: "c1", name: "Credentials", sortOrder: 0 }],
    items: [
      {
        id: "i1", name: "GitHub token", key: "GITHUB_TOKEN", value: "", note: "",
        categoryId: "c1", tags: ["github"], isSecret: true, pinned: false,
        useCount: 3, lastUsedAt: "2025-01-02T00:00:00.000Z",
        createdAt: "2025-01-01T00:00:00.000Z", updatedAt: "2025-01-01T00:00:00.000Z", deletedAt: null,
      },
      {
        id: "i2", name: "Unrelated name", key: "", value: "", note: "",
        categoryId: "c1", tags: [], isSecret: true, pinned: false,
        useCount: 1, lastUsedAt: null,
        createdAt: "2025-01-01T00:00:00.000Z", updatedAt: "2025-01-01T00:00:00.000Z", deletedAt: null,
      },
      {
        id: "i3", name: "Pinned bank card", key: "", value: "", note: "",
        categoryId: "c1", tags: ["bank"], isSecret: true, pinned: true,
        useCount: 0, lastUsedAt: null,
        createdAt: "2025-01-01T00:00:00.000Z", updatedAt: "2025-01-01T00:00:00.000Z", deletedAt: null,
      },
    ],
    groups: [],
  };
}

const entries = () => buildSearchEntries(vault());
const idsOf = (rows: { id: string }[]) => rows.map((r) => r.id);

describe("§71 W2 — the content-ids merge", () => {
  it("a content id the metadata pass missed joins the results (the value word finds its row)", () => {
    // "prod-db-7" lives only inside i2's VALUE — metadata finds nothing.
    expect(idsOf(searchEntries("prod-db-7", entries()))).toEqual([]);
    // Go's ids merge it in at the note tier.
    expect(idsOf(searchEntries("prod-db-7", entries(), new Set(["i2"])))).toEqual(["i2"]);
  });

  it("a name hit outranks a content-only hit (names keep tiers 3/2)", () => {
    // i1 matches "github" at tier 3 (exact name); i3 only by content.
    const rows = searchEntries("github", entries(), new Set(["i3"]));
    expect(idsOf(rows)).toEqual(["i1", "i3"]);
  });

  it("an id both passes found keeps its metadata tier (the merge never demotes)", () => {
    // i1's name matches AND its id is in the content set — it stays the
    // exact name-tier hit it always was, not a demoted note-tier row.
    const without = searchEntries("github", entries());
    const withIds = searchEntries("github", entries(), new Set(["i1"]));
    expect(idsOf(withIds)).toEqual(idsOf(without));
    // And a pinned name hit still outranks an unpinned content-only hit.
    const rows = searchEntries("bank", entries(), new Set(["i2"]));
    expect(idsOf(rows)[0]).toBe("i3");
  });

  it("#tag filters stay frontend-side — a content id failing the filter never joins", () => {
    // i2 carries no #github tag: even with its id in the content set,
    // the tag restriction excludes it.
    const rows = searchEntries("#github gherkin", entries(), new Set(["i2"]));
    expect(idsOf(rows)).not.toContain("i2");
  });

  it("contentIds omitted or null = byte-identical today's §59 behavior (the toggle ON)", () => {
    for (const none of [undefined, null]) {
      expect(idsOf(searchEntries("prod-db-7", entries(), none))).toEqual([]);
      expect(idsOf(searchEntries("github", entries(), none))).toEqual(["i1"]);
    }
  });

  it("the empty-query default list is untouched by content ids", () => {
    const without = searchEntries("", entries());
    const withIds = searchEntries("", entries(), new Set(["i2", "i3"]));
    expect(idsOf(withIds)).toEqual(idsOf(without));
  });
});
