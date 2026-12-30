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
	"fmt"
	"os"
	"testing"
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

func TestFolderImportApplyFailedSaveLeavesVaultUnchanged(t *testing.T) {
	if os.Geteuid() == 0 {
		t.Skip("root ignores folder permissions; this test needs a non-root user")
	}
	f := newFixture(t)
	folder := fiFolder(t, f, "prompt")
	before := fiGrabNow(t, f)
	files := []FolderImportFile{fiFile("one.md", "text\n"), fiFile("two.md", "text\n")}

	// The data folder becomes unwritable: the backup still lands (it lives in
	// backups/), the final save cannot.
	if err := os.Chmod(f.dir, 0o500); err != nil {
		t.Fatalf("make the data folder unwritable: %v", err)
	}
	defer func() { _ = os.Chmod(f.dir, 0o700) }()
	if _, err := f.s.ImportFolderApply(folder, files, FolderImportResolution{}); err == nil {
		t.Fatal("a failed save must be an error")
	}
	if inMemory := fiGrabNow(t, f); inMemory.vault != before.vault || inMemory.disk != before.disk {
		t.Error("a failed save changed the vault (in memory or on disk); it must leave it untouched")
	}

	// Nothing half-applied: once the folder is writable again, the same batch lands exactly once.
	if err := os.Chmod(f.dir, 0o700); err != nil {
		t.Fatalf("make the data folder writable again: %v", err)
	}
	fiWantSummary(t, "the batch after the failed save", fiApply(t, f, folder, FolderImportResolution{}, files...), 2, 0, 0, 0)
	fiWantNames(t, "documents in the folder", fiDocNames(t, f, folder), []string{"one", "two"})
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
