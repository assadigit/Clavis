# Spec — the classification ontology: one container, one word (folder ≡ category) — BOTH platforms

> Agents: the desktop session reads AGENTS.md in its repo root first; the
> mobile session follows HANDOFF.md + SPEC §12's discipline. Each session
> implements ONLY its own half below.

Status: **SETTLED — the owner's consultation round (2026-12-11) ratified
the recommendation; this spec is the build plan.** Strings-only, both
apps, one voice window: mobile v0.24.0 / desktop v1.24.0, DECISIONS §125
in both ledgers. No schema change, no wire bytes, no core constants.

## What the owner asked (verbatim intent)

- "I think we need to revise our system of categorization. Currently, we
  have Item, group, folder, but also we have category and tags. We need to
  define each of these more precisely."
- Item: "the smallest unit of data, for example a password or postal
  code". Group: "the group of some smallest units, such as website
  credentials (which can have many items such as db password, wordpress
  password etc)". Folder: "when you want to categorize certain types of
  data, for example credentials, notes etc".
- "Should we merge folders with categories or not? … from some point
  having folder makes sense, at other point categories might resonate
  better with some members, what's your suggestion?"
- "Tags: tags for each item, group, or folder which lets you find them
  easier in search."

## Goal

Define every classification concept Clavis carries ONCE, precisely, and
end the two-word drift: one container entity (folder), one derived type
axis (kind), flat retrieval labels (tags) — with the user-facing word
unified to **Folder** on every surface, both apps, both languages.

## The ontology (the standing answer — quote it in DECISIONS §125)

| Concept  | The question it answers                                | Cardinality / shape                                                                              | Owned by        | Lives in                                        |
| -------- | ------------------------------------------------------ | ------------------------------------------------------------------------------------------------ | --------------- | ----------------------------------------------- |
| Vault    | "which store?"                                          | one active at a time                                                                              | user            | the vault registry (§124)                       |
| Folder   | "where is it filed?" (place / project / context)       | exactly one per entry, or none (unfiled); nested — model cap 8 is a cycle guard, UI cap 2        | user            | `categories[]` / `categoryId` (wire names stay) |
| Kind     | "what is it?" (item / items-group / document-group)    | exactly one — DERIVED from the model, never user-created                                          | system          | EntryKind + GroupModeDocument                   |
| Group    | "what is it made of?"                                   | item references in copy order, or one verbatim document                                           | user            | `groups[]`                                      |
| Item     | "the atom"                                              | name + value + note + custom fields + tags + one optional folder                                 | user            | `items[]`                                       |
| Tag      | "what is it about?"                                     | zero or more — flat, untyped, never hierarchical, never a container                              | user            | `tags[]` on items and groups                    |

**The merge question, answered: folder and category were always ONE
entity.** The data model has exactly one user-created container —
`Category { id, name, sortOrder, parentId? (nest ≤ 8), pinned? }`, with
items and groups pointing at it through `categoryId` and the vault file
carrying it as `categories[]`. Nothing in the model distinguishes the two
words: the drift is vocabulary (the desktop's pre-v1.11.0 word surviving
beside the v1.18.0 tree round's word). The word unifies to **Folder**;
the wire keys stay `categoryId` / `categories[]` forever — D3 byte-compat
outranks word taste (G5).

The "credentials vs notes" instinct the owner filed under folder is a
KIND question, not a place question — the starter trio
(Credentials/Prompts/Notes, StarterVault) merely names folders after
kinds, which is what seeded the blur. Kinds stay derived and surface
(Phase 2) as filter chips; custom "kinds" are tags' job (G3).

Tags stay entry-level (items + groups), NOT on folders: folder rows are
already findable by name in the index, and the search engine excludes
folder rows from `#tag` filters by construction (their tags list is
empty). `#tag` and `@category` already work in search; the `@` prefix
keeps matching the folder name — only the HINT word changes to "@folder".

## Guardrails (the constitution — G1–G5)

- **G1** One exclusive location per entry. Multi-folder membership is
  tags' job, never folders'.
- **G2** Tags never hierarchical. Tag trees are folders' job.
- **G3** Kind is derived, never user-created. Custom kinds are tags' job.
- **G4** UI caps folder nesting at 2 levels (the model's 8 is a cycle
  guard, not a UX target).
- **G5** The wire vocabulary never changes — `categoryId`,
  `categories[]`, the `@` search prefix's semantics; byte-compat (D3)
  outranks word taste.

## Scope (this round)

- The user-facing WORD only, in both apps' strings seams, both
  languages: every "category / categories / category name" VALUE becomes
  folder wording; every "uncategorized" becomes "unfiled" / "No folder"
  wording.
- **i18n KEY names are FROZEN — values only.** `sidebar.addCategory`
  keeps its name; its value says "Add folder". Renaming keys churns every
  consumer for zero user value.
- The ledger entries pinning the ontology (DECISIONS §125 in both
  repos), CHANGELOGs, version bumps, release mechanics.

## Out of scope (hard guards)

- Any schema / vault-format / wire-key change; any core-store or
  parity-constant change (D38 — the Go side and the core TS refusal
  sentences, wherever they carry the word "category", stay byte-identical
  this round; park them on Phase 2 if found).
- The `@category` search prefix semantics — the hint word changes, the
  parser never does.
- The desktop repo from the mobile session, and vice versa.
- The kind filter chips and tag chips (Phase 2 below) — explicitly NOT
  §125.
- Renaming the TS `Category` interface (an optional zero-runtime `Folder`
  type alias is allowed but NOT required; do not churn it).

## Current state (the receipts — the word audit)

The entity is identical in both apps (mobile `packages/core/src/store/
model.ts`; desktop `internal/store/model.go`). Where each app speaks
which word TODAY:

- **Mobile** mostly folder already: `newMenu.folder` "New folder",
  `tree.*` (subfolder, folderCount…), `settingsContent.folders`,
  `editorFields.newFolderInline` / `addFolder`, `resetData.bulletEntries`
  "Every item, group and folder". The four holdouts:
  `editorFields.category` "Category", `editorFields.pickCategory` "Pick a
  category", `library.uncategorized` "Uncategorized", `dataTools.contains`
  "…and ${cats} categories."
- **Desktop** split down the middle: the tree round already folder
  (`tree.goneFolder`, `folderCount`, `sidebar.pinTitle` "show this
  folder…", `vault.folderLabel`) — but the sidebar block speaks category
  end-to-end (`categories` "Categories", `addCategory`, `newSubcategory`,
  the deleted/renamed/added toasts, `renameCategory`, `newCategoryTitle`,
  `categoryName*`), the editor's `editorFields.category` "Category",
  `categorySelect.*` ("No category", "New category…", "Add category"),
  `search.placeholderTags` "(try #tag or @category)",
  `dataTools.contains`, `resetData.eraseButtonTitle` / `bulletEntries`,
  and `updater.updateDataNote`.

## Work items — MOBILE (v0.24.0 / versionCode 26 / buildNumber 26, DECISIONS §125)

Seam: `packages/app/src/strings.ts` + `strings-fa.ts` (the Widen-checked
mirror — a missing or extra key is a compile error, which IS the en/fa
parity gate). Also grep `packages/strings` — if any @clavis/strings key
carries the word, same treatment (none known; verify).

1. en values (keys frozen):
   - `editorFields.category`: "Category" → "Folder"
   - `editorFields.pickCategory`: "Pick a category" → "Pick a folder"
   - `library.uncategorized`: "Uncategorized" → "No folder"
   - `dataTools.contains`: "…and ${cats} categories." → "…and ${cats}
     folders."
2. fa values: the same four keys — پوشه wording, reusing the tree
   round's established FA folder words (`tree.*` in strings-fa.ts);
   "No folder" = «بدون پوشه».
3. Tests: grep the suites for the retired words; update assertions.
4. D52 five-place bump → 0.24.0 / 26 / 26; the release workflow copy
   per the v0.23.0 pattern (`release-v0.24.0.yml` — tag/title/notes).
5. Ledgers: DECISIONS §125 (quote the ontology table + G1–G5 verbatim),
   CHANGELOG v0.24.0, BUILD_LOG session entry, HANDOFF passes to the
   desktop half.
6. Gates: the six (typecheck ×4 / vitest / ESLint / token lint / AA
   contrast / D52 guard) + grep proof: `rg -i "categor" packages/app/src
   packages/strings` shows only identifiers, wire names and comments.
7. Ship per the repo's release discipline if the box allows (tag
   v0.24.0; notes carry the owner's device checklist: the editor's Folder
   label + picker, the Library "No folder" chip, the import dialog's
   wording, the فارسی surfaces); otherwise HANDOFF documents the exact
   remaining steps.

## Work items — DESKTOP (v1.24.0, DECISIONS §125 twin entry)

Seam: `frontend/src/lib/clavis/locales/en.ts` + `fa.ts` (type-checked
against `typeof en`; the locales key-tree walk in locales.test.ts is the
parity gate). Values only — key names frozen.

en values by block (keys keep their names):

- `search.placeholderTags`: "(try #tag or @category)" → "(try #tag or
  @folder)"
- `editorFields.category`: "Category" → "Folder"
- `sidebar`: `categories` → "Folders"; `addCategory` → "Add folder";
  `newSubcategory` / `newSubcategoryTitle` → "New subfolder";
  `subcategoriesMoveUp` → "Subfolders move up one level; entries stay,
  unfiled."; `deletedCategoryWithSubs` → `Deleted folder “X” — its
  subfolders moved up one level; its entries are now unfiled.`;
  `deletedCategory` → `Deleted folder “X” — its entries are now
  unfiled.`; `renamedToast` → `Folder renamed to “X”.`;
  `subcategoryAdded` → `Subfolder “X” added inside “Y”.`;
  `categoryAdded` → `Folder “X” added."; `optionsAria` → `Folder options
  for X`; `renameCategory` → "Rename folder"; `newCategoryTitle` → "New
  folder"; `subcategoryNamePlaceholder` → "Subfolder name";
  `categoryNamePlaceholder` / `categoryNameAria` → "Folder name".
- `categorySelect`: `noCategory` → "No folder"; `newCategory` → "New
  folder…"; `newNameAria` → "New folder name"; `addAria` → "Add folder".
- `dataTools.contains`: "…and ${cats} categories." → "…and ${cats}
  folders."
- `resetData`: `eraseButtonTitle` → "…group, folder, backup…";
  `bulletEntries` → "Every credential, group and folder — the Trash,
  recent and pinned state too"
- `updater.updateDataNote`: "Your items, groups, folders and settings in
  %APPDATA%\Clavis stay exactly as they are."
- fa.ts: every changed key's mirror — پوشه wording consistent with the
  fa tree/vault rounds; counts keep toLocaleString("fa-IR").
- Tests: the locales parity + key-tree suites; any label assertions on
  the retired words.
- Version → v1.24.0 per the desktop's own version discipline (BUILD_LOG
  names the places); CHANGELOG; DECISIONS §125 twin entry (one voice:
  the same ontology table, the same G1–G5).
- Grep proof: `rg -i "categor" frontend/src` → only identifiers, wire
  names and comments. The Go side (`internal/`, `app*.go`) is untouched
  (D38 parity constants; if refusal sentences carry the word, they stay
  and ride Phase 2).

## Step-by-step plan

1. Mobile session (either order — mobile first suggested, smaller
   surface): the MOBILE work items 1–7.
2. Desktop session: the DESKTOP work items.
3. Both ledger entries cite each other as the lockstep pair — no data
   interlocks (strings-only), the one-voice rule IS the interlock.
4. Phase 2 candidates parked on the roadmap board (mobile SPEC §12.1):
   kind chips, tag chips, saved filters.

## Done-criteria checklist (check one by one when built)

- [ ] Mobile: the four en keys + fa mirrors reworded; no other bytes.
- [ ] Mobile: D52 at 0.24.0 / 26 / 26; six gates green; grep proof clean;
      DECISIONS §125 + CHANGELOG + BUILD_LOG + HANDOFF grafted.
- [ ] Desktop: the en/fa key list above reworded; locales parity +
      key-tree tests green.
- [ ] Desktop: version v1.24.0 + ledgers per its own discipline.
- [ ] Both: no schema / wire / core-constant bytes changed (the untouched
      vault round-trip tests still green IS the proof).
- [ ] Both: DECISIONS §125 carries the ontology table + G1–G5 verbatim —
      the standing answer to the owner's merge question.

## Phase 2 (roadmap — NOT this round)

- **Kind filter chips** (All | Items | Groups | Documents) in the mobile
  Library header / the desktop list header — the "categories resonate"
  camp's answer, zero schema (EntryKind + IsDocumentGroup already exist).
- **Tag chips + #tag autocomplete**: the vault's surfaced tags as tappable
  filters in the mobile Library/Quick sheet and the desktop popup;
  `#`-autocomplete in the search fields.
- **Saved filters ("smart folders")** only if a real owner need appears —
  the pressure-release valve; until then G1–G5 hold.
- The core refusal sentences' "category" word (both parity-pinned sides,
  lockstep, tests updated together) — only if the owner wants the
  refusal toasts reworded too.
