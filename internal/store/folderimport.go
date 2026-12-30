/**
 * CLAVIS — batch import of .md/.txt files into a folder
 * (docs/specs/markdown-import-and-preview.md §4, session S1).
 *
 * One picked file becomes one entry in the chosen folder: a plain .md or
 * any .txt becomes a document entry (a group with mode "document", named
 * after the file without its extension); a .md with a valid Clavis header
 * becomes that item or group, filed in the chosen folder (the header's
 * category is ignored here). Text is stored exactly as read — only a UTF-8
 * BOM is removed; CRLF, blank lines and trailing newlines are kept.
 *
 * Safety: one pre-import backup, then ONE save for the whole batch — all
 * or nothing (a failed save leaves the in-memory vault untouched). A
 * read-only vault cannot import. File contents are never logged.
 */
package store

import "errors"

// Folder-import limits (§4 rule 1). The byte cap is the ONE number the
// shell's folder picker re-uses (app_exports.go).
const (
	ImportFolderMaxFiles = 100
	ImportFolderMaxBytes = 10 << 20 // 10 MB in total
)

// FolderImportFile is one picked file: the name as picked and the decoded
// text. The engine never reads the disk.
type FolderImportFile struct {
	Name    string `json:"name"`
	Content string `json:"content"`
}

// Row statuses of the review list.
const (
	FolderImportNew        = "new"
	FolderImportDuplicate  = "duplicate"
	FolderImportCantImport = "cantImport"
)

// Duplicate choices shown on a row.
const (
	FolderImportSkip     = "skip"
	FolderImportReplace  = "replace"
	FolderImportKeepBoth = "keepBoth"
)

// What a file becomes (row and existing-entry kinds).
const (
	FolderImportKindDocument = "document"
	FolderImportKindItem     = "item"
	FolderImportKindGroup    = "group"
)

// "Can't import" reasons (stable codes; the UI words them).
const (
	FolderImportReasonEmpty         = "empty"         // nothing after the BOM
	FolderImportReasonNotText       = "notText"       // contains NUL or U+FFFD
	FolderImportReasonTooManyFiles  = "tooManyFiles"  // past the 100-file cap
	FolderImportReasonOverSizeLimit = "overSizeLimit" // would push the batch past 10 MB
	FolderImportReasonUnsupported   = "unsupported"   // not a .md or .txt file
	FolderImportReasonBrokenHeader  = "brokenHeader"  // a Clavis header that does not parse
)

// Duplicate reasons (why the row is a duplicate).
const (
	FolderImportDupIdentical   = "identical"     // same name, identical document text
	FolderImportDupDifferent   = "differentText" // existing entry is a document, text differs
	FolderImportDupNotDocument = "existingNotDocument"
	FolderImportDupPicked      = "pickedFile" // an earlier picked file with the same name
)

// FolderImportRow is one line of the review list.
type FolderImportRow struct {
	Index        int      `json:"index"`
	Name         string   `json:"name"`                   // the file name as picked
	Size         int      `json:"size"`                   // bytes as received
	Status       string   `json:"status"`                 // new | duplicate | cantImport
	Reason       string   `json:"reason,omitempty"`       // cantImport / duplicate reason
	Kind         string   `json:"kind"`                   // document | item | group ("" when can't import)
	EntryName    string   `json:"entryName"`              // the name the new entry would get
	ExistingKind string   `json:"existingKind,omitempty"` // document | item | group
	ExistingName string   `json:"existingName,omitempty"`
	Choices      []string `json:"choices"` // offered on a duplicate row; else empty
	Default      string   `json:"default"` // the default choice on a duplicate row; else ""
}

// FolderImportPreview is the review list: one row per picked file, in
// picked order, plus the counts.
type FolderImportPreview struct {
	Rows       []FolderImportRow `json:"rows"`
	New        int               `json:"new"`
	Duplicates int               `json:"duplicates"`
	CantImport int               `json:"cantImport"`
}

// FolderImportChoice overrides the choice for one row (its index).
type FolderImportChoice struct {
	Index  int    `json:"index"`
	Choice string `json:"choice"`
}

// FolderImportResolution is the review window's answer: one choice for
// every duplicate (ApplyToAll), or per-row choices; a row without a choice
// takes its default.
type FolderImportResolution struct {
	ApplyToAll bool                 `json:"applyToAll"`
	Choice     string               `json:"choice"`
	PerFile    []FolderImportChoice `json:"perFile"`
}

// FolderImportSummary counts what the apply did.
type FolderImportSummary struct {
	Added      int `json:"added"`
	Replaced   int `json:"replaced"`
	Skipped    int `json:"skipped"`
	CantImport int `json:"cantImport"`
}

// ImportFolderPreview builds the review list for the files against the
// folder as it is now. It changes nothing and works on a read-only vault.
// An unknown folder is an error.
func (s *Store) ImportFolderPreview(folderID string, files []FolderImportFile) (FolderImportPreview, error) {
	return FolderImportPreview{}, errors.New("import folder preview: not built yet")
}

// ImportFolderApply imports the files into the folder per the resolution:
// one pre-import backup, one save, all or nothing. A batch that changes
// nothing (every row skipped or can't-import) takes no backup and no save.
// An unknown folder, or a read-only / key-lost vault, is an error and
// changes nothing.
func (s *Store) ImportFolderApply(folderID string, files []FolderImportFile, res FolderImportResolution) (FolderImportSummary, error) {
	return FolderImportSummary{}, errors.New("import folder apply: not built yet")
}
