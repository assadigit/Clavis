package store

import "testing"

/**
 * S1 of docs/specs/markdown-import-and-preview.md — the Settings → Data →
 * Import path (§4 rule 7): a plain .md file (no "---" header) imports as a
 * document instead of being skipped.
 *
 * This file opened S1 as the REPRODUCTION: on the pre-S1 tree it failed
 * with "parsedCount = 0, want 1" and "0 documents imported, want 1" — the
 * skip the spec describes (exchange.ParseMarkdown answered
 * ErrNotClavisMarkdown for every .md whose first line is not "---", and
 * ImportFilesPreview/Apply dropped such files silently).
 */

func TestPlainMarkdownImportsAsDocument(t *testing.T) {
	f := newFixture(t)
	files := []ImportedFile{{Name: "prompt.md", Content: "# Title\n\nBody text.\n"}}

	preview := f.s.ImportFilesPreview(files)
	if preview.ParsedCount != 1 {
		t.Errorf("plain .md skipped by the preview: parsedCount = %d, want 1", preview.ParsedCount)
	}

	summary, err := f.s.ImportFilesApply(files, ImportResolution{Choice: "keepBoth"})
	if err != nil {
		t.Fatalf("ImportFilesApply: %v", err)
	}
	var docs []Group
	for _, g := range f.s.State().Data.Groups {
		if g.IsDocumentGroup() {
			docs = append(docs, g)
		}
	}
	if len(docs) != 1 {
		t.Errorf("plain .md skipped by the apply: %d documents imported, want 1 (summary %+v)", len(docs), summary)
		return
	}
	if docs[0].Name != "prompt" {
		t.Errorf("document name = %q, want the file name without its extension", docs[0].Name)
	}
	if summary.Added != 1 {
		t.Errorf("summary.Added = %d, want 1 (summary %+v)", summary.Added, summary)
	}
}

/* ---- §4 rule 7, the rest of the rule: what must NOT change ---- */

// A file with a Clavis `type:` header that is broken is still reported, not
// silently turned into a document: the preview's parsedCount excludes it,
// the apply creates nothing for it, and a good file beside it still imports.
func TestSettingsImportBrokenClavisHeaderIsNotImported(t *testing.T) {
	cases := map[string]string{
		"unknown type":          "---\ntype: widget\nname: X\n---\nbody",
		"missing closing fence": "---\ntype: item\nname: X\nkey: K\nbody",
	}
	for label, content := range cases {
		t.Run(label, func(t *testing.T) {
			f := newFixture(t)
			broken := []ImportedFile{{Name: "broken.md", Content: content}}
			if preview := f.s.ImportFilesPreview(broken); preview.ParsedCount != 0 {
				t.Errorf("parsedCount = %d, want 0 (a broken header is not a document)", preview.ParsedCount)
			}
			f.s.ImportFilesApply(broken, ImportResolution{Choice: "keepBoth"})
			st := f.s.State()
			if len(st.Data.Items) != 0 || len(st.Data.Groups) != 0 {
				t.Errorf("the broken header created %d items and %d groups, want none", len(st.Data.Items), len(st.Data.Groups))
			}

			// Beside a plain .md it still does not import; the plain one does.
			mixed := []ImportedFile{{Name: "broken.md", Content: content}, {Name: "good.md", Content: "# Good\n"}}
			if preview := f.s.ImportFilesPreview(mixed); preview.ParsedCount != 1 {
				t.Errorf("mixed batch: parsedCount = %d, want 1 (the plain .md only)", preview.ParsedCount)
			}
			f.s.ImportFilesApply(mixed, ImportResolution{Choice: "keepBoth"})
			st = f.s.State()
			if len(st.Data.Items) != 0 || len(st.Data.Groups) != 1 || st.Data.Groups[0].Name != "good" {
				t.Errorf("mixed batch created %d items and %d groups, want only the document %q",
					len(st.Data.Items), len(st.Data.Groups), "good")
			}
		})
	}
}

// An empty .md and a .md that is not text are skipped here too (§4 rule 3).
func TestSettingsImportSkipsEmptyAndNonTextMarkdown(t *testing.T) {
	cases := map[string]string{"empty file": "", "NUL byte": "text\x00more"}
	for label, content := range cases {
		t.Run(label, func(t *testing.T) {
			f := newFixture(t)
			files := []ImportedFile{{Name: "skip.md", Content: content}}
			if preview := f.s.ImportFilesPreview(files); preview.ParsedCount != 0 {
				t.Errorf("parsedCount = %d, want 0", preview.ParsedCount)
			}
			f.s.ImportFilesApply(files, ImportResolution{Choice: "keepBoth"})
			st := f.s.State()
			if len(st.Data.Items) != 0 || len(st.Data.Groups) != 0 {
				t.Errorf("%d items and %d groups were created, want none", len(st.Data.Items), len(st.Data.Groups))
			}
		})
	}
}

// A .txt of KEY=value lines still imports as a group with its members — the
// Settings path's behaviour is unchanged (§4 rules 6 and 7).
func TestSettingsImportTxtKeyValuesStillImportsAsGroup(t *testing.T) {
	f := newFixture(t)
	files := []ImportedFile{{Name: "env.txt", Content: "ALPHA=1\nBETA=two"}}

	if preview := f.s.ImportFilesPreview(files); preview.ParsedCount != 1 {
		t.Errorf("parsedCount = %d, want 1", preview.ParsedCount)
	}
	summary, err := f.s.ImportFilesApply(files, ImportResolution{Choice: "keepBoth"})
	if err != nil {
		t.Fatalf("ImportFilesApply: %v", err)
	}
	st := f.s.State()
	if len(st.Data.Groups) != 1 || st.Data.Groups[0].Name != "env" || len(st.Data.Groups[0].ItemIDs) != 2 || st.Data.Groups[0].IsDocumentGroup() {
		t.Fatalf("the .txt should import as the items group env with 2 members; groups = %d (summary %+v)", len(st.Data.Groups), summary)
	}
	keys := map[string]bool{}
	for _, it := range st.Data.Items {
		keys[it.Key] = true
	}
	if !keys["ALPHA"] || !keys["BETA"] || len(st.Data.Items) != 2 {
		t.Errorf("members = %d items, want ALPHA and BETA", len(st.Data.Items))
	}
	if summary.Added != 3 { // the group + its 2 members
		t.Errorf("summary.Added = %d, want 3 (summary %+v)", summary.Added, summary)
	}
}
