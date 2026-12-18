/**
 * CLAVIS — the §71 W2 content-index tests (v1.26.0, the §59 amendment,
 * search-only). These pin ContentMatches — the full-content scope's Go
 * half — against the owner's Obsidian-style mandate:
 *
 * The §59 parity pins that MUST stay green unchanged live in
 * search_test.go: TestPlainWordMatching's "secret value must not match"
 * (BuildEntries still never indexes values) and every ranking case —
 * ContentMatches adds a SEPARATE, ids-only surface; the metadata index
 * and its tests are untouched.
 *
 * This file pins the AMENDED behavior:
 *  - content-hit cases: item value, custom-field value, group document;
 *  - a MASKED item (visibility "partial") is still found by its value —
 *    visibility never gates the index (the hit reveals the row's name,
 *    never the matched text);
 *  - fa-language content matches (Persian values, rune-wise subsequence);
 *  - the AND rule: every word must match the content;
 *  - content-ONLY matching: a word that lives only in a NAME (never in
 *    content) yields NO id — the metadata engine keeps that surface;
 *  - deleted entries and empty content never match; #tag / @category
 *    tokens are ignored here (frontend-side filters);
 *  - the IDS never change with snippet eligibility (S3's pins live in
 *    snippet_test.go): every case below asserts on the ids the S3
 *    ContentMatch carries — the snippet is a strictly additive,
 *    envelope-bounded extra (secrets/masked/groups: none at all).
 */
package search

import (
	"testing"
	"time"

	"clavis/internal/store"
)

/* contentVault: StarterVault plus the closures below (search_test.go's
 * vault() shape — new helpers here so search_test.go stays untouched). */
func contentVault(entries ...func(*store.VaultData)) store.VaultData {
	v := store.StarterVault("test", store.NewUUID, time.Now())
	for _, fn := range entries {
		fn(&v)
	}
	return v
}

func contentItem(v *store.VaultData, id, name, value string, fields []store.CustomField, visibility string) {
	v.Items = append(v.Items, store.Item{
		ID: id, Name: name, Key: "", Value: value, Note: "",
		CategoryID: nil, Tags: []string{}, IsSecret: true,
		Fields: fields, Visibility: visibility,
		Pinned: false, UseCount: 0, LastUsedAt: nil,
		CreatedAt: "2026-01-01T00:00:00.000Z", UpdatedAt: "2026-01-01T00:00:00.000Z",
		DeletedAt: nil,
	})
}

func docGroup(v *store.VaultData, id, name, document string) {
	v.Groups = append(v.Groups, store.Group{
		ID: id, Name: name, CategoryID: nil, Tags: []string{},
		ItemIDs: []string{}, Mode: store.GroupModeDocument, Document: document,
		IsSecret: true, Pinned: false, UseCount: 0, LastUsedAt: nil,
		CreatedAt: "2026-01-01T00:00:00.000Z", UpdatedAt: "2026-01-01T00:00:00.000Z",
		DeletedAt: nil,
	})
}

func assertIds(t *testing.T, got []ContentMatch, want []string) {
	t.Helper()
	ids := make([]string, len(got))
	for i, m := range got {
		ids[i] = m.ID
	}
	if len(ids) != len(want) {
		t.Fatalf("ids = %v, want %v", ids, want)
	}
	for i := range want {
		if ids[i] != want[i] {
			t.Fatalf("ids = %v, want %v", ids, want)
		}
	}
}

func TestContentMatchesValue(t *testing.T) {
	v := contentVault(func(v *store.VaultData) {
		contentItem(v, "a", "Unrelated name", "postgres://prod-db-7.example.internal", nil, "")
	})
	// A word that lives ONLY inside the value.
	assertIds(t, ContentMatches(v, "prod-db-7"), []string{"a"})
	// Prefix of a content token still works (the S2 token rule).
	assertIds(t, ContentMatches(v, "postgres"), []string{"a"})
	// S2 (2026-12-17): a cross-token scatter no longer content-matches —
	// "proddb" is not a token prefix, not a whole run inside one, not a
	// segment walk; the unbounded subsequence is CLOSED.
	if got := ContentMatches(v, "proddb"); len(got) != 0 {
		t.Errorf("cross-token scatter must not content-match: %v", matchIDs(got))
	}
	// No subsequence, no hit.
	if got := ContentMatches(v, "zzz"); len(got) != 0 {
		t.Errorf("no-subsequence word must not match: %v", matchIDs(got))
	}
}

func TestContentMatchesFieldValue(t *testing.T) {
	v := contentVault(func(v *store.VaultData) {
		contentItem(v, "p", "Postal", "4656757",
			[]store.CustomField{{Name: "Expiry city", Value: "Tehran"}}, "")
	})
	// The FIELD VALUE — §59's never-matched word, now matched in content.
	assertIds(t, ContentMatches(v, "tehran"), []string{"p"})
	// The field NAME still matches only through the metadata index, NOT here.
	if got := ContentMatches(v, "expiry"); len(got) != 0 {
		t.Errorf("field-name word must not content-match: %v", matchIDs(got))
	}
}

func TestContentMatchesGroupDocument(t *testing.T) {
	v := contentVault(func(v *store.VaultData) {
		docGroup(v, "doc1", "Release checklist", "rotate the staging tokens every ninety days")
	})
	assertIds(t, ContentMatches(v, "ninety"), []string{"doc1"})
	assertIds(t, ContentMatches(v, "staging tokens"), []string{"doc1"})
}

func TestContentMatchesMaskedItemStillFound(t *testing.T) {
	v := contentVault(func(v *store.VaultData) {
		// A MASKED (partial-visibility) item: the index never gates on
		// visibility — the hit reveals the row, nothing else.
		contentItem(v, "m", "Bank card", "5555 4444 3333 2222", nil, store.VisibilityPartial)
		contentItem(v, "f", "Open secret", "fully visible value", nil, store.VisibilityFull)
	})
	assertIds(t, ContentMatches(v, "2222"), []string{"m"})
	assertIds(t, ContentMatches(v, "fully"), []string{"f"})
}

func TestContentMatchesFarsiContent(t *testing.T) {
	v := contentVault(func(v *store.VaultData) {
		contentItem(v, "fa", "کارت بانکی", "شمارهٔ کارت ۶۰۳۷-۹۹۱۲", nil, "")
		docGroup(v, "fadoc", "یادداشت", "چرخش توکن‌ها هر نود روز")
	})
	// An exact fa word inside the value.
	assertIds(t, ContentMatches(v, "۶۰۳۷"), []string{"fa"})
	// S2: the fa SUBSEQUENCE scatter ("شرت" over "شمارهٔ کارت") is closed;
	// the whole fa token still matches.
	if got := ContentMatches(v, "شرت"); len(got) != 0 {
		t.Errorf("cross-token scatter must not content-match: %v", matchIDs(got))
	}
	// The document's fa text.
	assertIds(t, ContentMatches(v, "توکن"), []string{"fadoc"})
}

func TestContentMatchesAndWords(t *testing.T) {
	v := contentVault(func(v *store.VaultData) {
		contentItem(v, "a", "A", "postgres://prod-db-7.internal", nil, "")
		contentItem(v, "b", "B", "mysql://staging-db-2.internal", nil, "")
	})
	// Both words must match the SAME entry's content.
	assertIds(t, ContentMatches(v, "postgres prod"), []string{"a"})
	assertIds(t, ContentMatches(v, "mysql staging"), []string{"b"})
	if got := ContentMatches(v, "postgres mysql"); len(got) != 0 {
		t.Errorf("cross-entry words must not match: %v", matchIDs(got))
	}
}

func TestContentMatchesNameOnlyNeverMatches(t *testing.T) {
	v := contentVault(func(v *store.VaultData) {
		contentItem(v, "a", "GitHub token", "postgres://prod-db-7", nil, "")
	})
	// "github" lives only in the NAME — the metadata engine's surface,
	// never ContentMatches'.
	if got := ContentMatches(v, "github"); len(got) != 0 {
		t.Errorf("name-only word must not content-match: %v", matchIDs(got))
	}
	// The metadata index itself is unchanged: values still never match it
	// (§59 parity, re-pinned beside the amendment).
	e := BuildEntries(v)
	if got := ids(Search("prod-db-7", e)); len(got) != 0 {
		t.Errorf("the metadata index must still never match values: %v", got)
	}
	if got := ids(Search("github", e)); len(got) != 1 || got[0] != "a" {
		t.Errorf("name match must still work: %v", got)
	}
}

func TestContentMatchesExcludesDeletedAndEmpty(t *testing.T) {
	deleted := "2026-06-01T00:00:00.000Z"
	v := contentVault(func(v *store.VaultData) {
		contentItem(v, "live", "Live", "prod-db-7 value", nil, "")
		v.Items = append(v.Items, store.Item{
			ID: "dead", Name: "Dead", Key: "", Value: "prod-db-7 value", Note: "",
			CategoryID: nil, Tags: []string{}, IsSecret: true,
			Pinned: false, UseCount: 0, LastUsedAt: nil,
			CreatedAt: "2026-01-01T00:00:00.000Z", UpdatedAt: "2026-01-01T00:00:00.000Z",
			DeletedAt: &deleted,
		})
		contentItem(v, "empty", "Empty value", "", nil, "")
		docGroup(v, "emptydoc", "No text", "")
	})
	assertIds(t, ContentMatches(v, "prod-db-7"), []string{"live"})
}

func TestContentMatchesFilterTokensIgnored(t *testing.T) {
	v := contentVault(func(v *store.VaultData) {
		contentItem(v, "a", "A", "postgres://prod-db-7", nil, "")
	})
	// #tag / @category tokens stay frontend-side: a filter-only query has
	// no words → no ids; a tag token beside a word does not reach Go as a
	// content word (the frontend applies #aws to the merged pool itself).
	if got := ContentMatches(v, "#aws"); len(got) != 0 {
		t.Errorf("filter-only query must return no ids: %v", matchIDs(got))
	}
	assertIds(t, ContentMatches(v, "#aws prod"), []string{"a"})
	if got := ContentMatches(v, ""); len(got) != 0 {
		t.Errorf("empty query must return no ids: %v", matchIDs(got))
	}
}
