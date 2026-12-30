/**
 * CLAVIS — the folder-import verbs (docs/specs/markdown-import-and-preview.md
 * §4, session S1). The engine is the store's (internal/store/folderimport.go:
 * the parsing, the limits, the duplicate rules, the one-backup-one-save
 * apply); this file is only the dispatcher's thin seam — decode the
 * payload, call the store, shape the answer:
 *
 *   importFolderPreview  {folderId, files}               → {ok, preview}
 *   importFolderApply    {folderId, files, resolution?}  → done({summary})
 *
 * The files arrive already read by the shell's picker (name + text), so
 * neither this seam nor the engine touches the disk. Safety rules that bear
 * on this layer: file CONTENTS are never logged — this layer adds no
 * logging at all and builds no message out of a file's text; the answers
 * carry only what the store derived (the review rows, the counts).
 *
 * The app lock: the spec says it "applies as it does to existing import
 * verbs" — and since DECISIONS §214 (session S1b) that is the REFUSAL
 * side: both imports, these two verbs included, are answered by the gate
 * at the top of dispatch() (status 423, "Clavis is locked. Unlock it
 * first.") before this seam runs, exactly like importFilesApply.
 */
package service

import "clavis/internal/store"

// folderImportFilesOf converts the payload's "files" array to the store's
// shape — filesOf's twin for the folder import. A missing or non-array
// "files" yields nil (an empty batch, for the store to answer), and a
// non-object entry is skipped: exactly filesOf's coercions, so a malformed
// payload can never become a half-read file.
func folderImportFilesOf(p map[string]any) []store.FolderImportFile {
	arr, ok := p["files"].([]any)
	if !ok {
		return nil
	}
	out := make([]store.FolderImportFile, 0, len(arr))
	for _, x := range arr {
		if m, ok := x.(map[string]any); ok {
			out = append(out, store.FolderImportFile{Name: getStr(m, "name"), Content: getStr(m, "content")})
		}
	}
	return out
}

// folderImportResolutionOf decodes the review window's optional answer:
//
//	{applyToAll: bool, choice: string, perFile: [{index, choice}]}
//
// A missing or malformed "resolution" is NOT an error — it means "the
// default choice for every row", which is exactly the zero
// FolderImportResolution (a non-object resolution, a non-array perFile and
// a non-object entry all coerce to that). The numbers arrive as float64
// from the JSON decode (getFloat), hence the int cast on the row index.
// Which choices a row offers (replace only when the existing entry is a
// document) stays the store's rule; this seam only forwards the answer.
func folderImportResolutionOf(p map[string]any) store.FolderImportResolution {
	r := subMap(p, "resolution")
	res := store.FolderImportResolution{
		ApplyToAll: deref(getBool(r, "applyToAll")),
		Choice:     getStr(r, "choice"),
	}
	pf, ok := r["perFile"].([]any)
	if !ok {
		return res
	}
	for _, x := range pf {
		if m, ok := x.(map[string]any); ok {
			res.PerFile = append(res.PerFile, store.FolderImportChoice{
				Index:  int(getFloat(m, "index")),
				Choice: getStr(m, "choice"),
			})
		}
	}
	return res
}

// importFolderPreview — the review list before anything is written: one
// row per picked file (new / duplicate / can't import, with the duplicate
// choices on the row), built by the store against the folder as it is
// now. Read-only, so it works on a read-only vault, and the answer carries
// no state — like importFilesPreview, nothing changed, so the UI has
// nothing to re-render. An unknown folder is the store's error, passed on
// as-is.
func (s *Service) importFolderPreview(p map[string]any) map[string]any {
	preview, err := s.Store.ImportFolderPreview(getStr(p, "folderId"), folderImportFilesOf(p))
	if err != nil {
		return FailErr(err)
	}
	return map[string]any{"ok": true, "preview": preview}
}

// importFolderApply — the review window's "Import N files" button: the
// batch goes in per the resolution as ONE save after ONE pre-import
// backup, all or nothing (the store's choreography). Like every mutation,
// the answer rides done(), so the UI gets the fresh state beside the
// counts. The store's errors (unknown folder, read-only or key-lost
// vault) pass on unchanged — the batch changed nothing in those cases.
func (s *Service) importFolderApply(p map[string]any) map[string]any {
	summary, err := s.Store.ImportFolderApply(getStr(p, "folderId"), folderImportFilesOf(p), folderImportResolutionOf(p))
	if err != nil {
		return FailErr(err)
	}
	return s.done(map[string]any{"summary": summary})
}
