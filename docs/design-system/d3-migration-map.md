# D3 — Desktop Component Rollout: the Migration Map (C3.1)

> Agents: read AGENTS.md in the repo root first, and follow it for this whole task.

**Session:** D3 of the Clavis Design System & UX Implementation Pack.
**Scope:** migrate component seats from the legacy literal names onto the D1 contract aliases **where the seat's role matches**, adopt the status-subtle trio at its natural seats, and hold the popup-parity / focus / disabled-state questions in scope per the pack's spec. Alias consumption only — zero value changes, zero renames, zero spacing work, zero mobile work.

## 1. The rule the rollout follows

The D1 contract (`docs/design-system/d1-token-contract.md`, the layer at the bottom of `:root`) aliases every role family over the legacy names. A seat migrates when — and only when — the seat's **role** is exactly the contract role (the alias is a role name, not a spelling preference):

- a primary CTA fill/hover → `--brand-primary` / `--brand-primary-hover` (never on a star glyph that merely borrows blue)
- a quiet brand-foreground glyph/text on a panel → `--brand-foreground`
- a selected row fill / the selected bar → `--surface-selected` / `--control-selection-bar`
- the hover wash → `--surface-hover`
- the panel surface at a column/frame boundary → `--surface-sidebar` / `--surface-list` / `--surface-detail` (the aliases exist so a future split diverges without touching consumers)
- status text/fills → `--status-*-fg/fill/on`; quiet status surfaces → `--status-*-subtle-bg`
- the toggle family → `--control-track-off/on`, `--control-thumb`
- the ON-chip mode family → `--state-active(-strong/-fg)`
- the focus ring → `--state-focus-visible` (alias of `--focus-ring`)

**Seats that stay on legacy names:** every seat frozen by the 63-file suite's pins (below), and every seat whose role is NOT the contract role. The suite stays green **untouched** — a pin that froze `var(--color-accent-text)` on the row-copy ternary is a deliberate contract (the U14/§143 pin), not drift.

## 2. The frozen-seat map (the suite's pins — never migrated)

**Inline-style pins (jsdom reads the literal string):**

| Seat (file) | Frozen string |
| --- | --- |
| `entry-list-row.tsx` row copy ternary | `color: copied ? "var(--color-success-text)" : "var(--color-accent-text)"` (pinned 4×: round2-s1, round2-s4, round3-s3) |
| `entry-list-row.tsx` pinned star | `var(--color-active-icon)` on `<svg fill>` + `style.color` (round2-s1:82/85, round3-s3:189/190) |
| `entry-list-row.tsx` idle star color | `var(--text-muted)` (round3-s3:195) |
| `sidebar.tsx` folder pin | `fill={isPinned ? "var(--color-accent-text)" : undefined}` (round2-s1:141) |
| `toggle.tsx` switch track | `var(--control-track)` off / never `var(--color-primary)` (round4-s4:220/227) |
| `group-editor.tsx` header copy CTA | `background: "var(--color-primary)"`, `borderColor: "var(--text-on-primary)"`, the copied ternary (round5:316-321, source+style) |
| `item-editor.tsx` + `group-editor.tsx` sticky footers | `background: "var(--glass-bg)"`; item's also `borderTop: "1px solid var(--glass-border)"` (round3-s1:208/209/279/304) |
| `tree-view.tsx` drag chip + grip | `var(--glass-bg)`, `var(--text)`, grip `var(--text-muted)` (visual-system-s8) |

**Source-regex pins on globals.css recipes:** `.glass-input`'s `var(--editor-border)` frame (round12:132-141, plus the `not.toMatch(--glass-border)` inside `.glass-input`); `.clavis-btn-glass`/`.clavis-btn-ghost`'s `var(--glass-border)` hairlines (round12:148-149); `.clavis-title-display:hover`'s `var(--glass-border)` affordance (item-editor-s6:251); `.clavis-btn-active` family and `.clavis-mode` / `.clavis-note-pill` active pairs (round5:490, round14:407); `.clavis-icon-tile[data-lg]`'s `var(--glass-border-strong)` (round14:274); `.clavis-btn-label` / sonner viewport / mode-group geometry (round4-s1, round13, round4-s3 — geometry only); `.t-value`/`.t-mono` font pins (round3-s2). The `t-*` helper classNames (`t-muted`, `t-success`, …) are pinned as strings in 8 assertions — the classNames stay; their **definitions** in globals.css are unpinned and may point at contract aliases.

**The 24 reads of globals.css / 18 of design-tokens.css / 16 of entry-list-row.tsx** carry only the pins listed above plus geometry/typography pins — verified assertion-by-assertion this session.

## 3. The migration map (what rolls, per checkpoint)

### C3.2 — buttons and stateful controls

| Seat | From | To | Note |
| --- | --- | --- | --- |
| `.clavis-btn-primary` resting/hover | `--color-primary` / `--color-primary-strong` | `--brand-primary` / `--brand-primary-hover` | the CTA role exactly |
| `.clavis-btn-success` | `--color-success-fill(-strong)`, `--text-on-success` | `--status-success-fill(-strong)`, `--status-success-on` | the Save-family CTA role |
| `.clavis-btn-danger` resting | `--danger-soft-bg` / `--color-danger-text` | `--status-danger-subtle-bg` / `--status-danger-fg` | the pastel danger role |
| `.clavis-btn-danger` hover | `--color-danger-fill` / `--text-on-primary` | `--status-danger-fill` / `--status-danger-on` | |
| `.clavis-btn-danger-solid` | `--color-danger-fill(-strong)`, `--text-on-primary` | `--status-danger-fill(-strong)`, `--status-danger-on` | |
| `.clavis-btn-glass` resting | `--glass-bg` / `--glass-border` / `--text` | `--surface-list` / `--border-default` / `--content-primary` | the panel-surface button; the round12 pin freezes only the `border-color: var(--glass-border)` line → **border stays, bg/text roll**… see §4 rule (the pin regex `[^}]*border-color: var\(--glass-border\)` survives a change of the background line only if the border line itself keeps the legacy name) |
| `.clavis-btn-glass:hover` (light) | `--gray-50` | `--surface-elevated` | **the raw-scale escape dies** — the D1 alias points at `--solid-surface-raised` = `var(--gray-50)` in light, i.e. the same value through the contract |
| `.clavis-btn-active` | `--color-active-soft(-strong)` / `--text-on-active(-strong)` | `--state-active(-strong)` / `--state-active-fg` (+`-strong`) | the ON-chip mode role |
| `toggle.tsx` track/knob/border | `--color-switch-on` / `--color-switch-knob` / `--glass-border` | `--control-track-on` / `--control-thumb` / `--border-default` | the OFF-track string `var(--control-track)` is pinned → the off-branch stays legacy, the on-branch rolls |
| `choice-pair.tsx` (settings segmented) | `--color-primary` / `--text-on-primary` / `--glass-bg` / `--glass-border` | `--brand-primary` / `--content-inverse` / `--surface-list` / `--border-default` | the active segment is a primary-fill state |
| `manage-items-modal.tsx` checkbox square | `--color-primary` / `--glass-bg` / `--text-on-primary` | `--brand-primary` / `--surface-list` / `--content-inverse` | the checkbox-checked fill is the brand fill |
| `settings-view.tsx` shortcuts tab row | (class-based, rides `.clavis-btn-glass/-active` recipes) | — | nothing to do: the recipes carry it |

### C3.3 — forms, inputs, overlays

| Seat | From | To | Note |
| --- | --- | --- | --- |
| `.glass-input` bg / text | `--glass-bg` / `--text` | `--surface-list` / `--content-primary` | the frame line is pinned to `var(--editor-border)` (round12) — untouched; the *border token itself* is already the contract's `--border-accent` target, and the pin regex requires the literal `var(--editor-border)` so the recipe keeps it |
| `.glass-input:focus-visible` | `--color-primary` / `--focus-ring` | `--brand-primary` / `--state-focus-visible` | the input focus treatment (the spec's "refine input borders and focus-visible") |
| `.clavis-rich-area:focus-visible` | same | same | |
| `.clavis-menu` / `.clavis-menu-item` | `--glass-bg` / `--glass-border` / `--text` / `--glass-bg-hover` / `--color-danger-text` | `--surface-list` / `--border-default` / `--content-primary` / `--surface-hover` / `--status-danger-fg` | the floating menu = panel surface + overlay shadow |
| `.clavis-menu-item[aria-selected]` | `--color-active-soft` / `--text-on-active` | `--state-active` / `--state-active-fg` | the picker's chosen option (mode role) |
| modal scrim `.clavis-scrim` | `--overlay-scrim` | `--surface-overlay` | |
| sonner toast card | `--glass-bg` / `--glass-border` / `--text` / `--text-muted` / `--color-danger-text` / `--color-success-text` / `--color-accent-text` / `--glass-bg-hover` | `--surface-list` / `--border-default` / `--content-primary` / `--content-secondary` / `--status-danger-fg` / `--status-success-fg` / `--brand-foreground` / `--surface-hover` | the toast = a floating panel; icons = status roles |
| `.clavis-keycap` light bg | `--gray-50` | `--surface-elevated` | the second raw-scale escape dies (dark override already rides `--solid-surface-raised` → rolls to `--surface-elevated` too, one alias both themes) |
| `.glass-row` hover / selected / droptarget | `--glass-bg-hover` / `--glass-bg-selected` / `--selected-bar` / `--color-primary` | `--surface-hover` / `--surface-selected` / `--control-selection-bar` / `--brand-primary` | the list-row state trio |
| `.clavis-copied` | `--color-success-text` | `--status-success-fg` | the "Copied" beat |
| `.t-accent` / `.t-danger` / `.t-success` / `.t-warning` helper definitions | legacy fg names | `--brand-foreground` / `--status-danger-fg` / `--status-success-fg` / `--status-warning-fg` | definitions roll; classNames pinned as strings stay |
| `.clavis-tool[aria-pressed]` / `.clavis-emoji-tab[aria-selected]` | `--glass-bg-selected` | `--state-selected` | the pressed-tool/selected-tab state |
| `.clavis-match-chip` | `--glass-bg` / `--glass-border` / `--text-muted` | `--surface-list` / `--border-default` / `--content-secondary` | |

### C3.4 — navigation, settings, empty states, notifications

| Seat | From | To | Note |
| --- | --- | --- | --- |
| `.clavis-col` (sidebar/list/detail/settings columns) | `--glass-bg` | `--surface-sidebar` / `--surface-list` / `--surface-detail` (one each, by seat) | the aliases the contract planted for exactly this |
| `.clavis-window-frame` / `.glass-panel` / `.clavis-members-box` / `.clavis-member-row` / emoji panel / col-grip / icon-tile | `--glass-bg` (+`--well-bg`/`--well-border` for the box) | `--surface-list` (panels) / `--surface-inset` + `--border-default` (the well) / `--border-default` | panel-family recipes |
| `sidebar.tsx` NavRow active icon + `vault-switcher.tsx` / `vault-manage-modal.tsx` active icons | `var(--color-accent-text)` | `var(--brand-foreground)` | **the selected-navigation marker** (icon + weight, never color alone — the pack's agenda item) |
| `sidebar.tsx` / `entry-list.tsx` / `settings-view.tsx` / `manager.tsx` column dividers | `var(--glass-border)` | `var(--border-default)` | |
| `manager.tsx` / `settings-view.tsx` header bars | `var(--glass-bg)` | `var(--surface-list)` | |
| `manager-entry.tsx` RecoveredBanner + ShortcutConflictBanner, `manager.tsx` read-only bar, `settings-view.tsx` plaintext warning, `reset-data.tsx` cannot-undo | panel + `var(--color-warning-text)` icon | + `var(--status-warning-subtle-bg)` surface | **the warning-subtle adoption**: the four standing warning notices gain the gated quiet amber surface (text/muted pairs already in the 81) |
| `update-card.tsx` up-to-date line + progress bar; `update-progress-modal.tsx` bar | `var(--color-success-text, …)` / `var(--color-success-fill)` | `var(--status-success-fg)` / `var(--status-success-fill)` | the update flow's success role |
| `load-error.tsx` / `menu.tsx` danger / `sortable-member-row.tsx` remove glyph | `var(--color-danger-text)` | `var(--status-danger-fg)` | |
| `tree-view.tsx` GapStrip hot line | `var(--color-accent-text)` | `var(--brand-foreground)` | the drag insertion affordance |
| empty-state art | (transparent by design — §179 contract) | — | **no change**: "background-safe" verified, the recipe carries no surface token |

### The status-subtle trio's adoption (the spec's ask)

- **warning**: the four standing warning notices (Recovered, ShortcutConflict, read-only, plaintext-export, cannot-undo) — quiet tinted surfaces under the existing `t-warning` text; icon + label carry the meaning (never color alone).
- **success**: the up-to-date line's inline state row in `update-card.tsx` — a quiet emerald wash behind the ✓ line (the flow's terminal success state; the update-available line keeps the CTA-green text tier).
- **info**: the group editor's env-parse preview row (`group-editor.tsx`'s `aria-live` preview) — the quiet info surface under the parsed-creds count, the natural "informational, not actionable" seat. The migration-notice seat (`manager.tsx`) rides the same treatment only if it exists at runtime — verified: the migration notice renders through the same read-only-style bar family; it stays on the warning treatment (it *warns* about a pending migration).

Each adoption is a **background swap on an existing gated surface family** — every text/muted pair on all three subtles is already in the 81-pair gate (both themes), so the adoption adds zero unmeasured pairs.

## 4. The two raw-scale escapes (the only value-adjacent change, and it is zero-delta)

`globals.css` carried exactly two `--gray-50` literal-scale consumers (the D0 census's known seam): `.clavis-btn-glass:hover` (light) and `.clavis-keycap` (light). D1's `--surface-elevated: var(--solid-surface-raised)` + `:root --solid-surface-raised: var(--gray-50)` means `var(--surface-elevated)` **resolves to the identical value** in light and already carries the dark override (`#252F3D`) that the two seats' `html.solid` companions hard-code today. Both seats roll to `--surface-elevated`; the two `html.solid` companion rules become redundant and are removed **only where the alias covers them** (keycap: the dark override rule exists solely to re-point the same property; btn-glass:hover: same). Pixel-identical by construction — verified in the capture diff.

## 5. Popup parity, focus, disabled (the pack's in-scope questions)

- **Popup parity:** the popup's rows/selected/copied states ride the same `globals.css` recipes as the manager (`.glass-row`, `.clavis-copied`) — the recipe migration carries the popup automatically. The popup-only seats (`popup.tsx` header/footer hairlines, the search icon, `rows.tsx` chevron) roll to `--border-default` / `--brand-foreground` with the rest. The keycap footer hints ride §4. No popup-specific divergence introduced (parity is the outcome, not a change).
- **Focus-visible:** every focus seat (`.clavis-focusable`, buttons, menu items, titlebar, title edit, col-grip) rolls `--focus-ring` → `--state-focus-visible`; the input-family focus borders roll `--color-primary` → `--brand-primary`. Same ring, same blue — the contract's name for the role. The disabled states (`opacity: 0.5` on buttons/menu items/toggles) are **presentation, not tokens** — untouched; the D0 audit's disabled-value pass stays D4's lane (deferred, per the pack's session split).
- **RTL:** every migrated seat is a value swap on existing properties; the logical-property construction (§120) is untouched. Vazirmatn/`fa` typography untouched.

## 6. What does NOT change

- `design-tokens.css` — zero edits (the contract layer is the source; D3 consumes it).
- `check-contrast.mjs` — zero edits (81/81; no new pairs needed — the subtles were gated at birth).
- Every pinned seat (§2), every spacing token (D2's floors), every value, both themes' palettes, the light theme's bytes.
- The 63-file test suite — untouched, 796/796 must stay green. New pins land in a NEW file (`d3-rollout.test.tsx`).
