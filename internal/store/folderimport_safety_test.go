/**
 * CLAVIS — folder-import engine tests, part 3 of 3: the Safety paragraph of
 * docs/specs/markdown-import-and-preview.md §4 — one pre-import backup and
 * one save per batch, neither when nothing changes, the read-only and
 * unknown-folder refusals, a failed save leaving the vault untouched, the
 * summary counters, and the preview on a read-only vault.
 *
 * The shared helpers are in folderimport_rules_test.go. Failure messages
 * carry labels, counts and names only — never file text.
 */
package store

import (
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

/* ------------------- safety ------------------- */

func TestFolderImportApplyOneBackupOneSavePerBatch(t *testing.T) {
	f := newFixture(t)
	folder := fiFolder(t, f, "prompt")
	batch := func(prefix string) []FolderImportFile {
		files := make([]FolderImportFile, 0, 10)
		for i := 0; i < 10; i++ {
			files = append(files, fiFile(fmt.Sprintf("%s-%d.md", prefix, i), "text\n"))
		}
		return files
	}

	// Creating the folder was today's first change, so today's daily backup
	// already exists: the batch must add exactly one more, a pre-import one.
	backups, version := len(f.s.ListBackups()), f.s.Version()
	kinds := indexKinds(t, f)
	fiWantSummary(t, "ten files", fiApply(t, f, folder, FolderImportResolution{}, batch("one")...), 10, 0, 0, 0)
	if got := len(f.s.ListBackups()); got != backups+1 {
		t.Errorf("backups %d → %d after ten files, want exactly one pre-import backup", backups, got)
	}
	if got := f.s.Version(); got != version+1 {
		t.Errorf("save counter %d → %d after ten files, want exactly one save", version, got)
	}
	added := fiNewBackups(indexKinds(t, f), kinds)
	if len(added) != 1 {
		t.Errorf("the batch added %d backups, want exactly one", len(added))
	}
	for name, kind := range added {
		if kind != string(kindPreImport) {
			t.Errorf("backup %q is of kind %q, want a pre-import backup", name, kind)
		}
	}

	// A second batch on the same day still takes its own backup (a daily-kind
	// save would not: today's backup already exists) — and again one save.
	backups, version = len(f.s.ListBackups()), f.s.Version()
	fiApply(t, f, folder, FolderImportResolution{}, batch("two")...)
	if got := len(f.s.ListBackups()); got != backups+1 {
		t.Errorf("backups %d → %d after the second batch, want one more", backups, got)
	}
	if got := f.s.Version(); got != version+1 {
		t.Errorf("save counter %d → %d after the second batch, want one more", version, got)
	}
	if got := len(fiDocs(t, f, folder)); got != 20 {
		t.Errorf("documents in the folder = %d, want 20", got)
	}
}

func TestFolderImportApplyAllSkippedTakesNoBackupAndNoSave(t *testing.T) {
	f := newFixture(t)
	folder := fiFolder(t, f, "prompt")
	fiDoc(t, f, "Prompt", "same\n", folder)
	before := fiGrabNow(t, f)

	sum := fiApply(t, f, folder, FolderImportResolution{}, fiFile("Prompt.md", "same\n"), fiFile("empty.md", ""))
	fiWantSummary(t, "one skipped + one can't import", sum, 0, 0, 1, 1)
	before.fiWantUnchanged(t, f, "one skipped + one can't import")

	// An empty batch changes nothing either.
	fiWantSummary(t, "empty batch", fiApply(t, f, folder, FolderImportResolution{}), 0, 0, 0, 0)
	before.fiWantUnchanged(t, f, "empty batch")
}

func TestFolderImportApplyReadOnlyVaultRefused(t *testing.T) {
	f := newFixture(t)
	folder := fiFolder(t, f, "prompt")
	fiDoc(t, f, "Prompt", "same\n", folder)
	fiReopenReadOnly(t, f)
	before := fiGrabNow(t, f)

	if _, err := f.s.ImportFolderApply(folder, []FolderImportFile{fiFile("new.md", "text\n")}, FolderImportResolution{}); err == nil {
		t.Fatal("a read-only vault must refuse the import")
	}
	before.fiWantUnchanged(t, f, "read-only vault")
}

func TestFolderImportUnknownFolderIsAnError(t *testing.T) {
	f := newFixture(t)
	files := []FolderImportFile{fiFile("new.md", "text\n")}
	for _, label := range []string{"preview", "apply"} {
		t.Run(label, func(t *testing.T) {
			before := fiGrabNow(t, f)
			var err error
			if label == "preview" {
				_, err = f.s.ImportFolderPreview("no-such-folder", files)
			} else {
				_, err = f.s.ImportFolderApply("no-such-folder", files, FolderImportResolution{})
			}
			if err == nil {
				t.Fatal("an unknown folder must be an error")
			}
			before.fiWantUnchanged(t, f, "unknown folder")
		})
	}
	fiWantNoEntry(t, f, "unknown folder")
}

// fiBreakTheSave makes the store's next save fail on EVERY platform: the
// data file's place is taken by an empty DIRECTORY of the same name, so the
// atomic write's last step — renaming the temp file over the data file — is
// refused (a file cannot replace a directory) on Windows, the CI runner,
// and on Linux alike. Folder permissions would not do: Windows' Chmod only
// sets the read-only attribute, which does not stop a file being created in
// the folder (the first version of this test was red on the Windows runner
// for exactly that reason). It returns the data file's original bytes.
func fiBreakTheSave(t *testing.T, f *fixture) []byte {
	t.Helper()
	dataFile := filepath.Join(f.dir, "clavis-data.json")
	original, err := os.ReadFile(dataFile)
	if err != nil {
		t.Fatalf("read the data file before breaking the save: %v", err)
	}
	if err := os.Remove(dataFile); err != nil {
		t.Fatalf("remove the data file: %v", err)
	}
	if err := os.Mkdir(dataFile, 0o700); err != nil {
		t.Fatalf("put a directory in the data file's place: %v", err)
	}
	return original
}

// fiRestoreTheSave undoes fiBreakTheSave: the directory goes, the original
// data file returns byte for byte.
func fiRestoreTheSave(t *testing.T, f *fixture, original []byte) {
	t.Helper()
	dataFile := filepath.Join(f.dir, "clavis-data.json")
	if err := os.Remove(dataFile); err != nil {
		t.Fatalf("remove the stand-in directory: %v", err)
	}
	writeDataFile(t, f.dir, string(original))
}

// fiSaveIsBroken reports whether the data file's place is still held by the
// stand-in directory — i.e. no save landed anywhere.
func fiSaveIsBroken(t *testing.T, f *fixture) bool {
	t.Helper()
	info, err := os.Stat(filepath.Join(f.dir, "clavis-data.json"))
	if err != nil {
		t.Fatalf("stat the data file's place: %v", err)
	}
	return info.IsDir()
}

// The Safety paragraph's "all or nothing": when the final save fails, the
// vault is exactly what it was — no appended entry, no replaced document, no
// save counted — and the same batch later lands exactly once.
func TestFolderImportApplyFailedSaveLeavesVaultUnchanged(t *testing.T) {
	f := newFixture(t)
	folder := fiFolder(t, f, "prompt")
	fiDoc(t, f, "Name", "old text\n", folder)
	f.advance(time.Minute)
	before := fiGrabNow(t, f)
	oldDoc, err := f.s.GroupDocument(fiGroupNamed(t, f, "Name").ID)
	if err != nil {
		t.Fatalf("read the document before the import: %v", err)
	}

	// One batch with both kinds of change — a replace (the one path that
	// overwrites stored text) and a new entry.
	files := []FolderImportFile{fiFile("Name.md", "new text\n"), fiFile("one.md", "text\n")}
	res := FolderImportResolution{PerFile: []FolderImportChoice{{Index: 0, Choice: FolderImportReplace}}}
	original := fiBreakTheSave(t, f)
	_, err = f.s.ImportFolderApply(folder, files, res)
	if err == nil {
		t.Fatal("a failed save must be an error")
	}
	if strings.Contains(err.Error(), "new text") {
		t.Error("the save error carries file text; it must not")
	}
	// The disk file is the stand-in directory here, so the snapshot is taken
	// from memory and the counters, not through fiGrabNow.
	vaultJSON, err := json.Marshal(f.s.State().Data)
	if err != nil {
		t.Fatalf("marshal the vault: %v", err)
	}
	if string(vaultJSON) != before.vault {
		t.Error("a failed save changed the vault in memory; it must leave it untouched")
	}
	if got := f.s.Version(); got != before.version {
		t.Errorf("a failed save moved the save counter %d → %d; the write it counts never happened", before.version, got)
	}
	// The injection removes the data file, so the best-effort pre-import
	// backup has nothing to copy and writes none — the backup itself is
	// pinned by TestFolderImportApplyOneBackupOneSavePerBatch; here the
	// count must simply not grow.
	if got := len(f.s.ListBackups()); got != before.backups {
		t.Errorf("backups %d → %d after the failed save", before.backups, got)
	}
	if doc, _ := f.s.GroupDocument(fiGroupNamed(t, f, "Name").ID); doc != oldDoc {
		t.Error("the replaced document kept the new text after the failed save; its old text must be back")
	}
	for _, g := range f.s.State().Data.Groups { // nothing appended
		if g.DeletedAt == nil && g.Name == "one" {
			t.Error("the new entry survived the failed save; nothing may stay appended")
		}
	}
	if !fiSaveIsBroken(t, f) {
		t.Error("the save landed despite the stand-in directory")
	}

	// Nothing half-applied: with the data file back, the same batch lands
	// exactly once.
	fiRestoreTheSave(t, f, original)
	fiWantSummary(t, "the batch after the failed save", fiApply(t, f, folder, res, files...), 1, 1, 0, 0)
	if doc, _ := f.s.GroupDocument(fiGroupNamed(t, f, "Name").ID); doc != "new text\n" {
		t.Error("the replace did not land after the save was restored")
	}
	fiWantNames(t, "documents in the folder", fiDocNames(t, f, folder), []string{"Name", "one"})
}

func TestFolderImportSummaryCountsTheBatch(t *testing.T) {
	f := newFixture(t)
	folder := fiFolder(t, f, "prompt")
	fiDoc(t, f, "a", "same\n", folder)
	fiDoc(t, f, "c", "old\n", folder)
	fiDoc(t, f, "e", "old\n", folder)
	// a: identical, skipped by default · b: new · c: differs, keep both by
	// default · d: empty · e: differs, replaced by a per-file choice.
	files := []FolderImportFile{fiFile("a.md", "same\n"), fiFile("b.md", "new\n"), fiFile("c.md", "other\n"), fiFile("d.md", ""), fiFile("e.md", "replacement\n")}
	res := FolderImportResolution{PerFile: []FolderImportChoice{{Index: 4, Choice: FolderImportReplace}}}

	fiWantSummary(t, "mixed batch", fiApply(t, f, folder, res, files...), 2, 1, 1, 1)
	fiWantNames(t, "documents in the folder", fiDocNames(t, f, folder), []string{"a", "b", "c", "c (2)", "e"})
}

func TestFolderImportPreviewWorksOnReadOnlyVault(t *testing.T) {
	f := newFixture(t)
	folder := fiFolder(t, f, "prompt")
	fiDoc(t, f, "Prompt", "old\n", folder)
	fiReopenReadOnly(t, f)
	before := fiGrabNow(t, f)

	p, err := f.s.ImportFolderPreview(folder, []FolderImportFile{fiFile("new.md", "text\n"), fiFile("Prompt.md", "new\n"), fiFile("empty.md", "")})
	if err != nil {
		t.Fatalf("the preview must work on a read-only vault: %v", err)
	}
	fiWantRow(t, fiRow(t, p, "new.md"), FolderImportNew, "", FolderImportKindDocument, nil, "")
	fiWantRow(t, fiRow(t, p, "Prompt.md"), FolderImportDuplicate, FolderImportDupDifferent, FolderImportKindDocument,
		[]string{FolderImportSkip, FolderImportReplace, FolderImportKeepBoth}, FolderImportKeepBoth)
	fiWantRow(t, fiRow(t, p, "empty.md"), FolderImportCantImport, FolderImportReasonEmpty, "", nil, "")
	if p.New != 1 || p.Duplicates != 1 || p.CantImport != 1 {
		t.Errorf("counts = new %d / duplicates %d / can't import %d, want 1 / 1 / 1", p.New, p.Duplicates, p.CantImport)
	}
	before.fiWantUnchanged(t, f, "preview on a read-only vault")
}
