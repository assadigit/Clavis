# Spec — UX Round 3: the editors, the layout, the search, and the taskbar

> Agents: read AGENTS.md in the repo root first, and follow it for this whole task.

Program: a time-boxed multi-session round, the same working model as
UX Round 2 (S1–S5, closed in v1.32.0). Owner message of 2026-12-19
listed twelve asks (eleven UX/bug + the Obsidian-search reference);
this spec is the plan for all of them. **The audit is
`docs/audits/2026-12-19-ux-round-3.md` (ids U22–U33) — read it before
building.** Companion decision record: §148.

Owner-set working rules for this round (from the 2026-12-19 message):

- **Checkpoints**: multiple sessions, regular commits and pushes, a
  prompt at the end of each session, releases along the way.
- **Honesty red line** (carried from every round): if anything blocks a
  milestone, ship nothing for it and report honestly.

---

## 1. Goal

Ship the v1.33.0 desktop release that makes the editor honest about
saving, the layout fluid, the active states professional, the search
read like Obsidian's, and the taskbar trustworthy: the Key field gone,
a save-confirm modal that meets discrete changes where they happen, a
bigger always-visible Save, pasted text arriving clean, document groups
editable in place, values in a modern font, notes collapsed in the
full editor, resizable columns with a visible affordance, a pastel
active-state blue with the main blue kept for CTAs, the Obsidian
two-line search rows with the matched content line highlighted for
every hit, and the taskbar ghost icons diagnosed and hardened — all
without breaking the vault format, the popup suites, or a single
existing gate.

## 2. Scope — the twelve requests, mapped

| Id | Ask (owner words, condensed) | Spec section |
| --- | --- | --- |
| U22 | Remove the "Advanced" button and the Key field completely | §3.1 |
| U23 | Auto save-confirm modal when a sidebar change can't auto-save (+ triggers) | §3.2 |
| U24 | Favorited star fill in lighter pastel blue | §3.3 |
| U25 | Fluid, user-resizable sidebar/list widths with a hover affordance | §3.4 |
| U26 | Active states in pastel blue; main blue stays for high-impact CTAs | §3.5 |
| U27 | Values in a modern system font (not the "DOS" mono) | §3.6 |
| U28 | Paste de-styled in both mini and full editors | §3.7 |
| U29 | Document groups get a mini editor like other types (+ options) | §3.8 |
| U30 | The green Save button much bigger and more prominent | §3.9 |
| U31 | Optional note collapsed behind a toggle even in the full editor | §3.10 |
| U32 | Taskbar ghost icons: fading, multiplying, dead — diagnose and heal | §3.11 |
| U33 | Search like Obsidian: fix the squeeze; show + highlight the matched content line per item | §3.12 |

Out of scope (standing): the mobile app (no mobile changes; new keys
stay outside the mobile's vendored seam); changing the search ranking
algorithm (presentation and snippet eligibility change, ranking does
not); vault encryption; the NSIS installer UI.

## 3. The plan — what each change is

### 3.1 U22 — remove the Advanced disclosure and the Key field

The item editor loses the ghost "Advanced" button and the Key input it
reveals (item-editor.tsx lines ~164, ~239, ~453–480). The field is a
display/export convenience only: group copies and exports auto-derive
a key from the item's name when empty (verified — store.go:2068,
store.go:2223), so nothing user-facing regresses. The vault keeps the
`key` field forever (imports, exports, dedupe all unchanged) — only
the editing UI goes. Sweep: `editorFields.advanced` + `editorFields.key`
from BOTH dictionaries (string-lint parity on removals), the tests
that pin the disclosure (`item-editor.test.tsx` ~242,
`item-editor-s6.test.tsx` ~200–221 — the blur-commit helper needs a
different neutral click target), and any doc references. Done
criterion: no "Advanced"/"Key" editing affordance in either editor
variant; the string lint green; existing vault keys still ride group
copies byte-identically (pinned by a store test that already exists or
one added).

### 3.2 U23 — the save-confirm modal and its triggers

A compact confirm-save modal ("Save changes to <name>?" —
Save primary / Cancel ghost) that fires when a DISCRETE, non-typing
control changes the draft in the INLINE editor: the emoji pick, the
icon pick, the Secret/Shared/Pinned toggles, the category select, the
visibility radios, a tag add/remove. Save in the modal = the same
`save()` path (the shared-item modal chain still applies after it).
Cancel = revert that change to the draft's prior state (not discard
everything). The modal never fires on text-field typing — Enter and
the (now bigger, §3.9) Save button own that path.

Companion heal (the audit's find): a dirty INLINE draft + selection
change currently discards silently (manager.tsx:284 remounts with no
guard). The same confirm modal guards the switch: Save / Discard /
Stay. This extends the §53 dirty-guard family to the inline
presentation.

The GROUP editor gets the same treatment for its discrete controls
(icon pick, folder select, pin toggle). Triggers are data-driven where
possible (a small map: control → fires) and pinned by tests: every
trigger fires, text typing never does, the modal's Save path lands in
the store, Cancel reverts exactly the discrete change.

### 3.3 U24 — the favorited star in pastel blue

The star's fill swaps from `--color-accent-text` to the round's new
pastel active token (§3.5's family) at entry-list-row.tsx:355 — both
themes, and the fill mechanism itself stays (the §143 lucide fill
trap). Contrast: the filled star on white and on dark surfaces lands
in `check:contrast` as non-text UI pairs (3:1).

### 3.4 U25 — fluid, resizable columns

The sidebar/list boundary becomes a drag-resizable divider:

- **The handle**: a ~6px hit strip on the divider (logical side, §120),
  cursor col-resize; hover/focus shows the affordance — a centered
  `GripVertical` glyph in a quiet chip + the §129 tooltip pattern
  ("Drag to resize · double-click to reset").
- **The drag**: pointer events (works for mouse + touch + pen, RTL
  included — the delta inverts per direction automatically when
  computed against the logical layout), live re-layout while dragging,
  keyboard support: focus + ←/→ (±8px, Home = min, End = max) per the
  a11y gate (arrow-key traversal tested).
- **The clamps**: sidebar 140–280px, list 240–560px, defaults exactly
  today's 168/312 (the F-009 budget stays the floor); at the 800px
  window min the three-column contract must still hold (a pinning test
  asserts no horizontal scroll at 800px).
- **The persistence**: per-device, additive settings fields
  (`sidebarWidth`, `listWidth`, normalize defaults, old vaults clean —
  the ManagerBounds precedent, main.go:174).
- **The truncation relief**: with the list at its max the two-word
  name criterion (round 2's U7 done-criterion) gets re-measured at
  the new max and re-VLM'd; the §145 squeeze itself is fixed by
  U33's row restructure (the two changes compound).
- Double-click resets both widths to defaults.

### 3.5 U26 — the active-state pastel blue

New tokens, one hue family with the brand: `--color-active-soft`
(surface fill), `--color-active-soft-strong` (hover), plus the
on-active text pair — per theme, pastel (tinted, desaturated, lighter
than brand-600). Consumers switch from `clavis-btn-primary`/accent to
the new family: settings tabs, shortcut preset chips, shortcutOpens
pair, language selector + category select active states, DocModeToggle
pressed, the favorite star fill (§3.3), any "aria-selected/pressed =
primary" pattern the sweep finds (the audit's list is the start; grep
`aria-selected`, `aria-pressed` with primary/glass classes to finish
it). Main blue STAYS on: primary CTAs (New, Copy document, Add item),
accent text/links, the selected-row bar, focus rings. Every new pair
lands in `check:contrast` (AA for the on-active text, 3:1 for the
component boundaries). Token lint: token-referenced, no hex at use
sites.

### 3.6 U27 — a modern font for values

New `--font-value` token: the modern UI chain with Vazirmatn appended
per U16's rule (`"Inter Variable", "Inter", "Segoe UI Variable",
"Segoe UI", system-ui, … Vazirmatn`), switching every VALUE-rendering
site off `--font-mono`: the value field's plain mode and masked display
(value-field.tsx:107,130), custom field value inputs, member row
previews (member-row.tsx:44). Farsi values render Vazirmatn exactly
as today (the chain carries it). `--font-mono` remains defined for the
fa-locale mono fallback rule but no user-facing value site references
it after the sweep. VLM both themes + a fa capture (values with Farsi
content must look right in an English UI — the U16 case).

### 3.7 U28 — paste arrives clean

One `onPaste` handler on the shared `RichTextEditor`
(rich-text-editor.tsx): `preventDefault()`, read `text/plain` from the
clipboard, insert via `execCommand("insertText")`. The paste inherits
the editor's formatting context (a paste inside bold stays bold — the
Obsidian/VSCode behavior), and all source styling (colors,
backgrounds, fonts, dark-mode spans) dies at the boundary. One
component heals every surface: inline + modal value, note (both
variants), the document editor. Plain textareas strip natively
(no change). Multi-line plain text pastes as real newlines. Tests:
jsdom paste events with `text/html` + `text/plain` payloads pinning
that only plain text lands and the change still emits through
`onChange`. VLM: paste a styled HTML block in the harness, capture the
editor clean in both themes.

### 3.8 U29 — the document group's direct mini editor

The `DocumentPanel` opens with the editor VISIBLE by default: the
fetch-on-open (`startEditing`'s behavior — request-id guarded) becomes
the panel's own mount effect, the toolbar + editor render immediately,
save/cancel sit right under it, and the "Edit document" ghost reveal
button is retired. The document's options stay above (Copy, stats,
secret toggle) and the full-screen launch stays. An EMPTY document
group opens with the editor ready to receive the paste (cursor waiting,
placeholder visible). The mode toggle (plain/rich, §57) and the
byte-exact save contract are untouched. The group form's own fields
(name, folder, tags, pin, icon) are already present — the ask's "other
options and settings" is satisfied by keeping them; nothing moves.
Tests: the editor renders on mount with the document loaded; save
still round-trips byte-exact; the reveal-button's old tests rework.

### 3.9 U30 — the bigger, always-visible Save

A `size="lg"` treatment for the editors' Save: ~44px min-height,
`--text-md`, semibold, roomier padding, full-width on narrow columns
(the footer's left cluster grows with it). AND the footer row pins
(sticky, bottom of the detail column with the panel surface + hairline
border) so Save is on screen for the WHOLE form, not only at the end —
the scroll hunt dies even before U23's modal meets the discrete
changes. Both editors (item + group), both variants; the "Saved"
quiet state keeps its line but rides the same pinned row. VLM both
themes; the a11y gate re-runs (the bigger target only helps).

### 3.10 U31 — the optional Note collapses in the full editor

In the MODAL variant the note field rides behind a disclosure row —
the S6 visibility-disclosure's own pattern: a ghost button row
"Note · Optional" + chevron, `aria-expanded`, collapsed BY DEFAULT;
expanding reveals the full 10-row editor (unchanged inside). When the
note HAS content the collapsed row shows a one-line muted preview
(truncated, `dir="auto"`) so existing notes don't disappear. The
INLINE variant keeps today's compact 4-row editor (it is already
small; the ask is about the full-screen length). Creating with a note
in mind is one click — same affordance count as today, less vertical
noise by default. Tests: collapsed default, expand persists the draft,
the preview reads the current note, fa/RTL mirrored.

### 3.11 U32 — the taskbar ghosts: diagnose, then heal

The sandbox is Linux — Windows shell behavior cannot be reproduced
here; this session ships diagnostics + hardening + the owner's live
check, honestly labeled (the §143/§146 standing protocol).

1. **The instrument first**: a structured tray-lifecycle log
   (`tray: add`, `tray: remove`, `tray: rebuild`, each with a time +
   handle; `taskbar: broadcast` on every TaskbarCreated; the takeover
   hand-over's spawn/quit events) — one `Clavis.log` the owner runs
   once and sends back.
2. **The hardening** (the audit's three mechanisms, each addressed):
   - **Coalesce the rebuild bursts**: one rebuild per ~5s window — a
     logon burst of N broadcasts rebuilds once, never N times; a Go
     unit pin on the coalescer.
   - **Rebuild only when needed**: where the platform API allows a
     cheap icon-health probe, rebuild only on a missing icon; the
     blind rebuild stays the `--hidden` boot fallback exactly as today
     (§131's layer 2).
   - **The takeover window**: the dying instance destroys its tray
     BEFORE spawning the survivor (the spawn-quit ordering pinned);
     the survivor's first icon add is the only live one.
3. **The re-check on a real box**: the owner's checklist item — boot +
   first-run + hover + a takeover — the log beside it; if ghosts
   persist, the log speaks and the next lever is data, not guesswork.

### 3.12 U33 — the search: Obsidian's pattern

**The envelope decision (recorded, §148): the owner's explicit "I want
exactly this" overrides the §142 S3 choice.** The content-snippet
answer widens DELIBERATELY: a bounded match window crosses the §134
envelope for the SEARCH ANSWER ONLY — secret values and group document
bodies included. The safety shape that survives: the window stays
hard-bounded (radius ~32 runes around the first match + the word +
at most two ellipses — snippet.go's construction, unchanged), the
state snapshot stays redacted (only the per-query answer widens), the
`searchRedact` toggle still kills the whole content pass, and the
frontend still renders only what Go derived (search-match.ts's
architecture untouched — its inputs widen on the Go side).

- **Go (snippet.go + search.go)**: `itemSnippetEligible` relaxes to
  "every item, secret included"; group documents grow their own
  snippet derivation from the document body (the plain text the
  matcher already sees — the same input rule); a secret's window rides
  the same bound as everything else. Go tests pin: the bound, the
  first-match-only rule, redact-kills-all, group-document snippets,
  and the unchanged ranking (ids + order byte-identical to today for
  the same query).
- **Frontend rows (both windows)**: the result row becomes two lines —
  line 1: tile + NAME with highlight ranges (no chip fighting the
  name: the match label moves to the END of line 1, quiet, shrinks
  first); line 2: the content/note/document snippet with `clavis-hl`
  on the keyword (the Obsidian row shape), or the existing note
  snippet, or nothing when there is nothing (a pure name match stays
  one line — no empty second line). The doc-group's "document · N
  chars" trailing count moves to the second line's end (the §144
  lever cashed — the squeeze dies). Names stop truncating at default
  widths; with U25's max list width the two-word criterion holds with
  room.
- **The popup (mini)**: the same two-line shape, sized to its compact
  panel (the popup suite re-pinned).
- **fa/RTL**: rune-index ranges already ride; captures in both themes
  and directions; the fa capture includes Farsi content matching
  Farsi queries.

## 4. Sessions — the round in five sessions

Every session: read AGENTS.md → this spec's named sections → the
audit's matching blocks; commit + push every verified sub-milestone;
new keys en+fa (and removed keys swept en+fa); never regress the §134
envelope (except §3.12's DELIBERATE, tested widening), the popup
suites, or RTL/fa; the full gate set on the final tree; VLM captures
for every visual change (both themes, fa where relevant, the §146 zoom
rule for small glyphs). The release (S5) follows the five-place stamp
+ tag → workflow → byte-verify → releases/latest pattern (§125/§141).

### S1 — The editor form & its save flow (U22, U30, U31, U23)

Objective: the item/group editor loses its cruft, gains a Save you
cannot miss, and meets discrete changes with a confirm modal.
M1: U22 (remove Advanced/Key, sweep tests + both dictionaries) + U31
(the modal's Note disclosure) — the form's structure. M2: U30 (the
big pinned Save row, both editors both variants). M3: U23 (the
save-confirm modal + triggers + the inline dirty-leave guard). Gates +
VLM (both themes; the modal open + the pinned footer + the collapsed
note). Tests: the trigger map pinned, the §53 discard chain intact,
the string lint green on the swept keys.

### S2 — The editing surfaces (U28, U27, U29)

Objective: what you paste arrives clean, what you read is modern, and
document groups edit in place. M1: U28 (the shared onPaste — all four
surfaces healed by one component change + jsdom paste pins). M2: U27
(the `--font-value` token + the value-site sweep + fa rendering). M3:
U29 (the DocumentPanel's direct editor — fetch-on-open, the reveal
button retired, the empty group ready to paste). Gates + VLM (a styled
paste landing clean, values in the new font both themes + a fa value,
the document editor open on selection).

### S3 — Fluid layout & the active palette (U25, U26, U24)

Objective: the columns answer to the user, the active states read
professional. M1: U26 (the pastel active token family + the sweep +
every new pair in contrast). M2: U24 (the star fill). M3: U25 (the
drag handle + clamps + keyboard + persistence + the 800px contract
pin). Gates + VLM (drag mid-flight + hover affordance both themes +
RTL mirror + the tabs/presets in the new blue + the fa capture).

### S4 — Search: the Obsidian pattern (U33, the §144/§145 levers)

Objective: the search answer the owner asked for — every hit shows
WHERE the keyword lives, highlighted, in a row that breathes. M1: the
Go widening (secret + group-document snippets, the envelope tests
pinned, ranking unchanged). M2: the two-line row (manager + popup,
the §144 squeeze fixed, the label/count re-homed). M3: the fa/RTL
captures + the squeeze re-VLM at default AND max list width (U25's
compound). Gates + VLM (both themes, both directions, the Obsidian
reference screenshot side-by-side in the report).

### S5 — The taskbar heal + the v1.33.0 release (U32 + release)

Objective: the ghosts diagnosed and hardened, the round flown out.
M1: U32 (the lifecycle log + the coalescer + the probe-when-possible +
the takeover ordering, unit-pinned; the owner's checklist item
written). M2: the release — the five-place stamp to 1.33.0, the full
gate set on the stamped tree, the tag → Release workflow → byte-verify
both artifacts against GitHub's digests → releases/latest with the
descriptive title + full notes (§125/§141), the device checklist
carrying BOTH owner-verify items (the taskbar log + the standing
CMD-window confirmation from v1.32.0). M3: the ledgers (CHANGELOG,
DECISIONS, HANDOFF, known-issues) + the next-round prompt if the owner
has further asks.

## 5. Done-criteria (the round)

- Every §3 section's own done-criteria checked one by one, nothing
  missing; the U22 sweep leaves no key behind; the U23 trigger map is
  complete; the U32 log exists and the owner's checklist carries it.
- The full gate set green on the stamped v1.33.0 tree: tsc+vite,
  vitest (516 + the round's new pins), lint:tokens, check:contrast
  (45 + the round's new pairs), string lint (parity on adds AND
  removals), go test ./internal/... + CI's Windows leg.
- VLM captures for every visual change, both themes, fa/RTL where
  relevant (the §146 zoom rule for small glyphs).
- v1.33.0 released: five places in sync, both artifacts byte-verified
  against GitHub's digests, releases/latest reads the descriptive
  title + full notes.
- The mobile does not fly; the vault format changes are additive with
  clean old-vault loads (a load test pins it).

## 6. Risks

- **The envelope widening (U33)** is the round's sharpest edge: one
  deliberate, tested extension (bounded window, redact toggle,
  snapshot still redacted) — any creep beyond the window is a bug, and
  the Go tests say so.
- **The sticky footer (U30) + the modal (U23) + the disclosure (U31)**
  all touch the editors' layout at once in S1 — the a11y gate (axe)
  and both themes' VLM must verify the pinned row never covers the
  editor's last line and the modal chain (shared-item save) still
  stacks correctly.
- **U25's drag handle** is the round's only pointer-capture surface —
  RTL inversion and the keyboard path must both be pinned, and the
  800px contract test is the guardrail.
- **U32 cannot be reproduced here**: the sandbox ships unit-pinned
  hardening + the log; the owner's machine is the final word, and the
  checklist says so plainly (the standing Windows-verification
  protocol).
- **U27's font sweep** must not touch the fa-locale chains' rules
  (U16/§142) — the fa capture is the proof.
