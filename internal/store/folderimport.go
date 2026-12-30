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

// Duplicate reasons (why the row is a duplicate, i.e. which row of the
// spec's table it is). Replace is offered on the first two only.
const (
	FolderImportDupIdentical = "identical"     // two documents, same text
	FolderImportDupDifferent = "differentText" // two documents, different text
	// FolderImportDupNotDocument: replace is not possible for this pair —
	// the existing entry is not a document, or the incoming file is not one.
	FolderImportDupNotDocument = "existingNotDocument"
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
	TwinIsPicked bool     `json:"twinIsPicked,omitempty"` // the twin is an earlier picked file, not a live entry
	Choices      []string `json:"choices"`                // offered on a duplicate row; else empty
	Default      string   `json:"default"`                // the default choice on a duplicate row; else ""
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

// errFolderNotFound answers an unknown folder id (no names, no file text).
var errFolderNotFound = errors.New("folder not found")

// ImportFolderPreview builds the review list for the files against the
// folder as it is now. It changes nothing and works on a read-only vault.
// An unknown folder is an error.
func (s *Store) ImportFolderPreview(folderID string, files []FolderImportFile) (FolderImportPreview, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.findCategoryLocked(folderID) == nil {
		return FolderImportPreview{}, errFolderNotFound
	}
	classes := s.classifyFolderImportLocked(folderID, files)
	preview := FolderImportPreview{Rows: make([]FolderImportRow, len(classes))}
	for i, c := range classes {
		preview.Rows[i] = c.row
		switch c.row.Status {
		case FolderImportNew:
			preview.New++
		case FolderImportDuplicate:
			preview.Duplicates++
		case FolderImportCantImport:
			preview.CantImport++
		}
	}
	return preview, nil
}

// ImportFolderApply imports the files into the folder per the resolution:
// one pre-import backup, one save, all or nothing. A batch that changes
// nothing (every row skipped or can't-import) takes no backup and no save.
// An unknown folder, or a read-only / key-lost vault, is an error and
// changes nothing.
func (s *Store) ImportFolderApply(folderID string, files []FolderImportFile, res FolderImportResolution) (FolderImportSummary, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	// Both refusals come before any backup or write: a vault that cannot be
	// written answers first, then the folder.
	if err := s.assertWritable(); err != nil {
		return FolderImportSummary{}, err
	}
	if s.findCategoryLocked(folderID) == nil {
		return FolderImportSummary{}, errFolderNotFound
	}
	classes := s.classifyFolderImportLocked(folderID, files)

	// Pass 1 decides every row without touching anything, so a batch that
	// changes nothing (all skipped or can't-import) takes neither a backup
	// nor a save; it also counts the rows pass 2 never reaches. A duplicate
	// row's twin is either live already or an earlier picked file — which
	// pass 2 always creates (it was new) — so the verb is known here without
	// looking at the data. Pass 2 asks the same question again, file by
	// file, against the data as this batch changes it.
	var summary FolderImportSummary
	changes := false
	for i := range classes {
		switch classes[i].row.Status {
		case FolderImportCantImport:
			summary.CantImport++
		case FolderImportDuplicate:
			if folderImportVerb(classes[i].row, classes[i].row.ExistingKind, res) == FolderImportSkip {
				summary.Skipped++
				continue
			}
			changes = true
		default:
			changes = true
		}
	}
	if !changes {
		return summary, nil
	}
	// ONE pre-import backup for the whole batch (never saveLocked, which
	// writes as well), then everything in memory, then ONE save.
	if err := s.backupLocked(kindPreImport); err != nil {
		return FolderImportSummary{}, err
	}
	nItems, nGroups := len(s.data.Items), len(s.data.Groups)
	var replaced []folderImportReplaced
	now := NowISO(s.now())
	for i := range classes {
		c := &classes[i]
		if c.row.Status == FolderImportCantImport {
			continue
		}
		verb, group := s.folderImportVerbLocked(folderID, c, res)
		if verb == FolderImportSkip {
			continue // counted in pass 1
		}
		if verb == FolderImportReplace {
			// Unreachable through the review rows (replace is offered only
			// against a document) — but this is the one place stored text is
			// overwritten, so it checks for itself.
			if group != nil && group.IsDocumentGroup() && c.row.Kind == FolderImportKindDocument {
				replaced = append(replaced, folderImportReplaced{id: group.ID, document: group.Document, updatedAt: group.UpdatedAt})
				group.Document = c.imp.Document
				group.UpdatedAt = now
				summary.Replaced++
				continue
			}
			verb = FolderImportKeepBoth
		}
		name := c.row.EntryName
		if verb == FolderImportKeepBoth {
			name = s.freeFolderNameLocked(folderID, name)
		}
		s.createFolderImportLocked(folderID, name, c.imp, now)
		summary.Added++
	}
	if err := s.writeAtomicLocked(); err != nil {
		// All or nothing in memory too: drop what was appended, put back
		// every replaced document, and forget the write's version bump.
		s.data.Items = s.data.Items[:nItems]
		s.data.Groups = s.data.Groups[:nGroups]
		for _, r := range replaced {
			if g := s.findGroup(r.id); g != nil {
				g.Document, g.UpdatedAt = r.document, r.updatedAt
			}
		}
		s.version--
		return FolderImportSummary{}, err
	}
	return summary, nil
}
