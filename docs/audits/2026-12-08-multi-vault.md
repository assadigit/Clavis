> Agents: read AGENTS.md in the repo root first, and follow it for this whole task.

# Audit — Multi-vault (the vault switcher), desktop half — 2026-12-08

Read for the design session that produced `docs/specs/multi-vault.md`
(DECISIONS §67). The owner's ask, the Obsidian research and the three
owner answers live in the spec; this file records what the desktop
codebase actually gives us, read at the sources.

## What was read, at which revision

- `main.go` at `294a3f6` (main HEAD = the v1.22.0 release commit),
  complete: `dataDir()`, the boot order, the settings consumers.
- `internal/store/store.go`, complete: the path family, the exclusive
  lock, backups, tombstones, `State()`, `Close()`, `Reopen()`.
- `docs/HANDOFF.md` (top entry), `CHANGELOG.md` (top entries),
  `docs/DECISIONS.md` §1–§66, `AGENTS.md` §11 project facts.
- The frontend tree (`frontend/src/components/clavis/` listing: sidebar,
  settings, manager, entry-list, ui/) and the §65/§66 i18n records.
- Cross-repo, read-only: Clavis-mobile `docs/specs/multi-vault.md` and
  its DECISIONS §121 (the vault round's twin record, fetched through
  the GitHub API — the same-day audit this spec builds on).
- Obsidian's own help page "Manage vaults"
  (https://obsidian.md/help/manage-vaults), fetched this session: a
  vault is a folder (notes + attachments + the per-vault `.obsidian`
  config folder inside it); the vault list lives in the app's own
  user-data area outside any vault; the switcher offers create / open
  folder as vault / rename / move / remove-from-list ("only removes it
  from the vault list", never the files).

## Finding 1 — the store is already path-parameterized; multi-vault is not a storage rewrite

`store.New(dir, appVersion)` takes the folder, and everything derives
from `s.dir`: `clavis-data.json` (`dataFile`), `backups/` +
`backups/index.json`, `clavis.lock` (the exclusive per-folder lock,
§42) and `deletions.json` (tombstones, loaded relative to the folder).
`main.go` boots exactly one store — `store.New(dataDir(), AppVersion)` —
after the single-instance guard and before anything reads `Settings`.
The registry resolver therefore slots into one line of boot: resolve
the active vault folder, then `store.New(<that folder>)`. Nothing
inside `internal/store` needs to change.

## Finding 2 — each vault's whole life already lives inside one folder

Daily backups (newest 10 kept), pre-migration/import/restore backups
(30-day window), the backup index, the tombstone log and the lock file
are all relative to `s.dir`, never absolute, and the retention sweep
runs inside that folder. The owner's third commitment — each vault
independently back-up-able — is therefore true **by construction**
once each vault gets its own folder: moving the folder moves data +
history + rotation together, and the backup names
(`clavis-data-YYYYMMDD-HHMMSS.json`) can never collide across vaults
because backups never leave their vault folder.

## Finding 3 — the per-folder lock and Close() make switching safe

`store.New` takes an exclusive lock on `<dir>/clavis.lock`;
`Store.Close()` releases it (the test suite already uses it to simulate
a process ending). The switch choreography is: `Close()` the active
store, then `New()` on the target folder — no code path can ever hold
two stores on one folder. A second *process* remains impossible:
Wails' SingleInstance check runs before the data folder is opened
(§42's ordering), unchanged by this feature.

## Finding 4 — Settings live INSIDE the vault file, so they become per-vault; the boot consumers must re-apply on switch

`main.go` reads the active store's `Settings` at boot for: the manager
window bounds, the global hotkey registration (+ the tray tooltip that
shows the combo) and the autostart sync. A vault switch must re-run
exactly these consumers from the NEW vault's settings — the same hooks
`updateSettings` already uses (`core.RegisterShortcut`,
`svc.syncAutostart`; bounds apply at the next window show). Consequence
to document in the spec: a freshly created vault starts with the
default settings (default shortcut, autostart on) and each vault
remembers its own bounds and shortcut — the Obsidian parallel of
per-vault workspace state. No schema change; this is the existing
`Settings` struct, just scoped per folder.

## Finding 5 — cross-window sync already has the seam a switch needs

The v1.3.2 (§40) push/pull/self-heal layer: `Dispatch` compares
`Store.Version()` before and after every action and broadcasts
`clavis:data-changed` on a bump; both windows re-fetch (hidden windows
keep live webviews and listen). A vault switch must travel this same
seam so the popup can never show the previous vault's rows. Note the
gap the spec must close: registry-only changes (rename, create,
remove) do not touch the store, so they need an explicit
snapshot-generation bump — the `ClearRecoveredNotice` in-memory
`version++` precedent is exactly the mechanism.

## Finding 6 — the state envelope: vault metadata is not secret; DataDir already crosses

`State()` already carries `DataDir` and `AppVersion` alongside the
redacted data. The vault registry (id + display name) joins State the
same way — plain metadata, never redacted (a vault name is a
user-chosen label, like a category name). No §5.2 envelope change:
values, documents and field values stay exactly as redacted today.

## Finding 7 — the UI seams for the switcher already exist

- The sidebar (`sidebar.tsx`) is where the vault row goes — the
  Obsidian vault-profile position, always reachable, one tap.
- The Manage-items modal is the house precedent for a manager-owned
  "Manage vaults" modal (rename / remove / open), including the
  remount-survival rule for manager-owned modals.
- The create/rename flows are small dialogs (the create-category and
  rename patterns).
- Every new string rides the §65 dictionaries (`locales/en.ts` +
  `locales/fa.ts`, `useStrings()`) — the `lint:strings` gate (§66,
  zero English literals, CI-wired) makes bilingual-from-day-one
  structural, not discretionary.
- The dev harness (the FAKE-* in-memory store) gains the vault verbs
  so the real-browser verification round can exercise switch/create/
  rename/remove live.

## Finding 8 — what does NOT exist today (the gap list)

- No registry of any kind (no `vaults.json`, no vault list in State).
- No migration: the data root holds the single vault's files directly.
- No switch choreography at runtime — `Reopen()` re-reads the SAME
  folder only; nothing re-runs the settings consumers mid-session.
- No vault-scope UI: no strings, no dropdown, no manage surface.
- The backup-export filename (`clavis-backup-…`) carries no vault
  identity — two vaults' exports collide in a Downloads folder.

## Risks the spec must carry

1. The migration moves the owner's real data — AGENTS §6 applies in
   full: a fresh pre-migration backup, a documented restore, tests on
   copies, and rollback on failure.
2. Registry damage must never orphan vault folders: rebuild the
   registry by scanning `vaults/` (a folder holding `clavis-data.json`
   is a vault; the name falls back to the id, renamable).
3. Removing the last vault from the list must be refused — there is no
   vault-less state to show.
4. Read-only vaults (a newer `schemaVersion`) must stay switchable
   away from: the guard belongs to one store open, which is per vault
   now.
5. The popup/quick-search must never leak rows across a switch — the
   §40 seam, pinned by a test.

## Verdict

The audit confirms the mobile repo's same-day headline: **multi-vault
is a registry + a switch + a migration — not a storage rewrite.** The
store already takes a folder; a vault folder is already self-contained;
the lock already follows the folder; the state/event seams already
exist. The new work is one Go package (`internal/vaults`), five app
verbs, the sidebar dropdown + manage modal with fa/en strings, and the
one-time root → `vaults/<id>` migration.

## The deferred session ledger (the §63 pattern — honest, recorded)

This design session's ledger EDITS — append §67 to
`docs/DECISIONS.md`, prepend the session (d) entry to
`docs/HANDOFF.md`, and insert the session (d) entry into
`CHANGELOG.md` — are **deferred to the build session's docs milestone**.
This session pushed through the GitHub contents API, which replaces
whole files, and the three ledger files are large (119 KB / 38 KB /
54 KB); a full-file rewrite could not be byte-verified safely through
that channel (the same reason the §63 session deferred the mobile
changelog's interstitial entry). The build session works from a full
git clone: stitch the three blocks below byte-safely with a script
(append / prepend / insert before the `## 2026-12-08 — session (b)`
marker respectively), verify with `git diff`, and commit them as its
FIRST docs act. The blocks are final — do not reword them.

### Block 1 — `docs/DECISIONS.md`, append at the end

```markdown
## v1.23.0 planning additions

67. **The vault round opens — multi-vault for the desktop (the owner's mandate, answered A/A/A on 2026-12-08; audit `docs/audits/2026-12-08-multi-vault.md`, spec `docs/specs/multi-vault.md`, the cross-platform twin in the mobile repo's DECISIONS §121).** What was unclear: how one Clavis install can hold many vaults (notes / credentials / reminders / per-device), switch them in one tap, and keep each independently back-up-able — the owner's explicit ask, modeled on Obsidian's vault switcher. The three tail questions were answered by the owner, each as recommended: **(Q1=A) the switcher is a one-tap dropdown on the home surface** (a vault row at the top of the sidebar + a Manage vaults modal — the Obsidian vault-profile position; not settings-only, not a vault-manager landing screen); **(Q2=A) vault names are registry-only in v1** (zero vault-file format change, instant rename, every existing vault and backup loads everywhere — stamping the name into the file is a documented v2 candidate); **(Q3=A) v1 vaults live in subfolders of the data root only** (`%APPDATA%\Clavis\vaults\<id>\`, one-click create, no folder picker — the registry's reserved `path` field makes the any-folder-on-disk model a purely additive v2). The architecture the audit pinned: `store.New(dir)` is already path-parameterized and each vault's whole life (data + backups + rotation + tombstones + lock) already lives inside one folder, so multi-vault is **a registry + a switch + a migration, not a storage rewrite** — a device-local `vaults.json` (plain JSON array, never synced, never exported; the active vault = the newest `lastOpenedAt`, the Obsidian rule), a one-time byte-preserving move of the legacy root layout into `vaults\<id>` registered as "Main" (pre-migration backup first, rollback on failure, idempotent, never written again on fresh installs), five app verbs (`listVaults`/`createVault`/`renameVault`/`switchVault`/`removeVault` — remove keeps the files on disk, the Obsidian wording), the switch choreography (`Close()` → `New()` with rollback → re-apply the new vault's Settings consumers (hotkey + tray tooltip, autostart) → the `clavis:data-changed` seam re-seeds both windows, so the popup always follows the active vault), and the exported backup filename gains the vault id. Decisions inside the spec: the ACTIVE vault and the LAST vault cannot be removed from the list (there is no vault-less state to show); a damaged registry rebuilds by scanning `vaults\` (never deletes folders); vault settings are per-vault by construction (a fresh vault starts with the defaults); `schemaVersion` stays 1 — the parity suites are the strongest gate and stay untouched; every new string rides the §65 dictionaries (en + fa) from day one, the `lint:strings` gate enforces it. Sequencing (the §118 lockstep pattern): desktop **v1.23.0** is the reference release; the mobile port (v0.22.0 / versionCode 24) follows in its own repo AFTER its in-flight bilingual v0.21.0 (never stop a migration halfway to start a feature; the two repos' sessions do not block each other). This session is the design session (AGENTS §3): audit + spec + this entry + the HANDOFF/CHANGELOG ledger, no code — v1.22.0 stands until the build session opens.
```

### Block 2 — `CHANGELOG.md`, insert before `## 2026-12-08 — session (b)`

```markdown
## 2026-12-08 — session (d): the vault round opens as a design session — the multi-vault audit + spec DECIDED (A/A/A), no code

- The owner's new mandate — many vaults per setup on BOTH platforms, one-tap switching, per-vault independent backups (the Obsidian model, researched and cited) — opened under AGENTS §3 as a design session: audit `docs/audits/2026-12-08-multi-vault.md` + spec `docs/specs/multi-vault.md` + DECISIONS §67, committed and pushed, then STOP. Nothing built; v1.22.0 stands.
- The owner answered the spec's three tail questions, each as recommended: **(Q1=A)** the switcher is a one-tap dropdown on the home surface (a vault row at the top of the sidebar + a Manage vaults modal); **(Q2=A)** vault names are registry-only in v1 (zero vault-file format change, instant renames); **(Q3=A)** v1 vaults live in subfolders of the data root only (`vaults\<id>`, one-click create, the registry's reserved `path` field hooks the any-folder v2).
- The audit's headline: the store already takes a folder, and each vault's whole life (data + backups + rotation + tombstones + lock) already lives inside one folder — **multi-vault is a registry + a switch + a migration, not a storage rewrite.** Target: **v1.23.0** (the lockstep reference); the mobile port (v0.22.0 / versionCode 24) follows in its own repo after its in-flight bilingual v0.21.0.
- The next session is the BUILD: the spec's M1–M6 — `internal/vaults` (registry + migration + tests), the five `app_vaults.go` verbs + the switch choreography, the sidebar dropdown + Manage vaults modal, the `vault` string section in BOTH dictionaries day one, the popup-follows-switch pin, the harness round, the five-place version stamp, the tag + release ritual with the device checklist in the notes.
```

### Block 3 — `docs/HANDOFF.md`, prepend at the top

```markdown
## Session 2026-12-08 (d) — the vault round's design session: the multi-vault audit + spec DECIDED (A/A/A); the build session (v1.23.0) is the next session

**Goal:** the owner's new mandate — many vaults per setup on BOTH platforms, one-tap switching, per-vault independent backups (the Obsidian model) — opened under AGENTS §3 as a design session: research, audit, clarifying questions, spec, commit and push, then STOP (the planning session does not build).

**Status: DONE — the spec is DECIDED and pushed; no code changed; v1.22.0 stands.** The owner answered the spec's three tail questions on 2026-12-08, each as recommended: **(Q1=A)** the switcher is a one-tap dropdown on the home surface (a vault row at the top of the sidebar + a Manage vaults modal — the Obsidian vault-profile position); **(Q2=A)** vault names are registry-only in v1 (zero vault-file format change, instant renames, every existing vault and backup loads everywhere); **(Q3=A)** v1 vaults live in subfolders of the data root only (`%APPDATA%\Clavis\vaults\<id>\`, one-click create, the registry's reserved `path` field hooks the any-folder-on-disk v2).

What landed (docs only): `docs/audits/2026-12-08-multi-vault.md` (the desktop audit — the store is already path-parameterized, the per-folder lock, the per-folder backup life, the Settings-consumer re-apply seam, the §40 data-changed seam, the gap list, the risks, and this session's deferred ledger blocks); `docs/specs/multi-vault.md` (the desktop spec: the registry + migration + five verbs + the UI + the fa/en strings + the tests + M1–M6 + the done-criteria); DECISIONS §67, the CHANGELOG entry and this HANDOFF entry (the three stitched from the audit's appendix by the build session — the §63 pattern). The mobile repo carries the cross-platform twin (`docs/specs/multi-vault.md`, its DECISIONS §121) — the same A/A/A answers are recorded in its HANDOFF.

**Next session: the v1.23.0 build** — first stitch the ledger blocks (audit appendix), then the spec's M1–M6 in one session (or split after M2 with the resume point recorded here): `internal/vaults` (registry + migration + tests), the `app_vaults.go` verbs + the switch choreography (rollback + settings re-apply + `clavis:data-changed`), the sidebar vault dropdown + the Manage vaults modal, the `vault` string section in BOTH dictionaries from day one (the `lint:strings` gate), the popup-follows-switch pin, the real-browser harness round, the five-place version stamp, the tag + release ritual, and the device checklist in the Release notes.

**Also queued (its own repo, unchanged):** the mobile bilingual v0.21.0 — the mobile HANDOFF's resume list (its Session 37 first milestone is landed and green; the app-level half remains). It lands FIRST on the mobile side; the mobile vault port (v0.22.0 / versionCode 24) follows this repo's v1.23.0. The two repos' sessions do not block each other — desktop v1.23.0 may build while the mobile bilingual round is in flight.
```
