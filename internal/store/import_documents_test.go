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

/* ---- DECISIONS §214, decision 1 (session S1b): "Reuse existing" SKIPS a
   document file in the Settings import ---- */

// mustDocGroup seeds a live document group and returns it.
func mustDocGroup(t *testing.T, s *Store, name, text string) Group {
	t.Helper()
	g, err := s.CreateGroupFromDoc(NewGroup{Name: name}, text)
	if err != nil {
		t.Fatalf("seed the document %q: %v", name, err)
	}
	return g
}

// The conflict dialog's default choice, "Reuse existing", SKIPS a document
// file whose name matches a live group and counts it as skipped — exactly
// what the item branch always did. Before S1b this branch created a
// same-named COPY instead (DECISIONS §213, review finding (a); the owner
// picked the skip, §214). The conflict is by NAME, so the existing group's
// kind does not matter: a live document, a live items group, and the live
// original of a Clavis document export all answer the same, and a per-file
// "reuse" counts like the global one.
func TestSettingsImportReuseSkipsDocumentFile(t *testing.T) {
	const original = "the ORIGINAL text\n"
	plainDoc := func(name, text string) ImportedFile {
		return ImportedFile{Name: name, Content: text}
	}
	cases := []struct {
		label   string
		seed    func(t *testing.T, f *fixture) ImportedFile // seeds the live side, answers the file to import
		liveDoc string                                      // the text the live document must still hold ("" when the live side is not a document)
		resolve ImportResolution
	}{
		{"a plain .md beside a live document", func(t *testing.T, f *fixture) ImportedFile {
			mustDocGroup(t, f.s, "prompt", original)
			return plainDoc("prompt.md", "# Title\n\nBody text.\n")
		}, original, ImportResolution{Choice: "reuse"}},
		{"a plain .md beside a live items group", func(t *testing.T, f *fixture) ImportedFile {
			mustGroup(t, f.s, "prompt")
			return plainDoc("prompt.md", "# Title\n\nBody text.\n")
		}, "", ImportResolution{Choice: "reuse"}},
		{"a Clavis document export beside its live original", func(t *testing.T, f *fixture) ImportedFile {
			g := mustDocGroup(t, f.s, "prompt", original)
			target, err := f.s.ExportEntryMarkdown(KindGroup, g.ID)
			if err != nil {
				t.Fatalf("export the document: %v", err)
			}
			return ImportedFile{Name: target.Filename, Content: target.Body}
		}, original, ImportResolution{Choice: "reuse"}},
		{"a per-file reuse under a global keep both", func(t *testing.T, f *fixture) ImportedFile {
			mustDocGroup(t, f.s, "prompt", original)
			return plainDoc("prompt.md", "# Title\n")
		}, original, ImportResolution{Choice: "keepBoth", PerFile: []PerFileResolution{{FileIndex: 0, Choice: "reuse"}}}},
	}
	for _, c := range cases {
		t.Run(c.label, func(t *testing.T) {
			f := newFixture(t)
			files := []ImportedFile{c.seed(t, f)}
			if p := f.s.ImportFilesPreview(files); len(p.Conflicts) != 1 {
				t.Fatalf("conflicts = %d, want 1 (the file's name matches a live group)", len(p.Conflicts))
			}
			before := len(f.s.State().Data.Groups)

			summary, err := f.s.ImportFilesApply(files, c.resolve)
			if err != nil {
				t.Fatalf("ImportFilesApply: %v", err)
			}
			st := f.s.State()
			if got := len(st.Data.Groups); got != before {
				t.Errorf("\"Reuse existing\" added a group: %d before → %d after, want %d (summary %+v)",
					before, got, before, summary)
			}
			if summary.Added != 0 || summary.Updated != 0 || summary.Skipped != 1 {
				t.Errorf("summary = %+v, want added 0, updated 0, skipped 1", summary)
			}
			if c.liveDoc != "" {
				for _, g := range st.Data.Groups {
					if g.Name == "prompt" && (!g.IsDocumentGroup() || g.Document != c.liveDoc) {
						t.Errorf("a live group named %q holds mode=%q text=%q, want the untouched document %q",
							"prompt", g.Mode, g.Document, c.liveDoc)
					}
				}
			}
		})
	}
}

// "Reuse existing" only answers conflicts: in the same batch a file with no
// conflict still lands, and the counts tell the two apart.
func TestSettingsImportReuseStillImportsANewDocument(t *testing.T) {
	f := newFixture(t)
	mustDocGroup(t, f.s, "prompt", "original\n")
	files := []ImportedFile{{Name: "prompt.md", Content: "# A\n"}, {Name: "new.md", Content: "# B\n"}}

	summary, err := f.s.ImportFilesApply(files, ImportResolution{Choice: "reuse"})
	if err != nil {
		t.Fatalf("ImportFilesApply: %v", err)
	}
	st := f.s.State()
	if len(st.Data.Groups) != 2 {
		t.Fatalf("groups after the batch = %d, want 2 (the live prompt + the new document)", len(st.Data.Groups))
	}
	var fresh *Group
	for i := range st.Data.Groups {
		if st.Data.Groups[i].Name == "new" {
			fresh = &st.Data.Groups[i]
		}
	}
	if fresh == nil || !fresh.IsDocumentGroup() || fresh.Document != "# B\n" {
		t.Errorf("new.md did not land as the document %q: %+v", "new", fresh)
	}
	if summary.Added != 1 || summary.Skipped != 1 {
		t.Errorf("summary = %+v, want added 1 (new.md), skipped 1 (prompt.md)", summary)
	}
}

// "Keep both" is unchanged (§5.8B): the same file beside the same live
// document lands as the numbered copy "prompt (2)", and the original keeps
// its own text.
func TestSettingsImportKeepBothStillNumbersDocumentFile(t *testing.T) {
	f := newFixture(t)
	mustDocGroup(t, f.s, "prompt", "the ORIGINAL text\n")
	files := []ImportedFile{{Name: "prompt.md", Content: "# Title\n"}}

	summary, err := f.s.ImportFilesApply(files, ImportResolution{Choice: "keepBoth"})
	if err != nil {
		t.Fatalf("ImportFilesApply: %v", err)
	}
	st := f.s.State()
	docs := map[string]string{} // name → document text
	for _, g := range st.Data.Groups {
		docs[g.Name] = g.Document
	}
	if len(st.Data.Groups) != 2 || docs["prompt"] != "the ORIGINAL text\n" || docs["prompt (2)"] != "# Title\n" {
		t.Errorf("groups = %d, documents = %q; want the original %q and the numbered copy %q",
			len(st.Data.Groups), docs, "the ORIGINAL text\n", "prompt (2)")
	}
	if summary.Added != 1 || summary.Skipped != 0 {
		t.Errorf("summary = %+v, want added 1, skipped 0", summary)
	}
}
