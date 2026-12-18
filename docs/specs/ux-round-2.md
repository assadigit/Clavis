# Spec — UX Round 2: the editor, the list, the settings, and the icon pack

> Agents: read AGENTS.md in the repo root first, and follow it for this whole task.

Program: a time-boxed multi-session round, same working model as the archived
UI/UX refinement round (S1–S10). Owner message of 2026-12-18 (two screenshots,
now at `docs/assets/2026-12-18-ux-round-2-1-manager.png`,
`docs/assets/2026-12-18-ux-round-2-2-settings.png`) listed ~21 asks; this spec
is the plan for all of them. **The audit is `docs/audits/2026-12-18-ux-round-2.md`
(U1–U21 ids) — read it before building.** Companion decision record: §142.

Owner-set working rules for this round (from the 2026-12-18 message):

- **Checkpoints**: if too much for one session, split into sessions with
  checkpoints, regular commits and pushes, and VLM-verified captures.
- **Prompt at the end of each session** for the next session.
- **Honesty red line** (carried from the S-rounds): if anything blocks a
  milestone, ship nothing for it and report honestly.

---

## 1. Goal

Ship the v1.32.0 desktop release that makes the Manager editor, list, search
and Settings feel designed: rich text on the Value field, a discoverable
Fullscreen edit, a calmer list header with Collapse-all, filled favorite/pin
states, a blue/green/near-white color system, two-word name visibility,
shortcut presets + mini-vs-full choice, a red erase button, a GitHub link, a
green update state, a progress-modal update without the CMD flash, the "T"
note icon, real Farsi typography, tabbed Settings, an icon pack for entries,
and honest search snippets for non-secret items — all without breaking the
redaction envelope, the vault format, or a single existing gate.

## 2. Scope — the 21 requests, mapped

| Id | Ask (owner words, condensed) | Spec section |
| --- | --- | --- |
| U1 | Rich editor toggle for Value too, both fields toggleable | §3.1 |
| U2 | "Fullscreen edit [icon]" labeled button near the editors | §3.2 |
| U3 | [New][Collapse][Sort] — collapse-all button | §3.3 |
| U4 | Remove the redundant "8 items · 6 groups" sidebar line | §3.4 |
| U5 | Favorite star filled when active (+hover text, already exists) | §3.5 |
| U6 | Blue/green/near-white system; green for Save-type CTAs; no pure white | §3.6 |
| U7 | Two words of every name visible; compact indent | §3.7 |
| U8 | Pinned folder icon filled | §3.5 |
| U9 | Shortcut presets, default Ctrl+Shift+Space | §3.8 |
| U10 | Erase all data = full red button, not pink | §3.9 |
| U11 | About: GitHub link button with GitHub icon | §3.10 |
| U12 | Update-available state green | §3.6 |
| U13 | No CMD window; a progress modal for updates | §3.11 |
| U14 | Row copy buttons blue | §3.6 |
| U15 | Note icon "T" (Key stays) | §3.12 |
| U16 | Vazirmatn for all Farsi text (UI + content) | §3.13 |
| U17 | Tabbed settings (General / Data / About) | §3.14 |
| U18 | BUG: non-secret items show "matched in secret value", content hidden | §3.15 |
| U19 | BUG: same in mini-mode popup | §3.15 |
| U20 | Shortcut opens mini or full — user choice | §3.8 |
| U21 | Icon pack, per-entry custom icons | §3.16 |

Out of scope (owner's "Non-goals" carried): the mobile app (no mobile changes;
new desktop keys stay outside the mobile's vendored seam — recorded §142);
changing the search ranking algorithm; vault encryption work; the NSIS
installer's UI.

## 3. The plan — what each change is

### 3.1 U1 — Rich text for the Value field (both fields toggleable)

The Note field's Plain/Rich mechanism (DECISIONS §57: the mode lives in the
stored string itself, rich sentinel + HTML) is extended to the Value field.
One `DocModeToggle` per field, each field independently plain or rich.

- **Editors**: `ValueField` gains the toggle; rich mode renders the same
  `RichTextEditor` component the Note field uses. Masked-preview path for
  secrets unchanged (a secret can be rich too — the mask applies to the plain
  text).
- **Every Value consumer gets a plain-text derivation** (the audit's table in
  §2: copy/clipboard privacy formats, search `itemContent`, dotenv/TXT export,
  popup preview) via `store.DocumentPlainText` — the same helper the note
  index already uses. **Copy always copies plain text.**
- **Both windows**: Manager editor (inline + full modal); the popup has no
  editor, but its copy verbs ride the same Go seam.
- Old builds reading a rich value: they see the sentinel-prefixed string (the
  tolerated convention for notes since v1.15.0) — recorded as accepted.

### 3.2 U2 — "Fullscreen edit" labeled button

The editor header's icon-only `Maximize2` button (`item-editor.tsx:999`)
becomes a **labeled glass button**: "Fullscreen edit" + `Maximize2` icon
(dictionary key, en+fa). The row hover affordance stays icon-only (space). The
button opens the existing full-modal editor.

### 3.3 U3 — Collapse all in the list header

Between New and Sort in the `SearchField` row (`entry-list.tsx:302-364`): a
glass icon trigger (lucide `ChevronsCollapseToLine`-class glyph; fallback
`ChevronsDownUp`) labeled "Collapse all" / "Expand all" (aria + title), one
click flattens every expanded folder and group to depth 0, second click
restores the previous expansion set (toggle; the pre-collapse set is kept in
component state). Per-device, never in the vault. Hidden in search-results
mode (rows are flat there) and in trash.

### 3.4 U4 — Sidebar footer counts line removed

Delete the status `<div>` at `sidebar.tsx:393-397` (key icon + countsLine) and
the `sidebar.countsLine` key from **both** dictionaries (en+fa, string lint).

### 3.5 U5 + U8 — Filled active icons

Extend `Ix` to accept an optional `fill` prop forwarded to the lucide icon
element (overriding lucide's hardcoded `fill="none"`; `currentColor`
inheritance kept). Apply: the row favorite star (`entry-list-row.tsx:280-295`)
and the sidebar folder pin + row pins (`sidebar.tsx:230-241`) render a **filled
glyph when active, outline when inactive** — the accent-color active state
stays. Hover text ("Unfavorite — remove from Favorites") already exists.

### 3.6 U6 + U12 + U14 — The color system

- **New `Btn` variant `success`**: green fill (`--green-600` in light,
  AA-gated dark equivalent), white text. Applied to the **Save-family CTAs**:
  the item editor's Save (`item-editor.tsx:784`), the group editor's save, and
  Settings' "Save shortcut". Blue `primary` stays the brand action (New, update
  verbs before U12 moves update to green). No other button changes color
  unilaterally — a sweep finds every Save-family verb; anything ambiguous
  stays blue and is listed in the session report.
- **U12**: the update-available state (status line `update-card.tsx:116-121`
  + the Update-to button) turns success green.
- **U14**: the row copy buttons (`entry-list-row.tsx:255-266`, ghost today)
  become accent-blue in both themes (contrast-gated; the copied-Check keeps its
  green toast semantics).
- **Near-white surfaces (U6's "not pure white")**: define
  `--surface-card: #FCFCFD` (near-white, BW-adjacent) and sweep hardcoded
  `#FFFFFF` card/editor surfaces to it; the canvas stays `#F3F6F9`; text
  `--text-on-*` pairs re-verified. The full `check:contrast` gate must stay
  green (34/34 baseline; new pairs added as needed).

### 3.7 U7 — Two-word name visibility

The tree row budget is rebalanced so a two-word name (~14 chars) at depth 1 is
fully visible at the default 1000×680 layout: (a) the indent step shrinks
(`var(--space-2)` → `var(--space-1)` per level, floor at depth 3); (b) the
leading cluster slims on leaf rows (chevron hidden on leaves, grip
hover-revealed only during drag mode); (c) the meta text ("document · 647
chars") moves out of the name's line — second line under the name, or
hover-only, per capture testing. Done-criterion is visual and VLM-verified;
the fixed suites keep passing; no RTL regression (logical properties kept).

### 3.8 U9 + U20 — Shortcut presets + mini-vs-full

- **Presets**: under the existing capture row, one-click chips:
  `Ctrl+Shift+Space` (default), `Ctrl+Alt+Space`, `Ctrl+Alt+V`, `Ctrl+Shift+K`
  (validation at apply time through the existing RegisterShortcut error path —
  a busy combination shows `shortcutError`, no silent failures). Custom
  capture stays available.
- **U20**: new setting `shortcutOpens: "popup" | "manager"` (default
  `"popup"`), a General-tab toggle "Shortcut opens" with the two options;
  the Go hotkey handler routes accordingly. Additive field, normalized default
  (old vaults load clean).

### 3.9 U10 — Erase button solid red

`.clavis-btn-danger`'s resting state for the erase trigger and the modal's
final confirm becomes the solid `--color-danger-fill` (#CB263A) + white text
(5.4:1). Implementation: a `dangerSolid` variant (or restyle the pastel family
so the resting state is solid and hover darkens) — chosen in-session by which
keeps the contrast gate green with less CSS churn. The pink pastel disappears
from this control.

### 3.10 U11 — GitHub link in About

An About-tab button with the GitHub mark (lucide `Github`) + "GitHub repo"
label → opens `https://github.com/assadigit/Clavis` through the external-open
seam. Dictionary keys en+fa.

### 3.11 U13 — The update progress modal

- **Go**: add `CREATE_NO_WINDOW (0x08000000)` to `spawn_windows.go`'s creation
  flags (keep DETACHED + breakaway) so `cmd /c` runs the hand-off with no
  console window. A Go test pins the flag set.
- **Frontend**: a Manager-level modal listens to the existing
  `clavis:update-progress` events: stages Preparing → Downloading (pct) →
  Installing → Restart ("Clavis restarts automatically — this takes a
  moment"), with a determinate progress bar; failure lands in the modal with
  the retry/open-release-page actions. The Settings card keeps its inline
  status (the modal replaces the vagueness, not the card).
- **Windows-only caveat**: the swap itself runs on the owner's machine;
  sandbox-verified via Go tests + the flag constant + the frontend modal in
  the dev harness. Honestly reported as such.

### 3.12 U15 — The "T" note icon

`EntryTypeIcon`'s plain-note glyph swaps from `AlignLeft` to lucide `Type`.
One seam, both windows, both themes; pinned tests updated.

### 3.13 U16 — Vazirmatn everywhere

- Add "Vazirmatn Variable", "Vazirmatn" to **both** font chains
  (`--font-ui` and `--font-mono`) after the Latin families, locale-independent
  — Latin glyphs are unchanged (Inter/JetBrains still win), every Farsi rune
  renders Vazirmatn instead of falling through to Arial. Content fields
  (`dir="auto"`, §120) get the fix for free.
- The fa locale keeps its dedicated `--font-ui` Vazirmatn-first chain
  (unchanged). A capture of Farsi content in the Value/Note fields in an
  English-locale UI is the acceptance evidence.

### 3.14 U17 — Tabbed Settings

Settings becomes a tabbed page: **General** (Shortcut incl. presets + U20
toggle, Appearance incl. language, Start with Windows), **Data** (export/
import family, backups, data folder, Erase), **About** (version, update card,
GitHub link, credits). `role=tablist` a11y pattern with arrow-key traversal,
remembered last tab per device, low-key outlined section cards inside each
tab. No settings or keys are removed (beyond U4's countsLine); every card moves
wholesale. Layout reflows under the 1000×680 minimum and RTL.

### 3.15 U18 + U19 — Honest content snippets for non-secret items

- **Go**: `ContentMatches` extends its answer for **non-secret items only**:
  alongside the id, it returns a **server-derived snippet** — a bounded
  window (~64 runes) around the first match in the plain-texted content
  (`DocumentPlainText(value)` + custom-field values), the match highlighted by
  rune ranges. **Secret items (or items with `visibility` set to masked) get
  the id with NO snippet**, keeping today's neutral label. The searchRedact
  toggle ON kills the whole content pass (unchanged). Nothing else crosses
  the envelope: no full values, no snippets for secrets, ever.
- **Frontend**: `matchInfo` accepts the snippet; the Manager rows
  (`entry-list-row.tsx`) and the popup rows (`popup/rows.tsx`) render it
  highlighted (the existing `HighlightText` seam) instead of the neutral chip —
  **only when a snippet exists**; content-only secret hits keep "Matched in
  secret value". The neutral label's wording stays (it is honest for secrets).
- **Tests**: envelope pins — no snippet for secrets, no snippet when redact
  ON, snippet bounded and never the whole value; the popup's pinned
  expectation (`popup-s4.test.tsx:313`) updated for the split case.

### 3.16 U21 — The icon pack (curated lucide set)

- Additive per-entry field `iconName?: string` (a lucide name from the curated
  list, e.g. "Utensils"). `EntryTile` render order: **iconName → picked emoji
  → type glyph**. A picker grid (the rich editor's EmojiPanel pattern
  extended) with ~120–150 lucide icons in ~10 categories (Food & drink, Tech,
  Work, Home, Travel, Money, People, Nature, Health, Symbols), search box,
  clear. Both windows' tiles; both themes; RTL fine (glyphs).
- **License: ISC, free, already bundled** — zero new dependencies. The icon
  name list is a generated constant + a validation set (unknown names fall
  back to the type glyph — old vaults with stray names never break).
- The mobile ignores `iconName` until its own round (known limitation,
  recorded §142). Old desktop builds ignore the field cleanly.

## 4. Sessions — the round in five sessions

Working model (the archived round's): each session starts from the prompt at
the end of the previous one, commits + pushes at every verified sub-milestone
(AGENTS.md §4), runs the full frontend gate set + the Go suite before every
push, VLM-captures both themes where visual, ends with its ledger updates +
the next-session prompt. Release (S5) flies v1.32.0 only if S1–S4 are green.

### S1 — Editors & rows (U1, U2, U5, U8, U14, U15)

M1: `Ix` fill prop + filled favorite/pin stars (U5, U8) — smallest, ships
first. M2: the "T" note icon (U15) + blue row copy buttons (U14). M3: the
Value field's rich mode — the toggle, the editor, every consumer's plain-text
derivation (U1). M4: the labeled "Fullscreen edit" button (U2). Gates + VLM
captures (both themes, fa where relevant). Done when: all six asks live,
suites green, no masked-preview or copy regression (pinned tests).

### S2 — The list & sidebar (U3, U4, U7)

M1: Collapse-all in the header (U3). M2: the sidebar counts line removed,
both dictionaries (U4). M3: the name-visibility rebalance (U7) — indent step,
leaf-row leading cluster, meta demotion; VLM-verified at 1000×680 with the
owner's own naming shapes (two-word names at depth 1). Done when: the three
asks live, the tree suites + drag-drop pin green, RTL captures clean.

### S3 — Search & shortcut (U18, U19, U9, U20)

M1: the Go content-snippet extension (envelope tests first). M2: the
frontend split rendering, Manager + popup (U18, U19). M3: shortcut presets +
the mini-vs-full setting (U9, U20) with the Go hotkey routing. Done when: the
search story is honest end-to-end (secret → neutral label, non-secret →
highlighted snippet, redact ON → nothing), presets apply + error visibly,
the shortcut opens the chosen window.

### S4 — Settings & system (U6, U10, U11, U12, U13, U16, U17)

M1: the token work — success variant, green update state, near-white surfaces
(U6, U12) + blue copy (U14 if not already in S1 — it is; cross-check). M2:
tabbed Settings (U17) with the erase button solid red (U10), GitHub link
(U11), shortcut presets placed in the General tab. M3: Vazirmatn font chains
(U16) + the update progress modal + CREATE_NO_WINDOW (U13). Done when: the
full gate set green (contrast gate re-run over every new pair), tabs
a11y-verified, Farsi capture shows Vazirmatn in an English-locale UI.

### S5 — Icon pack + the v1.32.0 release (U21 + release)

M1: the curated icon set + `iconName` + the picker (U21). M2: the full-gate
stamp, five-place version bump, tag → Release workflow → byte-verify both
artifacts → `releases/latest` (§125 pattern; §141 flight record as the
model). M3: the round's ledger close (CHANGELOG, DECISIONS §142+§143,
HANDOFF, the known-issues update) + the next-round prompt if the owner has
further asks. Done when: v1.32.0 is live and byte-verified, and the owner's
machine confirms the CMD window is gone.

## 5. Done-criteria (the round)

1. All 21 asks live (or honestly reported blocked, with the blocker named).
2. The full gate set green on the stamped tree: build, vitest (≥ the 421
   baseline, new tests added), lint:tokens, check:contrast, string lint,
   Go fmt/vet/tests in CI.
3. The redaction envelope pinned by tests: no snippet ever for secret items;
   no content pass when redact is ON; snippet bounded, never the raw value.
4. Vault format additive-only: old vaults load clean; a fresh vault round-trips
   through the previous build without damage.
5. VLM captures: both themes, the editor/list/settings surfaces, fa + RTL
   where relevant.
6. v1.32.0 live: both artifacts byte-verified against GitHub's digests,
   `releases/latest` → v1.32.0, descriptive title + full notes (device
   checklist + the no-vault-change note, updated for any format addition).
7. Ledgers updated every session; every non-obvious decision in DECISIONS
   (§142 records the plan's defaults); HANDOFF carries the next-session prompt.
8. The PAT used for the flights: used, not stored; the owner revokes it at
   the round's end.

## 6. Risks

- The U18 snippet work touches the envelope — mitigated: Go-side derivation,
  tests-first, secret items excluded by construction.
- Rich Value strings are a quasi-format change — mitigated: the sentinel
  convention is old-build-tolerated (notes since v1.15.0), export writes
  plain text, and S1 pins the copy/mask/search derivations.
- Settings tabs + tokens churn the most CSS — mitigated: contrast gate after
  every token pair change; the audit's file map limits blast radius.
- Icon-picker scope creep — mitigated: curated list, one field, no new
  dependency (lucide is bundled, ISC).
- The updater changes are Windows-runtime — mitigated: flag constants +
  script content are test-pinned; live verification is the owner's machine at
  S5, reported honestly either way.
