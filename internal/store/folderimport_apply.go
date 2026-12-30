/**
 * CLAVIS — the folder-import engine behind ImportFolderPreview and
 * ImportFolderApply (internal/store/folderimport.go holds the contract).
 *
 * classifyFolderImportLocked is the ONE walk of the spec's rules
 * (docs/specs/markdown-import-and-preview.md §4) that both verbs share, so
 * the apply can never disagree with the review list the owner answered.
 * The rest is the apply's: the twin lookup, the choice rule, the keep-both
 * naming, the creation of entries, and the undo record a failed save rolls
 * back with. File contents never reach an error or a log.
 */
package store

import (
	"path/filepath"
	"strings"

	"clavis/internal/exchange"
)

// folderImportClass is one picked file after classification: its review row
// plus what it becomes. For an importable file imp is the parsed result — a
// Clavis item or items-group as ParseMarkdown returned it, or a document
// (any .md, any .txt) as a group in document mode whose text is
// imp.Document. imp is zero on a can't-import row.
type folderImportClass struct {
	row FolderImportRow
	imp exchange.Imported
}

// classifyFolderImportLocked runs §4's rule walk over every picked file, in
// picked order, and answers one class per file. It reads the vault as it is
// now and changes nothing. Caller holds the lock.
func (s *Store) classifyFolderImportLocked(folderID string, files []FolderImportFile) []folderImportClass {
	out := make([]folderImportClass, len(files))
	total := 0 // the size budget (rule 1): only files that reach that step count
	// Earlier picked importable rows by folded entry name — the second way
	// a file can be a duplicate.
	picked := map[string]int{}
	for i, f := range files {
		row := FolderImportRow{Index: i, Name: f.Name, Size: len(f.Content), Choices: []string{}}
		var imp exchange.Imported
		reason := ""
		if i >= ImportFolderMaxFiles {
			reason = FolderImportReasonTooManyFiles
		} else {
			imp, reason = parseFolderImportFile(f.Name, f.Content, &total)
		}
		if reason != "" {
			row.Status, row.Reason = FolderImportCantImport, reason
			out[i] = folderImportClass{row: row}
			continue
		}
		row.Kind, row.EntryName = folderImportKindOf(imp), imp.Name

		twinKind, twinName, twinText, twinIsPicked := "", "", "", false
		item, group := s.folderEntryLocked(folderID, row.EntryName)
		switch {
		case item != nil:
			twinKind, twinName = FolderImportKindItem, item.Name
		case group != nil:
			twinKind, twinName, twinText = folderImportGroupKind(group), group.Name, group.Document
		default:
			if j, ok := picked[foldName(row.EntryName)]; ok {
				twinKind, twinName, twinText, twinIsPicked = out[j].row.Kind, out[j].row.EntryName, out[j].imp.Document, true
			}
		}
		if twinKind == "" {
			row.Status = FolderImportNew
		} else {
			row.Status = FolderImportDuplicate
			row.ExistingKind, row.ExistingName, row.TwinIsPicked = twinKind, twinName, twinIsPicked
			row.Reason, row.Choices, row.Default = folderImportDuplicate(row.Kind == FolderImportKindDocument, imp.Document, twinKind, twinText)
		}
		if _, seen := picked[foldName(row.EntryName)]; !seen {
			picked[foldName(row.EntryName)] = i
		}
		out[i] = folderImportClass{row: row, imp: imp}
	}
	return out
}

// parseFolderImportFile is rule walk (b)–(e) for one file under the file
// cap: what the file becomes, or the reason it can't import. total is the
// batch's running size, which only a file that passes every earlier step
// adds itself to.
func parseFolderImportFile(name, content string, total *int) (exchange.Imported, string) {
	ext := strings.ToLower(filepath.Ext(name))
	if ext != ".md" && ext != ".txt" {
		return exchange.Imported{}, FolderImportReasonUnsupported
	}
	if problem := exchange.TextProblem(content); problem != "" {
		return exchange.Imported{}, problem // "empty" or "notText"
	}
	var imp exchange.Imported
	if ext == ".txt" {
		// Rule 6: a .txt is always a document — never KEY=value lines.
		imp = exchange.Imported{
			Kind: exchange.KindGroup, Name: strings.TrimSpace(exchange.BaseName(name)), Tags: []string{}, IsSecret: false,
			Mode: exchange.ModeDocument, Document: strings.TrimPrefix(content, "\ufeff"),
		}
	} else {
		parsed, err := exchange.ParseMarkdown(name, content)
		if err != nil {
			// A Clavis header that does not parse is reported, never
			// turned into a document (rule 7).
			return exchange.Imported{}, FolderImportReasonBrokenHeader
		}
		imp = parsed
	}
	if *total+len(content) > ImportFolderMaxBytes {
		return exchange.Imported{}, FolderImportReasonOverSizeLimit
	}
	*total += len(content)
	return imp, ""
}

// folderImportKindOf maps a parse result to the contract's row kinds.
func folderImportKindOf(imp exchange.Imported) string {
	switch {
	case imp.Mode == exchange.ModeDocument:
		return FolderImportKindDocument
	case imp.Kind == exchange.KindItem:
		return FolderImportKindItem
	default:
		return FolderImportKindGroup
	}
}

// folderImportGroupKind is the contract's kind of a live group: a document
// only in document mode, an items group otherwise.
func folderImportGroupKind(g *Group) string {
	if g.IsDocumentGroup() {
		return FolderImportKindDocument
	}
	return FolderImportKindGroup
}

// folderImportDuplicate is the spec's duplicate table: the reason, the
// choices the row offers and the default one. Only two documents compare
// their text; every other pairing is "the existing entry is not a document".
func folderImportDuplicate(incomingIsDoc bool, incomingText, existingKind, existingText string) (reason string, choices []string, def string) {
	if incomingIsDoc && existingKind == FolderImportKindDocument {
		if incomingText == existingText {
			return FolderImportDupIdentical, []string{FolderImportSkip, FolderImportKeepBoth}, FolderImportSkip
		}
		return FolderImportDupDifferent, []string{FolderImportSkip, FolderImportReplace, FolderImportKeepBoth}, FolderImportKeepBoth
	}
	return FolderImportDupNotDocument, []string{FolderImportSkip, FolderImportKeepBoth}, FolderImportKeepBoth
}

// foldName is the case-insensitive form every name comparison in the folder
// import goes through, so the live lookup and the picked-rows map agree.
func foldName(name string) string { return strings.ToLower(name) }

// folderEntryLocked finds the live entry filed in folderID whose name equals
// name ignoring case: an item first, then a group. At most one of the two is
// non-nil. The pointers are into s.data — use them before the next append.
func (s *Store) folderEntryLocked(folderID, name string) (*Item, *Group) {
	folded := foldName(name)
	for i := range s.data.Items {
		it := &s.data.Items[i]
		if it.DeletedAt == nil && it.CategoryID != nil && *it.CategoryID == folderID && foldName(it.Name) == folded {
			return it, nil
		}
	}
	for i := range s.data.Groups {
		g := &s.data.Groups[i]
		if g.DeletedAt == nil && g.CategoryID != nil && *g.CategoryID == folderID && foldName(g.Name) == folded {
			return nil, g
		}
	}
	return nil, nil
}

// freeFolderNameLocked returns the first of base, "base (2)", "base (3)"…
// that no live entry in the folder wears, either kind, either case — the
// spec's keep-both naming.
func (s *Store) freeFolderNameLocked(folderID, base string) string {
	name := base
	for n := 2; ; n++ {
		if item, group := s.folderEntryLocked(folderID, name); item == nil && group == nil {
			return name
		}
		name = base + " (" + itoa(n) + ")"
	}
}

// folderImportCreate is the apply's verb for a row whose name nothing in
// the folder wears yet.
const folderImportCreate = "create"

// folderImportVerbLocked says what the apply does with one importable row:
// create when no live entry in the folder wears its name, else the resolved
// choice (skip | replace | keepBoth). The twin group's pointer rides along
// for the caller's immediate use (replace writes through it).
func (s *Store) folderImportVerbLocked(folderID string, c *folderImportClass, res FolderImportResolution) (verb string, group *Group) {
	item, group := s.folderEntryLocked(folderID, c.row.EntryName)
	if item == nil && group == nil {
		return folderImportCreate, nil
	}
	existingKind := FolderImportKindItem
	if group != nil {
		existingKind = folderImportGroupKind(group)
	}
	return folderImportVerb(c.row, existingKind, res), group
}

// folderImportVerb resolves the choice for a row that meets a live entry:
// the per-file choice for its index when there is one, else the apply-to-all
// choice, else the row's default. A choice the row does not offer —
// "replace" against an item, say — is the row's default again. A row that
// offers nothing (the review called it new) yet meets an entry anyway — one
// this very batch just created under a keep-both name — keeps both: the
// owner was told the file imports.
func folderImportVerb(row FolderImportRow, existingKind string, res FolderImportResolution) string {
	choice := row.Default
	if res.ApplyToAll && res.Choice != "" {
		choice = res.Choice
	}
	for _, pf := range res.PerFile {
		if pf.Index == row.Index {
			choice = pf.Choice
			break
		}
	}
	if !containsStr(row.Choices, choice) {
		choice = row.Default
	}
	if choice == "" {
		choice = FolderImportKeepBoth
	}
	return choice
}

// createFolderImportLocked files what one importable file became in the
// folder under name. The header's category is ignored: everything lands in
// the chosen folder, each entry pointing at its own copy of the id.
func (s *Store) createFolderImportLocked(folderID, name string, imp exchange.Imported, now string) {
	categoryID := func() *string {
		id := folderID
		return &id
	}
	switch {
	case imp.Mode == exchange.ModeDocument:
		// A document: the text as read. A plain .md or a .txt is never
		// secret and untagged; a Clavis "mode: document" header keeps the
		// tags and secret flag it parsed, like ImportFilesApply.
		s.data.Groups = append(s.data.Groups, Group{
			ID: s.newID(), Name: name, CategoryID: categoryID(), Tags: imp.Tags, ItemIDs: []string{},
			Mode: GroupModeDocument, Document: imp.Document, IsSecret: imp.IsSecret,
			Pinned: false, UseCount: 0, LastUsedAt: nil, CreatedAt: now, UpdatedAt: now, DeletedAt: nil,
		})
	case imp.Kind == exchange.KindItem:
		// Name is the parameter, not imp.Name: a keep-both row hands in its
		// "Name (2)" here, and an item must wear it like a group does.
		s.data.Items = append(s.data.Items, Item{
			ID: s.newID(), Name: name, Key: imp.Key, Value: imp.Value, Note: "",
			CategoryID: categoryID(), Tags: imp.Tags, IsSecret: imp.IsSecret, Fields: customFieldsOf(imp.Fields),
			Pinned: false, UseCount: 0, LastUsedAt: nil, CreatedAt: now, UpdatedAt: now, DeletedAt: nil,
		})
	default:
		// A Clavis items-group: the group and its member items, exactly
		// ImportFilesApply's create branch (Name = Key = the line's key).
		group := Group{
			ID: s.newID(), Name: name, CategoryID: categoryID(), Tags: imp.Tags, ItemIDs: []string{},
			Pinned: false, UseCount: 0, LastUsedAt: nil, CreatedAt: now, UpdatedAt: now, DeletedAt: nil,
		}
		for _, line := range imp.Lines {
			id := s.newID()
			s.data.Items = append(s.data.Items, Item{
				ID: id, Name: line.Key, Key: line.Key, Value: line.Value, Note: "",
				CategoryID: categoryID(), Tags: imp.Tags, IsSecret: imp.IsSecret,
				Pinned: false, UseCount: 0, LastUsedAt: nil, CreatedAt: now, UpdatedAt: now, DeletedAt: nil,
			})
			group.ItemIDs = append(group.ItemIDs, id)
		}
		s.data.Groups = append(s.data.Groups, group)
	}
}

// folderImportReplaced is one document as it was before the import — the
// undo record a failed save puts back.
type folderImportReplaced struct {
	id        string
	document  string
	updatedAt string
}
