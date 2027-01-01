/**
 * CLAVIS — the pure dispatcher core (SPEC §5).
 *
 * Everything the frontend can ask for that does NOT need a window, dialog,
 * tray or the update network path lives here, free of Wails imports, so the
 * whole action surface is unit-testable on any platform. The Windows shell
 * (app.go) delegates to this and injects the two OS hooks it needs
 * (shortcut re-registration, autostart registry sync).
 *
 * Exposed surface (mirrors the reference API one-to-one):
 *   GetState()                    → full snapshot (+ osTransparency)
 *   Dispatch(action, payloadJSON) → the action dispatcher. The "copy"
 *                                 action writes the clipboard itself, with
 *                                 the store's privacy verdict (SPEC §5.2).
 *
 * SECURITY: item values are never logged; dialogs carry file names only.
 */
package service

import (
	"encoding/json"
	"strings"
	"sync"
	"unicode/utf16"

	"clavis/internal/clipboard"
	"clavis/internal/search"
	"clavis/internal/store"
	"clavis/internal/system"
)

// shortcutTakenMessage is the §3.3 conflict message.
const shortcutTakenMessage = "This shortcut is used by another app. Choose a different one."

// StateEnvelope is the state snapshot plus the OS transparency flag (§5.9).
// Item VALUES ARE REDACTED: the UI receives "" plus a valueLast4 hint under
// the §5.2 rule (only when showLast4 is on and the value is ≥12
// UTF-16 units). The edit form fetches one value on demand via getValue.
// v1.17.0 (§59) spells the two amendments: custom field VALUES are
// secret-class (the state carries the field NAMES + fieldsCount only — the
// shadowed fields key below), and the one owner-chosen exception — an item
// marked visibility-full carries its value in state ("values never cross in
// state, except items the owner marked full-visibility").
//
// The security protocol adds the LOCKED envelope shape: when the app lock
// is on, Locked is true, LockEnabled rides along (a PIN exists), and the
// data blocks are the zero shapes — items/groups/categories empty, the
// settings block stripped of the PIN verifier (SettingsWithoutPinHash)
// but otherwise intact (the lock screen needs the idle window and the
// theme to render). An unlocked envelope answers Locked=false with the
// full snapshot; the verifier NEVER crosses in either state.
type StateEnvelope struct {
	UIState         uiVaultData        `json:"data"`
	Backups         []store.BackupInfo `json:"backups"`
	ReadOnly        bool               `json:"readOnly"`
	ReadOnlyReason  *string            `json:"readOnlyReason"`
	RecoveredNotice *string            `json:"recoveredNotice"`
	DataDir         string             `json:"dataDir"`
	AppVersion      string             `json:"appVersion"`
	OSTransparency  bool               `json:"osTransparency"`
	/* v1.23.0 (the vault round): the vault metadata crosses as plain
	   metadata (Finding 6 — a vault name is a label, like a category
	   name; DataDir already crosses today). Never redacted. */
	Vault  store.VaultMeta   `json:"vault"`
	Vaults []store.VaultMeta `json:"vaults"`
	/* The security protocol (docs/specs/security-protocol.md): the lock
	   marker. Locked=true means the webview renders the lock screen and
	   the data blocks above are empty; LockEnabled says a PIN exists
	   (the lock screen and the settings UI read this pair). */
	Locked      bool `json:"locked"`
	LockEnabled bool `json:"lockEnabled"`
	/* The at-rest vault encryption round (S1): VaultSealed says the live
	   clavis-data.json sniffed as a CLAVIS-VAULT1 envelope; VaultKeyLost
	   is the DPAPI unwrap failure — its own screen, never the corruption
	   banner (KeyLostReason carries the sentence). Metadata, redaction-
	   safe: file shape and state markers, never secrets. */
	VaultSealed   bool    `json:"vaultSealed"`
	VaultKeyLost  bool    `json:"vaultKeyLost"`
	KeyLostReason *string `json:"keyLostReason,omitempty"`
}

// uiField is the redacted state view of one custom field: the NAME only
// (v1.17.0 §59). Names are metadata — same class as the item's own
// name/key/note — so they cross unredacted; VALUES never do.
type uiField struct {
	Name string `json:"name"`
	/* The custom-fields round: the per-field emoji — pure decoration
	   metadata (the §59 class: NAMES cross, VALUES never), so it rides
	   the state view beside the name. */
	Icon string `json:"icon,omitempty"`
}

// uiItem is the frontend view of an item: the embedded fields pass through,
// but Value is shadowed to "" and valueLast4 carries the masked hint. The
// outer Fields (v1.17.0 §59) SHADOWS the embedded slice the same way the
// value shadow works — the redacted, name-only view crosses instead of the
// secret-bearing original; fieldsCount rides along as the spec'd companion.
type uiItem struct {
	store.Item
	Value       string    `json:"value"`                // "" in state, except visibility-full (§59)
	ValueLast4  string    `json:"valueLast4,omitempty"` // §5.2 rule
	Fields      []uiField `json:"fields,omitempty"`     // names only — values never cross (§59)
	FieldsCount int       `json:"fieldsCount,omitempty"`
}

// uiGroup is the frontend view of a group. Document groups (v1.5.0 §40)
// keep the pasted document OUT of the state snapshot exactly like item
// values: Document is shadowed to "" and only size hints (chars/lines)
// travel to the UI; the editor fetches the document on demand via
// getGroupDocument.
type uiGroup struct {
	store.Group
	Document string `json:"document,omitempty"` // always "" in state
	DocChars int    `json:"docChars,omitempty"`
	DocLines int    `json:"docLines,omitempty"`
	DocRich  bool   `json:"docRich,omitempty"` // v1.15.0 §57: rich-text document (sentinel-prefixed HTML)
}

// uiVaultData mirrors store.VaultData with redacted items and groups.
type uiVaultData struct {
	SchemaVersion int              `json:"schemaVersion"`
	AppVersion    string           `json:"appVersion"`
	Encryption    store.Encryption `json:"encryption"`
	Settings      store.Settings   `json:"settings"`
	Categories    []store.Category `json:"categories"`
	Items         []uiItem         `json:"items"`
	Groups        []uiGroup        `json:"groups"`
}

// last4PerRule implements the §5.2 masked-preview rule: expose the last
// 4 characters only when showLast4 is on and the value is at least 12
// characters long. UTF-16 code units are used so the hint matches what the
// webview used to compute on its own.
func last4PerRule(value string, show bool) string {
	if !show {
		return ""
	}
	units := utf16.Encode([]rune(value))
	if len(units) < 12 {
		return ""
	}
	return string(utf16.Decode(units[len(units)-4:]))
}

// redactState converts a store snapshot into the UI envelope (values out).
func redactState(st store.State, transparencyOn bool) StateEnvelope {
	items := make([]uiItem, len(st.Data.Items))
	for i := range st.Data.Items {
		it := st.Data.Items[i]
		v := it.Value
		fields := it.Fields
		it.Value = ""
		it.Fields = nil
		/* U1 (UX Round 2, S1): a rich value's masked hint and its
		   full-visibility crossing both derive the PLAIN text — the dots
		   preview masks words, never markup; a FULL item's value renders
		   as prose, not a sentinel. (The raw stored string still never
		   crosses except through the on-demand getValue/ItemValueFields
		   read, which keeps it verbatim for editing.) */
		if store.IsRichDocument(v) {
			v = store.DocumentPlainText(v)
		}
		ui := uiItem{Item: it, Value: "", ValueLast4: last4PerRule(v, st.Data.Settings.ShowLast4)}
		/* v1.17.0 §59: field names cross (metadata), values never.
		   And the one envelope exception: a visibility-FULL item
		   carries its value in state — the owner marked it "show in
		   the open", and rows/popup render it directly. Full items
		   need no last4 hint (the value is already there). */
		if len(fields) > 0 {
			ui.Fields = make([]uiField, len(fields))
			for fi, f := range fields {
				ui.Fields[fi] = uiField{Name: f.Name, Icon: f.Icon}
			}
			ui.FieldsCount = len(fields)
		}
		if it.Visibility == store.VisibilityFull {
			ui.Value = v
			ui.ValueLast4 = ""
		}
		items[i] = ui
	}
	groups := make([]uiGroup, len(st.Data.Groups))
	for i := range st.Data.Groups {
		g := st.Data.Groups[i]
		doc := g.Document // capture before redaction…
		g.Document = ""   // …documents never cross to the webview in state (§40)
		ug := uiGroup{Group: g}
		if g.IsDocumentGroup() {
			/* v1.15.0 §57: rich documents report the stats of their PLAIN text
			   (the bytes a copy produces) and carry a docRich flag so the UI
			   can switch its hint; the markup itself never crosses. */
			ug.DocRich = store.IsRichDocument(doc)
			plain := store.DocumentPlainText(doc)
			ug.DocChars = len([]rune(plain))
			if plain != "" {
				ug.DocLines = strings.Count(plain, "\n") + 1
			}
		}
		groups[i] = ug
	}
	if groups == nil {
		groups = []uiGroup{}
	}
	cats := st.Data.Categories
	if cats == nil {
		cats = []store.Category{}
	}
	vaults := st.Vaults
	if vaults == nil {
		vaults = []store.VaultMeta{}
	}
	/* The security protocol's REDACTION BOUNDARY (the spec's own call-out
	   under settings_redact_test.go): the PIN verifier NEVER crosses to
	   the webview, locked or unlocked — the settings block's copy rides
	   through the store's own stripper so the rule lives one place. */
	redactedSettings := store.SettingsWithoutPinHash(st.Data.Settings)
	return StateEnvelope{
		UIState: uiVaultData{
			SchemaVersion: st.Data.SchemaVersion,
			AppVersion:    st.Data.AppVersion,
			Encryption:    st.Data.Encryption,
			Settings:      redactedSettings,
			Categories:    cats,
			Items:         items,
			Groups:        groups,
		},
		Backups:         st.Backups,
		ReadOnly:        st.ReadOnly,
		ReadOnlyReason:  st.ReadOnlyReason,
		RecoveredNotice: st.RecoveredNotice,
		DataDir:         st.DataDir,
		AppVersion:      st.AppVersion,
		OSTransparency:  transparencyOn,
		Vault:           st.Vault,
		Vaults:          vaults,
		VaultSealed:     st.VaultSealed,
		VaultKeyLost:    st.VaultKeyLost,
		KeyLostReason:   st.KeyLostReason,
	}
}

// lockedState builds the LOCKED envelope: the marker pair rides alone —
// the data blocks are the zero shapes, the settings block is the
// verifier-stripped copy (the idle window and theme cross so the lock
// screen renders in the right skin), and nothing else about the vault
// crosses. A locked app answers EVERY GetState with this shape, so the
// webview has no data to render and no state to leak.
func lockedState(st store.State, enabled bool) StateEnvelope {
	return StateEnvelope{
		UIState: uiVaultData{
			SchemaVersion: st.Data.SchemaVersion,
			AppVersion:    st.Data.AppVersion,
			Encryption:    st.Data.Encryption,
			Settings:      store.SettingsWithoutPinHash(st.Data.Settings),
			Categories:    []store.Category{},
			Items:         []uiItem{},
			Groups:        []uiGroup{},
		},
		Backups:     []store.BackupInfo{},
		ReadOnly:    st.ReadOnly,
		DataDir:     st.DataDir,
		AppVersion:  st.AppVersion,
		Vault:       st.Vault,
		Vaults:      []store.VaultMeta{},
		Locked:      true,
		LockEnabled: enabled,
		/* The at-rest markers cross in the locked shape too (metadata, not
		   data — a key-lost vault that is also locked renders its lock
		   screen first, then the key-loss screen post-unlock). */
		VaultSealed:   st.VaultSealed,
		VaultKeyLost:  st.VaultKeyLost,
		KeyLostReason: st.KeyLostReason,
	}
}

// osTransparency is a test seam over system.TransparencyEnabled (the flag
// is part of stateMap's cache key and must be flippable in tests).
var osTransparency = system.TransparencyEnabled

// Service is the pure dispatcher core. RegisterShortcut and SyncAutostart
// are injected by the Windows shell (nil = no-op, like a missing runtime).
type Service struct {
	Store            *store.Store
	RegisterShortcut func(combo string) error
	SyncAutostart    func(enabled bool) error

	/* The security protocol's runtime lock state (security_lock.go):
	   the zero value is the unlocked/off shape — every pre-security
	   test's plain &Service{Store: st} keeps passing unchanged; main
	   wires the real boot state through SecurityBootLock after the
	   vault opens. */
	lock lockState

	/* The at-rest round's pending seal (vault_seal.go): the envelope
	   key + the recovery password, RAM only, between vaultSeal and the
	   commit/cancel. The zero value is "no seal pending". */
	seal pendingSeal

	// writeClipboard is a test seam over clipboard.WriteText (nil = real).
	writeClipboard func(text string, secret bool) bool

	/* stateMap memoization: the JSON snapshot used to be re-serialized on
	   EVERY dispatched action (done() embeds it in each response). It is now
	   keyed on the store's snapshot generation plus the OS transparency
	   flag, so unchanged state is served from cache. cacheMu guards the
	   three fields below; the cached map is shared read-only — Wails only
	   serializes it. */
	cacheMu   sync.Mutex
	cacheKey  uint64 // store.Version() at cache time
	cacheOS   bool   // transparency flag at cache time
	cacheSnap map[string]any
}

// writeToClipboard puts text on the clipboard; secret payloads also set the
// Windows privacy formats that keep them out of clipboard history and cloud
// sync (§5.2).
func (s *Service) writeToClipboard(text string, containsSecret bool) bool {
	if s.writeClipboard != nil {
		return s.writeClipboard(text, containsSecret)
	}
	return clipboard.WriteText(text, containsSecret)
}

// SetClipboardSeam exposes the clipboard test seam for the e2e browser
// bridge (tools/e2e-bridge): the real Win32 writer is Windows-only, so the
// bridge simulates a working clipboard to verify the copy flows end-to-end.
// Production code leaves it unset.
func (s *Service) SetClipboardSeam(f func(text string, secret bool) bool) {
	s.writeClipboard = f
}

// GetState returns the full snapshot for the frontend — or, when the
// security lock is engaged, the LOCKED envelope (the marker pair plus
// empty data blocks; see lockedState). The locked case is checked
// BEFORE the store is read for the data blocks: a locked app crosses no
// vault content at all.
func (s *Service) GetState() StateEnvelope {
	st := s.Store.State()
	if s.isLocked() {
		return lockedState(st, s.lockEnabled())
	}
	env := redactState(st, osTransparency())
	env.Locked = false
	env.LockEnabled = s.lockEnabled()
	return env
}

// ContentMatches — §71 W2 (v1.26.0, the §59 amendment) + UX Round 2 S3
// (U18/U19, spec §3.15) + UX Round 3 S4 (U33, spec §3.12, the
// owner-ordered widening): the full-content scope over the store's
// DECRYPTED vault, read in-process. The answer is the id list (unchanged,
// the search.ContentMatches rules) plus — since S4, for EVERY content
// hit (secret values, masked items and group document bodies included) —
// the bounded, server-derived snippet (search/snippet.go documents and
// snippet_s4_test.go pins the widened envelope; the state snapshot stays
// redacted — only this per-query answer widens). The exported
// Clavis.ContentMatches binding delegates here, and the "contentMatches"
// dispatch action wraps ids + snippets for the frontend's call() seam.
//
// S3's server-side redact gate: with "Redact content from search" ON the
// service answers NOTHING — no ids, no snippets — the same metadata-only
// by-construction guarantee the frontend's never-calls rule provides (the
// policy layer is where the setting lives; the pure engine stays
// settings-agnostic). A future caller cannot cross the envelope with the
// toggle ON, on either seam.
//
// DECISIONS §216 (session S1c): the same holds while the app is LOCKED —
// the method is the app.go binding's seam, which sits BESIDE dispatch()
// (whose gate refuses the "contentMatches" action with a 423); the check
// here makes the two doors answer alike. The window's own call() seam
// never reaches this line while locked (the gate answered first) — this
// guard is for the binding and any future direct caller.
func (s *Service) ContentMatches(query string) []search.ContentMatch {
	if s.isLocked() {
		return []search.ContentMatch{}
	}
	if s.Store.State().Data.Settings.SearchRedact {
		return []search.ContentMatch{}
	}
	return search.ContentMatches(s.Store.State().Data, query)
}

func (s *Service) stateMap() map[string]any {
	key := s.Store.Version()
	osT := osTransparency()
	s.cacheMu.Lock()
	defer s.cacheMu.Unlock()
	if s.cacheSnap != nil && s.cacheKey == key && s.cacheOS == osT {
		return s.cacheSnap
	}
	st := s.GetState()
	b, err := json.Marshal(st)
	if err != nil {
		return map[string]any{}
	}
	var m map[string]any
	if err := json.Unmarshal(b, &m); err != nil {
		return map[string]any{}
	}
	s.cacheKey, s.cacheOS, s.cacheSnap = key, osT, m
	return m
}

// Dispatch is the single frontend entry point: action + JSON payload.
func (s *Service) Dispatch(action, payloadJSON string) map[string]any {
	var payload map[string]any
	if strings.TrimSpace(payloadJSON) != "" {
		if err := json.Unmarshal([]byte(payloadJSON), &payload); err != nil {
			return Fail("Invalid request body.", 400)
		}
	}
	if payload == nil {
		payload = map[string]any{}
	}
	return s.dispatch(action, payload)
}

// Fail is the shared error envelope (used by the shell's dialog methods too).
func Fail(msg string, status int) map[string]any {
	return map[string]any{"ok": false, "error": msg, "status": status}
}

// FailErr wraps an error, mapping "newer version" to status 409.
func FailErr(err error) map[string]any {
	msg := err.Error()
	status := 400
	if strings.Contains(msg, "newer version") {
		status = 409
	}
	return Fail(msg, status)
}

func (s *Service) done(extras map[string]any) map[string]any {
	out := map[string]any{"ok": true}
	for k, v := range extras {
		out[k] = v
	}
	out["state"] = s.stateMap()
	return out
}

func getStr(p map[string]any, key string) string {
	if v, ok := p[key].(string); ok {
		return v
	}
	return ""
}

func getStrPtr(p map[string]any, key string) *string {
	v, ok := p[key]
	if !ok || v == nil {
		return nil
	}
	s, _ := v.(string)
	if s == "" {
		return nil // treat "" as "no category"
	}
	return &s
}

func getBool(p map[string]any, key string) *bool {
	if v, ok := p[key].(bool); ok {
		return &v
	}
	return nil
}

func getInt(p map[string]any, key string) *int {
	if v, ok := p[key].(float64); ok {
		i := int(v)
		return &i
	}
	return nil
}

func getStrArr(p map[string]any, key string) []string {
	arr, ok := p[key].([]any)
	if !ok {
		return nil
	}
	out := make([]string, 0, len(arr))
	for _, x := range arr {
		if s, ok := x.(string); ok {
			out = append(out, s)
		}
	}
	return out
}

func subMap(p map[string]any, key string) map[string]any {
	if m, ok := p[key].(map[string]any); ok {
		return m
	}
	return map[string]any{}
}

func (s *Service) dispatch(action string, p map[string]any) map[string]any {
	/* The security protocol's REFUSAL GATE (docs/specs/security-
	   protocol.md, scope item 2): while the app lock is engaged, the
	   refused verbs are answered BEFORE the store is touched.
	   - The spec's five value-bearing verbs (getValue, getGroupDocument,
	     copy, copyText, contentMatches) — the surface that reveals or
	     exfiltrates a secret.
	   - DECISIONS §214 (session S1b): the import family, BOTH imports —
	     Import one, the vault (importBackupPreview, importBackup,
	     restoreBackup — a vault-level replacement), and Import two, the
	     entries (importFilesPreview, importFilesApply, importFolderPreview,
	     importFolderApply). The previews too: the folder preview answers
	     whether a picked text equals a stored document, and an apply while
	     locked could replace the vault — and with it the lock's own
	     settings — behind the lock screen.
	   - DECISIONS §216 (session S1c, the owner's A on the S1b audit): a
	     locked app cannot destroy data — resetAllData (which also erases
	     the lock's own PIN), deleteEntry, purgeEntry and emptyTrash; and
	     the two group copy verbs are value-bearing like the five
	     (getGroupCopyText answers the text, copyGroupMarkdown writes it to
	     the clipboard).
	   The locked state snapshot already carries no data, and the lock
	   screens never call these; a compromised or mis-rendered webview
	   that tries anyway meets a 423 refusal with the same message every
	   time. Everything else (settings, the lock's own verbs, metadata
	   reads) passes: a locked app still renders its lock screen, syncs
	   its theme, and answers the window's own housekeeping. */
	if s.isLocked() {
		switch action {
		case "getValue", "getGroupDocument", "copy", "copyText", "contentMatches",
			"importBackupPreview", "importBackup", "restoreBackup",
			"importFilesPreview", "importFilesApply", "importFolderPreview", "importFolderApply",
			"resetAllData", "deleteEntry", "purgeEntry", "emptyTrash",
			"getGroupCopyText", "copyGroupMarkdown":
			return Fail("Clavis is locked. Unlock it first.", 423)
		}
	}
	switch action {
	case "createItem":
		{
			input := subMap(p, "input")
			item, err := s.Store.CreateItem(store.NewItem{
				Name:       getStr(input, "name"),
				Icon:       getStr(input, "icon"),     // §88 verbatim, never trimmed
				IconName:   getStr(input, "iconName"), // U21 verbatim, never trimmed
				Value:      getStr(input, "value"),
				Key:        getStr(input, "key"),
				Note:       getStr(input, "note"),
				CategoryID: getStrPtr(input, "categoryId"),
				Tags:       getStrArr(input, "tags"),
				IsSecret:   getBool(input, "isSecret"),
				Shared:     deref(getBool(input, "shared")), // v1.6.0 §44
				Pinned:     deref(getBool(input, "pinned")),
				Fields:     customFieldsOf(input, "fields"), // v1.17.0 §59
				Visibility: getStr(input, "visibility"),     // v1.17.0 §59
			})
			if err != nil {
				return FailErr(err)
			}
			return s.done(map[string]any{"id": item.ID})
		}
	case "updateItem":
		{
			patch := subMap(p, "patch")
			err := s.Store.UpdateItem(getStr(p, "id"), store.ItemPatch{
				Name:       strPtrOf(getStr(patch, "name"), patch["name"] != nil),
				Icon:       strPtrOf(getStr(patch, "icon"), patch["icon"] != nil),         // §88 — "" clears
				IconName:   strPtrOf(getStr(patch, "iconName"), patch["iconName"] != nil), // U21 — "" clears
				Key:        strPtrOf(getStr(patch, "key"), patch["key"] != nil),
				Value:      strPtrOf(getStr(patch, "value"), patch["value"] != nil),
				Note:       strPtrOf(getStr(patch, "note"), patch["note"] != nil),
				CategoryID: catPtrOf(patch),
				Tags:       tagsPtrOf(patch),
				IsSecret:   getBool(patch, "isSecret"),
				Shared:     getBool(patch, "shared"), // v1.6.0 §44
				Pinned:     getBool(patch, "pinned"),
				Fields:     fieldsPtrOf(patch),                                                // v1.17.0 §59
				Visibility: strPtrOf(getStr(patch, "visibility"), patch["visibility"] != nil), // v1.17.0 §59 — "" clears
			})
			if err != nil {
				return FailErr(err)
			}
			return s.done(nil)
		}
	case "splitItemForGroup":
		{
			patch := subMap(p, "patch")
			copyItem, err := s.Store.SplitItemForGroup(getStr(p, "id"), getStr(p, "groupId"), store.ItemPatch{
				Name:       strPtrOf(getStr(patch, "name"), patch["name"] != nil),
				Icon:       strPtrOf(getStr(patch, "icon"), patch["icon"] != nil),         // §88 — "" clears
				IconName:   strPtrOf(getStr(patch, "iconName"), patch["iconName"] != nil), // U21 — "" clears
				Key:        strPtrOf(getStr(patch, "key"), patch["key"] != nil),
				Value:      strPtrOf(getStr(patch, "value"), patch["value"] != nil),
				Note:       strPtrOf(getStr(patch, "note"), patch["note"] != nil),
				CategoryID: catPtrOf(patch),
				Tags:       tagsPtrOf(patch),
				IsSecret:   getBool(patch, "isSecret"),
				Shared:     getBool(patch, "shared"), // v1.6.0 §44
				Pinned:     getBool(patch, "pinned"),
				Fields:     fieldsPtrOf(patch),                                                // v1.17.0 §59
				Visibility: strPtrOf(getStr(patch, "visibility"), patch["visibility"] != nil), // v1.17.0 §59
			})
			if err != nil {
				return FailErr(err)
			}
			return s.done(map[string]any{"id": copyItem.ID})
		}
	case "duplicateItem":
		{
			copyItem, err := s.Store.DuplicateItem(getStr(p, "id"))
			if err != nil {
				return FailErr(err)
			}
			return s.done(map[string]any{"id": copyItem.ID})
		}
	case "createGroup":
		{
			input := subMap(p, "input")
			group, err := s.Store.CreateGroup(store.NewGroup{
				Name:       getStr(input, "name"),
				Icon:       getStr(input, "icon"),     // §88 verbatim, never trimmed
				IconName:   getStr(input, "iconName"), // U21 verbatim, never trimmed
				CategoryID: getStrPtr(input, "categoryId"),
				Tags:       getStrArr(input, "tags"),
				Pinned:     deref(getBool(input, "pinned")),
				ItemIDs:    getStrArr(input, "itemIds"),
			})
			if err != nil {
				return FailErr(err)
			}
			return s.done(map[string]any{"id": group.ID})
		}
	case "createGroupFromEnv":
		{
			input := subMap(p, "input")
			group, err := s.Store.CreateGroupFromEnv(store.NewGroup{
				Name:       getStr(input, "name"),
				Icon:       getStr(input, "icon"),     // §88 verbatim, never trimmed
				IconName:   getStr(input, "iconName"), // U21 verbatim, never trimmed
				CategoryID: getStrPtr(input, "categoryId"),
				Tags:       getStrArr(input, "tags"),
				Pinned:     deref(getBool(input, "pinned")),
			}, getStr(input, "text"))
			if err != nil {
				return FailErr(err)
			}
			return s.done(map[string]any{"id": group.ID})
		}
	case "createGroupFromDoc":
		{
			// Whole-document bulk paste (§40): the text is stored VERBATIM —
			// the service layer deliberately does NOT trim it.
			input := subMap(p, "input")
			group, err := s.Store.CreateGroupFromDoc(store.NewGroup{
				Name:       getStr(input, "name"),
				Icon:       getStr(input, "icon"),     // §88 verbatim, never trimmed
				IconName:   getStr(input, "iconName"), // U21 verbatim, never trimmed
				CategoryID: getStrPtr(input, "categoryId"),
				Tags:       getStrArr(input, "tags"),
				Pinned:     deref(getBool(input, "pinned")),
				IsSecret:   getBool(input, "isSecret"),
			}, getStr(input, "text"))
			if err != nil {
				return FailErr(err)
			}
			return s.done(map[string]any{"id": group.ID})
		}
	case "getGroupDocument":
		{
			// One-group document fetch for the group editor (the state snapshot
			// is redacted; §5.4-style on-demand reveal, §40).
			document, err := s.Store.GroupDocument(getStr(p, "id"))
			if err != nil {
				return FailErr(err)
			}
			return map[string]any{"ok": true, "document": document}
		}
	case "setGroupDocument":
		{
			// Re-paste / edit the stored document (byte-exact replacement).
			if err := s.Store.SetGroupDocument(getStr(p, "id"), getStr(p, "document")); err != nil {
				return FailErr(err)
			}
			return s.done(nil)
		}
	case "createItemInGroup":
		{
			// The group view's quick "Name + Value + Add" form (§40). ONE atomic
			// action: the item is created and appended to THIS group in a single
			// save — adding an item can never create a group as a side effect.
			input := subMap(p, "input")
			item, err := s.Store.CreateItemInGroup(getStr(p, "groupId"), store.NewItem{
				Name:       getStr(input, "name"),
				Icon:       getStr(input, "icon"),     // §88 verbatim, never trimmed
				IconName:   getStr(input, "iconName"), // U21 verbatim, never trimmed
				Value:      getStr(input, "value"),
				Key:        getStr(input, "key"),
				Note:       getStr(input, "note"),
				CategoryID: getStrPtr(input, "categoryId"),
				Tags:       getStrArr(input, "tags"),
				IsSecret:   getBool(input, "isSecret"),
				Shared:     deref(getBool(input, "shared")), // v1.6.0 §44
				Fields:     customFieldsOf(input, "fields"), // v1.17.0 §59
				Visibility: getStr(input, "visibility"),     // v1.17.0 §59
			})
			if err != nil {
				return FailErr(err)
			}
			return s.done(map[string]any{"id": item.ID})
		}
	case "updateGroup":
		{
			patch := subMap(p, "patch")
			err := s.Store.UpdateGroup(getStr(p, "id"), store.GroupPatch{
				Name:       strPtrOf(getStr(patch, "name"), patch["name"] != nil),
				Icon:       strPtrOf(getStr(patch, "icon"), patch["icon"] != nil),         // §88 — "" clears
				IconName:   strPtrOf(getStr(patch, "iconName"), patch["iconName"] != nil), // U21 — "" clears
				CategoryID: catPtrOf(patch),
				Tags:       tagsPtrOf(patch),
				Pinned:     getBool(patch, "pinned"),
				IsSecret:   getBool(patch, "isSecret"),
			})
			if err != nil {
				return FailErr(err)
			}
			return s.done(nil)
		}
	case "addItemsToGroup":
		{
			itemIds := getStrArr(p, "itemIds")
			if itemIds == nil {
				itemIds = []string{}
			}
			if err := s.Store.AddItemsToGroup(getStr(p, "groupId"), itemIds); err != nil {
				return FailErr(err)
			}
			return s.done(nil)
		}
	case "removeItemFromGroup":
		{
			if err := s.Store.RemoveItemFromGroup(getStr(p, "groupId"), getStr(p, "itemId")); err != nil {
				return FailErr(err)
			}
			return s.done(nil)
		}
	case "reorderGroupItems":
		{
			itemIds := getStrArr(p, "itemIds")
			if itemIds == nil {
				itemIds = []string{}
			}
			if err := s.Store.ReorderGroupItems(getStr(p, "groupId"), itemIds); err != nil {
				return FailErr(err)
			}
			return s.done(nil)
		}
	case "deleteEntry":
		{
			token, err := s.Store.DeleteEntry(store.EntryKind(getStr(p, "kind")), getStr(p, "id"))
			if err != nil {
				return FailErr(err)
			}
			return s.done(map[string]any{"undoToken": token})
		}
	case "undoDelete":
		{
			if err := s.Store.UndoDelete(getStr(p, "undoToken")); err != nil {
				return FailErr(err)
			}
			return s.done(nil)
		}
	case "restoreEntry":
		{
			if err := s.Store.RestoreEntry(store.EntryKind(getStr(p, "kind")), getStr(p, "id")); err != nil {
				return FailErr(err)
			}
			return s.done(nil)
		}
	case "purgeEntry":
		{
			if err := s.Store.PurgeEntry(store.EntryKind(getStr(p, "kind")), getStr(p, "id")); err != nil {
				return FailErr(err)
			}
			return s.done(nil)
		}
	case "emptyTrash":
		{
			if err := s.Store.EmptyTrash(); err != nil {
				return FailErr(err)
			}
			return s.done(nil)
		}
	case "clearRecents":
		{
			/* UX Round 13 (the owner's e34 report): the Recent
			   view's Clear button — wipes every live entry's
			   lastUsedAt (the lifetime useCount stays, the
			   next copy re-stamps). Read-only stores no-op in
			   the store itself, the UI guards the button too. */
			if err := s.Store.ClearRecents(); err != nil {
				return FailErr(err)
			}
			return s.done(nil)
		}
	case "createCategory":
		{
			// UX Round 17 D5: the folder's icon pair rides the create
			// verbatim (absent keys → "" → omitempty; old callers unchanged).
			cat, err := s.Store.CreateCategoryWithIcon(getStr(p, "name"), getStrPtr(p, "parentId"), getStr(p, "icon"), getStr(p, "iconName"))
			if err != nil {
				return FailErr(err)
			}
			return s.done(map[string]any{"id": cat.ID})
		}
	case "renameCategory":
		{
			if err := s.Store.RenameCategory(getStr(p, "id"), getStr(p, "name")); err != nil {
				return FailErr(err)
			}
			return s.done(nil)
		}
	case "setCategoryParent":
		{
			if err := s.Store.SetCategoryParent(getStr(p, "id"), getStrPtr(p, "parentId")); err != nil {
				return FailErr(err)
			}
			return s.done(nil)
		}
	case "moveCategory":
		{
			// The insert-between drop (drag-and-drop folder reorder):
			// re-parent AND position in one verb — MoveCategory renumbers
			// the destination siblings so the drop position sticks.
			pos := getInt(p, "index")
			if pos == nil {
				return Fail("moveCategory needs 'index'", 400)
			}
			if err := s.Store.MoveCategory(getStr(p, "id"), getStrPtr(p, "parentId"), *pos); err != nil {
				return FailErr(err)
			}
			return s.done(nil)
		}
	case "moveEntry":
		{
			// v1.21.0: the entries' insert-between drop — re-parent AND
			// position an item/group among its same-kind siblings in one
			// verb (MoveEntry renumbers; atomic single save).
			kind := store.EntryKind(getStr(p, "kind"))
			if kind != store.KindItem && kind != store.KindGroup {
				return Fail("moveEntry needs 'kind' (item or group)", 400)
			}
			pos := getInt(p, "index")
			if pos == nil {
				return Fail("moveEntry needs 'index'", 400)
			}
			if err := s.Store.MoveEntry(kind, getStr(p, "id"), getStrPtr(p, "parentId"), *pos); err != nil {
				return FailErr(err)
			}
			return s.done(nil)
		}
	case "setCategoryPinned":
		{
			// v1.11.0 (DECISIONS.md §51): pin a folder so it rides the
			// mini palette's top list and drills into its subtree.
			pin := getBool(p, "pinned")
			if pin == nil {
				return Fail("setCategoryPinned needs 'pinned'", 400)
			}
			if err := s.Store.SetCategoryPinned(getStr(p, "id"), *pin); err != nil {
				return FailErr(err)
			}
			return s.done(nil)
		}
	case "setCategoryIcon":
		{
			// UX Round 17 D5: the folder editor's icon save — the whole
			// pair in one write ("" clears; the mobile's verb of the same
			// name, so the two apps' dispatch vocabularies line up).
			if err := s.Store.SetCategoryIcon(getStr(p, "id"), getStr(p, "icon"), getStr(p, "iconName")); err != nil {
				return FailErr(err)
			}
			return s.done(nil)
		}
	case "deleteCategory":
		{
			/* UX Round 15 (the owner's delete rule): the folder delete
			   carries an undoToken like deleteEntry's. */
			token, err := s.Store.DeleteCategory(getStr(p, "id"))
			if err != nil {
				return FailErr(err)
			}
			return s.done(map[string]any{"undoToken": token})
		}
	case "openUrl":
		{
			// A revealed item value that is a link (§40 nice-to-have: URLs
			// render as clickable). Only http/https ever reach the shell.
			u := strings.TrimSpace(getStr(p, "url"))
			low := strings.ToLower(u)
			if !strings.HasPrefix(low, "http://") && !strings.HasPrefix(low, "https://") {
				return Fail("Only http and https links can be opened.", 400)
			}
			if err := system.OpenURL(u); err != nil {
				return FailErr(err)
			}
			return s.done(nil)
		}
	case "updateSettings":
		{
			return s.updateSettings(subMap(p, "patch"))
		}
	case "getGroupCopyText":
		{
			// Manual-copy fallback (§40): after a failed clipboard write the
			// UI fetches the exact payload here and shows it pre-selected.
			// The success path never calls this.
			text, secret, err := s.Store.GroupCopyText(getStr(p, "id"))
			if err != nil {
				return FailErr(err)
			}
			return map[string]any{"ok": true, "text": text, "containsSecret": secret}
		}
	case "copyGroupMarkdown":
		{
			// "Copy all as markdown" (§40): the Clavis-markdown export —
			// front-matter + NAME=value block, or the verbatim document for
			// document groups — written by THIS backend so real values never
			// cross to the webview on success. Markdown carries real values,
			// so the payload always counts as a secret.
			target, err := s.Store.ExportEntryMarkdown(store.KindGroup, getStr(p, "id"))
			if err != nil {
				return FailErr(err)
			}
			copied := s.writeToClipboard(target.Body, true)
			if copied {
				_ = s.Store.MarkUsed(store.KindGroup, getStr(p, "id"))
			}
			return s.done(map[string]any{"copied": copied})
		}
	case "copy":
		{
			kind := store.EntryKind(getStr(p, "kind"))
			id := getStr(p, "id")
			result, err := s.Store.Copy(kind, id)
			if err != nil {
				return FailErr(err)
			}
			// Write the clipboard HERE, with the store's privacy verdict, so a
			// secret payload always carries the §5.2 exclusion formats no
			// matter which window asked — and the value itself never crosses
			// to the webview. The response carries metadata only.
			copied := s.writeToClipboard(result.Text, result.ContainsSecret)
			// The used counter tracks successful copies only: a failed
			// clipboard write must not bump useCount/lastUsedAt. MarkUsed is
			// deliberately best-effort AFTER a successful write — a stats
			// save failure must not fail a payload already on the clipboard.
			if copied {
				_ = s.Store.MarkUsed(kind, id)
			}
			return s.done(map[string]any{
				"copied":         copied,
				"lineCount":      result.LineCount,
				"containsSecret": result.ContainsSecret,
			})
		}
	case "copyText":
		{
			/* UX Round 4 S4 (U46/U48, spec §3.13/§3.15, DECISIONS
			   §154): the editor's DRAFT-string copy verb — a custom
			   field's value or an item's name — written through the
			   SAME privacy seam the entry copy uses (writeToClipboard
			   → internal/clipboard's §5.2 formats + the 60 s
			   auto-clear; never a raw webview clipboard write). The
			   caller carries the verdict the entry copy itself derives
			   from the stored entry (the item's IsSecret for a field
			   value; a name is never secret-class), so the privacy
			   formatting matches the entry copy exactly — the
			   one-voice rule. Read-only: no store mutation and no
			   useCount bump (a DRAFT copy is not the entry's use),
			   so the plain envelope answers, like getGroupCopyText. */
			text := getStr(p, "text")
			if text == "" {
				return Fail("There is nothing to copy.", 400)
			}
			secretVal := getBool(p, "secret")
			secret := secretVal != nil && *secretVal
			copied := s.writeToClipboard(text, secret)
			return map[string]any{"ok": true, "copied": copied}
		}
	case "getValue":
		{
			// One-item value fetch for the edit form (the state snapshot is
			// redacted; §5.4 reveal/edit needs exactly this one value).
			// v1.17.0 §59: the same once-per-mount read carries the item's
			// custom fields (their values are secret-class in state, so
			// the editor fetches them here, with the value).
			value, fields, err := s.Store.ItemValueFields(getStr(p, "id"))
			if err != nil {
				return FailErr(err)
			}
			return map[string]any{"ok": true, "value": value, "fields": fields}
		}
	case "contentMatches":
		{
			/* §71 W2 (v1.26.0, the §59 amendment — SEARCH-ONLY) + UX
			   Round 2 S3 (U18/U19) + UX Round 3 S4 (U33, spec §3.12,
			   the owner-ordered widening): the full-content scope's
			   read action. The Go side matches the query's words
			   against the DECRYPTED vault's content (item values,
			   custom-field values, group documents) in process and
			   returns the MATCH IDS — plus, since S4, for EVERY
			   content hit (secret values, masked items and group
			   document bodies included), the bounded, server-derived
			   SNIPPET (search/snippet.go; snippet_s4_test.go pins the
			   widened envelope — never the raw value, never a byte
			   beyond the ±32-rune window, and the state snapshot
			   stays redacted: only this per-query answer widens).
			   With the "Redact content from search" toggle ON the
			   frontend never calls this — and the service answers
			   nothing anyway (the S3 server-side gate). The
			   frontend's instant engine merges the ids into its
			   candidate pool at the note tier. */
			matches := s.ContentMatches(getStr(p, "query"))
			ids := make([]string, len(matches))
			snippets := map[string]search.ContentSnippet{}
			for i, m := range matches {
				ids[i] = m.ID
				if m.Snippet != nil {
					snippets[m.ID] = *m.Snippet
				}
			}
			return map[string]any{"ok": true, "ids": ids, "snippets": snippets}
		}
	case "importBackupPreview":
		{
			preview := s.Store.ImportBackupPreview(getStr(p, "json"))
			previewMap := map[string]any{
				"valid":    preview.Valid,
				"error":    preview.Error,
				"incoming": map[string]any{"items": preview.Items, "groups": preview.Groups, "categories": preview.Cats},
			}
			// UI-audit round 1 Phase 4: fragments announce their scope so the
			// import modal can explain the partial-export merge.
			if preview.Fragment != nil {
				previewMap["fragment"] = preview.Fragment
			}
			return map[string]any{"ok": true, "preview": previewMap}
		}
	case "importBackup":
		{
			summary, err := s.Store.ImportBackup(getStr(p, "mode"), getStr(p, "json"))
			if err != nil {
				return FailErr(err)
			}
			return s.done(map[string]any{"summary": summaryMap(summary)})
		}
	case "importFilesPreview":
		{
			preview := s.Store.ImportFilesPreview(filesOf(p))
			return map[string]any{"ok": true, "preview": map[string]any{
				"conflicts":   preview.Conflicts,
				"parsedCount": preview.ParsedCount,
			}}
		}
	case "importFilesApply":
		{
			res := store.ImportResolution{Choice: "keepBoth"}
			if r, ok := p["resolution"].(map[string]any); ok {
				res.Choice = getStr(r, "choice")
				res.ApplyAll, _ = r["applyAll"].(bool)
				if pf, ok := r["perFile"].([]any); ok {
					for _, x := range pf {
						if m, ok := x.(map[string]any); ok {
							res.PerFile = append(res.PerFile, store.PerFileResolution{
								FileIndex: int(getFloat(m, "fileIndex")),
								Choice:    getStr(m, "choice"),
							})
						}
					}
				}
			}
			summary, err := s.Store.ImportFilesApply(filesOf(p), res)
			if err != nil {
				return FailErr(err)
			}
			return s.done(map[string]any{"summary": summaryMap(summary)})
		}
	case "importFolderPreview":
		{
			return s.importFolderPreview(p)
		}
	case "importFolderApply":
		{
			return s.importFolderApply(p)
		}
	case "backupNow":
		{
			/* §71 W4 (v1.28.0, the owner's "manual backup option"): the
			   explicit verb — the store writes a `manual` kind backup of
			   the current data file (its own retention slice, newest 20)
			   and returns the FRESH list; the response embeds the new
			   state through done() so the UI re-renders immediately. The
			   payload is empty — there is nothing to parameterize. */
			backups, err := s.Store.BackupNow()
			if err != nil {
				return FailErr(err)
			}
			return s.done(map[string]any{"backups": backups})
		}
	case "restoreBackup":
		{
			if err := s.Store.RestoreBackup(getStr(p, "name")); err != nil {
				return FailErr(err)
			}
			return s.done(nil)
		}
	case "resetAllData":
		{
			/* v1.7.0 (DECISIONS.md §47): "start from scratch" — wipe the
			   vault, the deletion memory AND every automatic backup back to
			   the first-run state. keepSettings (default false for hand-
			   written calls) keeps the app preferences; the confirmation
			   dialog sends it explicitly either way. */
			keep := false
			if b := getBool(p, "keepSettings"); b != nil {
				keep = *b
			}
			before := s.Store.State().Data.Settings
			if err := s.Store.ResetAllData(keep); err != nil {
				return FailErr(err)
			}
			if !keep {
				/* The hotkey and the autostart registry must follow the
				   fresh settings — the same hooks updateSettings uses. A
				   failure rolls the one setting back; the data reset itself
				   is already done and safe, and main() re-syncs the registry
				   on the next launch either way. */
				after := s.Store.State().Data.Settings
				if after.Shortcut != before.Shortcut {
					if err := s.registerShortcut(after.Shortcut); err != nil {
						old := before.Shortcut
						_ = s.Store.UpdateSettings(store.SettingsPatch{Shortcut: &old})
						_ = s.registerShortcut(old)
					}
				}
				if after.StartWithWindows != before.StartWithWindows {
					if err := s.syncAutostartHook(after.StartWithWindows); err != nil {
						old := before.StartWithWindows
						_ = s.Store.UpdateSettings(store.SettingsPatch{StartWithWindows: &old})
					}
				}
			}
			return s.done(nil)
		}
	case "detectSharedDuplicates":
		{
			/* v1.8.0 (DECISIONS.md §48): the intelligent half of shared
			   credentials. Values never cross to the webview (§5.2), so
			   the scan runs HERE on the raw snapshot; the result carries
			   ids, names and group names only, plus the masked valueLast4
			   hint computed with the SAME rule the state envelope uses.
			   Read-only: no state in the response (nothing changed).
			   v1.11.1 (§52): the scan compares TRIMMED values (the item
			   editor stores Value verbatim, so real-world copies arrive
			   clipboard-padded) — and the hint is computed on the TRIMMED
			   value: the credential as the tolerant parser would have
			   stored it, so a padded survivor's card shows the token's
			   tail, never its padding. */
			st := s.Store.State()
			clusters := store.DetectSharedDuplicates(st.Data)
			for i := range clusters {
				for _, it := range st.Data.Items {
					if it.ID == clusters[i].ItemID {
						/* U1: the card's hint derives the value's PLAIN
						   text (a rich value's last-4 is its words' tail,
						   never the markup's). */
						clusters[i].ValueLast4 = last4PerRule(strings.TrimSpace(store.DocumentPlainText(it.Value)), st.Data.Settings.ShowLast4)
						break
					}
				}
			}
			return map[string]any{"ok": true, "clusters": clusters}
		}
	case "mergeSharedDuplicates":
		{
			/* v1.8.0: consolidate identical copies into one shared
			   credential — the canonical survives (shared=true), groups
			   are re-pointed at it, the duplicates go to the Trash with
			   tombstones. The store re-validates liveness and value
			   equality at apply time. */
			item, err := s.Store.MergeSharedDuplicates(getStrArr(p, "itemIds"))
			if err != nil {
				return FailErr(err)
			}
			return s.done(map[string]any{"id": item.ID})
		}
	case "clearRecoveredNotice":
		{
			s.Store.ClearRecoveredNotice()
			return s.done(nil)
		}
	/* ---- the security protocol's own verbs (docs/specs/security-
	   protocol.md) — the ONLY writers of the lock's settings fields.
	   They pass the locked gate above by construction: verifyPin IS the
	   unlock, lockNow is a no-op from either side, and setPin is the
	   Settings tab's flow (a locked app cannot change its PIN without
	   the old one — and securitySetPin's own body checks it against the
	   store's verifier, not the lock state). */
	case "securityVerifyPin":
		{
			res := s.securityVerifyPin(p)
			/* The unlock's success re-broadcasts like every mutation so
			   the OTHER window's webview drops its lock screen too (the
			   clavis:locked/unlocked event pair is the shell's; this
			   data-changed mirror is the pull half for a window that
			   missed the event). */
			return res
		}
	case "securityLockNow":
		{
			return s.securityLockNow()
		}
	case "securitySetPin":
		{
			return s.securitySetPin(p)
		}
	case "securityIdleMinutes":
		{
			/* Read-only helper for the Manager's idle timer: the
			   window needs the minutes without re-deriving the
			   envelope (GetState while locked strips the data, but the
			   settings block with the idle window crosses in both
			   shapes — this verb exists for the timer's single read). */
			return map[string]any{"ok": true, "idleMinutes": s.securityIdleMinutes()}
		}
	/* ---- the at-rest vault encryption's verbs (docs/specs/at-rest-
	   vault-encryption.md §4) — vault_seal.go owns the choreography.
	   They sit OUTSIDE the locked gate by the spec's own call ("the 423
	   refusals are unchanged" — the gate refuses the value-bearing reads
	   and, since DECISIONS §214, the import family): the
	   envelope key is not vault content, and an in-session caller can
	   unwrap the DPAPI blob directly anyway (same Windows user) — the
	   at-rest boundary is the disk, not this process's memory. The lock
	   keeps guarding the CONTENT exactly as before. */
	case "vaultSeal":
		{
			return s.vaultSeal(p)
		}
	case "vaultSealCommit":
		{
			return s.vaultSealCommit(p)
		}
	case "vaultSealCancel":
		{
			return s.vaultSealCancel()
		}
	case "vaultUnseal":
		{
			return s.vaultUnseal()
		}
	case "vaultRecover":
		{
			return s.vaultRecover(p)
		}
	case "vaultRecoveryKeyExport":
		{
			return s.vaultRecoveryKeyExport(p)
		}
	default:
		return Fail("Unknown action: "+action, 400)
	}
}

func summaryMap(s store.ImportSummary) map[string]any {
	return map[string]any{"added": s.Added, "updated": s.Updated, "skipped": s.Skipped}
}

func filesOf(p map[string]any) []store.ImportedFile {
	arr, ok := p["files"].([]any)
	if !ok {
		return nil
	}
	out := make([]store.ImportedFile, 0, len(arr))
	for _, x := range arr {
		if m, ok := x.(map[string]any); ok {
			out = append(out, store.ImportedFile{Name: getStr(m, "name"), Content: getStr(m, "content")})
		}
	}
	return out
}

func getFloat(p map[string]any, key string) float64 {
	if v, ok := p[key].(float64); ok {
		return v
	}
	return 0
}

func deref[T any](p *T) T {
	if p != nil {
		return *p
	}
	var zero T
	return zero
}

// strPtrOf returns a pointer only when the key was present (JSON null/absent
// means "don't touch"; "" means "clear").
func strPtrOf(v string, present bool) *string {
	if !present {
		return nil
	}
	return &v
}

// catPtrOf: absent/null → nil (keep); "" → treat as clear (nil below flag).
func catPtrOf(patch map[string]any) *string {
	v, ok := patch["categoryId"]
	if !ok || v == nil {
		return nil
	}
	s, _ := v.(string)
	return &s // including "" → applyItemPatch clears
}

func tagsPtrOf(patch map[string]any) *[]string {
	if _, ok := patch["tags"]; !ok {
		return nil
	}
	tags := getStrArr(patch, "tags")
	return &tags
}

// customFieldsOf parses an input/patch `fields` array ([]{name, value}).
// Present-but-malformed entries coerce (non-strings → ""), like the vault
// loader; a non-array value yields nil ("" — treated as no fields).
func customFieldsOf(p map[string]any, key string) []store.CustomField {
	arr, ok := p[key].([]any)
	if !ok {
		return nil
	}
	out := make([]store.CustomField, 0, len(arr))
	for _, x := range arr {
		m, ok := x.(map[string]any)
		if !ok {
			continue
		}
		// The custom-fields round: the per-field emoji rides the same
		// payload (the §88 verbatim rule — "" stays absent).
		out = append(out, store.CustomField{Name: getStr(m, "name"), Value: getStr(m, "value"), Icon: getStr(m, "icon")})
	}
	if len(out) == 0 {
		return nil
	}
	return out
}

// fieldsPtrOf is the patch convention (v1.17.0 §59): the key present =
// replace the whole list ([] included — clear), absent = keep.
func fieldsPtrOf(patch map[string]any) *[]store.CustomField {
	if _, ok := patch["fields"]; !ok {
		return nil
	}
	fields := customFieldsOf(patch, "fields")
	return &fields
}

// updateSettings applies the patch then the desktop side effects (hotkey
// re-registration, autostart) with rollback on failure.
//
// The security protocol's rule (docs/specs/security-protocol.md): the
// lock's settings fields NEVER ride this verb — securitySetPin is the
// only writer, and it demands the current PIN. The three keys are
// deleted from the patch here, so a hand-crafted updateSettings payload
// from a compromised webview can neither disable the lock, plant its
// own verifier, nor widen the idle window.
func (s *Service) updateSettings(patch map[string]any) map[string]any {
	delete(patch, "securityLockEnabled")
	delete(patch, "securityPinHash")
	delete(patch, "securityIdleMinutes")
	if len(patch) == 0 {
		return s.done(nil)
	}
	before := s.Store.State().Data.Settings

	glass := getInt(patch, "glassIntensity")
	mgrBounds, mgrSet := managerBoundsOf(patch)
	var err error
	if mgrSet {
		err = s.Store.UpdateSettings(store.SettingsPatch{
			Shortcut:         strPtrOf(getStr(patch, "shortcut"), patch["shortcut"] != nil),
			StartWithWindows: getBool(patch, "startWithWindows"),
			SolidMode:        getBool(patch, "solidMode"),
			GlassIntensity:   glass,
			ShowLast4:        getBool(patch, "showLast4"),
			SearchRedact:     getBool(patch, "searchRedact"),
			ManagerBounds:    mgrBounds,
			ManagerBoundsSet: true,
			// UX Round 2 S3 (U20): the shortcut-opens choice rides the
			// same patch (present-only, the strPtrOf shape).
			ShortcutOpens: strPtrOf(getStr(patch, "shortcutOpens"), patch["shortcutOpens"] != nil),
			// UX Round 3 S3 (U25): the Manager's column widths — the
			// getInt present-only shape (nil = leave unchanged).
			SidebarWidth: getInt(patch, "sidebarWidth"),
			ListWidth:    getInt(patch, "listWidth"),
		})
	} else {
		err = s.Store.UpdateSettings(store.SettingsPatch{
			Shortcut:         strPtrOf(getStr(patch, "shortcut"), patch["shortcut"] != nil),
			StartWithWindows: getBool(patch, "startWithWindows"),
			SolidMode:        getBool(patch, "solidMode"),
			GlassIntensity:   glass,
			ShowLast4:        getBool(patch, "showLast4"),
			SearchRedact:     getBool(patch, "searchRedact"),
			// UX Round 2 S3 (U20): the shortcut-opens choice rides the
			// same patch (present-only, the strPtrOf shape).
			ShortcutOpens: strPtrOf(getStr(patch, "shortcutOpens"), patch["shortcutOpens"] != nil),
			// UX Round 3 S3 (U25): the Manager's column widths — the
			// getInt present-only shape (nil = leave unchanged).
			SidebarWidth: getInt(patch, "sidebarWidth"),
			ListWidth:    getInt(patch, "listWidth"),
		})
	}
	if err != nil {
		return FailErr(err)
	}
	after := s.Store.State().Data.Settings

	// Shortcut changed → re-register the global hotkey (§3.3).
	if after.Shortcut != before.Shortcut {
		if err := s.registerShortcut(after.Shortcut); err != nil {
			// Roll back so the setting never points at a dead combo.
			old := before.Shortcut
			_ = s.Store.UpdateSettings(store.SettingsPatch{Shortcut: &old})
			_ = s.registerShortcut(old)
			return Fail(shortcutTakenMessage, 400)
		}
	}
	// Start-with-Windows changed → sync the registry (§3.1).
	if after.StartWithWindows != before.StartWithWindows {
		if err := s.syncAutostartHook(after.StartWithWindows); err != nil {
			// Roll back the toggle; the registry stays untouched.
			old := before.StartWithWindows
			_ = s.Store.UpdateSettings(store.SettingsPatch{StartWithWindows: &old})
			return Fail("Clavis could not change the “Start with Windows” setting. ("+err.Error()+")", 400)
		}
	}
	return s.done(nil)
}

func managerBoundsOf(patch map[string]any) (*store.ManagerBounds, bool) {
	v, ok := patch["managerBounds"]
	if !ok {
		return nil, false
	}
	if v == nil {
		return nil, true // clear
	}
	m, ok := v.(map[string]any)
	if !ok {
		return nil, false
	}
	b := &store.ManagerBounds{
		X: int(getFloat(m, "x")),
		Y: int(getFloat(m, "y")),
		W: int(getFloat(m, "w")),
		H: int(getFloat(m, "h")),
	}
	return b, true
}

// registerShortcut calls the injected shortcut hook (nil = nothing to do,
// mirroring the app==nil behavior of the Windows shell).
func (s *Service) registerShortcut(combo string) error {
	if s.RegisterShortcut == nil {
		return nil
	}
	return s.RegisterShortcut(combo)
}

// syncAutostartHook calls the injected autostart hook (nil = no-op success).
func (s *Service) syncAutostartHook(enabled bool) error {
	if s.SyncAutostart == nil {
		return nil
	}
	return s.SyncAutostart(enabled)
}
