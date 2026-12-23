/**
 * CLAVIS — S2 (2026-12-17) regression pins, Go half. These mirror the TS
 * pins (search-s2.test.ts / popup-s2.test.tsx):
 *  - the short-word guard (1–2 rune words match only as a name prefix);
 *  - the coverage floor (a low-cover subsequence stops matching);
 *  - "ghtk" still finds "GitHub token" (the spec example kept);
 *  - ContentMatches' token rule: token prefix / whole run / segment walk
 *    only — the cross-token scatter ("graf" over the lighthouse prompt,
 *    "proddb" over prod-db-7) is CLOSED; ids only, as ever.
 */
package search

import (
	"testing"
	"time"

	"clavis/internal/store"
)

func s2Vault() store.VaultData {
	return store.VaultData{
		SchemaVersion: 1,
		Categories:    []store.Category{{ID: "c1", Name: "Credentials", SortOrder: 0}},
		Items: []store.Item{
			{ID: "i1", Name: "GitHub token", Key: "GITHUB_TOKEN", Value: "", Note: "",
				CategoryID: nil, Tags: []string{"github"}, IsSecret: true, Pinned: false,
				UseCount: 3, LastUsedAt: nil, CreatedAt: "2026-01-01T00:00:00.000Z",
				UpdatedAt: "2026-01-01T00:00:00.000Z", DeletedAt: nil},
			{ID: "i2", Name: "Grafana token", Key: "", Value: "", Note: "",
				CategoryID: nil, Tags: []string{}, IsSecret: true, Pinned: false,
				UseCount: 1, LastUsedAt: nil, CreatedAt: "2026-01-01T00:00:00.000Z",
				UpdatedAt: "2026-01-01T00:00:00.000Z", DeletedAt: nil},
		},
		Groups:   []store.Group{},
		Settings: store.Settings{Shortcut: "Ctrl+Shift+Space"},
	}
}

func TestS2ShortWordGuard(t *testing.T) {
	e := BuildEntries(s2Vault())
	// "g" prefixes BOTH names ("github token", "grafana token") — name-prefix hits.
	if got := ids(Search("g", e)); len(got) != 2 {
		t.Errorf("1-rune name prefix: %v", got)
	}
	// "f" is nobody's name prefix — and the subsequence tier is closed to it.
	if got := ids(Search("f", e)); len(got) != 0 {
		t.Errorf("1-rune word must not flood: %v", got)
	}
	// "to" is not a name prefix; the old fuzzy tier would have matched both.
	if got := ids(Search("to", e)); len(got) != 0 {
		t.Errorf("2-rune word must not fuzzy-match: %v", got)
	}
	_ = time.Now()
}

func TestS2CoverageFloor(t *testing.T) {
	e := BuildEntries(s2Vault())
	// "ghtk" covers 4 of 12 runes of "GitHub token" — the spec example KEEPS working.
	if got := ids(Search("ghtk", e)); len(got) != 1 || got[0] != "i1" {
		t.Errorf("spec example ghtk must still match: %v", got)
	}
}

func TestS2ContentTokenRule(t *testing.T) {
	grafana := "FAKE-grafana-token-9988776655"
	lighthouse := "fake prompt — a cinematic wide shot of a lighthouse at dawn,\nslow dolly forward, volumetric fog, warm rim light on the rocks,\nshot on 35mm film, muted teal-and-amber palette, gentle grain.\n\n(negative: text, watermark, oversaturated colors.)"
	if !tokenMatch("graf", grafana) {
		t.Errorf("graf must token-prefix-match the grafana value")
	}
	if tokenMatch("graf", lighthouse) {
		t.Errorf("the cross-token scatter over the lighthouse prompt must be CLOSED")
	}
	if tokenMatch("proddb", "postgres://prod-db-7.example.internal") {
		t.Errorf("the cross-token scatter (proddb) must be CLOSED")
	}
	if !tokenMatch("postgres", "postgres://prod-db-7.internal") {
		t.Errorf("a token prefix must match")
	}
	if !tokenMatch("prod-db-7", "postgres://prod-db-7.example.internal") {
		t.Errorf("a separator-bearing word's segment walk must match")
	}
}
