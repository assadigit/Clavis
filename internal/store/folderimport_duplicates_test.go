/**
 * CLAVIS — folder-import engine tests, part 2 of 3: the duplicate table of
 * docs/specs/markdown-import-and-preview.md §4 — the review rows (same
 * name, same folder; identical text / different text / not a document;
 * twins among the picked files) and the choices at apply (skip, keep both,
 * replace, apply-to-all, per-file).
 *
 * The shared helpers are in folderimport_rules_test.go; the Safety paragraph
 * is in folderimport_safety_test.go. Failure messages carry labels, counts
 * and names only — never file text.
 */
package store

import (
	"reflect"
	"testing"
	"time"
)

/* ------------------- duplicates: the review list ------------------- */

func TestFolderImportDuplicateIdenticalText(t *testing.T) {
	f := newFixture(t)
	folder := fiFolder(t, f, "prompt")
	fiDoc(t, f, "Prompt", "same text\n", folder)

	// The second file carries a BOM: only the BOM is removed, so its text is identical too.
	p := fiPreview(t, f, folder, fiFile("Prompt.md", "same text\n"), fiFile("Prompt.txt", "\ufeffsame text\n"))
	for _, name := range []string{"Prompt.md", "Prompt.txt"} {
		row := fiRow(t, p, name)
		fiWantRow(t, row, FolderImportDuplicate, FolderImportDupIdentical, FolderImportKindDocument,
			[]string{FolderImportSkip, FolderImportKeepBoth}, FolderImportSkip)
		if row.ExistingKind != FolderImportKindDocument || row.ExistingName != "Prompt" {
			t.Errorf("row %q: existing = %q / %q, want the document %q", name, row.ExistingKind, row.ExistingName, "Prompt")
		}
		if row.TwinIsPicked {
			t.Errorf("row %q: twinIsPicked = true, want false (the twin is a live entry)", name)
		}
	}
	if p.Duplicates != 2 || p.New != 0 {
		t.Errorf("counts = new %d / duplicates %d, want 0 / 2", p.New, p.Duplicates)
	}
}

func TestFolderImportDuplicateDifferentText(t *testing.T) {
	f := newFixture(t)
	folder := fiFolder(t, f, "prompt")
	fiDoc(t, f, "Prompt", "old text\n", folder)

	row := fiRow(t, fiPreview(t, f, folder, fiFile("Prompt.md", "new text\n")), "Prompt.md")
	fiWantRow(t, row, FolderImportDuplicate, FolderImportDupDifferent, FolderImportKindDocument,
		[]string{FolderImportSkip, FolderImportReplace, FolderImportKeepBoth}, FolderImportKeepBoth)
	if row.ExistingKind != FolderImportKindDocument || row.ExistingName != "Prompt" {
		t.Errorf("existing = %q / %q, want the document %q", row.ExistingKind, row.ExistingName, "Prompt")
	}
}

func TestFolderImportDuplicateExistingNotDocument(t *testing.T) {
	f := newFixture(t)
	folder := fiFolder(t, f, "prompt")
	if _, err := f.s.CreateItem(NewItem{Name: "Item twin", Value: "v", CategoryID: &folder, IsSecret: boolp(false)}); err != nil {
		t.Fatalf("seed the item: %v", err)
	}
	if _, err := f.s.CreateGroup(NewGroup{Name: "Group twin", CategoryID: &folder}); err != nil {
		t.Fatalf("seed the items group: %v", err)
	}

	p := fiPreview(t, f, folder, fiFile("Item twin.md", "text\n"), fiFile("Group twin.md", "text\n"))
	for name, kind := range map[string]string{"Item twin.md": FolderImportKindItem, "Group twin.md": FolderImportKindGroup} {
		row := fiRow(t, p, name)
		fiWantRow(t, row, FolderImportDuplicate, FolderImportDupNotDocument, FolderImportKindDocument,
			[]string{FolderImportSkip, FolderImportKeepBoth}, FolderImportKeepBoth)
		if row.ExistingKind != kind {
			t.Errorf("row %q: existingKind = %q, want %q", name, row.ExistingKind, kind)
		}
	}
}

func TestFolderImportDuplicateIgnoresCase(t *testing.T) {
	f := newFixture(t)
	folder := fiFolder(t, f, "prompt")
	fiDoc(t, f, "Prompt", "one\n", folder)
	fiDoc(t, f, "notes", "two\n", folder)

	p := fiPreview(t, f, folder, fiFile("prompt.md", "x\n"), fiFile("Notes.md", "x\n"))
	for name, existing := range map[string]string{"prompt.md": "Prompt", "Notes.md": "notes"} {
		row := fiRow(t, p, name)
		if row.Status != FolderImportDuplicate || row.ExistingName != existing {
			t.Errorf("row %q = status %q existing %q, want a duplicate of %q", name, row.Status, row.ExistingName, existing)
		}
	}
}

func TestFolderImportDuplicateOnlyInTheSameFolder(t *testing.T) {
	f := newFixture(t)
	folder := fiFolder(t, f, "prompt")
	other := fiFolder(t, f, "archive")
	fiDoc(t, f, "Prompt", "text\n", other) // the same name, in ANOTHER folder
	fiDoc(t, f, "Notes", "text\n", "")     // the same name, at the top level
	trashed := fiDoc(t, f, "Draft", "text\n", folder)
	if _, err := f.s.DeleteEntry(KindGroup, trashed.ID); err != nil {
		t.Fatalf("trash the document: %v", err)
	}

	files := []FolderImportFile{fiFile("Prompt.md", "x\n"), fiFile("Notes.md", "x\n"), fiFile("Draft.md", "x\n")}
	p := fiPreview(t, f, folder, files...)
	for _, file := range files {
		row := fiRow(t, p, file.Name)
		fiWantRow(t, row, FolderImportNew, "", FolderImportKindDocument, nil, "")
	}
	if p.New != 3 || p.Duplicates != 0 {
		t.Errorf("counts = new %d / duplicates %d, want 3 / 0", p.New, p.Duplicates)
	}

	fiWantSummary(t, "same names elsewhere", fiApply(t, f, folder, FolderImportResolution{}, files...), 3, 0, 0, 0)
	fiWantNames(t, "documents in the folder", fiDocNames(t, f, folder), []string{"Prompt", "Notes", "Draft"})
}

func TestFolderImportDuplicateTwoPickedFilesWithTheSameName(t *testing.T) {
	f := newFixture(t)
	folder := fiFolder(t, f, "prompt")
	files := []FolderImportFile{fiFile("a.md", "same\n"), fiFile("a.md", "same\n"), fiFile("b.md", "same\n")}

	p := fiPreview(t, f, folder, files...)
	fiWantRow(t, p.Rows[0], FolderImportNew, "", FolderImportKindDocument, nil, "")
	// The second file with the same name is a duplicate of the FIRST PICKED FILE.
	fiWantRow(t, p.Rows[1], FolderImportDuplicate, FolderImportDupIdentical, FolderImportKindDocument,
		[]string{FolderImportSkip, FolderImportKeepBoth}, FolderImportSkip)
	if !p.Rows[1].TwinIsPicked {
		t.Error("twinIsPicked = false, want true (the twin is an earlier picked file)")
	}
	fiWantRow(t, p.Rows[2], FolderImportNew, "", FolderImportKindDocument, nil, "")
	if p.New != 2 || p.Duplicates != 1 {
		t.Errorf("counts = new %d / duplicates %d, want 2 / 1", p.New, p.Duplicates)
	}
}

/* ------------------- duplicates: the choices at apply ------------------- */

func TestFolderImportApplyDefaultSkipsIdentical(t *testing.T) {
	f := newFixture(t)
	folder := fiFolder(t, f, "prompt")
	fiDoc(t, f, "Prompt", "same\n", folder)
	before := fiGrabNow(t, f)

	fiWantSummary(t, "identical, default choice", fiApply(t, f, folder, FolderImportResolution{}, fiFile("Prompt.md", "same\n")), 0, 0, 1, 0)
	fiWantNames(t, "documents in the folder", fiDocNames(t, f, folder), []string{"Prompt"})
	before.fiWantUnchanged(t, f, "identical, default choice")
}

func TestFolderImportApplyKeepBothNumbersTheNewEntry(t *testing.T) {
	keepBoth := FolderImportResolution{ApplyToAll: true, Choice: FolderImportKeepBoth}
	f := newFixture(t)
	folder := fiFolder(t, f, "prompt")
	fiDoc(t, f, "Name", "one\n", folder)

	fiApply(t, f, folder, keepBoth, fiFile("Name.md", "two\n"))
	fiWantNames(t, "after one keep-both", fiDocNames(t, f, folder), []string{"Name", "Name (2)"})
	fiApply(t, f, folder, keepBoth, fiFile("Name.md", "three\n"))
	fiWantNames(t, "after two keep-both", fiDocNames(t, f, folder), []string{"Name", "Name (2)", "Name (3)"})

	// Numbers already taken in the folder are skipped — whatever the entry's
	// kind or letter case — and entries in OTHER folders do not count.
	f2 := newFixture(t)
	folder2 := fiFolder(t, f2, "prompt")
	other := fiFolder(t, f2, "archive")
	fiDoc(t, f2, "Name", "one\n", folder2)
	if _, err := f2.s.CreateGroup(NewGroup{Name: "name (2)", CategoryID: &folder2}); err != nil {
		t.Fatalf("seed the items group: %v", err)
	}
	fiDoc(t, f2, "Name (3)", "x\n", other)

	fiApply(t, f2, folder2, keepBoth, fiFile("Name.md", "two\n"))
	fiWantNames(t, "taken numbers skipped", fiDocNames(t, f2, folder2), []string{"Name", "Name (3)"})
	fiWantNames(t, "the other folder", fiDocNames(t, f2, other), []string{"Name (3)"})
}

func TestFolderImportApplyReplaceChangesOnlyTextAndUpdatedAt(t *testing.T) {
	f := newFixture(t)
	folder := fiFolder(t, f, "prompt")
	// Every field the spec says must survive, set to a distinctive value.
	g, err := f.s.CreateGroupFromDoc(NewGroup{
		Name: "Prompt", Icon: "🔑", IconName: "lock", CategoryID: &folder,
		Tags: []string{"keep-a", "keep-b"}, Pinned: true, IsSecret: boolp(false),
	}, "old text\n")
	if err != nil {
		t.Fatalf("seed the document: %v", err)
	}
	before := *findGroupByID(f.s.State(), g.ID)
	if before.UpdatedAt == "" {
		t.Fatal("the seeded document has no updatedAt")
	}
	f.advance(1 * time.Hour)

	sum := fiApply(t, f, folder, FolderImportResolution{ApplyToAll: true, Choice: FolderImportReplace}, fiFile("Prompt.md", "new text\n"))
	fiWantSummary(t, "replace", sum, 0, 1, 0, 0)

	after := findGroupByID(f.s.State(), g.ID)
	if after == nil {
		t.Fatal("the existing document is gone")
	}
	if after.Document != "new text\n" {
		t.Errorf("document length = %d, want the new text (length %d)", len(after.Document), len("new text\n"))
	}
	if after.UpdatedAt == before.UpdatedAt || after.UpdatedAt != NowISO(f.clock()) {
		t.Errorf("updatedAt did not move to the time of the replacement")
	}
	for _, keep := range []struct {
		label string
		ok    bool
	}{
		{"id", after.ID == before.ID},
		{"name", after.Name == before.Name},
		{"icon", after.Icon == before.Icon},
		{"iconName", after.IconName == before.IconName},
		{"tags", reflect.DeepEqual(after.Tags, before.Tags)},
		{"pinned", after.Pinned == before.Pinned},
		{"isSecret", after.IsSecret == before.IsSecret},
		{"createdAt", after.CreatedAt == before.CreatedAt},
		{"categoryId", fiInFolder(after.CategoryID, folder)},
		{"mode", after.Mode == before.Mode},
		{"itemIds", reflect.DeepEqual(after.ItemIDs, before.ItemIDs)},
	} {
		if !keep.ok {
			t.Errorf("replace changed %s; it changes only the document text and updatedAt", keep.label)
		}
	}
	fiWantNames(t, "documents in the folder", fiDocNames(t, f, folder), []string{"Prompt"})
}

func TestFolderImportApplyApplyToAllOneChoice(t *testing.T) {
	seed := func(t *testing.T) (*fixture, string) {
		f := newFixture(t)
		folder := fiFolder(t, f, "prompt")
		fiDoc(t, f, "a", "one\n", folder)
		fiDoc(t, f, "b", "two\n", folder)
		return f, folder
	}
	// a.md is an identical duplicate (default skip); b.md differs (default keep both).
	files := []FolderImportFile{fiFile("a.md", "one\n"), fiFile("b.md", "other\n")}

	f, folder := seed(t)
	fiWantSummary(t, "apply to all: keep both", fiApply(t, f, folder, FolderImportResolution{ApplyToAll: true, Choice: FolderImportKeepBoth}, files...), 2, 0, 0, 0)
	fiWantNames(t, "keep both for every duplicate", fiDocNames(t, f, folder), []string{"a", "b", "a (2)", "b (2)"})

	f, folder = seed(t)
	fiWantSummary(t, "apply to all: skip", fiApply(t, f, folder, FolderImportResolution{ApplyToAll: true, Choice: FolderImportSkip}, files...), 0, 0, 2, 0)
	fiWantNames(t, "skip for every duplicate", fiDocNames(t, f, folder), []string{"a", "b"})
}

func TestFolderImportApplyPerFileChoiceAndDefault(t *testing.T) {
	f := newFixture(t)
	folder := fiFolder(t, f, "prompt")
	fiDoc(t, f, "a", "one\n", folder)
	fiDoc(t, f, "b", "two\n", folder)
	// Row 0 (a.md) is identical — its default is skip; row 1 (b.md) differs —
	// its default is keep both. One per-file choice flips row 0 only.
	res := FolderImportResolution{PerFile: []FolderImportChoice{{Index: 0, Choice: FolderImportKeepBoth}}}

	fiWantSummary(t, "per-file choice", fiApply(t, f, folder, res, fiFile("a.md", "one\n"), fiFile("b.md", "other\n")), 2, 0, 0, 0)
	fiWantNames(t, "documents in the folder", fiDocNames(t, f, folder), []string{"a", "b", "a (2)", "b (2)"})
}

func TestFolderImportApplyReplaceFallsBackToKeepBoth(t *testing.T) {
	resolutions := map[string]FolderImportResolution{
		"apply to all": {ApplyToAll: true, Choice: FolderImportReplace},
		"per-file":     {PerFile: []FolderImportChoice{{Index: 0, Choice: FolderImportReplace}}},
	}
	for label, res := range resolutions {
		t.Run(label, func(t *testing.T) {
			f := newFixture(t)
			folder := fiFolder(t, f, "prompt")
			item, err := f.s.CreateItem(NewItem{Name: "Name", Value: "v", CategoryID: &folder})
			if err != nil {
				t.Fatalf("seed the item: %v", err)
			}

			fiWantSummary(t, "replace on an item twin", fiApply(t, f, folder, res, fiFile("Name.md", "text\n")), 1, 0, 0, 0)
			fiWantNames(t, "documents in the folder", fiDocNames(t, f, folder), []string{"Name (2)"})
			if got := findItemByName(f.s, "Name"); got == nil || got.ID != item.ID || got.Value != "v" {
				t.Error("the existing item changed; only a document can be replaced")
			}
		})
	}
}

func TestFolderImportApplyTwoPickedFilesWithTheSameName(t *testing.T) {
	files := []FolderImportFile{fiFile("a.md", "same\n"), fiFile("a.md", "same\n"), fiFile("b.md", "same\n")}

	f := newFixture(t)
	folder := fiFolder(t, f, "prompt")
	// The default for identical text is skip: the twin of the first file is not imported.
	fiWantSummary(t, "twins, default choices", fiApply(t, f, folder, FolderImportResolution{}, files...), 2, 0, 1, 0)
	fiWantNames(t, "documents in the folder", fiDocNames(t, f, folder), []string{"a", "b"})

	// Keep both for every duplicate: the twin gets its own number.
	f = newFixture(t)
	folder = fiFolder(t, f, "prompt")
	fiWantSummary(t, "twins, keep both", fiApply(t, f, folder, FolderImportResolution{ApplyToAll: true, Choice: FolderImportKeepBoth}, files...), 3, 0, 0, 0)
	fiWantNames(t, "documents in the folder", fiDocNames(t, f, folder), []string{"a", "a (2)", "b"})
}

// Keep both numbers EVERY kind of new entry, an item included: a Clavis item
// file that meets a same-named live item lands as "Name (2)", not as a second
// "Name" (the lead's review found the item branch ignoring its new name).
func TestFolderImportApplyKeepBothNumbersAnItemAndAGroup(t *testing.T) {
	f := newFixture(t)
	folder := fiFolder(t, f, "prompt")
	if _, err := f.s.CreateItem(NewItem{Name: "Token", Key: "TOKEN", Value: "old", CategoryID: &folder, IsSecret: boolp(true)}); err != nil {
		t.Fatalf("seed the live item: %v", err)
	}
	if _, err := f.s.CreateGroup(NewGroup{Name: "Env", CategoryID: &folder}); err != nil {
		t.Fatalf("seed the live items group: %v", err)
	}

	itemMD := "---\ntype: item\nname: Token\nkey: TOKEN\nsecret: true\n---\nnew"
	groupMD := "---\ntype: group\nname: Env\nsecret: true\n---\nA=1\n"
	p := fiPreview(t, f, folder, fiFile("token.md", itemMD), fiFile("env.md", groupMD))
	fiWantRow(t, fiRow(t, p, "token.md"), FolderImportDuplicate, FolderImportDupNotDocument, FolderImportKindItem,
		[]string{FolderImportSkip, FolderImportKeepBoth}, FolderImportKeepBoth)
	fiWantRow(t, fiRow(t, p, "env.md"), FolderImportDuplicate, FolderImportDupNotDocument, FolderImportKindGroup,
		[]string{FolderImportSkip, FolderImportKeepBoth}, FolderImportKeepBoth)

	fiWantSummary(t, "defaults", fiApply(t, f, folder, FolderImportResolution{}, fiFile("token.md", itemMD), fiFile("env.md", groupMD)), 2, 0, 0, 0)

	var names []string
	for _, it := range f.s.State().Data.Items {
		if fiInFolder(it.CategoryID, folder) {
			names = append(names, it.Name)
		}
	}
	// The items: the live Token, its keep-both twin, and the member of the
	// imported group (named after its key, as ImportFilesApply does).
	fiWantNames(t, "items in the folder", names, []string{"A", "Token", "Token (2)"})
	var groups []string
	for _, g := range f.s.State().Data.Groups {
		if g.DeletedAt == nil && fiInFolder(g.CategoryID, folder) {
			groups = append(groups, g.Name)
		}
	}
	fiWantNames(t, "groups in the folder", groups, []string{"Env", "Env (2)"})
}
