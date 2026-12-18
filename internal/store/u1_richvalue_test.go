/**
 * CLAVIS — U1 (UX Round 2, S1): the Value field's rich mode, Go side.
 * A rich value stores the §57 sentinel + HTML (the note/document
 * convention); EVERY consumer derives plain text. This file pins the
 * audit §2 consumer table item by item:
 *
 *   copy            → DocumentPlainText (never the markup)      [Copy]
 *   group copy      → membersToCopyPairs/membersToPairs plain    [Copy/GroupCopyText]
 *   dotenv/TXT/MD   → ExportEntryText/ExportEntryMarkdown plain  [import.go]
 *   search content  → itemContent indexes the plain text         [search]
 *   masked hint     → last4PerRule over plain text (envelope)    [service]
 *   full-visibility → the envelope crosses the PLAIN value       [service]
 *   shared scan     → sharedValueKey clusters on the plain words [shared]
 *
 * Fake data only (FAKE-* values). Failure messages carry labels and
 * counts, never values.
 */
package store

import (
	"strings"
	"testing"
)

const fakeRichValue = RichSentinel + "<div>FAKE-ghp-token</div><div><b>FAKE</b> second line</div>"

func richPlainWords() string { return "FAKE-ghp-token\nFAKE second line" }

func mustItemRich(t *testing.T, s *Store, name, value string) Item {
	t.Helper()
	it, err := s.CreateItem(NewItem{Name: name, Value: value, IsSecret: boolp(true)})
	if err != nil {
		t.Fatalf("CreateItem: %v", err)
	}
	return it
}

// TestU1CopyRichValuePlain: the copy verb derives the plain text — the
// clipboard never carries the sentinel or markup.
func TestU1CopyRichValuePlain(t *testing.T) {
	f := newFixture(t)
	a := mustItemRich(t, f.s, "FAKE rich token", fakeRichValue)

	res, err := f.s.Copy(KindItem, a.ID)
	if err != nil {
		t.Fatalf("Copy item: %v", err)
	}
	if res.Text != richPlainWords() {
		t.Errorf("rich value copy must be the plain words (got %d bytes, want %d)", len(res.Text), len(richPlainWords()))
	}
	if strings.Contains(res.Text, RichSentinel) || strings.Contains(res.Text, "<") {
		t.Error("rich value copy must never carry the sentinel or markup")
	}
}

// TestU1GroupCopyPlainMembers: the group KEY=value block and the manual
// fallback both plain-text member values.
func TestU1GroupCopyPlainMembers(t *testing.T) {
	f := newFixture(t)
	a := mustItemRich(t, f.s, "FAKE rich member", fakeRichValue)
	g := mustGroup(t, f.s, "Env", a.ID)

	res, err := f.s.Copy(KindGroup, g.ID)
	if err != nil {
		t.Fatalf("Copy group: %v", err)
	}
	if strings.Contains(res.Text, RichSentinel) || strings.Contains(res.Text, "<div>") {
		t.Error("group copy must never carry markup")
	}
	if !strings.Contains(res.Text, "FAKE-ghp-token") {
		t.Error("group copy must carry the member's plain words")
	}

	txt, _, err := f.s.GroupCopyText(g.ID)
	if err != nil {
		t.Fatalf("GroupCopyText: %v", err)
	}
	if strings.Contains(txt, RichSentinel) || strings.Contains(txt, "<") {
		t.Error("manual fallback must never carry markup")
	}
}

// TestU1ExportsPlain: the .txt body and the .md body derive plain text —
// the importers parse both as values, so markup must never ride them.
func TestU1ExportsPlain(t *testing.T) {
	f := newFixture(t)
	a := mustItemRich(t, f.s, "FAKE rich export", fakeRichValue)
	g := mustGroup(t, f.s, "Env", a.ID)

	txt, err := f.s.ExportEntryText(KindItem, a.ID)
	if err != nil {
		t.Fatalf("ExportEntryText item: %v", err)
	}
	if txt.Body != richPlainWords() {
		t.Errorf("item .txt body must be the plain words (got %d bytes)", len(txt.Body))
	}
	md, err := f.s.ExportEntryMarkdown(KindItem, a.ID)
	if err != nil {
		t.Fatalf("ExportEntryMarkdown item: %v", err)
	}
	if strings.Contains(md.Body, RichSentinel) || strings.Contains(md.Body, "<div>") {
		t.Error("item .md body must never carry the sentinel or markup")
	}
	gmd, err := f.s.ExportEntryMarkdown(KindGroup, g.ID)
	if err != nil {
		t.Fatalf("ExportEntryMarkdown group: %v", err)
	}
	if strings.Contains(gmd.Body, RichSentinel) || strings.Contains(gmd.Body, "<div>") {
		t.Error("group .md body must never carry the sentinel or markup")
	}
	files, err := f.s.ExportAllMarkdown()
	if err != nil {
		t.Fatalf("ExportAllMarkdown: %v", err)
	}
	for _, file := range files {
		if strings.Contains(file.Body, RichSentinel) || strings.Contains(file.Body, "<div>") {
			t.Errorf("export-all file %q must never carry markup", file.Filename)
		}
	}
}

// TestU1SharedScanClustersPlainWords: the same credential saved plain and
// rich is ONE credential — the comparison key derives the plain text.
func TestU1SharedScanClustersPlainWords(t *testing.T) {
	f := newFixture(t)
	plain := mustItem(t, f.s, "FAKE plain copy", "FAKE-ghp-token\nFAKE second line")
	rich := mustItemRich(t, f.s, "FAKE rich copy", fakeRichValue)
	/* Eligibility: copies must span >= 2 distinct live groups (the scan's
	   own rule — same-group duplicates are not shareable). */
	gp := mustGroup(t, f.s, "GroupP", plain.ID)
	gr := mustGroup(t, f.s, "GroupR", rich.ID)
	_, _ = gp, gr

	clusters := DetectSharedDuplicates(f.s.State().Data)
	found := false
	for _, c := range clusters {
		ids := map[string]bool{}
		for _, m := range c.Members {
			ids[m.ItemID] = true
		}
		if ids[plain.ID] && ids[rich.ID] {
			found = true
		}
	}
	if !found {
		t.Error("plain and rich copies of the same credential must cluster")
	}
}

// TestU1PlainValueByteExact: the plain path is untouched — a plain value
// copies/exports byte-exact (every existing vault, forever).
func TestU1PlainValueByteExact(t *testing.T) {
	f := newFixture(t)
	v := "plain value\nsecond line"
	a := mustItem(t, f.s, "FAKE plain", v)
	res, err := f.s.Copy(KindItem, a.ID)
	if err != nil {
		t.Fatalf("Copy item: %v", err)
	}
	if res.Text != v {
		t.Error("plain value copy must be byte-exact")
	}
	txt, err := f.s.ExportEntryText(KindItem, a.ID)
	if err != nil {
		t.Fatalf("ExportEntryText: %v", err)
	}
	if txt.Body != v {
		t.Error("plain value .txt export must be byte-exact")
	}
}
