# D0 — Desktop Current-State Audit

> Agents: read AGENTS.md in the repo root first, and follow it for this whole task.

**Session:** D0 of the Clavis Design System & UX Implementation Pack (`Clavis-Design-System-Implementation-Pack/`, extracted at repo root).
**Repository:** `assadigit/Clavis` @ `main`, base commit `92b9d99` (v1.50.1), working tree clean apart from this program's files.
**Scope:** investigation and planning only. No redesign implemented in D0 (per the session spec and the master plan).

## 1. Current architecture

**Stack (verified live):** Go 1.27 + Wails `v3.0.0-beta.33` (pinned in `go.mod`) hosting a React 19 + TypeScript 5 (strict) + Vite 6 + Tailwind 4 frontend. Two windows: the three-column manager (default ~1000×680 DIP, min 800px, `MinWidth` in `main.go`) and the 440px quick-search popup. Windows-only product; the pure Go core (`internal/store`, `exchange`, `search`, `service`, `updater`, `popupmath`) is fully unit-tested cross-platform; `internal/clipboard` (Win32) and the window/tray shell run on Windows only.

**Design-token architecture:** `frontend/src/design-tokens.css` (401 lines) is the single token source — the Bitwarden design-system edition ("Values mirror bitwarden/clients `libs/components/src/tw-theme.css`"). Themes: light is `:root`; dark is `html.solid` (the Settings → Appearance → Dark mode toggle sets the `solid` class). The repo-root `design-tokens.css` (227 bytes) is a stub pointing at the real file — not a second source.

**Gates (all green on the D0 baseline, see §7):**

- `lint:tokens` (`scripts/check-tokens.mjs`) — no hex colors or `px`/`ms` literals outside the token file, with a 9-entry documented allowlist (hairline borders, scrollbar, window geometry caps). Verified live: 0 violations, 62 consumer files use `var(--)`.
- `check:contrast` (`scripts/check-contrast.mjs`) — parses `:root` and `html.solid`, resolves every pair to hex literals, enforces WCAG AA (4.5:1 text, 3:1 non-text with `large: true`). Non-hex finals (e.g. `rgba()` hover tints) fail loudly by design — a documented coverage philosophy, not a bug.
- axe-core a11y (`a11y.test.tsx`, 11 rendered screens) with only `color-contrast` disabled (owned by the contrast script). The round-1 disabled-rule debt (`region`, `nested-interactive`, `aria-required-children`, `aria-allowed-role`) has since been fixed in the product code — the helper (`src/test/a11y.ts`) disables only `color-contrast` today.
- `lint:strings` — no English sentence literals outside the dictionary (112 files, 6 pinned allowlist entries).
- Vitest (773 tests) and the production build (`tsc --noEmit` + vite).

**Component layout:** `frontend/src/components/clavis/` holds the manager tree (`manager.tsx`, `entry-list.tsx`, `entry-list/` — `tree-view.tsx`, `tree-row.tsx`, `entry-list-row.tsx`), the `ui/` kit (buttons, inputs, modal, menu, toggle… re-exported through `ui-bits.tsx`), editors, settings, popup. Spacing/metrics live almost entirely in the token file plus `globals.css` (1,361 lines of `.clavis-*` recipes); the token lint keeps them honest.

**Dev harness (screenshot surface):** `vite.harness.config.ts` builds `dev-harness.html` — the real Manager and real Popup mounted in a plain browser against an in-memory FAKE-* synthetic store (`src/dev-harness-entry.tsx`, 1,327 lines) with the Wails runtime mocked. This is the established verification surface on non-Windows hosts (BUILD_LOG documents it since v1.12.0). All D0 screenshots and DOM measurements below come from it. Synthetic data only; no real secrets anywhere in this audit.

## 2. Current token map (live values, both themes)

### 2.1 Scales and core roles — light (`:root`)

| Token | Value | Notes |
| --- | --- | --- |
| `--brand-50/100/300/600/700/800` | `#EEF6FF` / `#DBE5F6` / `#79A1E9` / **`#175DDC`** / `#1A41AC` / `#0D43AF` | BW brand scale; brand-600 is the signature blue |
| `--gray-50…900` | `#F7F9FA` → `#0F172B` | cool-slate neutrals, blue undertone |
| `--green-600` / `--green-700` | **`#00873C` / `#00732F`** | the 2026-12-22 green rebrand (DECISIONS §161); see §4 |
| `--red-600/700`, `--amber-600/700` | `#CB263A`/`#951B2A`, `#FFBF00`/`#8E4000` | danger/warning |
| `--color-primary` / `-strong` | `#175DDC` / `#1A41AC` | fills, selection bar, main buttons / hover-pressed |
| `--color-secondary`, `--backdrop-base` | `#F3F6F9` | app canvas (BW background-alt) |
| `--surface-card` (via `--glass-bg`) | `#FCFCFD` | the one near-white card; **zero pure-white surfaces by design** (U6) |
| `--surface-editor-faded` | `#F8F9FB` | editor card's faded fill |
| `--glass-bg-selected` | `#DBE5F6` (brand-100) | selected row fill |
| `--glass-bg-hover` | `rgba(26,65,172,0.08)` | hover tint (not contrast-measurable by design) |
| `--glass-border` / `-strong` | `#D5DDE8` / `#B4C2D4` | 1px control borders / strong avatar line |
| `--text` / `--text-muted` / `--text-on-primary` | `#1B2029` / `#57647F` / `#FFFFFF` | 15.9:1 / 5.8:1 / 5.8:1 on card/primary |
| `--editor-border` | `#CFDFF7` | the faint-blue whole-input-family frame (Round 12) |
| `--color-active-soft` / `-strong` / `--text-on-active(-strong)` / `--color-active-icon` | `#D8E6FB` / `#C6D9F8` / `#1A41AC` / `#0D43AF` / `#5B8AE4` | ON-state pastel-blue chip family (tabs, presets, toggles) |
| `--match-hl-bg` | `#F5EFAE` | search-match highlight wash |
| `--danger-soft-bg` | `#F9E2E4` | pastel delete resting fill |
| `--hl-yellow/green/blue/pink/orange/purple` + `--hl-ink` | 6 pastels + `#1B2029` | document-content highlight palette (theme-constant) |
| `--control-track` / `--color-switch-on` / `--color-switch-knob` | `#D5DDE8` / `#00873C` / `#FFFFFF` | toggle off/on/knob |
| `--divider` | `#E6ECF2` | hairline between list rows |
| `--focus-ring` | `0 0 0 3px rgba(23,93,220,0.25)` | blue focus ring |
| `--selected-bar` | `#175DDC` | 3px start-side bar on selected rows (logical, §120) |

Typography/motion/shape (theme-neutral): `--font-ui` (Inter→Vazirmatn→Segoe chain; `fa` locale swaps Vazirmatn-first), `--font-mono` (JetBrains Mono + Vazirmatn), `--font-value` (UI chain), `--text-2xs…xl` = 11/12/13/14/16/20px, `--space-1…6` = 4/8/12/16/24/32, `--radius-panel/row/icon/chip` = 12/8/6/999px, `--motion-popup-in` 100ms, `--motion-toast` 150ms, `--drop-line(-hot)` 2/4px, `--drop-settle-ms` 150ms, `--col-list-min` 240px, `--col-detail-min` 280px, `--col-resize-hit` 6px.

Heights: `--btn-min-h` 36px, `--btn-lg-min-h` 44px, `--btn-save-w` 140px, `--tree-row-min-h` 36px.

### 2.2 Dark theme (`html.solid`) — the BW dark import

| Token | Value | Measured ratio (gate) |
| --- | --- | --- |
| `--color-primary` / `-strong` | `#65ABFF` / `#AAC3EF` | 7.34:1 vs dark on-text |
| `--color-secondary`, `--backdrop-base` | `#121A27` | canvas (16.10:1 with `--text`) |
| `--surface-card` / `--glass-bg` (panels) | `#202733` | 13.84:1 |
| `--glass-bg-selected` | `#2A3A52` | selected row + `--selected-bar` `#65ABFF` |
| `--glass-border` / `-strong` | `#3D4756` / `#4E5A6A` | |
| `--text` / `--text-muted` / `--text-on-primary` | `#F3F6F9` / `#A0B2CF` / `#121A27` | 13.84 / 6.98 / 7.34 |
| `--color-success-text` / `-fill` / `-fill-strong` | **`#6BF178`** / `#6BF178` / `#89F493` | 10.35 / 12.04 / 12.82 |
| `--color-switch-on` / knob | `#6BF178` / `#121A27` | 12.04:1 knob (non-text 3:1) |
| `--color-danger-*` | `#E05468`/`#E56E7F`/`#FF4E63`; soft `#382129` | 4.69/5.71/4.66 |
| `--color-warning-text` | `#FFBF00` | 9.08 |
| `--color-active-soft`/`-strong`/text pairs | `#2E4266`/`#3A5180` + `#C9DDFB`/`#D3E2FC` | 7.29/6.02 |
| `--color-active-icon` | `#79A1E9` | 5.78 (non-text) |
| `--match-hl-bg` | `#3A3410` | 11.53 / 5.82 |
| `--editor-border` | `#354262` | |
| `--well-bg` | `#1A222E` | recessed member well |
| `--solid-surface(-raised/-border)` | `#202733` / `#26303E` / `#3D4756` | raised used by keycap/2 globals.css seats |
| `--divider` | `#2C3542` | |

### 2.3 Consumer census (C0.3)

62 component/lib files consume `var(--)`. Hot seams: `--space-3` (36 files), `--glass-bg` (12), `--text` (9), `--color-primary` (7), `--color-success-text` (5), `--color-success-fill` (3), `--tree-row-min-h` (2 — `entry-list-row.tsx`, `tree-row.tsx`, the single shared height seam), `--selected-bar`/`--focus-ring`/`--glass-bg-selected` (1 each, in `globals.css` recipes that everything inherits). `--solid-surface` family has only 2 `globals.css` consumers; `--surface-card` resolves through `--glass-bg`. **Implication for D1:** the token surface area is small and centralized — a theme rework lands in the token file plus `globals.css` recipes, with the lint guaranteeing no component hex escapes.

## 3. Blue token findings

- Light brand blue is already exactly `#175DDC` (`--brand-600` = `--color-primary`), with hover `#1A41AC`, pastel active surfaces (`#D8E6FB`/`#C6D9F8`), selected-row `#DBE5F6`. **No light-blue change is needed or wanted** — matches the owner's pinned decision.
- Dark blue today is the **BW dark import**: a *light* blue (`#65ABFF`) as primary with dark text (`#121A27`), selected fill `#2A3A52` (desaturated navy) + `#65ABFF` bar, active chips `#2E4266`/`#3A5180` with pastel-blue text. This is the opposite construction from the owner's direction: "dark mode must retain the same blue brand identity using **appropriately darker active surfaces** and accessible **foreground** shades" — i.e. filled active/selected surfaces from the darker end of the `#175DDC` family, with lighter blue-family foregrounds only where contrast requires. D1 must re-point the dark roles, not just shift neutrals.
- `--brand-800 #0D43AF` exists in the scale but is only consumed as `--text-on-active-strong`; the deep-filled dark surfaces will likely need new scale steps (documented in D1, not invented here).

## 4. Green token findings (exact values and rationale)

**Light (the §161 rebrand — keep):** `--green-600 #00873C` (fills, `--color-success-fill`, `--color-switch-on`; white on it 4.64:1), `--green-700 #00732F` (fills' hover/pressed `--color-success-fill-strong` at 6.01:1 white; and small green text `--color-success-text` because `#00873C` on the `#F3F6F9` canvas is 4.27:1 — below AA — while `#00732F` measures 5.54:1 canvas / 5.86:1 panel). History: replaced the original BW `#0C8018`/`#08510F` on the owner's 2026-12-22 ask; §161 documents the accepted tighter margin (4.64:1) and the knob-on-green non-text pair (4.63:1 ≥ 3:1).

**Dark (the problem child):** `--color-success-text`/`--color-success-fill` **`#6BF178`**, `--color-success-fill-strong` `#89F493`, `--color-switch-on` `#6BF178` — all verbatim BW dark success-600, untouched by §161 "by the owner's explicit boundary". This is the fluorescent/neon green the owner dislikes (baseline evidence: the dark dirty-editor screenshot samples 479 px of exactly `#6BF178` + 39 px `#89F493` — the Save CTA). The dark pairs carry 10.35–12.82:1, so **there is large contrast headroom** to move to a restrained emerald while keeping every gate ≥ AA. The knob pair at 12.04:1 can lose most of that margin and stay ≥ 3:1 non-text. D1's job: choose the emerald family by measured contrast + visual comparison, keep green strictly semantic (success/enabled — it already is: switches, Save CTAs, "Copied" beats; never navigation/primary CTA).

## 5. Dark hue/surface map (current) vs direction

Current dark stack, measured off the baseline screenshots and tokens:

```
canvas      #121A27   (BW background-alt — near-black navy-cast charcoal)
panel/card  #202733   (BW dark background; dominant surface, 20,284 sampled px)
raised      #26303E   (keycaps + 2 seats)
selected    #2A3A52   (desaturated navy fill + #65ABFF inset bar)
well        #1A222E   (recessed member list)
hover       rgba(170,195,239,0.10)
border      #3D4756 / strong #4E5A6A / divider #2C3542
```

Assessment against the owner's direction: the surfaces are generic charcoal with a navy cast (`#121A27`→`#202733` are BW's exact dark pair), not the layered **cool slate with restrained blue undertone** the direction asks for, and the canvas→panel separation is subtle. The selected-state family and the ON-chip family are already blue-hued, so the identity lever exists. D1 should rebuild the dark ramp as layered mineral/midnight slate (canvas deepest, panels one step, raised/selected clearly separated), retuning `--backdrop-base`, `--surface-card`, `--solid-surface(-raised)`, `--glass-bg-selected`, `--well-bg`, borders and dividers together — one coherent family, all contrast pairs re-gated, no glassmorphism/gradient/glow additions (the flat-surface rule stands).

## 6. Contrast / accessibility gates and coverage gaps

**Baseline: all 61 pairs pass WCAG AA** (31 light + 30 dark in `check-contrast.mjs`; thresholds 4.5:1 text / 3:1 `large:true` non-text).

Coverage gaps found (D1/D4 candidates, none a current failure):

1. `--glass-bg-hover`, `--overlay-scrim` and other `rgba()` composites are intentionally unmeasurable by the script (fails loudly if paired) — real coverage gap; D1 should add composite-aware checks or explicit visual verification notes per OPERATING_RULES F.7.
2. No gated pair on `--surface-editor-faded` (`#F8F9FB` light / `#19202D` dark) as a background — editor text pairs measure the card, not the faded editor fill (light margin is surely fine; dark `#19202D` should be added).
3. No gated pair on `--well-bg` (`#1A222E` dark) — member-well text sits on it.
4. No gated pair on `--solid-surface-raised` (`#26303E`) — keycap seats.
5. Disabled-state text (`--gray-300` placeholders etc.) rides exemptions; OPERATING_RULES F.8 warns against leaning on exemptions — worth a D4 pass with the actual disabled values.
6. Non-text boundary pairs (1px borders) are not gated anywhere — WCAG 1.4.11 applies to essential UI boundaries; current borders (`#3D4756` on `#202733` ≈ 2.0:1) would need review if boundaries are deemed essential; keep as a D4 evaluation, not a silent pass.
7. `--hl-*` content palette is theme-constant by design (documented) — fine.

**axe debt:** none outstanding in the gate (only `color-contrast` disabled, owned by the script). Focus rings are token-driven and universal; `prefers-reduced-motion` is honored; state is never color-alone (selected = fill + 3px bar; copied = ✓ + text; pinned = star glyph + switch semantics).

## 7. Baseline test results (run this session, this machine)

| Gate | Command | Result |
| --- | --- | --- |
| Token lint | `bun run lint:tokens` | clean, 0 violations |
| Contrast | `bun run check:contrast` | **61/61 pairs pass AA** |
| String lint | `bun run lint:strings` | clean (112 files, 6 allowlist) |
| Frontend tests | `bun run test` | **773/773 pass** (61 files, ~89s) |
| Typecheck+build | `bun run build` | clean, built in 3.08s |
| Harness build | `bunx vite build --config vite.harness.config.ts` | clean, 2.66s |
| Go core | `go test ./internal/...` | **not runnable — no Go toolchain in this sandbox** (documented platform limit; D0 changes zero Go files; CI's windows-latest leg owns the Go gates — DECISIONS §143 precedent) |

Environment: bun 1.3.14, Node 24.23.0, Linux sandbox; Chrome 158 via agent-browser for harness captures.

## 8. Spacing measurements (harness DOM probe, light theme, 1400×800 viewport, CSS px = DIP)

| Metric | Current (measured) | Pack's initial target |
| --- | --- | --- |
| Entry row height (tree/browse: items, groups, folders) | **36px** uniform (`--tree-row-min-h`; padding 8px vert) | 44–46px |
| Flat/query row (search results) | 54–61px two-line (min-height 32px, content-sized) | — (different surface; audit separately in D2) |
| Group/folder header row (in-tree) | **36px** — same token as entry rows | ~42px |
| Entry icon tile | **32×32px** (`--space-4 + --space-4`, `--radius-icon` 6px rounded-square) | ~34px |
| Icon-to-title gap | **12px** (`--space-3`) | 12px (already matches) |
| Row action (Copy) | **36×36px** button | 32px visual + adequate hit area |
| Row separators | 1px `--divider` hairlines (`.clavis-divided`) | keep restrained separators |
| Group separation (between rows) | **0 extra margin** — flush rows + 1px dividers | 12px |
| List column padding | **8px** all sides (`--space-2`) | 12px h / 8px v |
| List toolbar (search+New+Sort header row) | **37.5px** | ~42px |
| Window titlebar | 48px | — |
| Sidebar nav buttons | 37.5px height, sidebar 280px default width | — |
| Tree indent | 12px + 4px/level (floor at depth 3) | — |
| Switch | 40×20 track, 16px knob | — |
| Buttons | `--btn-min-h` 36px; lg 44px (Save in modal editors); detail-bar Save 36px/140px | — |
| Popup rows | 30px height, padding 4/8px; popup panel 440px | — (M-sessions own mobile/popup parity questions) |
| Member well | 12px padding, recessed `--well-bg`, member cards | — |

Density check: at the default 1000×680 manager and the current 36px rows, the list column (~336px default width, `--col-list-min` 240px floor) shows roughly 15–16 rows; at 44–46px it shows ~12–13. The owner wants breathing room "without making the app wastefully spacious" — D2 must A/B 44 vs 46 in the harness and record visible-rows-per-screen next to the window minimum (800px) behavior. The single `--tree-row-min-h` seam plus the 8px row padding control the whole tree; the toolbar row is the SearchField's input height (37.5px incl. border) — a 42px target touches `--btn-min-h` interplay and must be tested with the [search][New][Clear][Collapse][Sort] row at the 240px list floor.

Drag/drop/keyboard surfaces that D2 spacing changes must re-verify (OPERATING_RULES G.5): dnd-kit GapStrip insert-between lines (2px→4px hover), arrow-key tree walking with scroll, `aria-activedescendant`/focus rings, row selection, the RootStrip, and the flex-shrink degrade toward `--col-list-min`.

## 9. Screens / screenshots inventory (before-state, synthetic data only)

Captured to `docs/assets/2026-12-26-d0-baseline-*.png` (1400×800; harness; both themes where the screen is theme-relevant — 16 files):

1. `manager-light` / `manager-dark` — three-column manager, Credentials expanded (dominant sampled colors match tokens exactly: `#FCFCFD`/`#DBE5F6` light, `#202733`/`#2A3A52` dark)
2. `editor-light` / `editor-dark` — item detail panel with the selected item
3. `full-editor-light` / `full-editor-dirty-light` / `full-editor-dirty-dark` — the clean modal editor, and the dirty editor with the Save CTA visible (light Save = `#00873C` 105×44px; dark Save = `#6BF178` — the fluorescent evidence)
4. `dirty-guard-dark` — the "Discard changes?" guard dialog
5. `settings-light` / `settings-dark` — Settings → Appearance incl. the Dark mode switch (40×20/16px)
6. `group-editor-light` / `group-editor-dark` — group editor with empty member well
7. `search-light` — query rows (two-line Obsidian shape, 54–61px)
8. `empty-search-light` — no-results empty state ("No results for … — try another word")
9. `popup-light` / `popup-dark` — quick-search popup, Recent list (10 rows, 30px)

All captures pixel-verified non-blank; dominant colors cross-checked against the token values (evidence the harness renders the real theme). No secrets — the FAKE-* synthetic vault only.

Screens not re-captured this session (exercised by axe instead): TrashView, ManageItemsModal, SharedHome duplicates, save-confirm modal — all covered by the a11y suite and existing harness seats; D5's protocol will capture them if the VLM needs them.

## 10. Risks and blockers

1. **Dark-green rework touches 5 dark tokens** (`--color-success-text/fill/fill-strong`, `--color-switch-on`, knob pairing) — headroom is large (10–12:1 today), but every pair must be re-gated and the light greens stay untouched (§161's explicit boundary).
2. **Dark surface ramp rework** re-points ~10 tokens consumed through `globals.css` recipes; the `html.solid .clavis-brand-glyph path[data-flip]` rule and `--text`-derived brand flips depend on text color staying high-contrast on panels.
3. **Row-height increase (36→44/46)** reduces visible rows ~15–20%; must be A/B measured in D2 with density screenshots, and re-verify drag/drop, keyboard nav, scroll behavior and the 800px window minimum.
4. **The contrast script's standalone-resolution quirk** (documented in the token file): dark blocks must resolve each pair to hex literals without cross-block `var()` — new dark tokens need standalone definitions or the parser fails (that's a feature; keep it).
5. **No Go toolchain in this sandbox** — Go gates run in CI only; keep D1–D3 frontend-only (they are, by scope) so nothing rides on the local Go absence.
6. **SPEC.md §7 is obsolete** (describes the retired "dark glassmorphism, dark-only v1" era; the product has been the Bitwarden light/dark system since v1.3.x). Per AGENTS.md §2.5 it should be flagged for archive/update by the owner, not silently rewritten. The live token file + `docs/DECISIONS.md` are the authoritative design record.
7. **Token names carry history** — the pack requires preserving existing names where possible (`glass-*` names now mean flat surfaces). D1 should add semantic aliases and re-point roles, not rename-and-break 62 consumer files.
8. Mobile (Clavis-mobile) must not begin until D5 completes (owner's explicit order; SESSION_TRACKER enforces).

No blockers to starting D1.

## 11. Proposed implementation sequence (evidence-based)

1. **D1 — Semantic color system** (token file + `globals.css` only): formalize the D1 token contract (brand/surface/text/border/status/control/state families) as aliases over the existing names; rework the dark surface ramp to layered cool slate with restrained blue undertone (canvas → panel → raised/selected separation); re-point dark blue to deeper `#175DDC`-family filled actives + accessible foreground shades; replace dark `#6BF178` with a measured restrained emerald; keep light theme byte-identical except any measured defect; extend `check-contrast` PAIRS with the new surfaces (editor-faded dark, well, raised) and keep 61/61+ green; harness light/dark captures both themes.
2. **D2 — Entry-list spacing**: `--tree-row-min-h` 36→44/46 A/B with density count, group-header treatment (~42px), toolbar ~42px, list padding 12/8, group separation 12px — all via tokens, verified in harness incl. drag/drop + keyboard + 800px-minimum behavior.
3. **D3 — Component rollout**: any remaining seats that hard-code gaps (few — the lint keeps colors/px honest), popup parity, focus/disabled states.
4. **D4 — Automated + accessibility gates**: composite-alpha verification, disabled-state audit, non-text boundary evaluation, extended screenshots matrix.
5. **D5 — VLM visual verification** per `TESTS/VLM_VISUAL_VERIFICATION.md`, corrections, finish + owner report.

## 12. Explicit non-goals (D0 and carried forward)

- No redesign implemented in D0 (audit only — held).
- No changes to encryption, vault format, import/export semantics, clipboard privacy, redaction, offline/permissions/network behavior.
- No new dependencies, no analytics/telemetry/remote fonts/network image loads.
- No mobile work until desktop D5 exit criteria pass.
- No light-theme blue change (`#175DDC` is pinned by the owner).
- No glassmorphism/blur/gradient/glow introduction in dark mode (flat surfaces stay).
