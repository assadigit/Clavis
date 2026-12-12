# Spec — The UX & reliability round (four workstreams) — §71, desktop half

> Cross-platform twin (the owner's mandate, four reports, one round): the
> Clavis-mobile repo's `docs/specs/ux-reliability-round.md` (its DECISIONS
> §126). The decision record in THIS repo: DECISIONS §71 (to be grafted by
> the first build session, the §63 pattern).

Status: **PROPOSED — the owner's four reports (2026-12-12) are the mandate;
this spec is the plan.** Four workstreams, four build sessions, four
lockstep release pairs: desktop v1.25.0–v1.28.0 / mobile
v0.25.0–v0.28.0 (order by blast radius: writing → search → drag →
backups; the mobile twin's session split is authoritative).

## The owner's four reports (the mandate, condensed)

1. **The placeholder bug** — the item editor's placeholder is "GitHub
   token" wherever a name is typed; "you need to audit the ux writing of
   the app and desktop client software make sure they're standard and
   professional."
2. **Drag/drop reorder between folders is jagged and rough** — "buggy,
   inaccurate and slow… much better user experience for users who wants
   to change their order of folders by dragging."
3. **Search finds only names** — an item whose CONTENT contains "GITHUB"
   is not found; "it must search between all content of the vault… just
   like how obsidian search works."
4. **Backups** — "must show the 3 recent ones, but have a button that
   shows all backups (up to 30 backups) + manual backup option."

**The follow-up (2026-12-12, later — the mandate's amendment):** the
full-content scope is a SETTING, not a hardwired change — the owner's
words: "add a setting item for search, which user can on and off, in
off mode nothing gets redacted from search and it will full search."
The toggle's semantics are the owner's own: **OFF = nothing redacted
from search = the full content search, and the DEFAULT** (the original
mandate's intent); ON = today's §59 metadata-only index, for whoever
wants the old behavior back. W2 ships the engine AND the setting
together — the toggle is the shipped surface of the amendment, not a
later addition. Nothing about the round's other workstreams changes.

## The audit (this session, code-level — the facts the four workstreams ride)

- **W1's smoking gun:** `frontend/src/lib/clavis/locales/en.ts:151`
  `editorFields.namePlaceholder: "GitHub token"` (the item editor —
  heritage from when items were credential-shaped); `:214` group editor
  "Acme API credentials"; `:269` quick add "Name — e.g. GitHub token";
  the fa mirrors `locales/fa.ts:130/193/248`. The folder dialogs are
  already right (`categoryNamePlaceholder: "Folder name"`, `:409`). The
  mobile twin carries the same bug SHAPE but worse: ONE key serves its
  folder/group/item editors all at once (mobile `strings.ts:188`), so
  "New folder" shows "GitHub token" — the owner's report verbatim.
- **W2's root:** `internal/search/search.go` — `BuildEntries` indexes
  name/key/note/category name/tag names/field NAMES only; item values,
  custom-field values and group documents are NEVER matched (SPEC §5.1:
  "Search never looks inside secret values", the §59 rule). The engine
  (prefix + fuzzy subsequence, AND across tokens, #tag/@category) is
  sound; the INDEX is the gap.
- **W3's diagnosis:** the tree is dnd-kit (`entry-list/tree-view.tsx`,
  PointerSensor distance 4, GapStrip insert targets, hover-expand,
  `manage-items-modal.tsx` full sortable) — the standard tool and the
  right one. The rough edges: no container autoscroll during drags
  (dnd-kit's measured droppables don't scroll their ancestors — long
  lists require the pointer to leave and re-enter), GapStrip's hit band
  is a thin strip, and no drop-settle animation. The mobile twin's
  roughness is far deeper (its hand-rolled engine) — the twin's spec
  carries that half's full rework plan.
- **W4's shape:** `settings-view.tsx:267` renders ALL backups in a
  maxHeight scroller; Go retention is `DailyKeep = 10` (`store/model.go`)
  + `PreKeepDays = 30` (`store.go:567` for the daily slice); there is NO manual-backup verb
  anywhere in the app or backend.

## W1 — the UX-writing round (Session 1, strings-only, both apps, v1.25.0/v0.25.0)

**The placeholder fixes (en + fa, both reworded or added):**

| surface | key | en (was → now) | fa (was → now) |
| --- | --- | --- | --- |
| item editor (name) | `editorFields.namePlaceholder` | "GitHub token" → **"e.g. GitHub token"** | «توکن GitHub» → **«مثلاً توکن GitHub»** |
| item editor (value) | `editorFields.valuePlaceholder` (add if absent) | — → **"Value — token, key, password or URL"** | — → fa mirror |
| group editor (name) | `groupEditor.namePlaceholder` | "Acme API credentials" → keep (already example-shaped) | keep |
| quick add (name) | `quickAdd.namePlaceholder` | keep "Name — e.g. GitHub token" | keep |

**The full audit (both apps, both languages, sentence-level):** walk
EVERY table in `frontend/src/lib/clavis/locales/en.ts` + `fa.ts` (and the
mobile twin's `strings.ts`/`strings-fa.ts`) against the checklist:

1. Placeholders: examples where examples help ("e.g. …"), plain field
   restatements where they don't; never one string serving two editors.
2. Empty states: say WHY empty + WHAT happens next (house style:
   "No backups yet — one is made automatically each day you change
   something.").
3. Errors/toasts: one sentence, recovery first, cause second; never raw
   identifiers; sentence case.
4. Buttons/labels: verb-first, sentence case; ellipsis only where a
   sheet follows.
5. No dev words in UI (categories→folders settled §125; sweep leftovers:
   wire names, schemaVersion, "vault data file").
6. fa parity: every reworded row mirrored; the fa table WALKED for the
   same defects (the §125 noneCategory lesson — audit fa, don't diff it).

**Deliverable:** the glossary table (old → new, key, en, fa) rides the
Release notes as the owner's review surface — the §125 pattern.

**Guardrails:** keys frozen where they exist; new keys added not
aliased; wire names untouched; locale tests updated same-commit; CI
green (build + go test + vet + govulncheck + frontend tests); the
version guard's five places bumped v1.25.0.

## W2 — full-content search + the scope setting (Session 2, both apps, v1.26.0/v0.26.0)

**The design (the §59 amendment, deliberate and search-only + the
follow-up's toggle):** the owner's Obsidian-style mandate wins for SEARCH
ONLY; the redaction envelope (state snapshots, masked previews, clipboard
verdicts) is untouched. **The scope is a SETTING (the follow-up):
"Redact content from search" — default OFF (nothing redacted = the full
search, the owner's "off mode"); ON restores today's §59 metadata-only
behavior.** The setting is DEVICE-LOCAL (the language/dark-mode
precedent — a privacy preference belongs to the device, never the
vault; G3 holds), en+fa, one row in the Settings' toggles column (the
ShowLast4 row's neighbor), storage on the app-local settings surface —
and the engine gates on it LIVE (an instant re-index on flip, no
restart).

- **Desktop (values must NOT cross to the webview — §59):** a new
  binding `ContentMatches(query string) []id` — the store's decrypted
  vault in Go runs a tier-1 content match (item values, custom-field
  values, group document text; case-insensitive substring/word) and
  returns MATCH IDS ONLY, never snippets or matched text. **With the
  toggle ON the frontend never calls ContentMatches** — the envelope
  isn't even crossed, metadata-only by construction. The frontend's
  instant engine stays primary (name/key/note/category/tags/fieldNames
  unchanged, no debounce per SPEC §5.1); per keystroke it merges the Go
  ids into the candidate pool — names keep tiers 3/2, content hits rank
  like note hits. #tag/@category filters stay frontend-side (metadata).
- **Mobile:** in-process index (its spec carries the details; no
  envelope to cross).
- **Both:** the toggle's row carries the explanation ("When on, secret
  values are skipped when searching" / fa mirror — one sentence, the
  recovery-why shape); the search-hint string under the box reflects
  the LIVE state ("Searches names, notes and content" when OFF /
  "Names, notes and tags only" when ON — / fa mirrors) so the scope is
  always visible; the "Nothing found. Press Enter to create…" flow
  untouched.
- **Tests (Go + frontend):** content-hit cases (value, field value,
  group document; masked item still found by value); ranking (name
  beats content); the toggle gates BOTH engines (ON → ContentMatches
  never called; mobile: ON → content field absent, today's behavior
  identical); device-local persistence (a vault import/export carries
  no trace — G3 proof); the §59 envelope tests re-run green unchanged
  (they are the proof nothing else leaked); Wails binding test for
  ContentMatches (ids only, no snippets in the payload).

## W3 — the drag/drop rework (Session 3, mobile-heavy + desktop polish, v1.27.0/v0.27.0)

**Desktop polish (dnd-kit stays — the right tool):**

1. **Container autoscroll:** register the tree's scroll container with
   dnd-kit's autoScroll (or scroll it on `onDragOver` proximity) so
   long drags don't dead-end at the viewport edge.
2. **GapStrip hit band:** ≥ 8 px tall with a hover affordance (the
   insert line's brand color on hover); the thin strip is the "inaccurate"
   half of the report.
3. **Drop settle:** a 150 ms animation when the drag ends (DragOverlay
   lands into the row's new slot), killing the snap.
4. **Activation audit:** PointerSensor distance 4 is standard — keep;
   hover-expand timer stays 600 ms.
5. The existing gap/position/member-position semantics and the
   manage-items modal's sortable stay verbatim.

**Mobile:** the twin's spec carries the full engine rework
(content-relative hit-testing, drag preview, render scope, arming,
autoscroll cadence) — the mobile half is where the "jagged, rough"
report actually lives.

**Honest answer to "React limit or coding limit?":** on the desktop it
was integration gaps around a standard library (autoscroll, hit band,
animation) — a coding limit, fixed in this round. On the mobile the
hand-rolled input pipeline is the limit — also a coding limit; the
twin's session 3 reworks it.

## W4 — backups (Session 4, both apps, v1.28.0/v0.28.0)

- **The manual verb:** Go store gains `BackupNow` — writes a `manual`
  kind backup (`clavis-data-YYYYMMDD-HHMMSS-manual`, the existing tsName
  shape + suffix) through the same `backupLocked` path; a Wails binding
  exposes it; the Settings row "Back up now" + "Backup made." toast (fa
  mirrors).
- **Retention cap 30 (the owner's "up to 30"):** `applyRetentionLocked`
  keeps newest 10 dailies + newest 20 manual (combined cap 30); the
  `pre-*` kinds keep their `PreKeepDays` rule untouched.
- **The UI (both apps):** the Backups section shows the **3 most
  recent**; a "Show all backups (N)" disclosure expands the full list
  (≤ 30) inline; a "Back up now" row sits above the list; restore
  per-row unchanged. fa mirrors for the three new strings.
- **Tests (Go + frontend):** BackupNow creates + indexes; retention cap
  math; the pre-* rules untouched; the 3-recent/expand UI states.

## Session split (the plan the owner asked for)

| Session | Workstream | Desktop | Mobile |
| --- | --- | --- | --- |
| 1 | W1 UX-writing (strings-only) | v1.25.0 | v0.25.0 / vc 27 |
| 2 | W2 search + the scope setting | v1.26.0 | v0.26.0 / vc 28 |
| 3 | W3 drag/drop rework | v1.27.0 | v0.27.0 / vc 29 |
| 4 | W4 backups | v1.28.0 | v0.28.0 / vc 30 |

Each session: read the ledgers first (docs/HANDOFF.md, docs/BUILD_LOG.md
last session, this spec), CI green before release (build + test + vet +
govulncheck + frontend tests + the version guard), the release ritual
per repo, ledgers grafted (DECISIONS §71 entry, BUILD_LOG session,
CHANGELOG entry, HANDOFF rewritten), pushed (PAT env-only, never a file
— the house rule). v1.25.0's notes carry the W1 glossary as the review
surface; each release carries its own device checklist.

## Guardrails (G1–G6, the round's law)

- **G1:** §59's redaction envelope is untouched by W2; search-only
  amendment, ids-not-snippets, no value text crosses to the webview.
  The scope setting (the follow-up) is the USER's live gate on the
  amendment: OFF (default) = nothing redacted = the full search; ON =
  today's §59 behavior — and the setting is device-local, never vault
  state (G3), so the envelope's on-the-wire shape never changes either
  way.
- **G2:** keys frozen where they exist; new keys added, never aliased;
  wire names (`categoryID`/`categories`) stay forever.
- **G3:** the vault format never changes in any workstream — no
  migration, no schemaVersion bump, byte-compat round-trips prove it.
- **G4:** the existing gap/position semantics and the §59/§125 rules
  are kept; W3 reworks the interaction layer, not the semantics.
- **G5:** every round ships both languages lockstep + the glossary
  review table; fa walked, not diffed.
- **G6:** CI green before every desktop release; the mobile's gates
  green twice at the flying tree before its flight.
