> Agents: read AGENTS.md in the repo root first, and follow it for this whole task.

# Spec — Multiple vaults (the vault switcher), desktop — v1.23.0

Audit: `docs/audits/2026-12-08-multi-vault.md`. Cross-platform twin
(the owner's mandate, the Obsidian research, the shared architecture):
the Clavis-mobile repo's `docs/specs/multi-vault.md` (its DECISIONS
§121). The decision record in THIS repo: DECISIONS §67 — pushed as
Block 1 of the audit's deferred-ledger appendix (the §63 pattern; the
build session stitches it into `docs/DECISIONS.md` as its first docs
act).

Status: **DECIDED — the owner answered all three tail questions on
2026-12-08, each as recommended (A/A/A). Ready to build.** Target
release: **v1.23.0**, the lockstep reference; the mobile port follows
as its v0.22.0 / versionCode 24, after its in-flight bilingual
v0.21.0 (never stop a migration halfway to start a feature).

## Goal

One installed Clavis, **many vaults** — a vault for credentials, one
for notes, one for reminders, whatever the owner wants — switchable in
**one tap from a dropdown on the manager's home surface**, and **each
one independently back-up-able**.

## The three owner decisions (2026-12-08)

1. **Q1 = A — the switcher is a one-tap dropdown on the home surface.**
   A vault row at the top of the manager's sidebar (the Obsidian
   vault-profile position) + a **Manage vaults** modal. Not
   settings-only; not a vault-manager landing screen.
2. **Q2 = A — vault names are registry-only in v1.** Zero vault-file
   format change; rename is instant (no file move); every existing
   vault and backup loads everywhere. Stamping the name into the file
   is a documented v2 candidate (additive, like `sortOrder`).
3. **Q3 = A — v1 vaults live in subfolders of the data root only.**
   `%APPDATA%\Clavis\vaults\<id>\`; one-click create, no folder picker.
   The registry keeps a reserved `path` field (parsed, ignored) so the
   full Obsidian any-folder-on-disk model is a purely additive v2.

## Scope

- **The vaults root** `%APPDATA%\Clavis` (installed and portable
  builds share it — unchanged) keeps only the registry; each vault is
  `vaults\<id>\` holding exactly today's layout: `clavis-data.json` +
  `backups\` + `deletions.json` + `clavis.lock`.
- **The registry** `vaults.json` — a plain JSON array, device-local,
  never exported, never backed up, never synced:

  ```json
  [
    {
      "id": "9f2c6ab4e1d34f7c",
      "name": "Main",
      "createdAt": "2026-12-08T10:20:30Z",
      "lastOpenedAt": "2026-12-08T11:00:00Z"
    }
  ]
  ```

  The ACTIVE vault at boot = the entry with the newest `lastOpenedAt`
  (the Obsidian rule — reopen the last vault). Ids are random (the
  store's `NewUUID` shape) and never user-typed, so a rename never
  moves files. `path` is reserved for v2 and ignored in v1.
- **A one-time, byte-preserving migration** (§"Migration" below).
- **Five new app verbs** (`app_vaults.go`, exported methods on the
  `Clavis` shell like every other app method): `listVaults` (rides
  State), `createVault {name}`, `renameVault {id, name}`,
  `switchVault {id}`, `removeVault {id}`.
- **The UI:** the sidebar vault row + dropdown (vaults, **New vault…**,
  **Manage vaults…**); the Manage vaults modal (Open / Rename / Remove
  from list, folder path shown); create/rename dialogs; the manager
  title bar carries the active vault's name.
- **Switching:** the frontend guards dirty editors first (the §53
  pattern); the Go side `Close()`s the store, `New()`s the target
  folder (with rollback to the previous vault on failure), re-applies
  the new vault's Settings consumers (hotkey + tray tooltip,
  autostart), bumps the snapshot generation and re-seeds both windows
  through `clavis:data-changed` — the popup always follows the active
  vault.
- **Backups/exports:** every existing flow already operates on the
  active vault's folder (audit Finding 2). One addition: the exported
  backup FILENAME gains the vault's id (`clavis-backup-<date>-<id>.json`)
  so two vaults' exports never collide in a Downloads folder. Importers
  validate content, never filenames — old exports keep working.
- **Strings:** every new surface string rides the §65 dictionaries
  (en + fa) from day one; the `lint:strings` gate enforces it.

## Out of scope (v1)

- "Open any folder on disk as a vault" (the reserved registry `path`
  field is the whole hook — a v2).
- Stamping the vault name into the vault file (v2 candidate).
- Multiple vaults open at once; vault-to-vault copy/move of entries.
- A switcher inside the popup/quick-search (the popup FOLLOWS the
  active vault via the data-changed seam; it does not switch).
- Any sync/cloud (D7's absolute refusal, unchanged).
- **Any vault-file format change: `schemaVersion` stays 1**, old
  vaults re-save byte-identical, the mobile parity suites are the
  strongest gate and stay untouched.

## Migration (one-time, byte-preserving, AGENTS §6 in full)

Trigger on boot: `vaults.json` absent AND a legacy root
`clavis-data.json` exists.

1. **Pre-migration backup first** (the store's own convention): copy
   the root `clavis-data.json` into `backups\` as a `pre-migration`
   kind entry, in the legacy location, BEFORE any move.
2. Create `vaults\<newid>\`; MOVE `clavis-data.json`,
   `deletions.json` and the whole `backups\` folder into it
   (byte-identical — pinned by tests).
3. Write `vaults.json` with one entry — name **"Main"** (renamable) —
   `lastOpenedAt` = now.
4. Rollback rule: if any step fails, restore the moved files to the
   root, do NOT write the registry, and boot on the legacy root
   (retried next launch). The pre-migration backup is the last-resort
   restore path, documented in the release notes.
5. Idempotent: a second boot sees `vaults.json` and never re-migrates.
6. **Fresh installs** (no legacy file, no registry): create
   `vaults\<newid>\` directly and register it as "Main" — the legacy
   root layout is never written again.
7. **Damaged registry** (unparseable): rebuild by scanning `vaults\`
   (any subfolder holding `clavis-data.json` is a vault; name falls
   back to the id, renamable). Never delete vault folders because the
   registry is broken.

`main.go` change is one seam: `vaults.Ensure(dataDir())` resolves to
the active vault folder (migrating or creating as above), then the
existing `store.New(<folder>, AppVersion)` line runs on it.

## The verbs and the state envelope

- `Store` gains an in-memory `SetVaultMeta(active, list)` (id + name
  only) that the app layer sets after every open/switch/rename; it
  bumps the snapshot `version` (the `ClearRecoveredNotice` precedent)
  so the service memo and the `clavis:data-changed` broadcast
  invalidate — registry-only changes re-seed both windows with no disk
  write. `State` carries `Vault {id, name}` and `Vaults [{id, name}]`
  as plain metadata (never redacted — a vault name is a label, like a
  category name; `DataDir` already crosses today).
- `switchVault {id}`: no-op if id is active; `Close()` the store,
  update the registry's `lastOpenedAt`, `store.New` the target folder
  — on failure, reopen the previous vault (rollback) and surface the
  error; on success `SetVaultMeta`, re-apply the new vault's Settings
  consumers (`RegisterShortcut` + tray tooltip, `syncAutostart`;
  bounds apply at the next window show), emit `clavis:data-changed`,
  return the fresh State.
- `createVault {name}`: trimmed non-empty name; mkdir
  `vaults\<newid>`; `store.New` writes the StarterVault; registry
  append; switch to it (the switch path); toast "Vault “X” created."
- `renameVault {id, name}`: registry edit + `SetVaultMeta` (instant,
  no file moves — Q2 = A). Active-vault rename re-renders the sidebar
  row, the title bar and the tray-free chrome immediately.
- `removeVault {id}`: registry entry removed ONLY — the folder and
  files stay on disk (the Obsidian wording; the modal shows the
  folder path). Two refusals: the ACTIVE vault cannot be removed
  (switch away first — the row's Remove is disabled with that hint),
  and the LAST vault cannot be removed (no vault-less state exists).
- Read-only vaults (a newer `schemaVersion`): open with today's
  read-only banner; switching away is always allowed.
- What resets on a switch: everything that lives in the store —
  search, recents, favorites, trash, undo ring, the Recovered banner.
  What is device-level and never resets: language (§120), dark mode,
  tree sort, the app chrome itself. The Windows clipboard is OS state
  and is not cleared (same as an app restart — stated honestly).

## The UI details

- **Sidebar vault row** (new `components/clavis/vault-switcher.tsx`):
  the first element of the sidebar column — a vault glyph from the
  Lucide pack + the active vault's name (a `dir="auto"` span, the §66
  lesson) + a chevron. `aria-haspopup="menu"`, `aria-expanded`;
  Enter/Space opens; arrows walk; Enter switches; Esc closes; the
  active entry carries `aria-current="true"`.
- **The dropdown** is the house menu (the §58 portaled overlay —
  fixed, anchored, flips above when short, closes on
  scroll/outside/Esc/choice): the vaults (name + a small "Active" chip
  on the current one), then a divider, **New vault…** and **Manage
  vaults…**.
- **Create dialog** (the create-category modal pattern): name input
  (placeholder "e.g. Notes"), Create/Cancel. **Rename dialog**: the
  same shape seeded with the current name.
- **Manage vaults modal** (new `vault-manage-modal.tsx`,
  manager-owned like the Manage-items modal — `managingVaults` state
  beside `managingGroupId`): one row per vault — glyph, name
  (`dir="auto"`), the "Active" chip, the folder path as small muted
  text, and actions **Open** (switch), **Rename**, **Remove from
  list** (disabled + hint on the active vault). Footer: New vault… +
  Done.
- **Title bar**: the manager's title span shows `Clavis — <vault
  name>` (the name span is `dir="auto"`).
- **Toasts**: switched / created / renamed / removed-from-list (with
  the files-stay line) / the last-vault refusal / the migration
  notice ("Your vault moved into its own folder — nothing inside it
  changed.", shown once after migration).
- Read-only mode: the switcher still switches (it is app-level, not a
  vault write); create/rename/remove are hidden.

## The strings (en + fa — the `vault` section of both dictionaries)

| key | en | fa |
|---|---|---|
| `vault.label` | Vault | خزانه |
| `vault.switcherAria` | Switch vault | تغییر خزانه |
| `vault.manage` | Manage vaults… | مدیریت خزانه‌ها… |
| `vault.new` | New vault… | خزانهٔ جدید… |
| `vault.createTitle` | New vault | خزانهٔ جدید |
| `vault.createName` | Vault name | نام خزانه |
| `vault.createPlaceholder` | e.g. Notes | مثلاً یادداشت‌ها |
| `vault.createButton` | Create vault | ایجاد خزانه |
| `vault.renameTitle` | Rename vault | تغییر نام خزانه |
| `vault.renameButton` | Rename | تغییر نام |
| `vault.remove` | Remove from list | حذف از فهرست |
| `vault.removeConfirmTitle` | Remove this vault from the list? | این خزانه از فهرست حذف شود؟ |
| `vault.removeConfirmBody` | Its folder and files stay on your disk — nothing is deleted. | پوشه و فایل‌های آن روی دیسک می‌مانند — هیچ چیزی حذف نمی‌شود. |
| `vault.lastOneRefusal` | At least one vault must stay in the list. | حداقل یک خزانه باید در فهرست بماند. |
| `vault.activeChip` | Active | فعال |
| `vault.open` | Open | باز کردن |
| `vault.switchAwayFirst` | Switch to another vault first. | اول به خزانهٔ دیگری تغییر دهید. |
| `vault.folderLabel` | Folder | پوشه |
| `vault.manageTitle` | Manage vaults | مدیریت خزانه‌ها |
| `vault.done` | Done | تمام |
| `vault.switched` | (n) => `Switched to “${n}”.` | (n) => `خزانهٔ «${n}» فعال شد.` |
| `vault.created` | (n) => `Vault “${n}” created.` | (n) => `خزانهٔ «${n}» ساخته شد.` |
| `vault.renamed` | Vault renamed. | نام خزانه تغییر کرد. |
| `vault.removed` | Removed from the list. The files stay on your disk. | از فهرست حذف شد؛ فایل‌ها روی دیسک می‌مانند. |
| `vault.migrated` | Your vault moved into its own folder — nothing inside it changed. | خزانهٔ شما به پوشهٔ مخصوص خودش منتقل شد — درون آن هیچ چیزی تغییر نکرده است. |
| `vault.count` | (n) => `${n} vaults` | (n) => `${digits(n)} خزانه` |

Farsi conventions per §65/§66: Farsi digits in chrome counts only
(`digits(n)`), user-content names render `dir="auto"`, dates ISO, the
fa voice joins the glossary review surface (the Release-notes
glossary regenerates with the new rows).

## Testing and gates

- **Go (`internal/vaults` + app seams):** registry parse/write/defensive
  parse; reserved `path` round-trips (tolerated, ignored); active
  resolution by `lastOpenedAt`; rename/remove semantics; the last-vault
  and active-vault refusals; **migration tests** (legacy root →
  `vaults\<id>` with every moved file byte-identical, backups intact,
  registry written, pre-migration backup exists, idempotent second
  run, rollback-on-failure restores the root, fresh-install creates
  the folder, damaged-registry rebuild from scan). Store tests: no
  format change (old vault byte-identical re-save — the existing pins
  are the gate).
- **Frontend (vitest):** the switcher row/dropdown (render, open,
  keyboard walk, switch call, `aria-current`); the create and rename
  dialogs (validation, payload); the manage modal (rows, Open/Rename/
  Remove, the two refusals, folder path); the title-bar name; toasts;
  the dirty-guard-before-switch path; **the popup re-seeds on
  `clavis:data-changed` after a switch** (extend the §40 sync tests —
  the no-leak pin); axe on every new surface.
- **Real-browser harness round** (agent-browser on the built harness
  with FAKE data + fake vault verbs): create a second vault live,
  switch back and forth, rename, remove, the refusal paths, the
  migration notice; an fa-mode spot check (RTL dropdown, Farsi
  strings, `dir="auto"` names). Screenshots to
  `docs/assets/2026-12-08-multi-vault-*.png`.
- **Gates:** gofmt/vet/`go test ./internal/...`; `bunx tsc --noEmit`;
  vitest; `bun run build`; `lint:tokens`; `check:contrast`;
  `lint:strings` (the new keys in BOTH dictionaries, zero literals).
  After every file change, immediately (the Leaf-type lesson).
- **Version v1.23.0 in all five places** (`app.go` via byte-safe
  python — tabs untouched, the ad51df3 lesson; `clavis.nsi`;
  `winres/info.json`; `types.ts`; the tag). Release via the existing
  workflow; verify both artifacts; the Release notes carry the device
  checklist (below) — the honest gate, as every session (no Windows
  in this sandbox).
- **Device checklist for the owner:** install v1.23.0 and watch the
  one-time migration notice; create a "Notes" vault; switch back and
  forth from the sidebar dropdown; rename a vault (instant); check
  Settings → Data shows the vault's own folder; export a backup from
  two vaults (the filenames differ); confirm the popup always shows
  the active vault's entries.

## Plan (milestones — one build session, or split after M2 with the resume point in HANDOFF)

- **M1** — `internal/vaults` (registry, resolve, scan rebuild,
  migration) + `main.go` boots through `vaults.Ensure(dataDir())`;
  Go tests green.
- **M2** — `app_vaults.go` verbs + `SetVaultMeta` + the switch
  choreography (rollback, settings re-apply, `clavis:data-changed`)
  + the dev-harness fake verbs; Go seams tested.
- **M3** — the `vault` string section (en + fa) +
  `vault-switcher.tsx` (row + dropdown) + the create dialog + sidebar
  wiring; vitest + axe.
- **M4** — `vault-manage-modal.tsx` + rename dialog + title-bar name
  + toasts + the refusals; vitest + axe.
- **M5** — the popup-follows-switch tests + the real-browser harness
  round (EN + fa spot) + screenshots; all gates green.
- **M6** — first stitch the design session's deferred ledger blocks
  (the audit's appendix: DECISIONS §67, the CHANGELOG entry, the
  HANDOFF entry — byte-safely, `git diff`-verified), then the docs
  (SPEC §4 amendment: the vaults root, registry, per-vault folders,
  switch semantics, export filename; CHANGELOG; BUILD_LOG; HANDOFF;
  DECISIONS §68 if the build surfaces anything) + the five-place
  version stamp + tag `v1.23.0` + the Release workflow watched
  green + artifacts verified + the device checklist in the notes.

## Done-criteria

- [ ] Boot resolves through the registry; the legacy layout migrated
      once, byte-identical, with the pre-migration backup; idempotent;
      rollback pinned by tests; fresh installs never write the legacy
      root.
- [ ] The sidebar dropdown switches vaults in one tap (keyboard and
      mouse); the popup never shows another vault's rows (tested).
- [ ] Create / rename / remove-from-list work per the spec; the two
      refusals fire with the exact messages; the removed vault's files
      stay on disk.
- [ ] Switching re-applies the new vault's settings hooks (hotkey,
      autostart, tray tooltip) and survives a failing open (rollback).
- [ ] `State` carries the vault metadata; registry-only changes
      re-seed both windows without a disk write.
- [ ] Every new string is in BOTH dictionaries; `lint:strings`,
      token lint, AA contrast, tsc, vitest, Go gates, build all green.
- [ ] The exported backup filename carries the vault id; imports of
      old-named exports still work (tested).
- [ ] v1.23.0 in all five places; tag pushed; Release workflow green;
      both artifacts verified in the self-updater's exact names; the
      device checklist rides the Release notes.
- [ ] SPEC §4 amended; CHANGELOG, BUILD_LOG, HANDOFF written; the
      mobile follow-up (v0.22.0 / versionCode 24) named in HANDOFF as
      the lockstep pair, sequenced after its bilingual v0.21.0.

## Cross-platform note (the mobile twin, for reference)

The registry shape, the `vaults/<id>` layout, the "Main" migration
name, the last-opened rule and the remove-keeps-files rule are shared
verbatim with the mobile repo's `docs/specs/multi-vault.md` (its
DECISIONS §121) — the same design, two implementations. Mobile adds
what only exists there: per-vault SecureStore keys
(`clavis.envelope.key.<id>`), the session-machine reboot on switch,
and its vault chip in the Library header. Desktop is the reference
release (v1.23.0); mobile v0.22.0 / versionCode 24 follows in its own
repo, after its bilingual v0.21.0 lands.
