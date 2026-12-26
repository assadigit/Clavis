# D1 — Desktop Semantic Token Contract

> Agents: read AGENTS.md in the repo root first, and follow it for this whole task.

**Session:** D1 of the Clavis Design System & UX Implementation Pack.
**Changed:** `frontend/src/design-tokens.css` (the dark rework + the contract layer), `frontend/scripts/check-contrast.mjs` (61 → 81 pairs), 6 source-pin tests re-pinned, + `d1-semantic-tokens.test.tsx` (10 pins). **Unchanged:** the light theme (byte-identical values; only comments corrected), all component code (62 consumer files ride the same names), all spacing/list tokens, `globals.css` recipes (zero edits).

## 1. The contract (the role layer)

The semantic contract lives at the bottom of `:root` in `frontend/src/design-tokens.css`. Every family name is an ALIAS over a legacy token — zero new values (except the status-subtle trio), zero renames. Components still consume the legacy names; D3's rollout migrates seats onto the contract names. The layer rides the cascade: `html.solid` overrides the underlying core tokens, so each alias picks up the dark value at use time.

| Family | Role → alias | Points at (legacy token) |
| --- | --- | --- |
| Brand | `--brand-primary` / `-hover` / `-pressed` | `--color-primary` / `--color-primary-strong` (hover and pressed share the strong step today) |
| | `--brand-subtle` | `--glass-bg-selected` |
| | `--brand-foreground` | `--color-accent-text` |
| | `--brand-focus-ring` | `--focus-ring` |
| Surface | `--surface-app` | `--backdrop-base` |
| | `--surface-sidebar` / `--surface-list` / `--surface-detail` | `--glass-bg` (deliberately unified on the panel surface; the aliases exist so a future split diverges without touching consumers) |
| | card / editor roles | `--surface-card` / `--surface-editor-faded` (already semantic — no alias needed) |
| | `--surface-elevated` / `--surface-inset` | `--solid-surface-raised` / `--well-bg` |
| | `--surface-hover` / `--surface-selected` / `--surface-overlay` | `--glass-bg-hover` / `--glass-bg-selected` / `--overlay-scrim` |
| Text | `--content-primary` | `--text` |
| | `--content-secondary` / `--content-muted` | `--text-muted` (one value today; the split point is recorded by the contract) |
| | `--content-disabled` | `--gray-400` |
| | `--content-inverse` | `--text-on-primary` |
| Border | `--border-default` / `--border-control` | `--glass-border` |
| | `--border-strong` / `--border-subtle` / `--border-accent` | `--glass-border-strong` / `--divider` / `--editor-border` |
| Status | success fg / fill / fill-strong / on | `--color-success-text` / `-fill` / `-fill-strong` / `--text-on-success` |
| | danger fg / fill / fill-strong / on / subtle | `--color-danger-text` / `-fill` / `-fill-strong` / `--text-on-primary` / `--danger-soft-bg` |
| | warning fg | `--color-warning-text` (no warning fill by design — a future one must be gated before it lands) |
| | info fg / fill / on | `--color-accent-text` / `--color-primary` / `--text-on-primary` |
| Control | `--control-track-off` / `-on` / `--control-thumb` | `--control-track` / `--color-switch-on` / `--color-switch-knob` |
| | `--control-selection-bar` | `--selected-bar` |
| State | `--state-hover` / `--state-active(-strong)` / `--state-active-fg` | `--glass-bg-hover` / `--color-active-soft(-strong)` / `--text-on-active` |
| | `--state-selected` / `--state-disabled` / `--state-focus-visible` | `--glass-bg-selected` / `--color-neutral` / `--focus-ring` |

The status-subtle trio (`--status-success/warning/info-subtle-bg`) carries real values in BOTH theme blocks (the solid block must resolve standalone for the contrast parser): light `#E4F5EB` / `#FDF3D8` / `var(--brand-50)`; dark `#12241C` / `#2C2415` / `#16233C`. No consumer yet — D3 adopts them; the gate owns them from birth.

## 2. The dark rework (value map, both themes)

| Role | Light (unchanged) | Dark (D1) | Was (BW import) |
| --- | --- | --- | --- |
| Primary fill / hover | `#175DDC` / `#1A41AC` | **`#175DDC` / `#1A41AC`** — the exact brand pair, white on-text | `#65ABFF` / `#AAC3EF` + dark text |
| On-primary text | `#FFFFFF` (5.8:1 on `#175DDC`) | **`#FFFFFF`** | `#121A27` |
| Selected row fill | `#DBE5F6` (brand-100) | **`#1E3A65`** — the deep `#175DDC`-family fill | `#2A3A52` |
| Selected bar | `#175DDC` | **`#79A1E9`** (brand-300 — the family's light tint; 4.4:1 on the fill) | `#65ABFF` |
| Brand foreground (accent text) | `#175DDC` | **`#8FB6F5`** — 7.7:1 panel / 5.5:1 selected / 9.0:1 canvas | `#65ABFF` |
| ON-chip family | `#D8E6FB` / `#C6D9F8` + `#1A41AC`/`#0D43AF` | **`#24457C` / `#2C4F8C`** + `#D3E2FC`/`#DDE9FF` | `#2E4266` / `#3A5180` + `#C9DDFB`/`#D3E2FC` |
| Canvas | `#F3F6F9` | **`#0F141C`** | `#121A27` |
| Panel | `#FCFCFD` | **`#1B232F`** | `#202733` |
| Raised / keycap | (light: `--gray-50`) | **`#252F3D`** | `#26303E` |
| Well (inset) | canvas | **`#141B26`** | `#1A222E` |
| Faded editor fill | `#F8F9FB` | **`#171F2B`** | `#19202D` |
| Border / strong / divider | `#D5DDE8` / `#B4C2D4` / `#E6ECF2` | **`#394556` / `#4C5A6E` / `#222C3A`** (divider stepped down from `#2A3444` in the 455.png fix, DECISIONS §192) | `#3D4756` / `#4E5A6A` / `#2C3542` |
| Editor (blue) frame | `#CFDFF7` | **`#31405F`** — one clear blue step off `#394556` | `#354262` |
| Success text | `#00732F` | **`#4CC98D`** (7.6:1 on panel) | `#6BF178` (10.4:1 — fluorescent) |
| Success fill / hover | `#00873C` / `#00732F` | **`#00873C` / `#00732F`** — light's exact greens, white on-text | `#6BF178` / `#89F493` + dark text |
| Switch on / knob | `#00873C` / `#FFFFFF` | **`#00873C` / `#FFFFFF`** — the exact light pairing | `#6BF178` / `#121A27` |
| Danger fill / hover | `#CB263A` / `#951B2A` | **`#CB263A` / `#951B2A`** — light's exact reds, white on-text | `#E05468` / `#E56E7F` + dark text |
| Danger/warning text, danger-soft, match-hl | unchanged | unchanged (4.9:1 / 9.6:1 / 4.6:1 / 11.5:1 on the new panel) | — |
| Hover wash | `rgba(26,65,172,0.08)` | **`rgba(121,161,233,0.12)`** (brand-300 wash; composite `~#263246`) | `rgba(170,195,239,0.10)` |
| Focus ring | `rgba(23,93,220,0.25)` | **`rgba(121,161,233,0.40)`** | `rgba(101,171,255,0.35)` |
| Text / muted | `#1B2029` / `#57647F` | `#F3F6F9` / `#A0B2CF` (unchanged values; ratios 14.6 / 7.4 on the new panel) | — |

The layered slate ramp: canvas `#0F141C` (L* 6) → panel `#1B232F` (L* 13.5) → raised `#252F3D` (L* 19), hue 215–217 at 24–31% saturation — cool slate with a restrained blue undertone; separation 7.3 L* canvas→panel (the BW pair sat 6.4), 5.6 panel→raised, 11 panel→selected.

## 3. The gate

`check-contrast.mjs` grew **61 → 81 pairs**: the D0-audit coverage gaps closed (well, faded editor fill both themes, raised surface) plus the status-subtle trio in both themes. Dark tokens resolve standalone to hex literals in the `html.solid` block — the parser's rule (no cross-block `var()`); that is why the D1 dark values are literal definitions with their scale-step provenance documented inline.

All 81 pairs pass WCAG AA (4.5:1 text / 3:1 non-text) — the tightest new margins: white on `#00873C` 4.63:1 (the §161 pairing, unchanged), knob on green 4.63:1 non-text, accent on selected 5.51:1, danger-text on danger-soft 4.60:1.

## 4. Verification (this session, this machine)

- `bun run lint:tokens` clean · `bun run check:contrast` **81/81** · `bun run lint:strings` clean · `bun run test` **783/783** (773 + 10 new D1 pins) · `bun run build` clean (3.08s) · harness build clean (2.87s).
- 16 harness captures at the D0 baseline dimensions (1400×800, both themes, synthetic FAKE data only) at `docs/assets/2026-12-27-d1-*` — driven by `scripts/d1-capture.mjs`. Pixel-verified: dark dominants are the new tokens (`#1B232F` panels, `#1E3A65` selected, `#24457C` chips, `#00873C` Save, `#175DDC` primary, scrim `#0C0F15` = 0.55-black over the new panel); retired values own no region ≥0.15%; light shots sit 2.5–3.5/255 mean-abs-diff from the D0 baseline (dirty-light 17.2 — the D0 pair is a 1100px-tall frame at a different scroll; the same 800px region compares clean).
- VLM review (the pack's protocol, synthetic data only): dark-mode dimension clean ("cool slate, not generic charcoal, no navy wash"); Save CTA "dramatically calmer than the BEFORE #6BF178"; white-on-emerald legible; chips clearly blue; light theme confirmed visually unchanged. Pixel checks overrode two VLM misreads (the Save renders exactly `#00873C`; the switch + Save are one green family; the muted "Save shortcut" button is the pre-existing disabled state at `opacity: 0.5` — D4 owns the disabled-state audit per the D0 gaps).

## 5. Non-goals held

No spacing/list changes, no component redesign, no mobile work, no light-theme value changes, no new dependencies, no glassmorphism/gradients/glow — flat surfaces throughout.
