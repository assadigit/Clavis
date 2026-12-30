/**
 * CLAVIS — the folder-import verbs through the dispatcher
 * (docs/specs/markdown-import-and-preview.md §4, session S1): the review
 * list (importFolderPreview), the apply (importFolderApply), the
 * unknown-folder error, the resolution pass-through, the "file contents
 * never appear in an error" rule, and the app-lock parity with the
 * existing import verbs.
 *
 * Every answer is read through its JSON wire shape, so the keys and values
 * pinned here are the contract's JSON tags (internal/store/folderimport.go)
 * spelled as literals — what the frontend matches on.
 *
 * Failure messages carry labels, counts and names only — never file text.
 */
package service

import (
	"encoding/json"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"testing"

	"clavis/internal/store"
)

/* ------------------------- helpers ------------------------- */

// fiFolder creates a folder straight in the store and returns its id.
func fiFolder(t *testing.T, s *Service, name string) string {
	t.Helper()
	c, err := s.Store.CreateCategory(name, nil)
	if err != nil {
		t.Fatalf("create the folder %q: %v", name, err)
	}
	return c.ID
}

// fiDoc seeds a live document in the folder and returns its id.
func fiDoc(t *testing.T, s *Service, name, text, folderID string) string {
	t.Helper()
	g, err := s.Store.CreateGroupFromDoc(store.NewGroup{Name: name, CategoryID: &folderID}, text)
	if err != nil {
		t.Fatalf("seed the document %q: %v", name, err)
	}
	return g.ID
}

// fiPayload builds the folder verbs' payload: {folderId, files[, resolution]}.
func fiPayload(t *testing.T, folderID string, files []store.FolderImportFile, resolution map[string]any) string {
	t.Helper()
	p := map[string]any{"folderId": folderID, "files": files}
	if resolution != nil {
		p["resolution"] = resolution
	}
	b, err := json.Marshal(p)
	if err != nil {
		t.Fatalf("marshal the payload: %v", err)
	}
	return string(b)
}

// fiInt reads a count out of a decoded answer.
func fiInt(m map[string]any, key string) int {
	v, _ := m[key].(float64)
	return int(v)
}

// fiObject and fiList decode one object / list of a wire answer.
func fiObject(t *testing.T, label string, v any) map[string]any {
	t.Helper()
	m, ok := v.(map[string]any)
	if !ok {
		t.Fatalf("%s must be an object, got %T", label, v)
	}
	return m
}

func fiList(t *testing.T, label string, v any) []any {
	t.Helper()
	l, ok := v.([]any)
	if !ok {
		t.Fatalf("%s must be a list, got %T", label, v)
	}
	return l
}

// fiStrings reads a list of strings out of a wire answer.
func fiStrings(t *testing.T, label string, v any) []string {
	t.Helper()
	var out []string
	for _, x := range fiList(t, label, v) {
		out = append(out, str(x))
	}
	return out
}

// fiWantKeys checks a decoded object's key set exactly.
func fiWantKeys(t *testing.T, label string, got map[string]any, want ...string) {
	t.Helper()
	keys := make([]string, 0, len(got))
	for k := range got {
		keys = append(keys, k)
	}
	sort.Strings(keys)
	sort.Strings(want)
	if strings.Join(keys, " ") != strings.Join(want, " ") {
		t.Errorf("%s: keys = %v, want %v", label, keys, want)
	}
}

// fiDocNamesInState lists the document entries of the folder as the
// answer's embedded state carries them.
func fiDocNamesInState(t *testing.T, res map[string]any, folderID string) []string {
	t.Helper()
	state, ok := res["state"].(map[string]any)
	if !ok {
		t.Fatalf("the answer must embed the state, got %T", res["state"])
	}
	data := fiObject(t, "state.data", state["data"])
	var out []string
	for _, x := range fiList(t, "state.data.groups", data["groups"]) {
		g := fiObject(t, "state.data.groups[]", x)
		if g["categoryId"] == folderID && g["mode"] == "document" {
			out = append(out, str(g["name"]))
		}
	}
	return out
}

// fiWantNames compares two name lists as sets.
func fiWantNames(t *testing.T, label string, got, want []string) {
	t.Helper()
	sort.Strings(got)
	sort.Strings(want)
	if strings.Join(got, "\x00") != strings.Join(want, "\x00") {
		t.Errorf("%s = %v, want %v", label, got, want)
	}
}

// fiReopenReadOnly re-opens the service's vault over a newer-schema data
// file — the real read-only state — and swaps the new store in.
func fiReopenReadOnly(t *testing.T, s *Service) {
	t.Helper()
	dir := s.Store.DataDir()
	var v map[string]any
	if err := json.Unmarshal(dataFileOf(t, dir), &v); err != nil {
		t.Fatalf("parse the data file: %v", err)
	}
	v["schemaVersion"] = float64(99)
	b, err := json.Marshal(v)
	if err != nil {
		t.Fatalf("marshal the newer-schema file: %v", err)
	}
	if err := os.WriteFile(filepath.Join(dir, "clavis-data.json"), b, 0o644); err != nil {
		t.Fatalf("write the newer-schema file: %v", err)
	}
	s.Store.Close() // release the data-folder lock before re-opening it
	st, err := store.New(dir, "test")
	if err != nil {
		t.Fatalf("re-open read-only: %v", err)
	}
	if !st.ReadOnly() {
		t.Fatal("a newer-schema data file must open read-only")
	}
	s.Store = st
}

/* ------------------------- the two verbs ------------------------- */

func TestImportFolderPreviewAnswersRowsAndCounts(t *testing.T) {
	s := newTestService(t)
	folder := fiFolder(t, s, "prompt")
	fiDoc(t, s, "Prompt", "old text\n", folder)
	files := []store.FolderImportFile{
		{Name: "new.md", Content: "# New\n"},
		{Name: "Prompt.md", Content: "new text\n"},
		{Name: "empty.md", Content: ""},
	}

	res := dispatchJSON(t, s, "importFolderPreview", fiPayload(t, folder, files, nil))
	if res["ok"] != true {
		t.Fatalf("importFolderPreview failed: %v", res["error"])
	}
	preview := fiObject(t, "preview", wireShape(t, res)["preview"])
	fiWantKeys(t, "preview", preview, "rows", "new", "duplicates", "cantImport")
	if fiInt(preview, "new") != 1 || fiInt(preview, "duplicates") != 1 || fiInt(preview, "cantImport") != 1 {
		t.Errorf("counts = new %d / duplicates %d / can't import %d, want 1 / 1 / 1",
			fiInt(preview, "new"), fiInt(preview, "duplicates"), fiInt(preview, "cantImport"))
	}

	rows := fiList(t, "rows", preview["rows"])
	if len(rows) != 3 {
		t.Fatalf("rows = %d, want one per picked file (3)", len(rows))
	}
	newRow := fiObject(t, "row 0", rows[0])
	fiWantKeys(t, "row 0", newRow, "index", "name", "size", "status", "kind", "entryName", "choices", "default")
	if newRow["status"] != "new" || newRow["kind"] != "document" || newRow["entryName"] != "new" ||
		newRow["name"] != "new.md" || fiInt(newRow, "index") != 0 || fiInt(newRow, "size") != len("# New\n") {
		t.Errorf("row 0 = %v, want the new document %q", newRow, "new")
	}

	dupRow := fiObject(t, "row 1", rows[1])
	fiWantKeys(t, "row 1", dupRow,
		"index", "name", "size", "status", "reason", "kind", "entryName", "existingKind", "existingName", "choices", "default")
	if dupRow["status"] != "duplicate" || dupRow["reason"] != "differentText" || dupRow["kind"] != "document" ||
		dupRow["existingKind"] != "document" || dupRow["existingName"] != "Prompt" || dupRow["default"] != "keepBoth" {
		t.Errorf("row 1 = %v, want a duplicate of the document %q with different text", dupRow, "Prompt")
	}
	if got := fiStrings(t, "row 1 choices", dupRow["choices"]); strings.Join(got, " ") != "skip replace keepBoth" {
		t.Errorf("row 1 choices = %v, want skip / replace / keepBoth", got)
	}

	cantRow := fiObject(t, "row 2", rows[2])
	fiWantKeys(t, "row 2", cantRow, "index", "name", "size", "status", "reason", "kind", "entryName", "choices", "default")
	if cantRow["status"] != "cantImport" || cantRow["reason"] != "empty" || cantRow["kind"] != "" {
		t.Errorf("row 2 = %v, want can't import / empty", cantRow)
	}

	// The preview changes nothing.
	if got := len(s.Store.State().Data.Groups); got != 1 {
		t.Errorf("groups after the preview = %d, want the 1 seeded document", got)
	}
}

func TestImportFolderApplyAnswersSummaryAndState(t *testing.T) {
	s := newTestService(t)
	folder := fiFolder(t, s, "prompt")
	files := []store.FolderImportFile{{Name: "new.md", Content: "# New\n"}}

	res := dispatchJSON(t, s, "importFolderApply", fiPayload(t, folder, files, nil))
	if res["ok"] != true {
		t.Fatalf("importFolderApply failed: %v", res["error"])
	}
	wire := wireShape(t, res)
	fiWantKeys(t, "the apply answer", wire, "ok", "summary", "state")
	summary := fiObject(t, "summary", wire["summary"])
	fiWantKeys(t, "summary", summary, "added", "replaced", "skipped", "cantImport")
	if fiInt(summary, "added") != 1 || fiInt(summary, "replaced") != 0 || fiInt(summary, "skipped") != 0 || fiInt(summary, "cantImport") != 0 {
		t.Errorf("summary = %v, want added 1 / replaced 0 / skipped 0 / can't import 0", summary)
	}

	// The embedded state is the done() shape and already shows the import.
	fiWantNames(t, "documents in the folder (embedded state)", fiDocNamesInState(t, res, folder), []string{"new"})
	if got := s.Store.State().Data.Groups; len(got) != 1 || got[0].Document != "# New\n" {
		t.Errorf("the store holds %d groups, want the one imported document with its text", len(got))
	}
}

func TestImportFolderUnknownFolderIsAnError(t *testing.T) {
	s := newTestService(t)
	files := []store.FolderImportFile{{Name: "new.md", Content: "# New\n"}}
	for _, action := range []string{"importFolderPreview", "importFolderApply"} {
		res := dispatchJSON(t, s, action, fiPayload(t, "no-such-folder", files, nil))
		if res["ok"] != false {
			t.Errorf("%s for an unknown folder: ok = %v, want false", action, res["ok"])
		}
		if msg, _ := res["error"].(string); msg == "" {
			t.Errorf("%s for an unknown folder: the error message is empty", action)
		}
	}
	if got := len(s.Store.State().Data.Groups); got != 0 {
		t.Errorf("%d groups after an import into an unknown folder, want none", got)
	}
}

func TestImportFolderResolutionPassesThrough(t *testing.T) {
	t.Run("applyToAll keepBoth", func(t *testing.T) {
		s := newTestService(t)
		folder := fiFolder(t, s, "prompt")
		fiDoc(t, s, "Name", "same text\n", folder)
		// Identical text: the row's default is skip, so only a choice that
		// truly arrives at the store can create the second entry.
		files := []store.FolderImportFile{{Name: "Name.md", Content: "same text\n"}}
		res := dispatchJSON(t, s, "importFolderApply",
			fiPayload(t, folder, files, map[string]any{"applyToAll": true, "choice": "keepBoth"}))
		if res["ok"] != true {
			t.Fatalf("importFolderApply failed: %v", res["error"])
		}
		fiWantNames(t, "documents in the folder", fiDocNamesInState(t, res, folder), []string{"Name", "Name (2)"})
	})

	t.Run("perFile choice", func(t *testing.T) {
		s := newTestService(t)
		folder := fiFolder(t, s, "prompt")
		fiDoc(t, s, "a", "one\n", folder)
		fiDoc(t, s, "b", "two\n", folder)
		// Both rows are identical duplicates (default skip); keepBoth for row 0 only.
		files := []store.FolderImportFile{{Name: "a.md", Content: "one\n"}, {Name: "b.md", Content: "two\n"}}
		res := dispatchJSON(t, s, "importFolderApply",
			fiPayload(t, folder, files, map[string]any{"perFile": []map[string]any{{"index": 0, "choice": "keepBoth"}}}))
		if res["ok"] != true {
			t.Fatalf("importFolderApply failed: %v", res["error"])
		}
		fiWantNames(t, "documents in the folder", fiDocNamesInState(t, res, folder), []string{"a", "a (2)", "b"})
		summary := fiObject(t, "summary", wireShape(t, res)["summary"])
		if fiInt(summary, "added") != 1 || fiInt(summary, "skipped") != 1 {
			t.Errorf("summary = %v, want added 1 / skipped 1", summary)
		}
	})
}

func TestImportFolderErrorsNeverCarryFileContents(t *testing.T) {
	const needle = "NEEDLE-the-file-content-must-never-appear"
	files := []store.FolderImportFile{{Name: "secret.md", Content: needle}}
	s := newTestService(t)
	answers := map[string]map[string]any{
		"preview, unknown folder": s.Dispatch("importFolderPreview", fiPayload(t, "no-such-folder", files, nil)),
		"apply, unknown folder":   s.Dispatch("importFolderApply", fiPayload(t, "no-such-folder", files, nil)),
	}
	fiReopenReadOnly(t, s)
	liveFolder := s.Store.State().Data.Categories[0].ID
	answers["apply, read-only vault"] = s.Dispatch("importFolderApply", fiPayload(t, liveFolder, files, nil))

	for label, res := range answers {
		if res["ok"] != false {
			t.Errorf("%s: ok = %v, want an error answer", label, res["ok"])
			continue
		}
		if msg, _ := res["error"].(string); msg == "" {
			t.Errorf("%s: the error message is empty", label)
		}
		blob, err := json.Marshal(res)
		if err != nil {
			t.Fatalf("%s: marshal the answer: %v", label, err)
		}
		if strings.Contains(string(blob), needle) {
			t.Errorf("%s: the answer carries the file's content", label)
		}
	}
}

/* ------------------- the app lock ------------------- */

// TestImportFolderLockParityWithImportFiles: "The app lock applies as it
// does to existing import verbs" (the Markdown import spec) — and since
// DECISIONS §214 (session S1b) that means REFUSED: while the lock is
// engaged, each folder verb answers exactly like the import verb it
// replaces, both with the gate's 423 and its one message, before the store
// is touched. (Until S1b the pair sat together OUTSIDE the gate; the
// parity stays, and its side of the gate is the owner's decision.)
func TestImportFolderLockParityWithImportFiles(t *testing.T) {
	s := newLockedService(t, "folder-import-pin")
	folderID := fiFolder(t, s, "prompt")
	oldPayload, err := json.Marshal(map[string]any{
		"files":      []store.ImportedFile{{Name: "a.md", Content: "# A\n"}},
		"resolution": map[string]any{"choice": "keepBoth"},
	})
	if err != nil {
		t.Fatalf("marshal the importFiles payload: %v", err)
	}
	newPayload := fiPayload(t, folderID, []store.FolderImportFile{{Name: "a.md", Content: "# A\n"}}, nil)

	const gateMsg = "Clavis is locked. Unlock it first."
	pairs := []struct{ label, existing, folder string }{
		{"preview", "importFilesPreview", "importFolderPreview"},
		{"apply", "importFilesApply", "importFolderApply"},
	}
	for _, p := range pairs {
		existing := s.Dispatch(p.existing, string(oldPayload))
		folder := s.Dispatch(p.folder, newPayload)
		if existing["ok"] != false || folder["ok"] != false {
			t.Errorf("%s while locked: %s answers ok %v (%v), %s answers ok %v (%v); both must be refused",
				p.label, p.existing, existing["ok"], existing["error"], p.folder, folder["ok"], folder["error"])
			continue
		}
		if existing["status"] != folder["status"] || existing["status"] != 423 {
			t.Errorf("%s while locked: status %v vs %v; both must carry the gate's 423",
				p.label, existing["status"], folder["status"])
		}
		if existing["error"] != folder["error"] || existing["error"] != gateMsg {
			t.Errorf("%s while locked: message %v vs %v; both must carry the gate's message",
				p.label, existing["error"], folder["error"])
		}
	}
}
