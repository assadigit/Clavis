/**
 * CLAVIS — Markdown / TXT import & export (SPEC §5.8B).
 *
 * Layouts are byte-exact:
 *
 * Item .md
 *   ---
 *   type: item
 *   name: GitHub token
 *   key: GITHUB_TOKEN
 *   category: Credentials
 *   tags: [github, ci]
 *   secret: true
 *   ---
 *   <the value, exactly as stored, multi-line allowed>
 *
 * Group .md
 *   ---
 *   type: group
 *   name: Sedanama credentials
 *   category: Credentials
 *   tags: [sedanama]
 *   ---
 *   GITHUB_TOKEN=<value>        (dotenv quoting rules apply)
 *
 * Empty header values emit "key:" with nothing after the colon.
 * The body is written verbatim after the closing fence line + its one
 * newline; no trailing newline is appended.
 */
package exchange

import (
	"errors"
	"strings"
)

// ErrNotClavisMarkdown is the sentinel for "not a Clavis markdown file".
var ErrNotClavisMarkdown = errors.New("not a Clavis markdown file")

// Kind discriminates imported files.
const (
	KindItem  = "item"
	KindGroup = "group"
)

// Field is the markdown-exchange view of one custom field (v1.17.0 §59):
// a name→value pair on an item. The store keeps its own CustomField (the
// vault model); the two convert at the import/export call sites.
type Field struct {
	Name  string
	Value string
}

// Imported is the parse result of one .md/.txt file.
type Imported struct {
	Kind         string
	Name         string
	Key          string // items only
	Value        string // items only
	CategoryName string
	Tags         []string
	IsSecret     bool
	Lines        []Member // groups only
	// Fields are the item's custom fields parsed from `field.<name>:
	// <value>` header lines (v1.17.0 §59, items only) — in file order,
	// name case preserved. Absent on old exports (tolerated).
	Fields []Field
	// Mode/Document (v1.5.0 §40): a group .md whose header carries
	// "mode: document" imports as a whole-document group and its body IS
	// the verbatim document (never parsed as KEY=value lines).
	Mode     string
	Document string
}

// MdItem is the subset of store.Item needed for Markdown export.
type MdItem struct {
	Name       string
	Key        string
	Value      string
	Note       string
	CategoryID *string
	Tags       []string
	IsSecret   bool
	// Fields ride the header as one `field.<name>: <value>` line each
	// (v1.17.0 §59), after `secret:`, in order.
	Fields []Field
}

// MdGroup is the subset of store.Group needed for Markdown export.
type MdGroup struct {
	Name       string
	CategoryID *string
	Tags       []string
	// Mode/Document (v1.5.0 §40): when Mode == ModeDocument the body is the
	// raw document itself and the header announces "mode: document" so the
	// import round-trips without trying to parse KEY=value lines.
	Mode     string
	Document string
}

// ModeDocument is the group-mode marker in Markdown headers (§40). The
// store package re-exports the same value as GroupModeDocument.
const ModeDocument = "document"

func headerValue(label, value string) string {
	if value == "" {
		return label + ":"
	}
	return label + ": " + value
}

func tagsField(tags []string) string {
	if len(tags) == 0 {
		return "[]"
	}
	return "[" + strings.Join(tags, ", ") + "]"
}

// fieldHeaderValue renders one `field.<name>: <value>` header line
// (v1.17.0 §59). Values that contain a newline, double quote, backslash or
// edge whitespace are written dotenv-quoted so they round-trip (the import
// unquotes through the same rule).
func fieldHeaderValue(f Field) string {
	v := f.Value
	if NeedsDotenvQuoting(v) {
		v = `"` + DotenvEscape(v) + `"`
	}
	return "field." + f.Name + ": " + v
}

// ExportItemMarkdown renders an item as Clavis Markdown.
func ExportItemMarkdown(item MdItem, categoryName string) string {
	lines := []string{
		"---",
		"type: item",
		headerValue("name", item.Name),
		headerValue("key", item.Key),
		headerValue("category", categoryName),
		"tags: " + tagsField(item.Tags),
		"secret: " + boolField(item.IsSecret),
	}
	// v1.17.0 §59: one header line per custom field, in order.
	for _, f := range item.Fields {
		lines = append(lines, fieldHeaderValue(f))
	}
	lines = append(lines, "---")
	return strings.Join(lines, "\n") + "\n" + item.Value
}

// ExportGroupMarkdown renders a group as Clavis Markdown. Document groups
// (§40) carry "mode: document" in the header and store the pasted file
// verbatim as the body — byte-exact, no KEY=value parsing in either
// direction.
func ExportGroupMarkdown(group MdGroup, members []Member, categoryName string) string {
	lines := []string{
		"---",
		"type: group",
		headerValue("name", group.Name),
		headerValue("category", categoryName),
		"tags: " + tagsField(group.Tags),
	}
	if group.Mode == ModeDocument {
		lines = append(lines, "mode: "+ModeDocument)
		return strings.Join(lines, "\n") + "\n---\n" + group.Document
	}
	lines = append(lines, "---")
	return strings.Join(lines, "\n") + "\n" + FormatGroupBlock(members)
}

func boolField(b bool) string {
	if b {
		return "true"
	}
	return "false"
}

// ExportItemText is the item .txt export: the value only.
func ExportItemText(value string) string { return value }

// ExportGroupText is the group .txt export: the KEY=value lines only — or,
// for document groups (§40), the verbatim document itself.
func ExportGroupText(members []Member) string { return FormatGroupBlock(members) }

func baseName(fileName string) string {
	n := strings.ReplaceAll(fileName, "\\", "/")
	if slash := strings.LastIndex(n, "/"); slash >= 0 {
		n = n[slash+1:]
	}
	if dot := strings.LastIndex(n, "."); dot > 0 {
		n = n[:dot]
	}
	if strings.TrimSpace(n) == "" {
		return "Imported"
	}
	return n
}

// ParseMarkdown parses a Clavis .md file. Returns ErrNotClavisMarkdown when
// the first line is not "---". BOM and CRLF are tolerated.
func ParseMarkdown(fileName, content string) (Imported, error) {
	text := content
	text = strings.TrimPrefix(text, "\ufeff") // BOM

	firstNewline := strings.Index(text, "\n")
	firstLine := text
	if firstNewline >= 0 {
		firstLine = text[:firstNewline]
	}
	firstLine = strings.TrimSuffix(firstLine, "\r")

	if firstLine != "---" {
		return Imported{}, ErrNotClavisMarkdown
	}

	// Walk header lines until the closing "---".
	pos := len(text)
	if firstNewline >= 0 {
		pos = firstNewline + 1
	}
	header := map[string]string{}
	// v1.17.0 §59: `field.<name>: <value>` lines are collected IN ORDER
	// with the name's case preserved (the map lowercases keys, which
	// would mangle "City" → "city" and lose duplicate names).
	var fields []Field
	closed := false
	for pos <= len(text) {
		nl := strings.Index(text[pos:], "\n")
		rawLine := ""
		if nl == -1 {
			rawLine = text[pos:]
		} else {
			rawLine = text[pos : pos+nl]
		}
		line := strings.TrimSuffix(rawLine, "\r")
		if line == "---" {
			closed = true
			if nl == -1 {
				pos = len(text)
			} else {
				pos = pos + nl + 1
			}
			break
		}
		if strings.TrimSpace(line) != "" {
			if colon := strings.Index(line, ":"); colon > 0 {
				key := strings.TrimSpace(strings.ToLower(line[:colon]))
				val := strings.TrimSpace(line[colon+1:])
				header[key] = val
				if strings.HasPrefix(key, "field.") && len(key) > len("field.") {
					name := strings.TrimSpace(line[:colon][len("field."):])
					fields = append(fields, Field{Name: name, Value: ParseDotenvValue(val)})
				}
			}
		}
		if nl == -1 {
			pos = len(text)
			break
		}
		pos += nl + 1
	}
	if !closed {
		return Imported{}, errors.New("missing closing fence")
	}

	typ := header["type"]
	if typ != KindItem && typ != KindGroup {
		return Imported{}, errors.New("unknown or missing type in header")
	}

	name, hasName := header["name"]
	if !hasName || strings.TrimSpace(name) == "" {
		name = baseName(fileName)
	}
	name = strings.TrimSpace(name)
	categoryName := header["category"]
	tags := parseTags(header["tags"])
	secretRaw := strings.ToLower(header["secret"])
	// Absent or unparseable "secret" defaults to TRUE (never under-mask).
	isSecret := true
	if secretRaw != "" && secretRaw == "false" {
		isSecret = false
	}

	body := text[pos:]

	if typ == KindItem {
		return Imported{
			Kind: KindItem, Name: name, Key: header["key"], Value: body,
			CategoryName: categoryName, Tags: tags, IsSecret: isSecret,
			Fields: fields, // v1.17.0 §59 (nil on old exports — tolerated)
		}, nil
	}

	// Whole-document groups (§40): the body is the pasted file, verbatim.
	if strings.ToLower(header["mode"]) == ModeDocument {
		return Imported{
			Kind: KindGroup, Name: name, CategoryName: categoryName, Tags: tags,
			IsSecret: isSecret, Mode: ModeDocument, Document: body,
		}, nil
	}

	var lines []Member
	for _, line := range splitLines(body) {
		if strings.TrimSpace(line) == "" {
			continue
		}
		if key, value, ok := ParseDotenvLine(line); ok {
			lines = append(lines, Member{Key: key, Value: value})
		}
	}
	return Imported{Kind: KindGroup, Name: name, CategoryName: categoryName, Tags: tags, IsSecret: isSecret, Lines: lines}, nil
}

func parseTags(raw string) []string {
	s := strings.TrimSpace(raw)
	if strings.HasPrefix(s, "[") && strings.HasSuffix(s, "]") {
		s = s[1 : len(s)-1]
	}
	if strings.TrimSpace(s) == "" {
		return []string{}
	}
	out := []string{}
	for _, t := range strings.Split(s, ",") {
		t = strings.TrimSpace(t)
		if t != "" {
			out = append(out, t)
		}
	}
	return out
}

// ParseText parses a .txt import (§5.8B): all KEY=value lines → a group
// named after the file; anything else → a single item with the whole text.
func ParseText(fileName, content string) Imported {
	name := baseName(fileName)
	if LooksLikeDotenv(content) {
		var lines []Member
		for _, line := range splitLines(content) {
			if strings.TrimSpace(line) == "" {
				continue
			}
			if key, value, ok := ParseDotenvLine(line); ok {
				lines = append(lines, Member{Key: key, Value: value})
			}
		}
		return Imported{Kind: KindGroup, Name: name, CategoryName: "", Tags: []string{}, IsSecret: true, Lines: lines}
	}
	return Imported{Kind: KindItem, Name: name, Key: "", Value: content, CategoryName: "", Tags: []string{}, IsSecret: true}
}
