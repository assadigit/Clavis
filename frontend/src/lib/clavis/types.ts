/**
 * CLAVIS — shared types.
 * Mirrors SPEC.md §4.2 file format exactly so the JSON on disk stays
 * compatible with the desktop edition.
 */

export const CURRENT_SCHEMA_VERSION = 1;
// Bumped by the release workflow (release.yml compares the tag with this).
export const APP_VERSION = "1.59.0";

export type EntryKind = "item" | "group";

/** One custom field as stored in the vault / returned by getValue
 *  (v1.17.0, DECISIONS §59). The state snapshot carries a names-only view
 *  (Item.fields below) — values cross only through the on-demand read. */
export interface CustomField {
  name: string;
  value: string;
  /** The custom-fields round (the owner's ask): the per-field emoji
   *  (📞 for a phone field) — the §88 rule verbatim: absent/"" = none.
   *  Pure decoration: it never rides copy lines or exports; only the
   *  editor rows and the field displays read it. */
  icon?: string;
}

/** The per-item visibility levels (v1.17.0, DECISIONS §59): "partial" =
 *  the last-4 hint (gated by settings.showLast4), "full" = the value shown
 *  in the open (the one §5.2 envelope exception). Absent = masked =
 *  today's rules. */
export type ItemVisibility = "partial" | "full";

export interface Category {
  id: string;
  name: string;
  sortOrder: number;
  /** Parent category id — hierarchical categories (v1.4.0, DECISIONS §41).
   *  Absent/null = top level. Mirrors Go's omitempty so flat vaults stay
   *  byte-identical to files written by older versions. */
  parentId?: string | null;
  /** Pinned folder (v1.11.0, DECISIONS §51): rides the mini palette's top
   *  list and drills into its whole subtree. Mirrors Go's omitempty
   *  (absent = false). */
  pinned?: boolean;
  /** The folder's icon pair (UX Round 17 D5 — "folders carry icons like
   *  every other kind"; the mobile's §194 ask 4 twin): the SAME pair items
   *  and groups carry — one emoji (`icon`) or a curated name (`iconName`:
   *  lucide, "brand:<slug>", "iran:<slug>"). Additive + omitempty, so a
   *  pre-round vault re-saves byte-identical; absent = the fixed Folder
   *  glyph (EntryTile's chain falls through to kind="category"). */
  icon?: string;
  iconName?: string;
}

export interface Item {
  id: string;
  name: string;
  /** One emoji picked on the phone (the mobile's §88; learned v1.17.0 §59
   *  so this repo stops stripping the phone's icons on re-save). The
   *  desktop preserves and carries it; §128 W5 (v1.29.0) threads it
   *  through the rows and both editors' pickers. */
  icon?: string;
  /** A curated lucide icon name picked on the desktop (UX Round 2
   *  §3.16/U21, v1.32.0). Renders AHEAD of the emoji in EntryTile
   *  (iconName → icon → the type glyph); a name outside the curated
   *  pack falls back to the type glyph. The mobile ignores the field
   *  until its own round (DECISIONS §142). */
  iconName?: string;
  /** Variable name used when a group is copied as NAME=value. May be "". */
  key: string;
  /** "" in the state snapshot — values are redacted at the backend
   *  boundary; the edit form fetches one value via the "getValue" action.
   *  NEVER logged, NEVER searched. The one exception (v1.17.0 §59): an
   *  item marked visibility-full carries its value here, by the owner's
   *  explicit choice. */
  value: string;
  /** Masked hint (§5.2): last 4 chars, only when showLast4 is on and the
   *  value is ≥ 12 characters; "" otherwise. Empty for visibility-full
   *  items (the value itself is in `value`). */
  valueLast4?: string;
  note: string;
  categoryId: string | null;
  tags: string[];
  isSecret: boolean;
  /** Shared credential (v1.6.0, DECISIONS §44): defined once — e.g. a
   *  GitHub token that works for every repo — then added to any number of
   *  project groups via Manage items. Mirrors Go's omitempty (absent = false). */
  shared?: boolean;
  /** Custom fields, NAMES ONLY (v1.17.0 §59): field values are
   *  secret-class and never cross in the state snapshot — the editor
   *  fetches them on demand via getValue. The full name+value pairs live
   *  in CustomField (getValue's response). */
  fields?: { name: string }[];
  /** The item's field count (companion of fields; v1.17.0 §59). */
  fieldsCount?: number;
  /** Per-item visibility (v1.17.0 §59): "partial" | "full"; absent =
   *  masked = today's behavior. A display preference only — copy behavior
   *  and the isSecret clipboard verdict never change. */
  visibility?: ItemVisibility;
  /** Manual order (v1.21.0): the drag-reorder position among the sibling
   *  entries of one folder (1-based, renumbered by moveEntry). Absent = 0 =
   *  never ordered — those entries keep the finding rank behind every
   *  explicitly ordered one. Mirrors Go's omitempty. */
  sortOrder?: number;
  pinned: boolean;
  useCount: number;
  lastUsedAt: string | null;
  createdAt: string; // ISO-8601
  updatedAt: string; // ISO-8601
  deletedAt: string | null; // soft delete (trash)
}

export interface Group {
  id: string;
  name: string;
  /** One emoji picked on the phone (the mobile's §88; learned v1.17.0 §59
   *  — preserved, carried, never stripped). */
  icon?: string;
  /** The desktop's curated lucide icon (UX Round 2 §3.16/U21) — Item.iconName's
   *  own rules: renders ahead of the emoji, unknown names fall back to the
   *  type glyph, the mobile ignores it until its own round. */
  iconName?: string;
  categoryId: string | null;
  tags: string[];
  /** References to items (shared items), in group order. Empty for
   *  document groups. */
  itemIds: string[];
  /** "document" = whole-document bulk-paste group (v1.5.0 §40); absent or
   *  anything else = classic items group. */
  mode?: string;
  /** Always "" in the state snapshot — documents are redacted at the
   *  backend boundary like item values; the editor fetches one document via
   *  the "getGroupDocument" action. NEVER logged. */
  document?: string;
  /** Document groups only: copies are secret payloads (clipboard-history
   *  exclusion, §5.2). Items-mode groups derive the verdict from members. */
  isSecret?: boolean;
  /** Document size hints (redacted state carries no text, just stats). */
  docChars?: number;
  docLines?: number;
  /** Document groups only (v1.15.0 §57): the stored document is rich text
   *  (sentinel-prefixed HTML) — the UI switches its hint and editor mode.
   *  The text itself still never travels in the state. */
  docRich?: boolean;
  /** Manual order (v1.21.0) — Item.sortOrder's own rules, mirrored. */
  sortOrder?: number;
  pinned: boolean;
  useCount: number;
  lastUsedAt: string | null;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

/** True when the group stores one verbatim pasted document (§40). */
export function isDocumentGroup(g: Pick<Group, "mode"> | undefined | null): boolean {
  return g?.mode === "document";
}

export interface ManagerBounds {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Settings {
  shortcut: string;
  startWithWindows: boolean;
  solidMode: boolean;
  /** 0–100, scales glass opacity and blur. (Reserved, unused — the slider
   *  feature is gone; the field stays so old data files keep loading. The
   *  Go model mirrors this comment: see internal/store/model.go.) */
  glassIntensity: number;
  showLast4: boolean;
  /** §71 W2 (v1.26.0): "Redact content from search" — true = today's §59
   *  metadata-only search (the frontend never asks Go for content ids);
   *  ABSENT (the Go field is omitempty so OFF vaults stay byte-identical)
   *  = false = the DEFAULT = the full-content search. Always read as
   *  `settings.searchRedact ?? false`. Device choice in the showLast4
   *  shape (internal/store/model.go — the Go struct documents the pair). */
  searchRedact?: boolean;
  /** UX Round 2 S3 (U20): what the global shortcut opens — "popup" (the
   *  DEFAULT, today's mini palette) or "manager" (the full Manager
   *  window). The Go field is omitempty in the visibility pair's stored
   *  form: the snapshot carries it only when the choice is "manager", so
   *  always read as `settings.shortcutOpens ?? "popup"`. */
  shortcutOpens?: "popup" | "manager";
  /** UX Round 3 S3 (U25): the Manager's remembered column widths in DIP
   *  units — the sidebar and the entry list. Per-device layout state in
   *  the ManagerBounds shape (the same settings seam); the Go fields are
   *  omitempty and 0 (absent) = the built-in default, so always read
   *  through normalizeSidebarWidth/normalizeListWidth
   *  (components/clavis/column-sizes.ts) — never raw. A reset writes 0s
   *  and the keys drop from the vault. */
  sidebarWidth?: number;
  listWidth?: number;
  managerBounds: ManagerBounds | null;
  /** The security protocol (docs/specs/security-protocol.md): the app
   *  lock's state fields. The Go fields are omitempty — a pre-lock vault
   *  carries none of them, so every read goes through `?? false` / `?? 0`.
   *  The PIN verifier (securityPinHash) NEVER crosses to the webview in
   *  ANY snapshot (Go strips it, locked or unlocked); these three are
   *  the metadata the UI renders. */
  securityLockEnabled?: boolean;
  securityIdleMinutes?: number;
}

export interface VaultData {
  schemaVersion: number;
  appVersion: string;
  encryption: { enabled: boolean };
  settings: Settings;
  categories: Category[];
  items: Item[];
  groups: Group[];
}

export interface BackupInfo {
  name: string;
  /** ISO date string of when the backup was taken (from its filename). */
  takenAt: string;
  sizeBytes: number;
}

/** One vault as State carries it (v1.23.0, the vault round): id + name —
 *  a vault name is a user-chosen label, like a category name; plain
 *  metadata, never redacted. */
export interface VaultMeta {
  id: string;
  name: string;
}

/** One recorded copy as the clipboard history hands it to the webview
 *  (docs/specs/clipboard-history.md, the S1 contract): a random id, the
 *  one-line preview of the first 200 characters, the source app's private
 *  flag (display-only — the Go side decides how a copy is written back)
 *  and the RFC 3339 time it was copied. There is deliberately NO text
 *  field: the full copy never crosses. A preview can contain a password —
 *  never log it and never put it in an error message. */
export interface ClipHistoryItem {
  id: string;
  preview: string;
  private: boolean;
  at: string;
}

/** Full state payload returned by the Go service and after mutations. */
export interface ClavisState {
  data: VaultData;
  backups: BackupInfo[];
  readOnly: boolean;
  readOnlyReason: string | null;
  recoveredNotice: string | null;
  dataDir: string;
  appVersion: string;
  /** Desktop only: whether Windows "Transparency effects" is on (§5.9). */
  osTransparency: boolean;
  /** v1.23.0: the active vault and the registry list (plain metadata). */
  vault: VaultMeta;
  vaults: VaultMeta[];
  /** The security protocol (docs/specs/security-protocol.md): the lock
   *  markers. locked=true means the data blocks above are EMPTY (a
   *  locked envelope crosses no vault content) and the window renders
   *  its lock screen; lockEnabled says a PIN exists. The pair is absent
   *  in the fake-data harness states (never locked). */
  locked?: boolean;
  lockEnabled?: boolean;
  /** The at-rest vault encryption round (docs/specs/at-rest-vault-
   *  encryption.md, S2 — mirrors Go's state envelope): vaultSealed says
   *  the live clavis-data.json sniffed as a CLAVIS-VAULT1 envelope;
   *  vaultKeyLost is the DPAPI unwrap failure — its OWN screen (never
   *  the corruption banner), with keyLostReason carrying the sentence.
   *  Metadata, redaction-safe (file shape and state markers, never
   *  secrets); absent in the fake-data harness states (never sealed). */
  vaultSealed?: boolean;
  vaultKeyLost?: boolean;
  keyLostReason?: string | null;
}

export interface ImportConflict {
  fileIndex: number;
  fileName: string;
  kind: EntryKind;
  name: string;
  /** What already exists with this name/key. */
  existingName: string;
  existingId: string;
  reason: "name" | "key";
}

export interface ImportSummary {
  added: number;
  updated: number;
  skipped: number;
}

/** Light view of an item or a group used by the frontend list & popup. */
export type AnyEntry =
  | ({ kind: "item" } & Item)
  | ({ kind: "group" } & Group);

/* ---- shared-credential detection (v1.8.0, DECISIONS §48) ---- */

/** One copy of a duplicated value: the item plus the live groups that
 *  reference it. Detected by the BACKEND — values never cross the boundary,
 *  so the frontend can only ever see these name-only summaries. */
export interface SharedDuplicateMember {
  itemId: string;
  name: string;
  key: string;
  groupNames: string[];
}

/** A detected duplicate set: K live items holding the exact same value,
 *  together referenced by ≥2 distinct groups ("the same token pasted into
 *  every project"). itemId is the copy that survives a merge. */
export interface SharedDuplicateCluster {
  itemId: string;
  name: string;
  key: string;
  /** Masked hint (§5.2 rule, applied backend-side): last 4 chars only when
   *  showLast4 is on and the value is ≥ 12 characters. */
  valueLast4?: string;
  copies: number;
  /** Distinct group names across all members, sorted. */
  groupNames: string[];
  /** Every copy (the canonical included), oldest-first. */
  members: SharedDuplicateMember[];
}
