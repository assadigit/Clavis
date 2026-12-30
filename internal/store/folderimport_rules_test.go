/**
 * CLAVIS — folder-import engine tests, part 1 of 3: the import rules 1–6
 * (docs/specs/markdown-import-and-preview.md §4, session S1) and the
 * "copies back identical" check (§8). The duplicate table and its choices
 * live in folderimport_duplicates_test.go; the Safety paragraph in
 * folderimport_safety_test.go. The helpers all three files share sit at the
 * top of this file.
 *
 * Written from the spec and the contract in folderimport.go — the types,
 * the constant values and the documented behaviour of ImportFolderPreview
 * and ImportFolderApply — not from the engine's body.
 *
 * Failure messages carry labels, counts and names only — never file text.
 */
package store

import (
	"encoding/json"
	"fmt"
	"reflect"
	"strings"
	"testing"
)

/* ------------------------- helpers ------------------------- */

// fiFile is one picked file.
func fiFile(name, content string) FolderImportFile {
	return FolderImportFile{Name: name, Content: content}
}

// fiFolder creates the folder the batch goes into.
func fiFolder(t *testing.T, f *fixture, name string) string {
	t.Helper()
	return mustCategory(t, f.s, name)
}

// fiDoc seeds a live document entry in the folder ("" = the top level).
func fiDoc(t *testing.T, f *fixture, name, text, folderID string) Group {
	t.Helper()
	g, err := f.s.CreateGroupFromDoc(NewGroup{Name: name, CategoryID: &folderID}, text)
	if err != nil {
		t.Fatalf("seed the document %q: %v", name, err)
	}
	return g
}

// fiPreview and fiApply run the engine, failing on an unexpected error.
func fiPreview(t *testing.T, f *fixture, folderID string, files ...FolderImportFile) FolderImportPreview {
	t.Helper()
	p, err := f.s.ImportFolderPreview(folderID, files)
	if err != nil {
		t.Fatalf("ImportFolderPreview: %v", err)
	}
	return p
}

func fiApply(t *testing.T, f *fixture, folderID string, res FolderImportResolution, files ...FolderImportFile) FolderImportSummary {
	t.Helper()
	sum, err := f.s.ImportFolderApply(folderID, files, res)
	if err != nil {
		t.Fatalf("ImportFolderApply: %v", err)
	}
	return sum
}

// fiRow returns the review row of the file with this name.
func fiRow(t *testing.T, p FolderImportPreview, name string) FolderImportRow {
	t.Helper()
	for _, r := range p.Rows {
		if r.Name == name {
			return r
		}
	}
	t.Fatalf("no review row for %q (%d rows)", name, len(p.Rows))
	return FolderImportRow{}
}

// fiWantRow checks a row against the spec: status, reason ("" = none), what
// the file becomes ("" when it can't import), the choices offered in order
// and the default choice.
func fiWantRow(t *testing.T, row FolderImportRow, status, reason, kind string, choices []string, def string) {
	t.Helper()
	if row.Status != status || row.Reason != reason || row.Kind != kind {
		t.Errorf("row %q = %s / %q / %q, want %s / %q / %q (status / reason / kind)",
			row.Name, row.Status, row.Reason, row.Kind, status, reason, kind)
	}
	if len(row.Choices) != len(choices) {
		t.Errorf("row %q choices = %v, want %v", row.Name, row.Choices, choices)
	} else {
		for i := range choices {
			if row.Choices[i] != choices[i] {
				t.Errorf("row %q choices = %v, want %v", row.Name, row.Choices, choices)
				break
			}
		}
	}
	if row.Default != def {
		t.Errorf("row %q default choice = %q, want %q", row.Name, row.Default, def)
	}
}

// fiWantSummary checks the four counters of an apply.
func fiWantSummary(t *testing.T, label string, sum FolderImportSummary, added, replaced, skipped, cantImport int) {
	t.Helper()
	if sum.Added != added || sum.Replaced != replaced || sum.Skipped != skipped || sum.CantImport != cantImport {
		t.Errorf("%s: summary = added %d / replaced %d / skipped %d / can't import %d, want %d / %d / %d / %d",
			label, sum.Added, sum.Replaced, sum.Skipped, sum.CantImport, added, replaced, skipped, cantImport)
	}
}

// fiDocs lists the live document entries of the folder, in vault order.
func fiDocs(t *testing.T, f *fixture, folderID string) []Group {
	t.Helper()
	var out []Group
	for _, g := range f.s.State().Data.Groups {
		if g.DeletedAt == nil && sameParent(g.CategoryID, &folderID) && g.IsDocumentGroup() {
			out = append(out, g)
		}
	}
	return out
}

// fiDocNames lists the names of the folder's live document entries.
func fiDocNames(t *testing.T, f *fixture, folderID string) []string {
	t.Helper()
	var out []string
	for _, g := range fiDocs(t, f, folderID) {
		out = append(out, g.Name)
	}
	return out
}

// fiGroupNamed returns a copy of the live group with this name, or fails.
func fiGroupNamed(t *testing.T, f *fixture, name string) Group {
	t.Helper()
	for _, g := range f.s.State().Data.Groups {
		if g.DeletedAt == nil && g.Name == name {
			return g
		}
	}
	t.Fatalf("no live group named %q", name)
	return Group{}
}

// fiWantNames compares two name lists as sets (the entry order inside a
// batch is not part of the spec).
func fiWantNames(t *testing.T, label string, got, want []string) {
	t.Helper()
	a, b := append([]string{}, got...), append([]string{}, want...)
	sortStrings(a)
	sortStrings(b)
	if !reflect.DeepEqual(a, b) {
		t.Errorf("%s = %v, want %v", label, got, want)
	}
}

// fiWantNoEntry fails when the vault holds any live item or group.
func fiWantNoEntry(t *testing.T, f *fixture, label string) {
	t.Helper()
	st := f.s.State()
	if len(st.Data.Items) != 0 || len(st.Data.Groups) != 0 {
		t.Errorf("%s: %d items and %d groups were created, want none", label, len(st.Data.Items), len(st.Data.Groups))
	}
}

// fiWantNoCategory fails when a category with this name exists.
func fiWantNoCategory(t *testing.T, f *fixture, name string) {
	t.Helper()
	for _, c := range f.s.State().Data.Categories {
		if c.Name == name {
			t.Errorf("a category %q was created; the header's category is ignored", name)
		}
	}
}

// fiGrab is everything the Safety paragraph says a refused or empty batch
// leaves alone: the backup list, the save counter, the vault in memory and
// the data file on disk.
type fiGrab struct {
	backups int
	version uint64
	vault   string
	disk    string
}

func fiGrabNow(t *testing.T, f *fixture) fiGrab {
	t.Helper()
	b, err := json.Marshal(f.s.State().Data)
	if err != nil {
		t.Fatalf("marshal the vault: %v", err)
	}
	return fiGrab{backups: len(f.s.ListBackups()), version: f.s.Version(), vault: string(b), disk: readDataFile(t, f.dir)}
}

func (g fiGrab) fiWantUnchanged(t *testing.T, f *fixture, label string) {
	t.Helper()
	after := fiGrabNow(t, f)
	if after.backups != g.backups {
		t.Errorf("%s: backups %d → %d, want no backup", label, g.backups, after.backups)
	}
	if after.version != g.version {
		t.Errorf("%s: save counter %d → %d, want no save", label, g.version, after.version)
	}
	if after.vault != g.vault {
		t.Errorf("%s: the vault in memory changed", label)
	}
	if after.disk != g.disk {
		t.Errorf("%s: the data file on disk changed", label)
	}
}

// fiReopenReadOnly re-opens the fixture's folder over a newer-schema data
// file — the store's real read-only state (TestNewerSchemaReadOnly's seam)
// — and swaps the new store into the fixture.
func fiReopenReadOnly(t *testing.T, f *fixture) {
	t.Helper()
	var v map[string]any
	if err := json.Unmarshal([]byte(readDataFile(t, f.dir)), &v); err != nil {
		t.Fatalf("parse the data file: %v", err)
	}
	v["schemaVersion"] = float64(99)
	b, err := json.Marshal(v)
	if err != nil {
		t.Fatalf("marshal the newer-schema file: %v", err)
	}
	writeDataFile(t, f.dir, string(b))
	f.s.Close() // v1.4.1: exclusive lock — release before re-opening the folder
	s2, err := New(f.dir, "1.0.0")
	if err != nil {
		t.Fatalf("re-open read-only: %v", err)
	}
	if !s2.ReadOnly() {
		t.Fatal("a newer-schema data file must open read-only")
	}
	f.s = s2
}

// fiInFolder reports whether an entry's categoryId is this folder.
func fiInFolder(catID *string, folderID string) bool { return sameParent(catID, &folderID) }

// fiNewBackups returns the index entries (name → kind) added since an
// earlier indexKinds snapshot.
func fiNewBackups(after, before map[string]string) map[string]string {
	out := map[string]string{}
	for name, kind := range after {
		if _, had := before[name]; !had {
			out[name] = kind
		}
	}
	return out
}

/* ------------------- rule 1: limits ------------------- */

func TestFolderImportLimitHundredFiles(t *testing.T) {
	f := newFixture(t)
	folder := fiFolder(t, f, "prompt")
	files := make([]FolderImportFile, 0, ImportFolderMaxFiles+1)
	for i := 0; i <= ImportFolderMaxFiles; i++ {
		files = append(files, fiFile(fmt.Sprintf("p%03d.md", i), "text\n"))
	}

	p := fiPreview(t, f, folder, files...)
	if len(p.Rows) != ImportFolderMaxFiles+1 {
		t.Fatalf("rows = %d, want one per picked file (%d)", len(p.Rows), ImportFolderMaxFiles+1)
	}
	if p.New != ImportFolderMaxFiles || p.CantImport != 1 || p.Duplicates != 0 {
		t.Errorf("counts = new %d / duplicates %d / can't import %d, want %d / 0 / 1",
			p.New, p.Duplicates, p.CantImport, ImportFolderMaxFiles)
	}
	// The 101st file is past the cap; the first 100 are new.
	fiWantRow(t, p.Rows[ImportFolderMaxFiles], FolderImportCantImport, FolderImportReasonTooManyFiles, "", nil, "")
	for i := 0; i < ImportFolderMaxFiles; i++ {
		if p.Rows[i].Status != FolderImportNew || p.Rows[i].Index != i {
			t.Fatalf("row %d = status %q index %d, want new at its own index", i, p.Rows[i].Status, p.Rows[i].Index)
		}
	}

	sum := fiApply(t, f, folder, FolderImportResolution{}, files...)
	fiWantSummary(t, "101 files", sum, ImportFolderMaxFiles, 0, 0, 1)
	if got := len(fiDocs(t, f, folder)); got != ImportFolderMaxFiles {
		t.Errorf("documents in the folder = %d, want %d", got, ImportFolderMaxFiles)
	}
}

func TestFolderImportLimitTenMegabytesTotal(t *testing.T) {
	f := newFixture(t)
	folder := fiFolder(t, f, "prompt")
	// Half the cap plus one byte each: the first fits, the second is the file
	// that pushes the batch past the cap, and the file after it still imports.
	over := strings.Repeat("a", ImportFolderMaxBytes/2+1)
	files := []FolderImportFile{fiFile("big-1.md", over), fiFile("big-2.md", over), fiFile("small.md", "small\n")}

	p := fiPreview(t, f, folder, files...)
	fiWantRow(t, fiRow(t, p, "big-1.md"), FolderImportNew, "", FolderImportKindDocument, nil, "")
	fiWantRow(t, fiRow(t, p, "big-2.md"), FolderImportCantImport, FolderImportReasonOverSizeLimit, "", nil, "")
	fiWantRow(t, fiRow(t, p, "small.md"), FolderImportNew, "", FolderImportKindDocument, nil, "")

	sum := fiApply(t, f, folder, FolderImportResolution{}, files...)
	fiWantSummary(t, "over the cap", sum, 2, 0, 0, 1)
	fiWantNames(t, "documents in the folder", fiDocNames(t, f, folder), []string{"big-1", "small"})

	// "10 MB in total" is the cap itself: a batch of exactly ImportFolderMaxBytes
	// is not past it and imports whole.
	f2 := newFixture(t)
	folder2 := fiFolder(t, f2, "notes")
	half := ImportFolderMaxBytes / 2
	exact := []FolderImportFile{fiFile("half-a.md", strings.Repeat("a", half)), fiFile("half-b.txt", strings.Repeat("b", half))}
	sum = fiApply(t, f2, folder2, FolderImportResolution{}, exact...)
	fiWantSummary(t, "exactly 10 MB", sum, 2, 0, 0, 0)
}

/* ------------- rules 2–3: text as read, can't import ------------- */

func TestFolderImportStoresTextAsReadOnlyBOMRemoved(t *testing.T) {
	f := newFixture(t)
	folder := fiFolder(t, f, "notes")
	// CRLF line ends, blank lines, trailing spaces and a trailing newline.
	want := "# Title\r\n\r\nLine with trailing spaces.  \r\n\r\n- one\r\n- two\r\n"
	files := []FolderImportFile{fiFile("crlf.md", "\ufeff"+want), fiFile("plain.txt", want)}

	fiWantSummary(t, "BOM + CRLF", fiApply(t, f, folder, FolderImportResolution{}, files...), 2, 0, 0, 0)
	for _, name := range []string{"crlf", "plain"} {
		doc, err := f.s.GroupDocument(fiGroupNamed(t, f, name).ID)
		if err != nil {
			t.Fatalf("document %q: %v", name, err)
		}
		if doc != want {
			t.Errorf("document %q: stored text differs from the file text (lengths %d vs %d)", name, len(doc), len(want))
		}
	}
}

func TestFolderImportCantImportReasons(t *testing.T) {
	cases := []struct{ label, name, content, reason string }{
		{"empty file", "empty.md", "", FolderImportReasonEmpty},
		{"BOM only", "bom-only.md", "\ufeff", FolderImportReasonEmpty},
		{"NUL byte", "nul.md", "text\x00more", FolderImportReasonNotText},
		{"U+FFFD", "replacement.md", "text \uFFFD more", FolderImportReasonNotText},
		{"other extension", "notes.pdf", "some text", FolderImportReasonUnsupported},
		{"no extension", "README", "some text", FolderImportReasonUnsupported},
	}
	f := newFixture(t)
	folder := fiFolder(t, f, "prompt")
	files := make([]FolderImportFile, 0, len(cases))
	for _, c := range cases {
		files = append(files, fiFile(c.name, c.content))
	}

	p := fiPreview(t, f, folder, files...)
	for i, c := range cases {
		t.Run(c.label, func(t *testing.T) {
			row := fiRow(t, p, c.name)
			fiWantRow(t, row, FolderImportCantImport, c.reason, "", nil, "")
			if row.Index != i {
				t.Errorf("index = %d, want %d", row.Index, i)
			}
		})
	}
	if p.CantImport != len(cases) || p.New != 0 || p.Duplicates != 0 {
		t.Errorf("counts = new %d / duplicates %d / can't import %d, want 0 / 0 / %d", p.New, p.Duplicates, p.CantImport, len(cases))
	}

	fiWantSummary(t, "all can't import", fiApply(t, f, folder, FolderImportResolution{}, files...), 0, 0, 0, len(cases))
	fiWantNoEntry(t, f, "all can't import")
}

func TestFolderImportCantImportNeverBlocksTheOthers(t *testing.T) {
	f := newFixture(t)
	folder := fiFolder(t, f, "prompt")
	files := []FolderImportFile{fiFile("binary.md", "a\x00b"), fiFile("good.md", "# Good\n")}

	fiWantSummary(t, "one can't import + one good", fiApply(t, f, folder, FolderImportResolution{}, files...), 1, 0, 0, 1)
	fiWantNames(t, "documents in the folder", fiDocNames(t, f, folder), []string{"good"})
}

/* ---------- rules 4–5: Clavis headers and other front matter ---------- */

func TestFolderImportClavisItemHeaderBecomesItemInTheFolder(t *testing.T) {
	f := newFixture(t)
	folder := fiFolder(t, f, "prompt")
	categories := len(f.s.State().Data.Categories)
	// The header names another folder: it is ignored here.
	md := "---\ntype: item\nname: GitHub token\nkey: GITHUB_TOKEN\ncategory: NoSuchFolder\ntags: [github, ci]\nsecret: false\n---\nthe-value"

	row := fiRow(t, fiPreview(t, f, folder, fiFile("token-file.md", md)), "token-file.md")
	fiWantRow(t, row, FolderImportNew, "", FolderImportKindItem, nil, "")
	if row.EntryName != "GitHub token" {
		t.Errorf("entryName = %q, want the header's name", row.EntryName)
	}

	fiApply(t, f, folder, FolderImportResolution{}, fiFile("token-file.md", md))
	it := findItemByName(f.s, "GitHub token")
	if it == nil {
		t.Fatal("the item was not imported")
	}
	if it.Key != "GITHUB_TOKEN" || it.Value != "the-value" {
		t.Errorf("item key/value = %q / (length %d), want the header's key and the body as the value", it.Key, len(it.Value))
	}
	if !reflect.DeepEqual(it.Tags, []string{"github", "ci"}) {
		t.Errorf("item tags = %v, want the header's", it.Tags)
	}
	if it.IsSecret {
		t.Error("item isSecret = true, want the header's false")
	}
	if !fiInFolder(it.CategoryID, folder) {
		t.Error("the item is not in the chosen folder")
	}
	if len(f.s.State().Data.Groups) != 0 {
		t.Errorf("%d groups were created, want none (the file is the item)", len(f.s.State().Data.Groups))
	}
	fiWantNoCategory(t, f, "NoSuchFolder")
	if got := len(f.s.State().Data.Categories); got != categories {
		t.Errorf("categories %d → %d; the header's category must not be created", categories, got)
	}
}

func TestFolderImportClavisGroupHeaderBecomesGroupAndMembersInTheFolder(t *testing.T) {
	f := newFixture(t)
	folder := fiFolder(t, f, "prompt")
	md := "---\ntype: group\nname: Team credentials\ncategory: NoSuchFolder\ntags: [team]\n---\nGITHUB_TOKEN=ghp_one\nDATABASE_URL=postgres://db\n"

	row := fiRow(t, fiPreview(t, f, folder, fiFile("team.md", md)), "team.md")
	fiWantRow(t, row, FolderImportNew, "", FolderImportKindGroup, nil, "")

	fiApply(t, f, folder, FolderImportResolution{}, fiFile("team.md", md))
	g := fiGroupNamed(t, f, "Team credentials")
	if !fiInFolder(g.CategoryID, folder) {
		t.Error("the group is not in the chosen folder")
	}
	if !reflect.DeepEqual(g.Tags, []string{"team"}) {
		t.Errorf("group tags = %v, want the header's", g.Tags)
	}
	want := map[string]string{"GITHUB_TOKEN": "ghp_one", "DATABASE_URL": "postgres://db"}
	if len(g.ItemIDs) != len(want) {
		t.Fatalf("group members = %d, want %d", len(g.ItemIDs), len(want))
	}
	byID := map[string]Item{}
	for _, it := range f.s.State().Data.Items {
		byID[it.ID] = it
	}
	for _, id := range g.ItemIDs {
		it, ok := byID[id]
		if !ok {
			t.Fatalf("member %q is not an item", id)
		}
		value, known := want[it.Key]
		if !known || it.Name != it.Key || it.Value != value {
			t.Errorf("member %q: name %q / value known %v / value matches %v, want name = key and the body's value", it.Key, it.Name, known, it.Value == value)
		}
		if !fiInFolder(it.CategoryID, folder) {
			t.Errorf("member %q is not in the chosen folder", it.Key)
		}
	}
	fiWantNoCategory(t, f, "NoSuchFolder")
}

func TestFolderImportClavisDocumentHeaderBecomesDocumentInTheFolder(t *testing.T) {
	f := newFixture(t)
	folder := fiFolder(t, f, "notes")
	body := "# Runbook\n\nStep one.\n"
	md := "---\ntype: group\nname: Runbook\nmode: document\ncategory: NoSuchFolder\ntags: []\n---\n" + body

	fiApply(t, f, folder, FolderImportResolution{}, fiFile("runbook.md", md))
	g := fiGroupNamed(t, f, "Runbook")
	if !g.IsDocumentGroup() {
		t.Fatalf("mode = %q, want a document", g.Mode)
	}
	if !fiInFolder(g.CategoryID, folder) {
		t.Error("the document is not in the chosen folder")
	}
	if g.Document != body {
		t.Errorf("document length = %d, want the body after the closing fence (%d)", len(g.Document), len(body))
	}
}

func TestFolderImportBrokenClavisHeaderIsCantImport(t *testing.T) {
	cases := []struct{ label, content string }{
		{"unknown type", "---\ntype: widget\nname: X\n---\nbody"},
		{"missing closing fence", "---\ntype: item\nname: X\nkey: K\nbody"},
	}
	for _, c := range cases {
		t.Run(c.label, func(t *testing.T) {
			f := newFixture(t)
			folder := fiFolder(t, f, "prompt")
			row := fiRow(t, fiPreview(t, f, folder, fiFile("broken.md", c.content)), "broken.md")
			fiWantRow(t, row, FolderImportCantImport, FolderImportReasonBrokenHeader, "", nil, "")

			sum := fiApply(t, f, folder, FolderImportResolution{}, fiFile("broken.md", c.content))
			fiWantSummary(t, "broken header alone", sum, 0, 0, 0, 1)
			fiWantNoEntry(t, f, "broken header alone")
		})
	}

	// A broken header never blocks the others.
	f := newFixture(t)
	folder := fiFolder(t, f, "prompt")
	files := []FolderImportFile{fiFile("broken.md", "---\ntype: widget\nname: X\n---\nbody"), fiFile("good.md", "# Good\n")}
	fiWantSummary(t, "broken + good", fiApply(t, f, folder, FolderImportResolution{}, files...), 1, 0, 0, 1)
	fiWantNames(t, "documents in the folder", fiDocNames(t, f, folder), []string{"good"})
}

func TestFolderImportOtherFrontMatterStaysInTheDocument(t *testing.T) {
	f := newFixture(t)
	folder := fiFolder(t, f, "notes")
	// Obsidian-style front matter: no Clavis type, so it is part of the document.
	text := "---\ntitle: Weekly note\ntags: [journal, work]\naliases: [Monday]\n---\n\n# Monday\n\nFirst line.\n"

	row := fiRow(t, fiPreview(t, f, folder, fiFile("weekly-note.md", text)), "weekly-note.md")
	fiWantRow(t, row, FolderImportNew, "", FolderImportKindDocument, nil, "")

	fiApply(t, f, folder, FolderImportResolution{}, fiFile("weekly-note.md", text))
	doc, err := f.s.GroupDocument(fiGroupNamed(t, f, "weekly-note").ID)
	if err != nil {
		t.Fatalf("document: %v", err)
	}
	if doc != text {
		t.Errorf("document length = %d, want the whole file including the front matter (%d)", len(doc), len(text))
	}
}

/* ------------------- rule 6: .txt is a document ------------------- */

func TestFolderImportTxtIsAlwaysADocument(t *testing.T) {
	f := newFixture(t)
	folder := fiFolder(t, f, "prompt")
	text := "ALPHA=1\nBETA=two words\n"

	row := fiRow(t, fiPreview(t, f, folder, fiFile("env.txt", text)), "env.txt")
	fiWantRow(t, row, FolderImportNew, "", FolderImportKindDocument, nil, "")

	fiApply(t, f, folder, FolderImportResolution{}, fiFile("env.txt", text))
	g := fiGroupNamed(t, f, "env")
	if !g.IsDocumentGroup() {
		t.Fatalf("mode = %q, want a document (a .txt never becomes a KEY=value group here)", g.Mode)
	}
	doc, err := f.s.GroupDocument(g.ID)
	if err != nil {
		t.Fatalf("document: %v", err)
	}
	if doc != text {
		t.Errorf("document length = %d, want the file text verbatim (%d)", len(doc), len(text))
	}
	if len(f.s.State().Data.Items) != 0 {
		t.Errorf("%d items were created, want none", len(f.s.State().Data.Items))
	}
}

/* ------------------- copies back identical (§8) ------------------- */

func TestFolderImportCopiesBackIdentical(t *testing.T) {
	f := newFixture(t)
	folder := fiFolder(t, f, "notes")
	crlf := "# Prompt\r\n\r\nBody line.\r\n"
	// Persian and English mixed, with a leading BOM and CRLF line ends.
	mixed := "\ufeff# درخواست\r\n\r\nThis is **bold** English text.\r\n\r\n- یک\r\n- two\r\n"
	// No BOM here: the row's size is the file's size in BYTES, not characters.
	fa := "# یادداشت\nمتن فارسی\n"
	files := []FolderImportFile{fiFile("crlf.md", crlf), fiFile("mixed.md", mixed), fiFile("fa.md", fa)}

	p := fiPreview(t, f, folder, files...)
	for _, file := range files {
		if row := fiRow(t, p, file.Name); row.Size != len(file.Content) {
			t.Errorf("row %q: size = %d, want %d bytes", file.Name, row.Size, len(file.Content))
		}
	}

	fiApply(t, f, folder, FolderImportResolution{}, files...)
	for name, want := range map[string]string{"crlf": crlf, "mixed": strings.TrimPrefix(mixed, "\ufeff"), "fa": fa} {
		id := fiGroupNamed(t, f, name).ID
		doc, err := f.s.GroupDocument(id)
		if err != nil {
			t.Fatalf("document %q: %v", name, err)
		}
		target, err := f.s.ExportEntryText(KindGroup, id)
		if err != nil {
			t.Fatalf("export %q: %v", name, err)
		}
		if doc != want || target.Body != want {
			t.Errorf("%q: the copied-back text differs from the file text (document %d / export %d / file %d bytes)",
				name, len(doc), len(target.Body), len(want))
		}
	}
}

// The limits are the spec's numbers (§4 rule 1), not whatever the constants
// drift to: 100 files, 10 MB in total.
func TestFolderImportLimitsAreTheSpecsNumbers(t *testing.T) {
	if ImportFolderMaxFiles != 100 {
		t.Errorf("ImportFolderMaxFiles = %d, want 100", ImportFolderMaxFiles)
	}
	if ImportFolderMaxBytes != 10<<20 {
		t.Errorf("ImportFolderMaxBytes = %d, want %d (10 MB)", ImportFolderMaxBytes, 10<<20)
	}
}

// A .txt document is named after its file, trimmed like a typed name — a
// file " Notes.txt" is "Notes" (S1 review finding).
func TestFolderImportTxtNameIsTrimmed(t *testing.T) {
	f := newFixture(t)
	folder := fiFolder(t, f, "prompt")
	fiApply(t, f, folder, FolderImportResolution{}, fiFile(" Notes.txt", "KEY=value\n"))
	fiWantNames(t, "documents in the folder", fiDocNames(t, f, folder), []string{"Notes"})
}
