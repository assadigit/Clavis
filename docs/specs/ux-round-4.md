# Spec — UX Round 4: the polish pass, the editor's quiet, and the popup's manners

> Agents: read AGENTS.md in the repo root first, and follow it for this whole task.

Program: a time-boxed multi-session round, the same working model as
UX Rounds 2 and 3 (S1–S5, closed in v1.32.0/v1.33.0). Owner message of
2026-12-21 listed seventeen asks; **fifteen are desktop asks (U34–U48)
and this spec is the plan for all of them.** The other two (the
new-vault clean slate, the keep-my-edit app-switch behavior) plus the
phone mirrors of U45/U46/U48 are the MOBILE repo's own round
(`clavis-mobile/docs/specs/clean-slate-and-keep-state.md`) — no mobile
changes ride this round. **The audit is
`docs/audits/2026-12-21-ux-round-4.md` (ids U34–U48) — read it before
building; every seam is located there with file:line.** Companion
decision record: §154.

Owner-set working rules for this round (carried from every round):

- **Checkpoints**: multiple sessions, regular commits and pushes, a
  prompt at the end of each session, the release at the end.
- **Honesty red line**: if anything blocks a milestone, ship nothing
  for it and report honestly. The kkk.png defect (U42) in particular
  gets reproduced and diagnosed BEFORE it is fixed — no blind fixes.

---

## 1. Goal

Ship the v1.34.0 desktop release that makes the chrome polished and
the editor quiet: confirmations at the center of the screen, one
proportioned button row, one-line "Full editor", rows whose headings
sit level with their icons, a value switch that stops wasting a row,
notes without a toolbar until rich is asked for, honestly-optional
labels, a popup that answers "github" with a bounded legible list,
"used 247 times", a Favorites empty state that tells the truth,
conventional green toggles with a light-red secret family, per-field
copy buttons for custom fields, Folder+Tags on one row, and a copy
button beside every item's heading — all without breaking the vault
format, the popup suites, or a single existing gate.

## 2. Scope — the fifteen requests, mapped

| Id | Ask (owner words, condensed) | Spec section |
| --- | --- | --- |
| U34 | The saved-confirmation toast pops at the bottom; center it | §3.1 |
| U35 | "+ New" is taller than collapse/sort; equal heights | §3.2 |
| U36 | "Full editor" wraps to two lines; one line | §3.3 |
| U37 | Row headings not aligned with their icon; meta smaller, lowkey, closer | §3.4 |
| U38 | The plain/rich switch wastes a row; smaller, aligned with Value | §3.5 |
| U39 | Double-click a sidebar folder name to rename it in place | §3.6 |
| U40 | Rich editor options for notes only when rich is engaged | §3.7 |
| U41 | "Tags (optional)" and "Folder (optional)" labels | §3.8 |
| U42 | Searching "github" makes a mess (the popup's uncapped results) | §3.9 |
| U43 | "used 247×" → "used 247 times" | §3.10 |
| U44 | A real Favorites empty state | §3.11 |
| U45 | Toggles: conventional green on; light red for the secret family | §3.12 |
| U46 | A copy button per custom field (individually copyable chunks) | §3.13 |
| U47 | Folder dropdown + Tags on the same row | §3.14 |
| U48 | A copy button beside each item's heading title | §3.15 |

Out of scope (standing): the mobile app (its own round — the mirrors
are specced there); the search RANKING algorithm (U42 changes what the
popup RENDERS, never the ranking); the vault format (no migration, no
schemaVersion bump); the Manager list's own unbounded results (the
popup is the ask; the Manager's scrollable list stays); F2 as a rename
accelerator (double-click only — a possible follow-up); the group
editor's heading copy (items only, per the ask); the desktop's own
starter categories (the phone's clean-slate ask is the phone's round;
the desktop's identical seeding is flagged to the owner, not changed
here).

## 3. The plan — what each change is

### 3.1 U34 — the toast moves to the center of the screen

The shared `<Toaster>` mounts stay (`manager-entry.tsx:340`,
`popup-root.tsx:210`/`:241`, `dev-harness-entry.tsx:1026`); the
presentation changes in ONE place — the sonner restyle block in
`globals.css:773-813` grows a viewport override that pins the toaster
to the screen's center on BOTH axes (fixed, 50%/50%,
translate(-50%,-50%)), both themes, all three entry points. Sonner has
no native screen-center position, so this is CSS on the
`[data-sonner-toaster]` viewport — the same restyle pattern the block
already uses. The popup's dismiss-on-hide behavior
(`popup-root.tsx:110-120`) and its pin stay byte-identical. Done
criterion: captures (manager + popup, light + dark) show the toast at
the visual center of the window; the existing toast pins stay green
(they mock sonner); no toast ever covers a focused input's caret in
the captures (the toast is transient and non-modal).

### 3.2 U35 — one height for New, collapse and sort

The three header buttons normalize to EXACTLY `var(--btn-min-h)`: the
`.clavis-btn` base (`globals.css:371-388`) keeps its `min-height`
floor and gains nothing global; instead the labeled primary Menu
trigger's line box stops pushing past the floor — the trigger
(`ui/menu.tsx:146-159`) and the `Btn` label span (`ui/buttons.tsx:74`)
get `line-height: 1` + `align-items: center` on the trigger's inner
row, so 13px label + 16px padding + border lands under the 36px floor
like its icon-only neighbors (`entry-list.tsx:392-464`). Done
criterion: a capture at 1×/2× shows the three buttons pixel-equal in
height (±1px), both themes; unit pins assert the style wiring (jsdom
does not compute layout — the pin asserts the applied style values);
the header suite (`ux-round2-s2.test.tsx:119-153`) stays green.

### 3.3 U36 — buttons never wrap their label: "Full editor" on one line

A global guard, not a local patch: `.clavis-btn` gains
`white-space: nowrap` (and its label span rides it,
`ui/buttons.tsx:74`) — a button label is one line everywhere, the
§129 R2 "one label per row" rule completed at the button's own
boundary. The audit's wrap site is the footer launch
(`item-editor.tsx:949-959`); the capture verifies it at the default
AND the narrowest realistic detail width (the U25 column floors) — if
an extreme-narrow row would overflow, the button's flex context yields
(the footer row keeps `flex-nowrap`; the button may shrink and the
label ellipsizes — `min-width: 0` + `text-overflow: ellipsis` on the
label span as the guard). Done criterion: "Full editor" renders on one
line at both widths in captures, both themes; the footer one-row pins
(`item-editor.test.tsx:203`/`:232`/`:234`/`:594`) stay green; a
sweep-verify that no other button relied on wrapping (the capture
round covers the manager, popup, settings and both editors).

### 3.4 U37 — the heading sits level with the icon; the meta goes small and close

Two changes, both surfaces (the Manager list rows AND the group
member rows — the same stack pattern):

1. **The meta line drops one text tier and tightens:** 12px
   (`--text-xs`) → 11px — add the `--text-2xs` token to
   `design-tokens.css` (light + dark) if it does not exist, with a
   tightened line-height; the flat inner gap stays
   `calc(var(--space-1) / 2)`. Every second-line home drops to the
   tier: the meta (`entry-list-row.tsx:351-355`), the doc/items counts
   (`:286`/`:311`/`:332`/`:383`), the member row's value preview
   (`group-member-row.tsx:158-165`).
2. **The browse rows' second line moves INLINE with the name** — the
   meta/count trails the name on ONE line (name `flex 0 1 auto`, the
   meta 11px muted with `marginInlineStart: var(--space-2)`,
   truncating first via a high shrink weight), so the single line
   centers on the icon's midline BY CONSTRUCTION and the meta sits
   literally "closer to the heading" — the owner's two sentences
   answered by one shape. The TREE rows keep their demotion shape
   (§129 R5 / U7) UNLESS the depth-3 capture shows the inline meta
   fitting without squeezing a two-word name — decided by capture,
   per the U7 precedent. The QUERY rows keep U33's two-line shape
   (the snippet line is content); only their trailing count takes the
   11px tier.

Done criterion: captures (light + dark, flat + tree + query + member
rows) show the title's optical midline level with the icon's midline
on single-line rows and the meta visibly smaller, muted and adjacent;
the depth-3 tree capture is clean (or the demotion shape is kept and
recorded); the row suites stay green; `--text-2xs` rides
`design-tokens.css` (token lint).

### 3.5 U38 — the mode switch joins the Value label's line

The dedicated right-aligned toggle row dies (`value-field.tsx:124-126`)
— the FieldLabel's line becomes a flex row: the label left, the mode
switch right, both vertically centered on one line; the box follows
directly under it. The switch itself shrinks: the `.clavis-mode`
buttons drop to the `--text-2xs` tier with
`padding: calc(var(--space-1) / 2) var(--space-1)` and lose the
toolbar's boxed chrome — a quiet segmented pair
(`doc-mode-toggle.tsx:13-39`, `globals.css:234-243`). The optional
Hide row (`:119-123`) joins the same label line (label left, Hide +
switch right) so the value area opens with ONE line of chrome above
the box. The document panel's own mode switch gets the same re-home.
The radiogroup semantics, keyboard path and the §57 rich-sentinel
contract are untouched. Done criterion: the fff.png gap is gone in
captures (label + small switch on one line, box directly under);
the mode-switch pins (plain/rich wiring) stay green; captures at
both themes.

### 3.6 U39 — double-click a folder name to rename it in place

The sidebar tree's category rows (categories AND subcategories — one
renderer, `sidebar.tsx:193-310`) gain an inline rename: double-click
on the row's NAME area swaps the label for an input (the
`editors/inline-title.tsx:61-134` pattern, already the app's
click-to-edit idiom) — Enter commits (the existing `renameCategory`
verb, `:182-189`, with its toast), Escape cancels, blur commits, an
empty name is refused with the existing toast. Single-click keeps
picking (the two clicks of a double-click select the category first —
harmless and verified in the capture); the chevron (`:210-221`), pin
(`:236-263`) and ⋯ menu (`:265-304`) are excluded from the
double-click hit area. The modal rename stays (the ⋯ menu path is
unchanged — discoverability for both idioms). Done criterion: pins —
dblclick opens the input prefilled with the name; Enter calls the
verb; Escape reverts; dblclick on the chevron does not edit; the pin
switch is untouched; capture light + dark + fa-RTL (the input's
`dir="auto"`).

### 3.7 U40 — the note starts plain; the toolbar appears only when rich is engaged

The note field joins the §57 contract: plain by default — a bare
TextArea with NO toolbar; the compact mode switch from §3.5 rides the
note's label line ("Note · Optional" in the modal variant), and
engaging "Rich" swaps in the RichTextEditor WITH its toolbar
(`item-editor.tsx:641-654` inline, `:606-640` modal). An EXISTING rich
note (the stored sentinel) opens rich — the toolbar shows because the
user had engaged rich features, exactly the ask; a plain note never
mounts one. No format change: the sentinel round-trip is the §57 pin
set, extended to the note's two variants. Done criterion: a NEW note
renders no toolbar in both editor variants until Rich is engaged
(pinned); the sentinel pins stay green; captures (plain note, rich
note) both themes.

### 3.8 U41 — "Folder (optional)" and "Tags (optional)"

`editorFields.category` → "Folder (optional)",
`editorFields.tags` → "Tags (optional)" (`en.ts:197-198`); fa mirrors
(«پوشه (اختیاری)» / «برچسب‌ها (اختیاری)», `fa.ts:166-167`). Every pin
that asserts the bare labels sweeps (the label pins in the
item-editor suites). Done criterion: both editors show the suffixed
labels in en and fa; the string lint green (parity on adds AND
changes).

### 3.9 U42 — the popup answers a common keyword with a bounded, legible list

Reproduce first (the audit's mandate): seed the dev harness with 20+
"github" content hits, open the popup, capture at 1×/2× — diagnose
which of the four candidates actually paints (the uncapped row count;
the 28px-based `max-height` vs two-line rows, `globals.css:719-724`;
the window auto-size riding the single-line assumption,
`popup-root.tsx:9`; hover + keyboard selection painting two rows).
Then:

1. **The cap**: a worded query renders the top
   `POPUP_RESULTS_LIMIT = 10` rows (the palette's own design budget,
   the §49 comment) + a quiet footer row — "N more matches — keep
   typing to narrow" (new dictionary keys, en+fa). The empty-query
   list stays byte-identical (`RECENT_LIMIT` unchanged, the M1 red
   line).
2. **The budget**: the listbox's max-height re-derives from the rows'
   real (two-line) height so the scroll math is honest.
3. **The window**: the auto-size verified against the two-line rows.
4. **The double-paint**: hover and keyboard selection resolve to ONE
   painted row.

Done criterion: the reproduced kkk.png scenario re-captured — a
bounded, legible palette, no colliding/clipped rows at 1× and 2×
(§146 zoom), the footer row honest about the count; pins — the cap,
the footer string en+fa, keyboard nav bounded to rendered rows, the
empty-query DOM byte-identical; the search suites stay green.

### 3.10 U43 — "used 247 times"

`metaLine` reads `used ${used} ${used === 1 ? "time" : "times"}` (the
singular handled — the phone's own idiom, `strings.ts` mobile), and
the group meta line likewise (`en.ts:250-251`, `:309-310`); fa is
already correct and unchanged. The pins sweep
(`item-editor.test.tsx:117`/`:252`, `group-editor.test.tsx:127`).
Done criterion: no "×" remains in the en meta lines (grep-pinned);
the updated pins green.

### 3.11 U44 — a real Favorites empty state

A dedicated pinned-empty branch in the zero-rows fallback
(`entry-list.tsx:615-631`): title "You don't have any favorites yet."
+ a muted hint "Star an entry from its row and it collects here."
(new `nothing.favorites*` keys, en+fa). The generic
`nothing.found` keeps its correct homes (trash-with-query, the popup
drill-down, the add-picker); the queried no-results state
(`search.noResultsFor`) is untouched. Done criterion: the Favorites
view with zero starred entries shows the new state (pinned); recent/
shared/trash empties byte-identical; captures both themes.

### 3.12 U45 — green on; light red for the secret family

Two new token pairs in `design-tokens.css` (light + dark):
`--color-switch-on` (a conventional green) and
`--color-switch-secret` (a LIGHT red — soft, not the danger red), both
with a knob pair that passes 3:1 as non-text UI pairs; the contrast
gate's PAIRS list grows accordingly (the count moves up from 51 —
recorded in the session log, never weakened). `ui/toggle.tsx:49` gains
a `variant` prop: default checked = `--color-switch-on`; the secret
variant (checked = `--color-switch-secret`) wires the SECRET toggles
(item editor `:739-759`, group editor, document panel
`:229-235`, quick-add) — Shared/Pinned/Settings toggles take the
default green. Off-states stay the neutral `--control-track`. The
token VALUES are shared with the phone round (same hex in
`clavis-mobile/packages/tokens/src/tokens.ts` — one language across
both clients; the phone's spec cites this round as the source of
truth). Done criterion: captures both themes show the green family
and the light-red secret; the contrast gate green with the new
pairs; the settings/axe suites green; the interpretation is recorded
in §154.

### 3.13 U46 — a copy button per custom field

Each custom-field row in the editor
(`item-editor.tsx:683-731`, both variants) grows an icon-only ghost
copy button after the value input (before the X remove): the
row-copy pattern (accent → ✓ success-green 1400ms beat,
`entry-list-row.tsx:411-431`), copying THAT field's CURRENT DRAFT
value. The copy routes through a NEW Go verb — `CopyText(text)`
(exported binding + `internal/service` dispatch → `internal/clipboard`
with the SAME privacy formatting the entry copy applies — the
one-voice rule; never a raw webview clipboard write). An empty field
disables the button (muted, titled). New aria/title strings en+fa
(`copyFieldValueAria`, `copiedFieldValueAria`). The owner's use case
is the done criterion's story: ten postal codes as ten fields copy
INDIVIDUALLY from the editor. Done criterion: a Go unit for the verb
(the privacy-format parity with the entry copy); frontend pins — the
button per row, copies via the binding, the ✓ beat, empty-disabled;
the existing custom-field suites stay green; capture (a multi-field
editor, both themes).

### 3.14 U47 — Folder and Tags share one row

The two stacked rows (`item-editor.tsx:569-589`) merge: one flex row —
Folder cell (`flex: 0 1 38%`, label + `CategorySelect`) beside Tags
cell (`flex: 1 1 62%`, label + `TagInput`), `gap: var(--space-2)`; the
labels stay attached to their controls (stacked within each cell —
"same row" is the two CONTROLS sharing one line). The narrow-width
fallback: the detail column is user-resizable (U25) — each cell
carries a token-based `min-width` and the row WRAPS to stacked below
the floor. The discrete-save triggers (category select, tag
add/remove → the U23 confirm modal) are re-pinned. Done criterion:
one row at the default width, stacked at the floor, in captures
(both themes + fa-RTL); the trigger pins stay green; the editor
suites stay green.

### 3.15 U48 — a copy button beside the item's heading

The editor header row (`item-editor.tsx:1186-1264`) grows an
icon-only ghost copy button directly after `InlineTitle` (the S8
focus-ring clearance respected): copies the item's NAME via U46's
`CopyText` verb, the row-copy ✓ beat, title/aria "Copy name" (en+fa
new keys). The footer's value Copy and the row copy are untouched —
three distinct copy affordances, three distinct labels. Done
criterion: the button lands in both editor variants (inline + modal
header), copies the title (pin: the binding called with the name),
the ✓ beat, capture both themes.

## 4. Sessions — the round in six sessions

Global rules (every session): commit + push every verified
sub-milestone; every new/changed string lands en+fa (the string lint
gates parity); never regress a named suite; the capture discipline
(§146 zoom, both themes, fa where relevant) closes every visual ask;
the full gate set runs on the final stamped tree.

- **S1 — the chrome polish (U34, U35, U36):** the centered toast; the
  equal button heights; the no-wrap guard. Objective: the window's
  chrome reads professional. Gates: the frontend set + captures.
- **S2 — the rows and the strings (U37, U43, U44):** the alignment +
  the 11px tier; "used N times"; the Favorites empty state. Gates: the
  frontend set + the row/string suites + captures.
- **S3 — the editor cluster (U38, U40, U41, U47):** the mode switch
  on the label line; the plain note; the optional labels; the merged
  Folder+Tags row. Gates: the editor suites + captures at both width
  floors.
- **S4 — the affordances (U45, U46, U48):** the toggle families; the
  per-field copy verb + buttons; the heading copy. Gates: frontend +
  `go test ./internal/...` (the new verb's unit) + the contrast gate
  with its new pairs + captures.
- **S5 — the two behaviors (U39, U42):** the double-click rename; the
  popup's bounded results (reproduce → diagnose → fix → pin).
  Gates: the sidebar/search suites + the popup captures at 1×/2×.
- **S6 — the release (v1.34.0):** the five-place stamp (D52) applied
  FRESH on a clean tree, the FULL gate set on the stamped tree, CI
  green on the stamp push, the annotated tag, the Release workflow,
  both artifacts re-downloaded and byte-verified against GitHub's own
  digests, `releases/latest` → v1.34.0 with the full notes (the
  device checklist carries any owner-verify items), the ledgers
  closed (CHANGELOG, DECISIONS, HANDOFF, the notes draft's FLIGHT
  STATUS).

Sessions may merge when small (S1+S2 fit one window if the gates
allow); the ask set never grows mid-round.

## 5. Done-criteria (the round)

1. Every §3 done-criterion checked one by one, nothing missing.
2. The full gate set green on the stamped tree: `tsc+vite`, vitest
   (597 + the round's new pins — the count is recorded in the session
   log), `lint:tokens`, `check:contrast` (51 + U45's new non-text
   pairs), `lint:strings` (en+fa parity on every add AND change),
   gofmt, `go vet` host + GOOS=windows, `go test ./internal/...`
   (10/10 + the new verb), the PE32+ GUI cross-build.
3. Captures for every visual ask, both themes, fa where relevant, at
   the §146 zoom; the kkk.png scenario reproduced BEFORE the U42 fix
   and re-captured after.
4. v1.34.0 RELEASED: the five places in sync, the tag annotated and
   pushed, the Release workflow green, both artifacts byte-verified
   against GitHub's own digests, `releases/latest` → v1.34.0.
5. The ledgers closed: CHANGELOG, DECISIONS (§154 + the session
   entries), HANDOFF, the release-notes draft
   (`scripts/uxr4_release_notes_v1.34.0.md`).
6. Nothing about the vault changes: no migration, no schemaVersion
   bump, byte-identical re-saves.

## 6. Risks

- **The no-wrap guard (U36)** could overflow a narrow row — guarded
  by the label-ellipsis fallback + the capture at the width floors.
- **The inline meta (U37)** re-opens the U7/U33 squeeze history on
  tree rows — guarded by the depth-3 capture rule and the fallback to
  the demotion shape (recorded if taken).
- **The new `CopyText` verb (U46)** widens the exported surface —
  guarded by the Go unit pinning the privacy-format parity with the
  entry copy, and by never copying anything the editor does not hold.
- **The toggle tokens (U45)** move the contrast gate's count — the
  pairs are ADDED, never removed; the count's move is recorded.
- **The U42 fix** is diagnosis-first; if the reproduction cannot be
  produced in the harness, the cap + the honest budget land anyway
  (the uncapped list is defect #1 by construction) and the residual
  is recorded honestly.
- **The popup's empty-query DOM** is the M1 red line of the S4
  rework — the cap pins assert it stays byte-identical.
