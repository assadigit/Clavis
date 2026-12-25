/**
 * CLAVIS — UX Round 11 (2026-12-24): the document Secret verdict is GONE.
 * The owner's ask removed the Secret toggle and its "Copies stay out of
 * clipboard history" note together with the FUNCTION behind them: a
 * document copy always rides the NORMAL clipboard (no §5.2 exclusion
 * formats), whatever the stored IsSecret flag says. The flag stays in the
 * vault model for compatibility; Copy/GroupCopyText never read it for
 * document groups. Items-mode groups keep deriving the verdict from their
 * members (pinned in store_test.go).
 *
 * Failure messages carry labels and ids only — never values.
 */
package store

import "testing"

func TestDocumentCopyNeverSecretClass(t *testing.T) {
	f := newFixture(t)
	secret := true
	g, err := f.s.CreateGroupFromDoc(NewGroup{
		Name:     "FAKE doc group",
		IsSecret: &secret,
	}, "FAKE document body\nsecond line")
	if err != nil {
		t.Fatalf("CreateGroupFromDoc: %v", err)
	}
	if !g.IsSecret {
		t.Fatal("precondition: the stored flag rides the input (storage-only)")
	}

	res, err := f.s.Copy(KindGroup, g.ID)
	if err != nil {
		t.Fatalf("Copy group: %v", err)
	}
	if res.ContainsSecret {
		t.Fatal("a document copy must NEVER carry the §5.2 exclusion (Round 11)")
	}
	if res.Text != "FAKE document body\nsecond line" || res.LineCount != 2 {
		t.Fatalf("document copy payload changed (lineCount=%d)", res.LineCount)
	}

	// The manual-copy fallback agrees — the same verdict, never secret.
	text, secretVerdict, err := f.s.GroupCopyText(g.ID)
	if err != nil {
		t.Fatalf("GroupCopyText: %v", err)
	}
	if secretVerdict {
		t.Fatal("GroupCopyText must report a document as never secret-class (Round 11)")
	}
	if text != "FAKE document body\nsecond line" {
		t.Fatalf("GroupCopyText payload changed")
	}

	// A RICH document copies its plain text, equally never secret-class.
	if err := f.s.SetGroupDocument(g.ID, RichSentinel+"<div>rich body</div>"); err != nil {
		t.Fatalf("SetGroupDocument: %v", err)
	}
	res2, err := f.s.Copy(KindGroup, g.ID)
	if err != nil {
		t.Fatalf("Copy rich group: %v", err)
	}
	if res2.ContainsSecret || res2.Text != "rich body" {
		t.Fatalf("rich document copy mismatch (secret=%v)", res2.ContainsSecret)
	}
}
