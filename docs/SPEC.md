# CLAVIS — Build Specification

Version 1.0 of this spec. Read the whole file before writing any code.
Companion file: `frontend/src/design-tokens.css` (all colors, glass, type, spacing, motion).

---

## 0. Rules for the agent (read first)

1. The owner is a non-technical designer. He cannot read or patch code. You must deliver a **fully working app end to end** with **no manual steps for him**.
2. **Do not ask him questions.** If something is unclear, pick the safest option consistent with this spec, and write the decision into `DECISIONS.md` (one line each: what was unclear, what you chose, why).
3. If a tool, library, or step fails, fix it yourself and continue. Only stop when the whole app builds, passes its tests, and both deliverables exist (section 9).
4. Install any missing prerequisites yourself (Go, Node.js LTS, NSIS, WebView2 runtime, Wails CLI). Prefer `winget` on Windows.
5. Never hard-code a color, font, radius, or spacing value in the UI. Everything comes from `frontend/src/design-tokens.css` variables.
6. Never log, print, or write secret values to the console, to log files, or to error messages. Item values appear only in the UI (when revealed) and in the data file.
7. Keep a running `BUILD_LOG.md` (short entries) so progress is traceable.
8. Every place this spec says "must" is mandatory. "Should" means do it unless it proves impossible, then log it in `DECISIONS.md`.

---

## 1. Product summary

**Clavis** (Latin for "key") is a tiny, ultra-fast Windows tray app. The owner runs 5–6 software projects in parallel and copy-pastes credentials (GitHub tokens, Cloudflare tokens, etc.), repeated prompts and notes 100+ times a day from scattered notepad files. Clavis stores them all in one place and puts any item on the clipboard in about two seconds: press a global shortcut, type a few letters, press Enter, done.

**Success metric:** shortcut press to "copied" in about 2 seconds and 3 keystrokes. The popup must appear in 150 ms or less.

**Two kinds of things:**
- **Item**: one value (a long token, a prompt, a note).
- **Group**: an ordered list of items under one name (for example "Sedanama credentials"). Copying a group puts all its items on the clipboard as `NAME=value` lines (.env style). A group holds only what the user puts into it. No type restrictions.

**Shared items:** one item can belong to many groups. Edit it once and every group sees the change (with a confirmation, section 5.6).

**Organization:** user-created categories (starter set: Credentials, Prompts, Notes), free-form tags, and one instant search across name, category and tag.

---

## 2. Platform and technology

- **Target:** Windows 10 (version 1809 or newer) and Windows 11. Windows only. 64-bit.
- **Framework: Wails v3** (Go backend + web frontend). Reason: v3 provides multiple windows and a system tray, which Clavis needs. As of this spec, v3 is in beta. **Pin the exact Wails v3 version** you use in `go.mod` and record it in `DECISIONS.md`. Read the official Wails v3 docs first (https://v3.wails.io and the status page) for the current API; do not rely on memory.
- **Frontend:** React + TypeScript + Vite. No CSS framework: plain CSS using the variables in `frontend/src/design-tokens.css`. Fonts bundled via npm (`@fontsource-variable/inter` and `@fontsource/jetbrains-mono`), never loaded from the internet.
- **Global hotkey:** Wails does not provide a system-wide hotkey. Use `golang.design/x/hotkey`, or Win32 `RegisterHotKey` through `golang.org/x/sys/windows` on a dedicated locked OS thread with a message loop. Verify it works while another app has focus.
- **Fallback plan** (use only if Wails v3 proves unusable after real attempts): Wails v2 (stable) as a single window that switches between "popup mode" and "manager mode" by resizing/re-positioning, plus `fyne.io/systray` for the tray icon. Log the switch in `DECISIONS.md`. The user-visible behavior must stay identical.
- **No network access at runtime.** The app must work fully offline and must never send data anywhere. No telemetry, no update checks, no analytics.
- **Windows 10 has no native blur.** Do **not** depend on Mica/Acrylic. Glass is created by the app itself (section 7).

---

## 3. Application behavior

### 3.1 Process model
- Clavis runs as a **background tray app**. On launch it creates two windows up front and keeps both hidden: the **Popup** and the **Manager**. Showing a pre-created window is what makes the popup instant. **Never create the popup on demand.**
- **Single instance.** If a second copy starts (for example installed and portable both launched), it must not run. It signals the first instance to open the Manager window and exits. Reason: two copies would fight over the shortcut and could damage the data file.
- **Start with Windows:** a Settings toggle, **on by default after the first run**. Implement with the `HKCU\Software\Microsoft\Windows\CurrentVersion\Run` registry value, launching with a `--hidden` flag (tray only, no window). No admin rights needed.

### 3.2 Tray
- Tray icon: a simple key glyph in the primary blue, legible at 16×16, with light and dark variants if the API allows.
- Left click: show the Popup.
- Right click menu: **Open Clavis** (Manager), **Quick search** (Popup), **Pause shortcut / Resume shortcut**, **Quit**.
- Closing the Manager window (X) hides it to the tray. Only "Quit" exits the app.

### 3.3 Global shortcut
- Default: **Ctrl + Shift + Space**. The user changes it in Settings by pressing the new combination (a "press keys now" capture field). Must include at least one modifier. Persist in settings.
- If the shortcut cannot be registered (another app owns it), show a clear message in the Manager and in Settings ("This shortcut is used by another app. Choose a different one."). Never fail silently.
- Pressing the shortcut while the popup is open hides it (toggle).

### 3.3b Popup window behavior
- Frameless, solid webview, always on top, no taskbar entry, skips the taskbar and Alt-Tab.
- Centered on the screen the mouse cursor is on — horizontally AND vertically (v1.10.0: the Spotlight/PowerToys-Run "Centered" placement; was the upper third). The window re-centers itself whenever its height changes, so the palette grows and shrinks symmetrically around the middle while you type.
- Hides when it loses focus, and on Esc.
- Opens with the search box focused and the previous query cleared; every open starts from a clean state (query, selection, drill position and copy feedback are reset — a leftover copy state must never block typing).
- Size: 440 px wide panel (v1.9.0 compact). Height grows with the number of rows, up to 10 rows visible, then scrolls.
- The drill-down is a stack, not a single level (v1.11.0): a **pinned folder** rides the default list (pin it with the toggle next to each folder in the sidebar), every folder is findable by typing its name, and Enter/→/click walks the tree — inside a folder the subfolders list first, then the groups and standalone items filed directly in it; a group still opens its classic member list. The header carries the whole path ("Prompts › Image generation › Artistic Picture Prompt"), and Back/Esc pops one level at a time, landing the selection on the row you left.
- The footer carries a clear **Open Clavis** button that closes the popup and shows the Manager window.
- The popup **never** shows secret values in full. See 5.2.

### 3.4 Manager window
- Normal resizable window, default 1000×680, minimum 760×520, frameless with a custom title bar drawn by the app (minimize, maximize, close), solid webview. The DWM frame decorations stay on (v1.10.0) so Windows 11 rounds the window's corners and draws its shadow natively; Windows 10 falls back to square corners.
- Remembers its size and position.

---

## 4. Data and storage

### 4.1 Location (shared by installed and portable versions)
- Data folder: `%APPDATA%\Clavis\` (inside the Windows user profile).
- Main file: `clavis-data.json`.
- Backups: `%APPDATA%\Clavis\backups\`.
- Both the installed app and the portable app read this same file, so a version change never loses data and the portable app "finds its database automatically".
- If the folder or file does not exist, create it with the starter content (4.3).
- **Multiple vaults (v1.23.0):** the data root keeps only the vault **registry**; each vault lives in its own folder `%APPDATA%\Clavis\vaults\<id>\` holding exactly the per-vault layout — `clavis-data.json` + `backups\` + `deletions.json` + `clavis.lock`. The registry `vaults.json` is a plain JSON array of `{id, name, createdAt, lastOpenedAt}` (plus a reserved `path` field for a future "any folder on disk" release), device-local only: never exported, never backed up, never synced. The **active vault at boot is the entry with the newest `lastOpenedAt`**. A one-time byte-preserving migration moved the legacy root layout into `vaults\<id>\` on v1.23.0's first boot over a legacy install (pre-migration backup first, the name "Main", renamable); fresh installs write the vaults layout directly and never the legacy root.

### 4.2 File format (JSON, UTF-8, human-readable, indented)

```json
{
  "schemaVersion": 1,
  "appVersion": "1.0.0",
  "encryption": { "enabled": false },
  "settings": {
    "shortcut": "Ctrl+Shift+Space",
    "startWithWindows": true,
    "solidMode": false,
    "glassIntensity": 100,
    "showLast4": true,
    "managerBounds": { "x": 0, "y": 0, "w": 1000, "h": 680 }
  },
  "categories": [ { "id": "…", "name": "Credentials", "sortOrder": 0 } ],
  "items": [ {
    "id": "…", "name": "GitHub token", "icon": "🔐", "key": "GITHUB_TOKEN",
    "value": "…", "note": "", "categoryId": "…", "tags": ["github"],
    "isSecret": true, "shared": false,
    "fields": [ { "name": "Expiry", "value": "2027-01" } ],
    "visibility": "partial",
    "pinned": false,
    "useCount": 0, "lastUsedAt": null,
    "createdAt": "ISO-8601", "updatedAt": "ISO-8601", "deletedAt": null
  } ],
  "groups": [ {
    "id": "…", "name": "Sedanama credentials", "icon": "🗂️", "categoryId": "…", "tags": [],
    "itemIds": ["…", "…"], "pinned": false,
    "useCount": 0, "lastUsedAt": null,
    "createdAt": "ISO-8601", "updatedAt": "ISO-8601", "deletedAt": null
  } ]
}
```

- IDs: UUID v4 or ULID.
- **Groups store references (`itemIds`), not copies.** This is the core of shared items. It must be in the first version.
- `key` is the variable name used when a group is copied as `NAME=value`. Auto-generate from the name (uppercase, spaces and symbols to underscores, for example "GitHub token" → `GITHUB_TOKEN`). If two items in the same group share a key, append `_2`, `_3` automatically. The desktop's editing UI no longer offers the field (UX Round 3 U22, DECISIONS §149 — the Advanced/Key affordance was cruft; empty keys auto-derive at every copy/export site), but the vault keeps the field: imports keep populating it, existing keys keep riding copies and exports byte-identically, and every item patch carries the stored key through unchanged.
- `encryption.enabled` is always `false` in v1. It exists so a master password can be added later without changing the format.
- Tags are plain strings stored on items and groups; the tag list is derived. Tags are case-insensitive for matching; store as typed.
- `isSecret` defaults to `true` for items created in the Credentials category, `false` otherwise; the user can toggle it per item.
- **The v1.17.0 additive fields (DECISIONS §59 — Phase 2.5):** `icon` (Item + Group; one emoji picked on the phone — the mobile's format since v0.11.0; the desktop preserves and carries it, never strips it), `fields` (Item; ordered custom `name → value` pairs, `omitempty`, duplicate names allowed — the dotenv dedupe applies at copy time, not storage time) and `visibility` (Item; `"partial"` or `"full"`, absent = today's masked rules). All three are `omitempty`: vaults written without them stay byte-identical through load+save, and older builds ignore the unknown keys on load (§4.2 lenient loading) — but strip them on re-save, which is why v1.17.0 and the mobile's v0.14.0 ship as a lockstep pair: both apps learn the fields before any fields-carrying vault crosses devices. `schemaVersion` stays 1.

### 4.3 Starter content (first run only)
Create three categories: **Credentials**, **Prompts**, **Notes**. No sample items. The user can rename or delete them.

### 4.4 Safe writing, backups, migration
- **Atomic writes:** write to `clavis-data.json.tmp`, flush, then rename over the real file. Never leave a half-written file.
- One writer: all writes go through a single mutex-protected store in Go. The frontend never touches the file.
- **Automatic backups:** copy the data file into `backups\` (a) once per day on the first change of that day, and (b) always before any migration or import. Keep the newest 10 daily backups plus every pre-migration/pre-import backup from the last 30 days. Name: `clavis-data-YYYYMMDD-HHMMSS.json`.
- **Migration:** on load, if `schemaVersion` is lower than the app's, back up first, then migrate step by step. If it is **higher** than the app understands, do not touch the file: show "This data was created by a newer version of Clavis. Please update the app." and run read-only.
- **Corrupt file recovery:** if the file cannot be parsed, automatically restore the newest valid backup, keep the broken file as `clavis-data.broken-<timestamp>.json`, and tell the user in a visible banner.
- **Trash:** deleting is a soft delete (`deletedAt`). Trash items are purged 30 days after deletion (check on startup).
- **Exports (v1.23.0):** the exported backup FILENAME carries the vault's id — `clavis-backup-<date>-<id>.json` — so two vaults' exports never collide in a Downloads folder. Imports validate content, never filenames; exports made by older versions (and by any other vault) keep importing unchanged.

### 4.5 Multiple vaults — the registry and switching (v1.23.0)

- **Vault names are registry-only** in v1 (DECISIONS §67): renaming is instant — no file moves, no vault-file format change (`schemaVersion` stays 1; pre-v1.23.0 vaults re-save byte-identical; every existing vault and backup loads everywhere).
- **Switching** (one tap from the sidebar dropdown): the frontend guards dirty editors first (the §53 pattern); the Go side closes the store, opens the target vault's folder (rolling back to the previous vault if the open fails), re-applies the new vault's settings consumers (hotkey + tray tooltip, autostart) and re-seeds both windows (a snapshot version bump + the `clavis:data-changed` broadcast — the popup always shows the ACTIVE vault's entries, never another vault's).
- **What resets on a switch:** everything that lives in the store — search, recents, favorites, trash, undo. What never resets (device-level): language (§120), dark mode, tree sort, the app chrome itself. The Windows clipboard is OS state and is not cleared (same as an app restart).
- **Remove from list** removes the registry entry ONLY — the vault's folder and files stay on disk (the modal shows the folder path and says so). Two refusals: the ACTIVE vault cannot be removed (switch away first), and the LAST vault cannot be removed (no vault-less state exists).
- **Registry damage:** if `vaults.json` cannot be parsed, the boot rebuilds it by scanning `vaults\` (any subfolder holding `clavis-data.json` is a vault; the name falls back to the id, renamable). Vault folders are never deleted because the registry is broken.

---

## 5. Features in detail

### 5.1 Search (instant, in the frontend)
- The full data set is small, so the frontend keeps an in-memory copy (refreshed on a change event from Go) and filters on every keystroke with no debounce.
- One search box. Matching rules, all combined with AND:
  - Plain words match **name**, **key**, **note**, **category name** and **tag names** (case-insensitive, prefix and fuzzy-subsequence match; for example "ghtk" finds "GitHub token").
  - **S2 semantics repair (2026-12-17)** — two guards on the fuzzy tier, identical in the TS and Go engines: (a) a word of 1–2 runes matches only as a **name prefix or exact name** (the subsequence tier is closed to short words — a single letter used to match nearly every row); (b) a subsequence match must **cover at least a quarter of the field's runes** (`runes(field) ≤ 4 × runes(word)`), so "ghtk" (4 of 12 runes of "GitHub token") still matches while a 4-rune scatter inside a 400-rune document does not.
  - `#word` restricts to items/groups whose tags match.
  - `@word` restricts to a category.
  - Folders (categories) are searchable by name too (v1.11.0): typing "prom" finds the Prompts folder so you can walk into the tree. `@word` and `#word` restrictions exclude folder rows (a folder is not "in" a category and carries no tags).
- Ranking: exact/prefix name match first, then pinned, then most-used (`useCount`, then `lastUsedAt`). Folders have no usage tracking — ranking treats them as never-used entries; pinning is what puts one on the default list.
- Search never looks inside **secret values**.
- **Content scope (S2 token rule, 2026-12-17):** when "Redact content from search" is OFF, Go's `ContentMatches` also matches the query's plain words against item values, custom-field values and document text — IN GO, ids only. A word matches content only as a **token match**: a token prefix, a whole word inside a larger token, an ordered segment walk for separator-bearing words, or a token-scoped subsequence — never the old unbounded cross-token subsequence (four scattered letters no longer surface a 400-character document).
- With an empty query, the popup shows a **Recent** section first — the **10 most recently used/copied entries** (items AND groups; copying a whole group counts as using it), most recent first. When fewer than 10 entries have ever been used, the list is topped up with a **Pinned & frequent** section (pinned first, then most-used; **pinned folders ride this list too**, v1.11.0 — unpinned folders stay off the default palette and stay findable by name) so the palette always offers up to 10 rows.
- The Manager sidebar has a matching **Recent** view: the same 10 most recently used/copied entries, most recent first.
- If nothing matches: show "Nothing found. Press Enter to create '<query>'", and Enter opens the Manager's new-item form with the name prefilled.

### 5.2 Popup rows and copy behavior
Each row shows: type icon (key = secret item, lines = note or prompt, stack = group, folder = category, v1.11.0), bold name, muted "category · tags", and on the right either the masked preview (`••••••••3f9a`, last 4 characters when `showLast4` is on and the value is at least 12 characters, otherwise fully masked), "12 items" for groups, or the subtree entry count ("12 entries") for folders.

**The redaction envelope (amended v1.17.0, DECISIONS §59).** Values never cross to the webview in the state snapshot — the UI receives `""` plus the `valueLast4` hint under the rule above, and full values cross only through the on-demand reads (`getValue` for the editor, `getGroupDocument`, `getGroupCopyText`). Two owner-chosen amendments spell the v1.17.0 additions:
1. **Custom field values are secret-class:** the state view of an item's custom fields carries the field NAMES and a `fieldsCount` only, never the values; the editor's on-demand read (`getValue`) returns the item's value AND its fields in one round trip.
2. **The full-visibility exception:** an item the owner marked `visibility: "full"` carries its value in state — "values never cross in state, except items the owner marked full-visibility." Every in-app surface may render it directly; the OS clipboard stays governed by `isSecret` as always.

**The per-item visibility levels (v1.17.0 §59):** `masked` (absent — today's rules: secrets show the gated masked preview, non-secrets show nothing) · `partial` (the masked preview with the last-4 hint, shown even for non-secrets — the owner asked to see part of it) · `full` (the value itself). `showLast4` stays the global master gate for every hint — off = no hints anywhere; it never gates the full level's value (that is the exception above). The levels change only what is SHOWN; they never change what is copied or the clipboard-privacy verdict.

Keyboard (the popup is keyboard-first):
- Up/Down: move selection. Mouse hover also selects; click = Enter.
- **Enter:** copy the selected row. Single item → the value exactly as stored. Group → every member as `KEY=value`, one per line, in group order. A folder row has nothing to copy — Enter/→ on it drills into it instead.
- **Right arrow:** open a group and list its members, or open a folder and list its subfolders first, then the groups and standalone items filed directly in it (v1.11.0). **Enter** on a member copies only that member. **Ctrl+Enter** copies the whole group. **Left arrow / Backspace on empty query / Esc** goes back one level — from several levels deep, one press each, landing the selection on the row you left. Esc at top level hides the popup.
- **Ctrl+N:** open the Manager with a new item form. **Ctrl+E:** open the Manager on the selected row.
- Dotenv quoting for group copy: if a value contains a newline, a double quote, a backslash, or leading/trailing spaces, write it as `KEY="…"` with `\n`, `\"` and `\\` escapes. Otherwise write it plain.

After a copy:
1. The row briefly turns into a "✓ Copied" state (for a group: "✓ Copied 12 lines"), using `--color-success-text` plus the check icon.
2. After about 500 ms the popup hides.
3. Increment `useCount`, set `lastUsedAt`.

**Clipboard privacy (must):** when copying a secret item or any group containing a secret, also set the Windows clipboard formats that tell Windows not to keep it: `ExcludeClipboardContentFromMonitorProcessing`, `CanIncludeInClipboardHistory` = 0 and `CanUploadToCloudClipboard` = 0. This keeps tokens out of Win+V clipboard history and cloud clipboard sync. If it cannot be done, log it in `DECISIONS.md`.

### 5.3 Manager window layout (three columns)
1. **Sidebar:** All, Pinned, Categories (with counts, plus "+" to add one; rename and delete via a small menu), Tags (list, click to filter), Trash, and at the bottom Settings.
2. **List:** search box on top (same rules as 5.1, but secret values stay hidden), a **New** button (menu: New item, New group), then items and groups mixed, each with its icon. Shared items show a link icon with a count (for example `🔗 5`) as an icon plus number, never color alone. Every row carries inline actions on its right — item rows get an **expand button** (opens the full editor, v1.13.0), all rows get instant copy and the pin toggle; the row body selects.
   **The tree (v1.18.0, DECISIONS §61):** with an empty query, the All and category views render as a **tree** — folders nest (per folder: subfolders → groups → loose items, entries in the flat list's rank order), groups open to their member items in the group's own `itemIds` order, and an item appears under its folder **and** under every group referencing it (reference semantics). Every row has a chevron disclosure plus a drag grip; drag-and-drop moves things — item → folder/group, group → folder, folder → folder, any → the top-level strip — through the existing store verbs with confirm/no-op/refusal toasts; read-only hides the grips. Folder rows expand/collapse and never select (the sidebar stays folder navigation). The ARIA tree pattern carries (tree/treeitem/levels; Up/Down walk, Right/Left expand/collapse, Enter selects/toggles). Expand state is session-only, starts fully expanded, and nothing is written to the vault. Any non-empty query — and every other sidebar view (Recent, Pinned, Shared, Tags, Trash, Settings) — keeps the flat ranked list exactly as before: the query is the toggle.
3. **Detail/editor** for the selected thing.

Adding an item must take one short form: name, value (multi-line), category, tags, optional note, and the secret/pin toggles. **Enter saves** (Ctrl+Enter inside the multi-line value field).

### 5.4 Item editor
The editor has two presentations of one form (v1.12.0, DECISIONS §53): the **inline editor** in the detail column (the default) and the **full editor**, a large centered modal opened on demand — same fields, same logic, more room.

- Fields: name, key (shown only when the item belongs to a group or the user expands "Advanced"), value, category (dropdown, can create new inline), tags (chips with autocomplete), note, "Secret" toggle, "Pinned" toggle.
- **Custom fields (v1.17.0, DECISIONS §59):** a "Custom fields" section under Note — rows of (name input, value input, remove) with a "+ Add field" button; order is the array order (drag-to-reorder later). The VALUES arrive through the once-per-mount `getValue` read (secret-class in the state snapshot — names + count only). Empty rows (no name AND no value) are dropped on save; duplicate names are allowed. In a group copy the fields ride the block as `FIELDNAME=value` lines (the field name uppercased through the key rules; an empty name becomes `FIELD`; the whole block dedupes with `_2` suffixes).
- **Value visibility (v1.17.0 §59):** a three-way control — **Masked** (today's rules), **Partial** (the last-4 hint in rows and the popup, gated by Settings' "Show last 4"), **Full** (the value shown in the open everywhere in-app). Partial/full also relax the editor's masked+reveal default for secrets (one rule with the mobile's plaintext editor). The choice is vault-stored per item and syncs with the vault file; it never changes copy behavior.
- Value display: if `isSecret`, show dots with an eye button to reveal; clicking again hides. Revealed state resets when the selection changes or the window hides. A small hint under the value field reads **Enter saves · Ctrl+Enter adds a line** (the keyboard behavior lives where the typing happens — never in the action bar).
- The secret/pinned toggles sit in an equal-width two-column grid (one column on narrow panes) so they stay vertically aligned.
- A **Used in** list shows every group containing this item (click to jump to the group).
- Action bar (bottom, anchored by a hairline divider): **Save** (left, only when dirty) and **Cancel** (left, create mode); **Copy**, **Duplicate**, and a **⋯ menu** (right) holding Export Markdown, Export Text, and **Delete item** (danger, below a divider — same pattern as the group editor). Delete never appears as a standalone red button in the bar itself.
- **The full editor (v1.12.0)**: the inline editor carries two launch affordances — a quiet expand button in its header row (always visible; a long value pushes the footer below the fold) and a labeled **Full editor** button in the action bar. The modal is the app's standard dialog shell at `min(900px, …)`: title = the item's tile + live name (with a proper accessible name, "Edit item …"), the context chips and meta line as the first body row, **Advanced pre-expanded** (the key field visible from the start), a taller value area (12 rows), the same fields, the same pinned action bar, and Enter-saves keyboard behavior. The modal's open state is owned by the manager, so a save inside it (which re-mounts the editor with a fresh draft and the "Saved" state) never closes it; deleting the item closes it; Duplicate and "Only for this group" make it follow the new copy; and `groupContextId` passes through, so the §5.6 shared-item choices appear identically. Closing with a dirty draft asks first (**Discard changes?** — Keep editing / Discard); a clean draft, read-only mode, Esc, the scrim and the × all close directly. Create mode stays inline-only. While both presentations are mounted, their field ids are variant-unique so labels never point at the other editor's inputs.
- **Launch points on the rows themselves (v1.13.0, DECISIONS §55)**: item rows in the list column and member rows in a group's member well carry the same expand button (the Maximize2 glyph, first row action) — one click opens that item in the full editor directly, no detour through the inline editor first. Opening selects the item (so the editor behind the modal matches), and the member-row path carries the group's context, so the §5.6 shared-item choices and the "editing within …" chip appear inside the modal. Group rows in the list get no such button (they open their own full-height editor on click); read-only opens the read-only full view.

### 5.5 Group editor
- Fields: name, category, tags, pinned.
- **Members** section: one-row header — the `Members` label left, a **primary blue "Add item"** button right — with the hint `Copied as NAME=value lines, in this order.` under it. Below, the member list lives in a **member well** — one recessed, faintly tinted, bordered container (`--well-bg`/`--well-border`) that reads as a single form control next to the Name/Tags inputs. Each member is a raised card (white on light, panel-tint on dark) with two lines — the item name with a small shared-count badge, then `KEY · masked value` in the value font — plus a chevron: clicking a card opens that item's editor. A quiet expand button (v1.13.0 §55) opens the member straight into the full editor with this group's context. The well holds ~6 rows and then scrolls inside itself. The editor's list is a *summary*; all membership management happens in the Manage items modal.
- **Manage items modal** (the dedicated, bigger screen — 720px): opened by the "Add item" button; the modal is owned by the manager (not the group editor) so it survives the editor remounts that membership changes trigger. Layout: title + group subtitle; **Current items** well with tall drag-reorder cards (grip, move up/down, and × — which **removes the item from this group**, never deletes it — behind a full-height hairline, quiet until hover); **Add items** — search over existing items with multi-select checkbox cards, an `Add N items` primary button (Enter adds), and "Create new item here" (closes the modal and opens the item form bound to the group); footer shows the count and the copy order with a **Done** button. Every action applies immediately through the store API — no draft state. Keys typed in the modal never reach the editor behind it (its Enter-saves handler is isolated).
- **Copy group** button (copies the `KEY=value` block).
- Deleting a group never deletes its items; they remain as standalone items.
- **Whole-document groups (MODE 1, §40)** — the group IS one verbatim pasted
  file: the editor shows one prominent **Copy document** button (backend-side
  copy; the manual-copy fallback opens pre-selected on failure), the size
  stats (characters · lines), the Secret toggle, and the re-paste editor
  VISIBLE BY DEFAULT (UX Round 3 U29 — the document fetch rides the panel's
  own mount effect; toolbar, editor and save/cancel render immediately; the
  old "Edit document" reveal pencil is retired; an empty document opens
  ready to paste) saving byte-exact over the stored document (an empty draft
  is refused). **The full editor (v1.14.0, DECISIONS
  §56)**: the "Replace document" row carries a **Full editor** button (the
  Maximize2 glyph, right end of the row) that moves the whole editing session
  into a large centered modal — the inline draft, unsaved edits included,
  carries over and the inline panel resets to the stored document, so a
  stale draft can never overwrite a save made up there (UX Round 3 U29: the
  inline editor itself stays open). The modal (manager-owned, ~900px) holds a
  24-row mono editor with **live draft stats** (the backend's rune/newline
  rule) under it, a byte-exact **Save document** and Cancel, and the same
  dirty-close guard as the item full editor ("Discard changes?" — Keep
  editing / Discard). Read-only keeps the launch (it opens the
  read-only full view) and renders the inline editor disabled with its
  content; the backend actions and the §40 redaction rules are untouched.
- **Rich text (v1.15.0, DECISIONS §57)** — both document editors (inline
  and full modal) are dual-mode with a **Plain text / Rich text** switch
  above the editor. The mode lives in the stored string itself: a rich
  document is `<!--clavis-rich-->` + HTML, so every existing plain document
  stays byte-identical until the owner flips the switch, and the inline ↔
  modal carry needs no extra plumbing. **Rich mode** is a WYSIWYG editor
  with the basic toolbar the owner asked for — Bold, Italic, Underline,
  Strikethrough · Align left / center / right · bulleted and numbered lists
  · the **full emoji pack** (all 1,914 Unicode 15.1 emojis in their nine
  groups, searchable, with recents; a lazy-loaded offline chunk) · Undo,
  Redo, Clear formatting. Plain → rich converts losslessly (one paragraph
  per line); rich → plain with any formatting present asks "Remove
  formatting?" first. Saving sanitizes the HTML (tag/property allowlist —
  scripts and event handlers never reach the vault) and refuses a draft
  whose plain text is empty; the live stats count the **plain text** (the
  bytes a copy produces), matching the backend. **Copying**: "Copy
  document" (every window) stays the backend, privacy-guarded path and
  hands back the plain text for rich documents too (the backend strips the
  markup — §40's byte-exact promise is untouched for plain documents); the
  full editor adds **Copy formatted**, which puts `text/html` + `text/plain`
  on the standard webview clipboard so pasting into Word/Gmail/Slack keeps
  the styling — an explicit, opt-in affordance, with the hint saying which
  copy keeps what. Item values and notes stay plain text (masked values,
  dotenv pairing and note search would all break — see the v1.15.0 audit).

### 5.6 Editing and deleting shared items
Only when an item belongs to **two or more groups** do these modals appear. For items in one group or none, edits and deletes happen immediately with no modal.

**Saving an edited shared item** (when it is edited from within a group context) → modal titled "This item is used in N groups", listing the group names, with three buttons labeled by what they do:
1. **Update everywhere (N groups)**: primary.
2. **Only for "<current group>" (keep a separate copy)**: creates a new item with the new value (same name, key, category, tags), and replaces the reference **in that group only**. The original keeps the old value in the other groups.
3. **Cancel**.

If the same edit is made from the item's own detail view (no current group), show only **Update everywhere** and **Cancel**.

**Deleting a shared item** → modal: "This item is used in N groups: …" with **Delete everywhere** (danger fill) and **Cancel**. Removing it from one group (the × in the group editor) never shows this modal.

### 5.6b Duplicate detection (the Shared view's home panel, v1.8.0; comparison rule v1.11.1)
Opening the **Shared** view with nothing selected shows the scan panel (v1.8.0, DECISIONS §48). The scan runs in the backend on the raw vault — item values never cross to the webview (§5.2); the result carries ids, names and group names only, plus the masked `valueLast4` hint.

- **Eligibility:** a value held by ≥2 live items, together referenced by ≥2 distinct live items-mode groups, becomes one suggestion cluster (biggest first, then name). Document groups (§40) are opaque text and never participate; trash entries, empty values and duplicates confined to one group never cluster.
- **The comparison rule (v1.11.1, DECISIONS §52): two copies are the same credential when their values are equal after trimming surrounding whitespace** — the value the tolerant paste parser would have extracted. The paste parser trims before storing, but the item editor stores values verbatim, so real-world copies arrive clipboard-padded; the byte-exact scan filed each under its own bucket and reported all-clear (the user's report: the same GitHub token in every group, "but the system didn't find it"). **Quotes and letter case still have to match** — a quote can be part of a password, and tokens are case-sensitive. Whitespace-only values are empty and never cluster.
- **The merge** (`Merge into one shared credential`, behind a confirmation modal) is one atomic save, re-validated at apply time with the same trimmed rule: the canonical survivor (already-shared copy wins, else oldest, else smallest id — deterministic) keeps its stored value **byte-exact** (the merge never rewrites a value); every live items-mode group is re-pointed at it in place; the extra copies soft-delete to the Trash with §46 tombstones — recoverable for 30 days, and restoring one brings it back as a plain standalone item. Usage stats merge honestly (useCount sums, lastUsedAt keeps the latest, pinned survives if any copy had it). A confirmation that went stale (a copy edited beyond padding, trashed or deleted since the scan) is REFUSED with a "scan again" error, never silently resolved.
- The scan auto-runs on mount and after every mutation; an all-clear states the matching rule so it is actionable, and the modal discloses the trimmed match and the stored-value promise.

### 5.7 Delete, undo, trash (the safe path is the easy path)
- No "Are you sure?" dialogs, except the shared-item modals above and "Replace everything" on import.
- Every delete is immediate and shows a toast at the bottom of the window: "Deleted 'GitHub token' · **Undo**" for about 8 seconds. Undo restores it exactly (including group memberships).
- Deleted things go to **Trash** (sidebar), where each can be **Restored** or **Deleted forever**. "Empty trash" also exists.

### 5.8 Import and export
All of it lives in **Settings → Data** (and Export/Import also appear in the item and group menus).

**A. Full backup (everything, exact):**
- **Export everything** saves `clavis-backup-YYYYMMDD-HHMM.json` (a copy of the data file) to a place chosen with the standard Windows Save dialog.
- **Import backup** (JSON): ask **Replace everything** (a back-up of the current data is made first; show a confirmation naming what will be replaced) or **Merge** (add things whose id is missing, and when an id exists on both sides keep the one with the newer `updatedAt`). Show a result summary ("Added 12, updated 3, skipped 2").
- This is the manual safety net for moving between versions or computers.

**B. Markdown / TXT for single things:**
- **Export an item or a group**, user picks **Markdown (.md)** or **Text (.txt)**.
- Item `.md`:
  ```
  ---
  type: item
  name: GitHub token
  key: GITHUB_TOKEN
  category: Credentials
  tags: [github, ci]
  secret: true
  field.Expiry: 2027-01
  ---
  <the value, exactly as stored, multi-line allowed>
  ```
  One `field.<name>: <value>` header line per custom field, after `secret:`, in field order (v1.17.0 §59; values needing it are dotenv-quoted so they round-trip). Import reads them back in order with the name case preserved and tolerates their absence (old exports keep working); field names containing `:` do not round-trip through `.md` (the JSON backup does).
- Group `.md`:
  ```
  ---
  type: group
  name: Sedanama credentials
  category: Credentials
  tags: [sedanama]
  ---
  GITHUB_TOKEN=<value>
  CLOUDFLARE_API_TOKEN=<value>
  ```
  (dotenv quoting rules from 5.2 apply.) The group `.md`/`.txt` file exports keep the plain member block — custom-field lines ride the interactive group COPY only (their importers would otherwise read field lines as members).
- `.txt` export: item = the value only; group = the `KEY=value` lines only.
- **Export all as Markdown:** a folder picker; one `.md` file per item and per group (file name from the name, made filesystem-safe).
- **Import** accepts `.md` and `.txt`, one or many files at once (also a whole folder). `.md` is read by its header. A `.txt` with `KEY=value` lines imports as a group (named after the file), each line becoming an item; any other `.txt` imports as a single item named after the file.
- **Duplicate handling:** when an imported name or key already exists, ask once per conflict: **Reuse existing** or **Keep both**, with an "Apply to all" checkbox. Nothing duplicates silently.
- Warn (a one-line note under the export buttons): "Exported files contain your real secrets in plain text. Keep them out of project folders you commit to Git."

### 5.9 Settings screen
- Shortcut (key capture) and the message when it is taken.
- Start with Windows (toggle).
- **Glass intensity** slider (0–100, scales the glass opacity and blur) and **Solid mode** toggle. Solid mode also switches on automatically when Windows "Transparency effects" is off (read `HKCU\Software\Microsoft\Windows\CurrentVersion\Themes\Personalize\EnableTransparency`).
- Show last 4 characters in masked previews (toggle).
- **Data:** Export everything, Import, Open data folder, list of backups with a **Restore** button each.
- About: app name, version, data folder path.

### 5.10 Empty and error states
- First run, no items: friendly empty state in the Manager with two buttons, **Add your first item** and **Import**.
- Popup with no data: "Nothing here yet. Press Ctrl+N to add your first item."
- Corrupt data: the recovery banner from 4.4.
- Newer data than the app understands: the read-only message from 4.4.
- Shortcut conflict: see 3.3.

---

## 6. Security posture (v1)

- Data is stored **in plain text** in v1 (the owner's explicit choice). The file lives only in the user's profile folder.
- Because of this: never log values, never put values in window titles, never put values in the tray tooltip, never expose them through any network call.
- The clipboard exclusion in 5.2 is mandatory.
- Master password and encryption are **out of scope for v1**; the `encryption` block in the file is the hook for it.

---

## 7. Visual design (use `frontend/src/design-tokens.css`)

**Style: dark glassmorphism, white + blue.** Glass cards float over an ambient dark-blue backdrop that the app draws itself (this works on Windows 10; do not use OS blur).

- The window is transparent and frameless. The app draws a panel with `--radius-panel` and the shadow from the tokens, inside a transparent margin of `--window-shadow-pad` so the shadow is never clipped.
- **Backdrop:** `--backdrop-image` on the panel's background layer.
- **Glass surfaces:** use the `.glass-panel` recipe from the tokens. **Blur only on the outer panel(s)** (popup panel; manager sidebar/detail panels). Rows, chips, and inputs are flat translucent fills with no blur. Never stack more than two blur layers. This is a performance rule: the popup must stay at 150 ms or less.
- **Hierarchy through depth, not decoration:** panel > raised rows. Selected row = `--glass-bg-selected` fill **plus** a 3 px left bar in `--selected-bar`. Never signal state by color alone; always pair with an icon, bar, or label.
- **Contrast rules (verified in the tokens):** body text `--text`; secondary text `--text-muted`; accent text and icons use `--color-accent-text`. **Never use `--color-primary` blue as text on glass** (it fails contrast); it is for fills, bars and buttons only. Buttons: primary = `--color-primary` fill with `--text-on-primary`; danger = `--color-danger-fill` with white text.
- **Glows are capped** (`--backdrop-glow-*` caps in the tokens). Do not raise them.
- **Type:** UI text in `--font-ui` (never lighter than regular weight on glass); every user-facing VALUE in `--font-value` (the modern chain, UX Round 3 U27 — Vazirmatn appended for fa); the byte-exact document editors, dotenv syntax and key/identifier chips keep `--font-mono`. Auto-detect text direction per item (`dir="auto"`) so Farsi/RTL prompts and notes display correctly.
- **Motion:** only functional. Popup appears with a ≤100 ms fade (`--motion-popup-in`); toasts ≤150 ms. Respect `prefers-reduced-motion`.
- **Solid mode:** adding class `solid` on `<html>` swaps glass for the solid surfaces in the tokens (automatic when Windows transparency is off, or when toggled in Settings).
- **Footer hint bar in the popup:** `↵ Copy   → Open group   Esc Close` (keycap-style hints), always visible. This is recognition over recall.
- **Dark only in v1.** No light theme.
- **Focus:** every interactive control has a visible focus ring (`--focus-ring`). Everything in the popup works with the keyboard alone.
- **Icons:** one consistent outline icon set (for example `lucide-react`), bundled.

---

## 8. Code structure (guidance)

- `main.go`: app setup, windows, tray, single-instance, hotkey.
- `internal/store/`: data model, load/save, atomic write, backups, migration, trash purge. **Pure Go with unit tests.**
- `internal/search/`: search and ranking logic (mirrored in the frontend; keep one documented algorithm and test it).
- `internal/exchange/`: Markdown/TXT/JSON import and export, dotenv quoting. **Unit tests.**
- `internal/clipboard/`: Windows clipboard with the exclusion formats.
- `internal/system/`: autostart registry value, transparency detection, hotkey.
- `frontend/`: React app with two entry views (`popup`, `manager`) sharing components and `frontend/src/design-tokens.css`.
- Frontend never reads or writes files directly; everything goes through Go-bound methods.

---

## 9. Build, packaging and deliverables

Produce, in a `dist/` folder at the project root:

1. **`Clavis-Setup-<version>.exe`**: an installer (NSIS through the Wails packaging tooling). Per-user install (no admin rights needed), Start Menu shortcut, uninstaller. It must ensure the **WebView2 runtime** is present (bootstrap/install it if missing). The uninstaller must **not** delete `%APPDATA%\Clavis\`.
2. **`Clavis-Portable-<version>.exe`**: the same program as a single runnable file, no installation. It uses the same `%APPDATA%\Clavis\` data folder.
3. **`README.txt`**: plain-language, for a non-technical person: what each file is, how to install, how to set the shortcut, where the data lives, how to export a backup, how to move to a newer version (just run the new one; data is found automatically; or Import a backup).
4. **`DECISIONS.md`** and **`BUILD_LOG.md`**.

Also: an app icon (a simple blue key glyph, generated by you as SVG then converted to `.ico` with all standard sizes), version info embedded in the exe, product name "Clavis".

---

## 10. Testing and acceptance

You must run these yourself and fix failures. The owner will not.

**Automated tests (Go):**
- Store: create/edit/delete items, groups, categories; groups hold references; editing a shared item with "Update everywhere" changes all groups; "Only for this group" splits correctly; delete + undo + trash purge after 30 days.
- Atomic write: simulate a crash mid-write; the original file stays valid.
- Backups: daily backup created; pre-migration and pre-import backups created; retention works.
- Migration: a v1 file loads; a file with a higher schemaVersion opens read-only and is not modified; a corrupt file is recovered from the newest valid backup.
- Exchange: round-trip export then import for an item, a group, and a full backup, including values with newlines, quotes, backslashes, leading/trailing spaces, and Farsi text. Duplicate handling works.
- Search: name, key, category, tag, `#tag`, `@category`, fuzzy match, ranking, empty-query ordering. Secret values are never matched.
- Dotenv quoting for group copy.

**Behavior checks (run the real app and verify; automate what you can):**
- Shortcut opens the popup while another app has focus; popup appears in 150 ms or less (measure and log the time from key event to first paint; record it in `BUILD_LOG.md`).
- Type → Enter copies the right text; group copy yields correct `KEY=value` lines; the "✓ Copied" state shows; the popup hides.
- Secret copy is excluded from Windows clipboard history (verify the formats are set).
- Second launch does not start a second instance and instead opens the Manager.
- Quitting from the tray fully exits; closing the Manager only hides it.
- Start-with-Windows toggle writes and removes the registry value.
- Solid mode renders correctly; transparency-off auto-switch works.
- Installed and portable builds both open the same data file.
- Data survives an upgrade: build version A, add data, run version B, data is intact.

**Acceptance checklist (all must be true):**
- [ ] Popup opens by global shortcut in ≤150 ms and everything in it works with the keyboard alone.
- [ ] Shortcut-to-copied is 3 keystrokes for a top result.
- [ ] Items, groups, categories, tags and search all work as specified.
- [ ] Shared items: one edit updates every group, with the correct three-button modal.
- [ ] Duplicate detection (§5.6b): the same value in copies across ≥2 groups is proposed as one cluster — copies that differ only by leading/trailing spaces match; quotes and letter case don't — and the merge re-points every group at one shared credential, byte-exact stored value.
- [ ] Undo works for every delete; Trash restores; nothing is lost by accident.
- [ ] Full backup export/import and per-item/group Markdown/TXT import/export work and round-trip.
- [ ] Data is in `%APPDATA%\Clavis\`, shared by installer and portable builds, with automatic backups and corrupt-file recovery.
- [ ] Visual design matches section 7 and uses only token variables; text contrast stays AA.
- [ ] Both deliverables and `README.txt` exist in `dist/`.
- [ ] No secret value appears in any log or console output.

**Kill criteria (for the owner's later judgment, not for you):** if after two weeks he still opens the old notepad folders, or the shortcut-to-copied path feels slower than the old way.

---

## 11. Out of scope for v1 (do not build, but do not block)

Master password and encryption (hook: `encryption` block), auto-paste into the active window, any sync or cloud, browser extension, light theme, alternate (khaki) theme (hook: all colors are variables), macOS/Linux, sharing between users. ~~Clipboard auto-clear~~ — RESCINDED by v1.29.0 (§72 W5): the 60 s auto-clear now ships (internal/clipboard/autoclear.go), the mobile D19 rule on the desktop too.
