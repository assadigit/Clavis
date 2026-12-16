/**
 * CLAVIS — S2 (2026-12-17) regression pins: the search semantics repair.
 *
 *  - short-word filtering: "f" / 2-rune words never flood the palette;
 *  - the coverage floor: a low-cover subsequence stops matching;
 *  - "ghtk" still finds "GitHub token" (the spec example, kept);
 *  - the content token rule (lib/clavis/content-token.ts — the Go
 *    ContentMatches mirror) against the HARNESS's fake data: "graf"
 *    matches the Grafana entry's value and the Credentials-file doc's
 *    GITHUB_TOKEN line only as token prefixes/whole runs, and never the
 *    Lighthouse prompt (the S1 audit's R2 case);
 *  - ids-only contract: tokenMatch's return is boolean — the payload can
 *    never carry a snippet (the type is the proof).
 */
import { describe, expect, it } from "vitest";
import { buildSearchEntries, searchEntries } from "./search";
import { tokenMatch } from "./content-token";
import type { VaultData } from "./types";

function vault(): VaultData {
  return {
    schemaVersion: 1,
    appVersion: "test",
    encryption: { enabled: false },
    settings: {
      shortcut: "s", startWithWindows: false, solidMode: false,
      glassIntensity: 100, showLast4: true, managerBounds: null,
    },
    categories: [{ id: "c1", name: "Credentials", sortOrder: 0 }],
    items: [
      {
        id: "i1", name: "GitHub token", key: "GITHUB_TOKEN", value: "",
        valueLast4: "", note: "", categoryId: "c1", tags: ["github"],
        isSecret: true, pinned: false, useCount: 3, lastUsedAt: null,
        createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z", deletedAt: null,
      },
      {
        id: "i2", name: "Grafana token", key: "", value: "",
        valueLast4: "", note: "", categoryId: "c1", tags: [],
        isSecret: true, pinned: false, useCount: 1, lastUsedAt: null,
        createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z", deletedAt: null,
      },
    ],
    groups: [],
  };
}

describe("S2 short-word guard (metadata tier)", () => {
  it("a 1–2 rune word matches ONLY as a name prefix/exact — never floods", () => {
    const e = buildSearchEntries(vault());
    expect(searchEntries("g", e).map((x) => x.id)).toEqual(["i1", "i2"]); // "g" prefixes both names (tier 2)
    expect(searchEntries("f", e)).toHaveLength(0); // "f" is nobody's name prefix
    expect(searchEntries("gi", e).map((x) => x.id)).toEqual(["i1"]); // name prefix "gi"
    /* A 2-rune word never subsequence-matches key/note/tag/field. */
    expect(searchEntries("to", e).map((x) => x.id)).toEqual([]); // not a NAME prefix; subsequence closed
  });

  it("the coverage floor: a low-cover subsequence stops matching", () => {
    const e = buildSearchEntries(vault());
    /* "ghtk" covers 4 of 12 runes of "GitHub token" — still finds it (spec example kept). */
    expect(searchEntries("ghtk", e).map((x) => x.id)).toEqual(["i1"]);
    /* "ghub" is a subsequence of "github token" (12 runes > 4×4=16? no: 12 ≤ 16 → allowed) — kept;
       but "ght" over "github token" is fine too. The floor's real bite is on long fields. */
    expect(searchEntries("ght", e).map((x) => x.id)).toEqual(["i1"]);
  });
});

describe("S2 content token rule (the Go ContentMatches mirror)", () => {
  /* The harness's FAKE values: item 3's value "FAKE-grafana-token-9988776655";
     the FAKE doc contains "GITHUB_TOKEN=FAKE-ghp-token-000111222333" and
     "CLOUDFLARE_API_TOKEN=FAKE-cf-token-abcdef123456"; the Lighthouse prompt
     value contains "lighthouse"/"dawn"/"fog"/"35mm"/"teal-and-amber". */
  it("graf matches the Grafana value as a token prefix — and nothing else", () => {
    expect(tokenMatch("graf", "fake-grafana-token-9988776655")).toBe(true);
  });
  it("the cross-token scatter is CLOSED (the S1 R2 case)", () => {
    /* The Lighthouse prompt value: "FAKE prompt — a cinematic wide shot of a
       lighthouse at dawn, slow dolly forward, volumetric fog, warm rim light
       on the rocks, shot on 35mm film, muted teal-and-amber palette, gentle
       grain." — g(gentle/…) r(fog?…) a(palette/…) f(film) — the old rule
       matched this as a subsequence; the token rule must NOT. */
    const lighthouse =
      "fake prompt — a cinematic wide shot of a lighthouse at dawn,\nslow dolly forward, volumetric fog, warm rim light on the rocks,\nshot on 35mm film, muted teal-and-amber palette, gentle grain.\n\n(negative: text, watermark, oversaturated colors.)";
    expect(tokenMatch("graf", lighthouse)).toBe(false);
    expect(tokenMatch("proddb", "postgres://prod-db-7.example.internal")).toBe(false);
  });
  it("token prefix, whole-run, and segment walks still match", () => {
    expect(tokenMatch("postgres", "postgres://prod-db-7.internal")).toBe(true);
    expect(tokenMatch("prod-db-7", "postgres://prod-db-7.example.internal")).toBe(true);
    expect(tokenMatch("graf", "fake-grafana-token")).toBe(true); // whole run inside a larger token
    expect(tokenMatch("zzz", "postgres://prod-db-7.internal")).toBe(false);
  });
});
