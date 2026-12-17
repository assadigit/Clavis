# UI/UX Refinement — Session 8 Audit (Visual System: Tokens, States, Both Themes)

> Agents: read AGENTS.md in the repo root first, and follow it for this whole task.

Date: 2026-12-17 (session 8 of the UI/UX refinement round). Scope: the MASTER-SPEC "Visual system" pass — design tokens as the source of truth, state tuning, the five accumulated VLM cosmetic notes, Light + Dark equal. Audit-first per the session mandate: this note inventories the current state and fixes the tuning list BEFORE any change.

## 1. Baseline (all gates, re-run this session before touching anything)

- vitest **414/414** (37 files) · `tsc --noEmit && vite build` clean · token lint clean · string lint **94 files / 0 findings** · contrast **34/34 AA**.
- HEAD = `3d8f1f3` (S7), tree clean, origin/main in sync; CI run 50065029487 GREEN on that commit.

## 2. Token/state inventory (what the system is today)

- **Tokens** (`src/design-tokens.css`): Bitwarden-mirrored scales (brand blue #175DDC family + gray ramp + status colors), role tokens (`--text`/`--text-muted`/`--text-faint`, `--glass-bg`/`--glass-bg-selected`/`--glass-border`, `--well-*`, `--focus-ring`, `--match-hl-bg`), per-theme `:root` + `html.solid` blocks. Light selected = #DBE5F6, dark selected = #2A3A52, dark panel = #202733, dark canvas = #121A27.
- **States** (`src/globals.css`): hover = `--glass-bg-hover` tint (rgba over unknown base — measured composites: light ≈ #EDF0F8 on panel, dark ≈ #2E3746); selected = `--glass-bg-selected` + 3px inset accent bar; focus = `--focus-ring` 3px halo everywhere (inputs, buttons, rows, menu items, title buttons); disabled = opacity 0.5 + not-allowed cursor (buttons/menu items); rare-action reveal = opacity 0 → 1 with space reserved (the S5 decision). No decorative gradients; overlays (menus, modals, popup, toasts) all use `--glass-bg` + `--overlay-shadow`.
- **Dangling-token sweep** (every `var(--x)` in non-test src vs defined tokens): **THREE genuinely dangling references found** —
  1. `--color-surface` (tree-view.tsx:478, the drag overlay chip's background) — does not exist. A var() that resolves to nothing makes the declaration invalid at computed-value time: the chip's background has been effectively **transparent since §71 W3 (v1.27.0)** — written with pre-Bitwarden token names that the rename never reached.
  2. `--text-primary` (tree-view.tsx:483, the same chip's text color) — does not exist (inherits).
  3. `--space-12` (vault-manage-modal.tsx:89, the vault list's maxHeight) — does not exist; the whole calc is invalid so the maxHeight never applied (the modal's own body scroll masked it; the designed list-scrolls-inside behavior was silently lost).
  False positives ruled out: `--clavis-modal-vh` and `--clavis-row-h` are defined in globals.css itself.

## 3. The five cosmetic notes, measured

Measured with the WCAG math from check-contrast.mjs (recomputed in this audit, printed to the session log):

| pair | light | dark | threshold |
|---|---|---|---|
| muted text on selected row | 4.68:1 | 4.78:1 | 4.5 AA (text) |
| **grip glyph `--text-faint` on selected row (revealed)** | **2.24:1** | **2.83:1** | 3.0 (WCAG 1.4.11 non-text) |
| grip `--text-faint` on panel | 2.85:1 | 3.70:1 | 3.0 |
| grip `--text-faint` on canvas (tree bg) | 2.63:1 | 4.30:1 | 3.0 |
| star/copy `--text-muted` on selected row | 4.68:1 | 4.78:1 | 3.0 ✓ |
| muted text on panel | 5.94:1 | 6.23:1 | 4.5 AA |

1. **Dark revealed icons over the selection tint** — the star/copy pair is AA (4.78:1) but the GRIP (`--text-faint`) fails the 3:1 non-text minimum on selected rows in BOTH themes (2.83 dark / 2.24 light — the light theme is actually worse). The grip is only ever *visible* when revealed (opacity 0 at idle), so its visible state should meet 3:1.
2. **Light drag chip "glass translucency"** — root cause is NOT translucency: the chip's background token is dangling (§2 above). It has literally had no surface since v1.27.0; only border + shadow. Fix the tokens and both themes get an opaque `--glass-bg` chip.
3. **Title input focus ring vs the header's maximize button** — the input is full-width (flex-1); the ring extends 3px into the 12px (`--space-3`) gaps on both sides → 9px clearance to the flanking buttons. Tight, not overlapping, as recorded. Both flanking buttons (icon-picker left, open-full-editor right) can gain 4px (`--space-1`) — a constant margin present in display AND edit states, so the S6 same-box no-shift pins are untouched.
4. **Long-name truncation (tree rows + the left sidebar's "Crede…")** — the middle column is 416px (`--space-6 × 13`, F-009), the left sidebar 224px (`--space-6 × 7`); the reserved-space rule (S5) keeps the hidden controls' boxes, so the name budget is unchanged since S5. A wider column is a proportion change the owner must call — asked this session (A keep / B sidebar 240 / C list wider / D both).
5. **Dark muted grays dim but legible** — every pair AA (weakest: muted on selected 4.78:1). The note says "only tune what genuinely improves legibility": a modest lift of dark `--text-muted` #97A8C5 → **#A0B2CF** takes the weakest pair 4.78 → **5.35:1**, panel 6.23 → 6.98:1, canvas 7.25 → 8.12:1, highlight 5.20 → 5.82:1 — still clearly muted (body text ceiling is 13.84:1), same gray-blue family, and it also strengthens the revealed star/grip pair and the popup's "dim muted preview" (rows.tsx preview is `t-mono t-muted`). Light `--text-muted` stays (4.68:1 AA, no VLM note, BW token).

Also reviewed and deliberately NOT tuned: the S3 match-chip's quiet border (S3's "deliberately muted pill" decision, text AA; re-checked in the M3 VLM sweep), the dark amber highlight wash #3A3410 (AA both pairs, S3's "deep amber ink"), the drag source row's 0.85 dimming (code-verified), and every S2–S7 semantic surface (untouchable this session).

## 4. The tuning list (M2, in verified small steps)

1. **T1 the drag chip repair (the real bug):** `--color-surface` → `--glass-bg`, `--text-primary` → `--text`, and the chip's grip glyph `--text-faint` → `--text-muted` (5.94:1 light / 6.23:1 dark on the chip surface). Both themes get a real surface; the light bleed is gone.
2. **T2 the revealed grip:** tree-row.tsx grip color `--text-faint` → `--text-muted` (4.68:1 light / 4.78:1 dark on selected rows; the faint glyph was below 3:1 in BOTH themes when revealed). The "whisper" intent stays — carried by the rare-hidden opacity-0 idle state, which is where it belongs. `--text-faint` ends with zero consumers; the token stays in place for S10's sweep (the S6 unused-key precedent).
3. **T3 the dark muted lift:** dark `--text-muted` #97A8C5 → #A0B2CF (the §3.5 numbers; every lint pair recomputes and improves; no new pair needed — the pair list already covers muted on panel/selected/canvas/highlight).
4. **T4 the focus-ring clearance:** +`--space-1` (4px) margins on the two buttons flanking the sidebar title in item-editor.tsx's header (constant across states — no display→edit shift; the S6 source pin checks the title's own metrics rule, which is untouched).
5. **T5 the vault list maxHeight:** `var(--space-12)` → `calc(var(--space-6) + var(--space-4))` (48px, token math, no new token) — restores the designed in-list scroll.
6. **T6 column widths:** owner's call — asked; default is keep (truncation is the accepted reserved-space cost; the detail column is the work surface and must not shrink).

Each step re-runs the contrast gate + the full suite; M3 is the full-app VLM sweep (Light/Dark × Manager browse/search, sidebar idle + title-edit, popup Recent + search, document editors plain/rich) with the §137/§138 lessons applied.
