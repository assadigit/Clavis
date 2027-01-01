/**
 * CLAVIS — data model (SPEC §4.2).
 *
 * JSON tags match the reference implementation byte-for-byte so the file on
 * disk stays compatible across editions. Item values are never logged.
 */
package store

import "time"

const (
	CurrentSchemaVersion = 1
	// TrashDays is how long soft-deleted entries stay in the trash.
	TrashDays = 30
	// DailyKeep is the number of newest daily backups kept.
	DailyKeep = 10
	// PreKeepDays is how long pre-migration/pre-import backups are kept.
	PreKeepDays = 30
	// ManualKeep is the number of newest manual backups kept (§71 W4,
	// v1.28.0 — the owner's "up to 30" ask): DailyKeep + ManualKeep = 30.
	ManualKeep = 20
	// MaxCategoryDepth caps how deep categories may nest (v1.4.0,
	// DECISIONS.md §41). 8 is far beyond any sane sidebar tree while
	// still bounding the ancestor walks that guard against cycles.
	MaxCategoryDepth = 8
	// GroupModeDocument marks a whole-document group (v1.5.0, DECISIONS.md
	// §40): the user pasted one entire text/markdown file during creation
	// and the group stores it VERBATIM. Anything else — including "" — is
	// a classic items group (a references list over shared items).
	GroupModeDocument = "document"
	// VisibilityPartial / VisibilityFull are the two non-default per-item
	// visibility levels (v1.17.0, DECISIONS §59 — Phase 2.5, the owner's
	// "not all data are sensitive" ask): "partial" = the last-4 hint
	// (gated by settings.showLast4), "full" = the value shown in the open
	// (the one §5.2 envelope exception). Absent/"" = masked = today's
	// rules. NormalizeVisibility coerces everything else to "".
	VisibilityPartial = "partial"
	VisibilityFull    = "full"
	// ShortcutOpensPopup / ShortcutOpensManager are the two U20 (UX
	// Round 2, S3) answers to "what does the global shortcut opens" — the
	// API spelling the settings patch speaks. The STORED form follows the
	// visibility pair's discipline: only the non-default choice
	// ("manager") is ever written; ""/absent = the popup default, so
	// vaults written by older versions stay byte-identical and older
	// builds simply ignore the additive key.
	ShortcutOpensPopup   = "popup"
	ShortcutOpensManager = "manager"
)

// NormalizeShortcutOpens maps the stored form: "manager" stays; the
// "popup" API spelling and everything else (missing, "", a hand-edited
// value) normalize to "" — the popup default, the key that is never
// written.
func NormalizeShortcutOpens(v string) string {
	if v == ShortcutOpensManager {
		return v
	}
	return ""
}

// NormalizeVisibility keeps only the two spelled levels (v1.17.0 §59);
// everything else — missing, "", a hand-edited value — is the default
// (masked, today's behavior).
func NormalizeVisibility(v string) string {
	if v == VisibilityPartial || v == VisibilityFull {
		return v
	}
	return ""
}

// CustomField is one user-defined name→value pair on an item (v1.17.0,
// DECISIONS §59 — Phase 2.5): the postal-code case and friends. Insertion
// order is the editor's order; duplicate names are allowed (the dotenv
// dedupe applies at copy time, not storage time — the key philosophy).
//
// Icon is the custom-fields round's per-field emoji (the owner's ask: a
// telephone number field can wear 📞): the §88 rule verbatim — stored
// UNTRIMMED, "" stays absent (omitempty keeps pre-icon vaults
// byte-identical, and an older build simply ignores the additive key).
// It is pure decoration: it never rides the copy lines, the dotenv
// export or the markdown exchange (a FIELDNAME=value line must stay
// machine-readable); only the UI reads it.
type CustomField struct {
	Name  string `json:"name"`
	Value string `json:"value"`
	Icon  string `json:"icon,omitempty"`
}

// Encryption is the hook for a future master password (always off in v1).
type Encryption struct {
	Enabled bool `json:"enabled"`
}

// ManagerBounds remembers the Manager window geometry (DIP units).
type ManagerBounds struct {
	X int `json:"x"`
	Y int `json:"y"`
	W int `json:"w"`
	H int `json:"h"`
}

// Settings mirrors the settings block of the data file.
type Settings struct {
	Shortcut         string `json:"shortcut"`
	StartWithWindows bool   `json:"startWithWindows"`
	SolidMode        bool   `json:"solidMode"`
	// GlassIntensity is reserved and unused (the slider feature was
	// removed; UI-audit round 1 Phase 9, F-025). Kept so old data files
	// keep loading; NormalizeVault still clamps it defensively.
	GlassIntensity int `json:"glassIntensity"`
	// SearchRedact is the search-scope toggle (v1.26.0 §71 W2, the §59
	// amendment's setting): true = "Redact content from search" — today's
	// §59 metadata-only index (the desktop never even calls ContentMatches,
	// so no value is read for search); false/absent (the DEFAULT) = nothing
	// redacted = the full-content search. A display-scope preference in the
	// showLast4 shape — patched through SettingsPatch, normalized in
	// NormalizeVault; omitempty keeps vaults written by older versions
	// byte-identical, and older Clavis builds simply ignore the unknown
	// key (§4.2 lenient loading).
	SearchRedact  bool           `json:"searchRedact,omitempty"`
	ShowLast4     bool           `json:"showLast4"`
	ManagerBounds *ManagerBounds `json:"managerBounds"`
	// ShortcutOpens is U20 (UX Round 2, S3): what the global shortcut
	// opens. The STORED form is the visibility pair's discipline: ""
	// (absent — the DEFAULT, today's mini popup) or "manager" (the full
	// Manager window); the "popup" API spelling normalizes to "". omitempty
	// therefore keeps vaults written by older versions byte-identical, and
	// older Clavis builds simply ignore the additive key (§4.2 lenient
	// loading).
	ShortcutOpens string `json:"shortcutOpens,omitempty"`
	// SidebarWidth / ListWidth are U25 (UX Round 3, S3): the Manager's
	// remembered column widths in DIP units — the sidebar and the entry
	// list. The ManagerBounds precedent (per-device layout state in the
	// settings block), the shortcutOpens stored form: 0 (absent — the
	// DEFAULT, today's token-math widths) or a clamped pixel count; a
	// reset writes 0s and the keys drop from the vault. omitempty keeps
	// vaults written by older versions byte-identical, and older builds
	// simply ignore the additive keys (§4.2 lenient loading). NormalizeVault
	// clamps into range on load; UpdateSettings clamps on write.
	SidebarWidth int `json:"sidebarWidth,omitempty"`
	ListWidth    int `json:"listWidth,omitempty"`
	// SecurityLockEnabled / SecurityPinHash / SecurityIdleMinutes are the
	// security protocol's app-lock block (docs/specs/security-protocol.md,
	// the model.go:107-132 additive pattern exactly): the lock's on/off,
	// the PIN-or-password's PBKDF2-HMAC-SHA256 verifier, and the idle
	// re-lock window (0 = never re-lock; the app still boots locked).
	// The hash NEVER crosses to the webview — redactState drops the
	// whole settings block's copy rule below (settings_redact_test.go's
	// companion pins) — and omitempty keeps pre-lock vaults
	// byte-identical: an older build simply ignores the keys (§4.2
	// lenient loading), a locked vault on an older build opens unlocked
	// (the lock is a THIS-version feature, never a data-format break).
	SecurityLockEnabled bool   `json:"securityLockEnabled,omitempty"`
	SecurityPinHash     string `json:"securityPinHash,omitempty"`
	SecurityIdleMinutes int    `json:"securityIdleMinutes,omitempty"`
}

// The U25 column-width clamps (DIP) — the frontend mirrors these in
// components/clavis/column-sizes.ts (the render-side normalizer owns the
// same pairs; the store clamps defensively so a hand-edited vault can
// never smuggle a degenerate layout in).
const (
	SidebarWidthMin = 140
	SidebarWidthMax = 280
	ListWidthMin    = 240
	ListWidthMax    = 560
)

// ClampSidebarWidth clamps a sidebar width into its range; <= 0 stays 0
// (the omitempty default — "never set", never a real width).
func ClampSidebarWidth(v int) int {
	if v <= 0 {
		return 0
	}
	if v < SidebarWidthMin {
		return SidebarWidthMin
	}
	if v > SidebarWidthMax {
		return SidebarWidthMax
	}
	return v
}

// ClampListWidth clamps an entry-list width into its range; <= 0 stays 0.
func ClampListWidth(v int) int {
	if v <= 0 {
		return 0
	}
	if v < ListWidthMin {
		return ListWidthMin
	}
	if v > ListWidthMax {
		return ListWidthMax
	}
	return v
}

// Category is a user-created category. ParentID nests it under another
// category (nil = top level); nesting arrived in v1.4.0 (DECISIONS.md §41).
// The field is omitempty so flat vaults stay byte-identical to older files,
// and older Clavis versions simply ignore the unknown key (§4.2 lenient
// loading) — subcategories then appear as plain top-level categories.
type Category struct {
	ID        string  `json:"id"`
	Name      string  `json:"name"`
	SortOrder int     `json:"sortOrder"`
	ParentID  *string `json:"parentId,omitempty"`
	// Pinned marks a folder the user wants in the mini palette (v1.11.0,
	// DECISIONS.md §51): a pinned folder rides the palette's top list and
	// drills into its whole subtree. omitempty keeps vaults written by
	// older versions byte-identical, and older Clavis builds simply ignore
	// the unknown key (§4.2 lenient loading); NormalizeVault defaults
	// absent → false.
	Pinned bool `json:"pinned,omitempty"`
	// Icon is one emoji the owner picked for the FOLDER (UX Round 17 D5 —
	// "folders carry icons like every other kind"; the mobile's §194 ask 4
	// twin, so one vault means the same thing on both apps). Item.Icon's
	// own shape and rules: stored VERBATIM, never trimmed, "" stays absent
	// (omitempty), and old builds ignore the unknown key on load (§4.2
	// lenient loading). The declaration order (after Pinned) mirrors the
	// mobile's shipped model — phone-written vaults re-saved here stay
	// byte-identical.
	Icon string `json:"icon,omitempty"`
	// IconName — Item.IconName's own shape and rules (the curated lucide
	// pack + the "brand:" / "iran:" namespaces): verbatim, never trimmed, ""
	// absent (omitempty). The desktop renders the chain iconName → icon →
	// the fixed Folder glyph, so a folder with neither keeps today's mark.
	IconName string `json:"iconName,omitempty"`
}

// Item is a stored secret / prompt / note. Value never appears in logs.
type Item struct {
	ID   string `json:"id"`
	Name string `json:"name"`
	// Icon is one emoji the owner picked on the phone (the mobile's §88,
	// shipped there since v0.11.0). v1.17.0 (DECISIONS §59) learns the
	// field so this repo STOPS STRIPPING the phone's icons on re-save:
	// it is preserved verbatim, carried in the state envelope, and
	// round-trips byte-exact. The declaration position (after name)
	// mirrors the mobile's shipped model — phone-written vaults re-saved
	// here stay byte-identical. v1.29.0 (§128 W5) RESCINDS the v1.17.0
	// "renders nothing from it" line: the desktop now threads the icon
	// through its rows and editors — the list/tree/popup/member/trash
	// rows render it in the lead tile, both editors pick it (the §88
	// field rides every write verb). The byte-compat contract is
	// untouched: still omitempty, still verbatim, still never trimmed.
	Icon string `json:"icon,omitempty"`
	// IconName is a curated lucide icon picked on the desktop (UX Round 2
	// §3.16/U21, v1.32.0). Same shape and rules as Icon: stored VERBATIM,
	// never trimmed, "" stays absent (omitempty) — and old builds that
	// predate the field simply ignore the unknown key on load (§4.2
	// lenient loading), like every additive field before it. The DESKTOP
	// renders it ahead of the emoji (EntryTile order: iconName → icon →
	// the type glyph); the MOBILE ignores it until its own catch-up round
	// (DECISIONS §142 — known limitation, recorded in the handoff).
	IconName string `json:"iconName,omitempty"`
	Key      string `json:"key"`
	// Value is the item's payload. Never in the state snapshot except
	// for full-visibility items (the one §5.2 envelope exception).
	Value      string   `json:"value"`
	Note       string   `json:"note"`
	CategoryID *string  `json:"categoryId"`
	Tags       []string `json:"tags"`
	IsSecret   bool     `json:"isSecret"`
	// Shared marks a shared credential (v1.6.0, DECISIONS.md §44): defined
	// once — e.g. a GitHub token that works for every repo — then added to
	// any number of project groups. It is a normal item in every other way
	// (same copy path, same secret masking); the flag only drives the Shared
	// view in the sidebar and the quick-add chips in the Manage items modal.
	// omitempty keeps vaults written by older versions byte-identical, and
	// older Clavis builds simply ignore the unknown key (§4.2 lenient
	// loading).
	Shared bool `json:"shared,omitempty"`
	// Fields are the user-defined name→value pairs (v1.17.0, DECISIONS
	// §59 — Phase 2.5). omitempty keeps vaults written by older versions
	// byte-identical, and older Clavis builds simply ignore the unknown
	// key (§4.2 lenient loading) — until they re-save, which is why the
	// lockstep release rule exists (mobile §116.2). Field VALUES are
	// secret-class in the state envelope (names + count only).
	Fields []CustomField `json:"fields,omitempty"`
	// Visibility is the per-item display level (v1.17.0, DECISIONS §59):
	// "partial" | "full" (NormalizeVisibility coerces the rest to "");
	// absent = masked = today's behavior. A display preference only — it
	// never changes what is copied, and isSecret keeps driving the
	// clipboard-privacy verdict.
	Visibility string `json:"visibility,omitempty"`
	// SortOrder is the MANUAL entry order (v1.21.0): the drag-and-drop
	// reorder position among the sibling entries of one folder (or the
	// top level), renumbered 0..n-1 by MoveEntry. Absent (= 0) entries
	// rank by the finding order (pinned → useCount → lastUsedAt → name)
	// behind entries that carry an explicit order — pre-reorder vaults
	// re-save byte-identical (omitempty) and old builds simply ignore
	// the unknown key (§4.2 lenient loading).
	SortOrder  int     `json:"sortOrder,omitempty"`
	Pinned     bool    `json:"pinned"`
	UseCount   int     `json:"useCount"`
	LastUsedAt *string `json:"lastUsedAt"`
	CreatedAt  string  `json:"createdAt"`
	UpdatedAt  string  `json:"updatedAt"`
	DeletedAt  *string `json:"deletedAt"`
}

// Group stores references to items (shared items), in group order — or, in
// document mode, one verbatim pasted document (v1.5.0, DECISIONS.md §40).
// Mode/Document/IsSecret are omitempty so vaults written by older versions
// stay byte-identical on load+save, and older Clavis builds simply ignore
// the unknown keys (§4.2 lenient loading).
type Group struct {
	ID   string `json:"id"`
	Name string `json:"name"`
	// Icon is one emoji the owner picked on the phone (the mobile's §88) —
	// the Item.Icon shape and rules; v1.17.0 (DECISIONS §59) preserves it
	// verbatim so this repo stops stripping the phone's icons on re-save.
	Icon string `json:"icon,omitempty"`
	// IconName — Item.IconName's own shape and rules (UX Round 2
	// §3.16/U21, v1.32.0): the curated lucide pack, verbatim, never
	// trimmed, "" absent (omitempty), ignored by old builds on load.
	IconName   string   `json:"iconName,omitempty"`
	CategoryID *string  `json:"categoryId"`
	Tags       []string `json:"tags"`
	ItemIDs    []string `json:"itemIds"`
	// Mode is "" (classic items group) or GroupModeDocument.
	Mode string `json:"mode,omitempty"`
	// Document holds the whole pasted file byte-exact (every whitespace
	// char, line break and blank line) when Mode == GroupModeDocument.
	Document string `json:"document,omitempty"`
	// IsSecret marked document-group copies as secret payloads so the
	// §5.2 clipboard-privacy formats applied (kept out of Win+V history
	// and cloud sync). UX Round 11 (the owner's ask): the Secret toggle
	// and its exclusion are GONE — document copies always ride the normal
	// clipboard, so the flag is storage-only now (kept for vault
	// compatibility; Copy/GroupCopyText never read it). Items-mode
	// groups still derive the verdict from their members.
	IsSecret bool `json:"isSecret,omitempty"`
	// SortOrder is the MANUAL entry order (v1.21.0) — Item.SortOrder's
	// own rules and byte-identity guarantees, mirrored for groups.
	SortOrder  int     `json:"sortOrder,omitempty"`
	Pinned     bool    `json:"pinned"`
	UseCount   int     `json:"useCount"`
	LastUsedAt *string `json:"lastUsedAt"`
	CreatedAt  string  `json:"createdAt"`
	UpdatedAt  string  `json:"updatedAt"`
	DeletedAt  *string `json:"deletedAt"`
}

// IsDocumentGroup reports whether the group stores one verbatim document
// instead of a member-item list.
func (g Group) IsDocumentGroup() bool { return g.Mode == GroupModeDocument }

// VaultData is the whole clavis-data.json document.
type VaultData struct {
	SchemaVersion int        `json:"schemaVersion"`
	AppVersion    string     `json:"appVersion"`
	Encryption    Encryption `json:"encryption"`
	Settings      Settings   `json:"settings"`
	Categories    []Category `json:"categories"`
	Items         []Item     `json:"items"`
	Groups        []Group    `json:"groups"`
}

// EntryKind discriminates items and groups.
type EntryKind string

const (
	KindItem     EntryKind = "item"
	KindGroup    EntryKind = "group"
	KindCategory EntryKind = "category" // UX Round 15: the undo ring's own kind (never a verb payload)
)

// BackupInfo describes one file inside backups/.
type BackupInfo struct {
	Name      string `json:"name"`
	TakenAt   string `json:"takenAt"`
	SizeBytes int64  `json:"sizeBytes"`
}

/*
VaultMeta is one registry entry as State carries it (v1.23.0, the vault

	round): id + name only — a vault name is a user-chosen label, like a
	category name; never redacted, never exported, never a secret. The
	createdAt/lastOpenedAt registry internals stay device-local.
*/
type VaultMeta struct {
	ID   string `json:"id"`
	Name string `json:"name"`
}

// State is the full snapshot served to the frontend.
type State struct {
	Data            VaultData    `json:"data"`
	Backups         []BackupInfo `json:"backups"`
	ReadOnly        bool         `json:"readOnly"`
	ReadOnlyReason  *string      `json:"readOnlyReason"`
	RecoveredNotice *string      `json:"recoveredNotice"`
	DataDir         string       `json:"dataDir"`
	AppVersion      string       `json:"appVersion"`
	/* v1.23.0: the vault metadata (plain, never redacted — Finding 6).
	   Vault is the active vault; Vaults is the registry list. Empty
	   values mean "not wired" (the bare test stores). */
	Vault  VaultMeta   `json:"vault"`
	Vaults []VaultMeta `json:"vaults"`
	/* The at-rest vault encryption round (docs/specs/at-rest-vault-
	   encryption.md): VaultSealed says the live clavis-data.json sniffed
	   as a CLAVIS-VAULT1 envelope (metadata, redaction-safe — it is file
	   shape, never a secret); VaultKeyLost marks the DPAPI unwrap failure
	   (the key-loss state, its own screen — never the corruption banner),
	   with the human-readable reason beside it. */
	VaultSealed   bool    `json:"vaultSealed"`
	VaultKeyLost  bool    `json:"vaultKeyLost"`
	KeyLostReason *string `json:"keyLostReason,omitempty"`
}

// DefaultSettings is the first-run settings block (§4.2).
func DefaultSettings() Settings {
	return Settings{
		Shortcut:         "Ctrl+Shift+Space",
		StartWithWindows: true,
		SolidMode:        false,
		GlassIntensity:   100,
		ShowLast4:        true,
		// §71 W2: DEFAULT OFF — nothing redacted, the full-content search
		// is the owner-chosen default (false is the zero value; spelled out
		// here so the default is documented at the struct's own birthplace).
		SearchRedact:  false,
		ManagerBounds: nil,
		// UX Round 2 S3 (U20): the default is the ZERO VALUE — "" = the
		// popup (today's behavior); only "manager" is ever stored.
	}
}

// NewerVersionMessage is the read-only guard message (§4.4).
const NewerVersionMessage = "This data was created by a newer version of Clavis. Please update the app."

// NowISO emits the same shape as the reference implementation's toISOString
// (UTC, millisecond precision, always "Z"). Lexicographic comparison of two
// NowISO strings is chronological.
func NowISO(t time.Time) string {
	return t.UTC().Format("2006-01-02T15:04:05.000Z")
}

// StarterVault builds the first-run content: three categories, no items (§4.3).
func StarterVault(appVersion string, newID func() string, now time.Time) VaultData {
	return VaultData{
		SchemaVersion: CurrentSchemaVersion,
		AppVersion:    appVersion,
		Encryption:    Encryption{Enabled: false},
		Settings:      DefaultSettings(),
		Categories: []Category{
			{ID: newID(), Name: "Credentials", SortOrder: 0},
			{ID: newID(), Name: "Prompts", SortOrder: 1},
			{ID: newID(), Name: "Notes", SortOrder: 2},
		},
		Items:  []Item{},
		Groups: []Group{},
	}
}
