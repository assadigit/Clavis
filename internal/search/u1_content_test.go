/**
 * CLAVIS — U1 (UX Round 2, S1), search side: the content pass indexes a
 * rich value's PLAIN text — the words, never the markup. Fake data only.
 */
package search

import (
	"testing"

	"clavis/internal/store"
)

const fakeRichValue = store.RichSentinel + "<div>FAKE-ghp-token</div>"

// TestU1ContentMatchesRichValuePlain: a word of the plain text matches;
// markup fragments never do.
func TestU1ContentMatchesRichValuePlain(t *testing.T) {
	data := store.VaultData{
		Items: []store.Item{
			{ID: "fake-1", Name: "FAKE rich token", Value: fakeRichValue, IsSecret: true, Tags: []string{}},
		},
		Groups: []store.Group{},
	}
	ids := ContentMatches(data, "fake")
	if len(ids) != 1 || ids[0] != "fake-1" {
		t.Errorf("the plain word must match (got %d ids)", len(ids))
	}
	// The markup itself is not content: "div" never matches.
	if ids := ContentMatches(data, "div"); len(ids) != 0 {
		t.Errorf("markup must never match (got %d ids)", len(ids))
	}
	// The sentinel is not content either.
	if ids := ContentMatches(data, "clavis"); len(ids) != 0 {
		t.Errorf("the sentinel must never match (got %d ids)", len(ids))
	}
}
