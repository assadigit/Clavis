# D5 — Desktop VLM Visual Verification & Finish: the Owner Report

> Agents: read AGENTS.md in the repo root first, and follow it for this whole task.

**Session:** D5 of the Clavis Design System & UX Implementation Pack — the desktop VLM visual-verification round, the finish of the desktop programme (D0–D5).
**Inputs:** the D4 capture set (`docs/assets/2026-12-26-d4-*`, 32 captures, 1400×800, both themes, synthetic FAKE vault data only).
**VLM:** the pack's `TESTS/VLM_VISUAL_VERIFICATION.md` protocol, run per-capture (32 reviews; the prompt template with theme/locale/screen/fixture/commit metadata; findings JSON archived at `docs/design-system/d5-vlm-findings.json` + `d5-vlm-summaries.json`).

## 1. What this round did

1. **Safety gate first (OPERATING_RULES C.8):** every capture OCR-scanned + secret-shape-swept (tesseract + regex over the pixels and the PNG text chunks) BEFORE any VLM submission — **32/32 ALLOW, synthetic FAKE data only**. Two initial flags (a `ghp_…`-shaped read on the group-editor pair) were adjudicated as the locale file's documented placeholder string (`locales/en.ts:327`, "GitHub token: ghp_…" example syntax, ellipsis-terminated — not a credential shape).
2. **Baseline guards re-run on the D4 tree:** token lint clean · contrast **87/87** · string lint clean · jsx lint clean · vitest **807/807** · build clean — no drift since D4.
3. **The VLM review over all 32 captures:** 213 raw findings (10 critical / 44 high / 76 medium / 83 low). Every critical and high finding was then **adjudicated by measurement** (the D1 precedent: pixel/DOM evidence over vibes).
4. **The one genuine product defect, found by the VLM and pixel-confirmed, FIXED** (see §3).
5. **After-states captured, full guard suite re-run, ledgers updated, committed and pushed.**

## 2. The adjudication (the 54 critical+high findings, measured)

| Cluster (count) | Verdict | Evidence |
| --- | --- | --- |
| The "debug strip" (25 findings, 10 "critical") | **Harness artifact — pixel-disproven as a product defect** | The "Dark / Simulate update / Update: failed" pill is the dev-harness's own control bar (`dev-harness-entry.tsx`, `data-clavis-harness-controls`, "never shipped"); the production build never imports the harness (`manager-entry.tsx` boots the real app). Present in the D0 baseline too. Logged, not a defect. |
| Title-less rows / "no entry name" (the state-focus-row "critical") | **GENUINE — fixed this round (§3)** | Measured live at the default 336px list: the shared item's name span rendered at **0px wide** (the chip's shrink-0 71px starved it; the chip overflows its own lane by 7px). Pre-existing (in the D0 baseline) — not introduced by D1–D4. |
| Masked-value tails "••••••••THUB" (6 findings) | **Documented product behavior, by design** | SPEC §5.2 / `showLast4` setting: masked previews show the last 4 characters **only when the owner turned that on** and the value is ≥12 chars (`maskValue`, derive.ts:207). The harness fixture has it ON; it is a setting, not a leak. No change. |
| "Create group CTA is green, should be blue" (4) | **Design stance rejected** | The Save-family CTAs ride the success fill by the app's established idiom (DECISIONS §161 / U6: "a success variant for Save-family CTAs only"). The pack's own E.3/E.4 rule: green = success — a create/save confirmation CTA is exactly that. No change. |
| "Aggressive truncation, names 3–4 chars" (13) | **Real, but scope-capped** | The 336px default list column + the always-visible action chrome constrain the name lane to ~93px (measured). The shared-row 0px case is FIXED; the general tightness is the pack's own density trade-off (44–46px rows, 12px padding — D2's measured decision). Wider lists are one drag away (240–560px clamp). Logged for the owner's eye. |
| "No scrim behind discard dialog" | **Pixel-disproven** | Measured: the editor behind the dialog composites to (12,15,21) vs the panel's (27,35,47) — the 0.55 scrim is present and working. |
| "No disabled Save visible" (state-disabled-save-dark) | **By design** | A clean detail form speaks the quiet "Saved hh:mm" line (S6/§161); Save appears the moment the draft is dirty. The capture driver named the state wrong. |
| "Focus ring indistinguishable on the blue New button" | **Pixel-disproven** | Measured: the ring composite `#5085E4` (80,133,229) vs the fill `#175DDC` (23,93,220) — distinct hues, 715 ring pixels visible, ≥3.05:1 change-of-appearance (D4's own gate). |
| "adoption-readonly captures show no read-only bar" | **Capture-driver gap, logged** | The D4 driver's B1 block was a no-op probe (it never set read-only). The warning-subtle seats remain construction-verified + gated (87-pair set); the visual record for those specific runtime states is honestly marked as not captured. Not a product defect. |
| "duplicated version line / no up-to-date line" | **Harness version string artifact** | `appVersion: "dev-harness"` (the harness's own mock); the real app carries the release version. |

Medium/low findings: the same clusters (truncation family, dev-bar, alignment polish, mask tails, green CTA) — all adjudicated into the same buckets; nothing new of substance.

## 3. The fix (the round's one code change)

**The shared row's name was invisible at the default list width.** Root cause: `SharedChip`'s `flexShrink: 0` (71px never-yield) + the meta's 100-weight shrink inside a ~68px name lane → the name span computed to **0px**; the chip even overflowed its own lane. Fix (`entry-list-row.tsx`): the chip now **yields before the name dies** — it shrinks gracefully (its own label truncates inside a `minWidth: 0` span; the link icon never yields). Measured after: the name renders at 24px+ ("FAK…" visible), the chip truncates cleanly, no overflow; the pixel scan of the after-captures finds **zero** title-less bands on the shared rows (one residual band at y=334 is the folder-count row of an unshared folder — the "· N entries" whisper, verified by DOM text). One pin updated with the D5 rationale (`ux-round2-s2.test.tsx` — the chip's line resolution through `.glass-chip`, comment cites §190). **807/807 green; 87/87 contrast; all four lints clean; build clean.** No token values changed, no gate touched.

## 4. The desktop D0–D5 record (what changed per round)

| Round | Commit | What changed |
| --- | --- | --- |
| D0 audit | ef3d4d3 | The current-state audit: token map both themes, the blue/green findings, the dark surface map, the contrast gaps (61 pairs then), the DOM-probed spacing table, 16 baseline captures. No app code. |
| D1 tokens | 5933b8c | The semantic contract layer (brand/surface/text/border/status/control/state aliases over legacy names) + the dark rework: layered cool slate (canvas #0F141C → panel #1B232F → raised #252F3D), the deep #175DDC-family fills + white on-text, the restrained emerald (#00873C/#00732F + white), dark danger unified with light. Light theme byte-identical. Contrast gate 61 → **81 pairs**. 16 captures, dark dominants = the new tokens. |
| D2 spacing | 7e0db92 | Rows 36 → **46px** (the measured A/B: 44 = 46 at the default window), headers 42, toolbar 42, tile 34, copy 32, column padding 12/8, group separation 12 — all through tokens; heights deterministic. 17/17 verification battery (drag/drop, keyboard, the 800×520 floor). |
| D3 rollout | 4b13766 | 31 component files + the recipe layer migrated onto the contract names (role-matched), the status-subtle trio adopted at its seats, the two raw-scale escapes died. **Pixel-identical captures (0.00/255)** — a pure name migration. |
| D4 accessibility | c729436 | The composite-alpha audit → focus-ring alpha **0.75** both themes (≥3.05:1 on every real surface); the disabled dim **0.5 → 0.7** (every text seat ≥3:1); the 1px boundary evaluation → decorative-by-construction verdict (38 pairs on record); the urgent dropdown-comment bug fixed + the `lint:jsx` AST class-guard; gate 81 → **87 pairs**; the 32-capture matrix. |
| **D5 (this round)** | (this commit) | The VLM verification pass + the log, the one genuine defect fixed (the shared-row name), the after-captures, this report. |

**The gate today: 87 contrast pairs, all AA** — text ≥4.5:1, non-text ≥3:1, the six focus-ring composite pairs included. **807/807 tests** across 65 files.

## 5. The captures index

- `docs/assets/2026-12-26-d0-baseline-*` — the pre-programme baseline (16).
- `docs/assets/2026-12-27-d1-*` — the dark rework's record (16, both themes).
- `docs/assets/2026-12-27-d2-*` — the spacing record + the 44-vs-46 A/B pair (20).
- `docs/assets/2026-12-28-d3-*` — the rollout's pixel-identity proof (16).
- `docs/assets/2026-12-26-d4-*` — **the verification matrix (32)**: the 16 scenes + the adoption seats' runtime records + the hover/focus/disabled state matrix (the D5 VLM input set).
- `docs/assets/2026-12-26-d5-manager-{light,dark}-after.png` — this round's after-states (the shared-row fix visible).
- `docs/design-system/d5-vlm-findings.json` / `d5-vlm-summaries.json` — the raw VLM log (213 findings, per-capture).

## 6. The documented seats the owner should know about

- **The light CTA disabled label at 2.4:1** — the physics of white-on-blue dimming; the shape (filled button) carries the state. Documented §189.
- **The decorative 1px lines** — 38 pairs measured at 1.2–2.6:1, decorative by construction (every essential boundary rides a ≥3:1 signal by other means). One token-file edit away if the owner wants 3:1 lines; the numbers are on record.
- **The masked last-4 tails** — a setting (`showLast4`), on in the harness, off-able by the user; SPEC §5.2.
- **The green Save-family CTAs** — the established idiom (§161); the VLM preferred blue; the app's rule stands unless the owner overrules.
- **The name-lane tightness at the 336px default list** — measured; the shared-row invisibility is fixed; general tightness is the density trade-off (the owner can drag the column to 560px).
- **The harness dev bar in captures** — never ships; it lives only in `dev-harness.html`.

## 7. Exit criteria (D5)

- ✅ VLM pass complete over the 32-capture set, its log recorded (findings/severity/region/evidence/correction; the pixel-disproven reads logged per the D1 precedent).
- ✅ The genuine defect fixed and re-verified (after-captures + 807/807 + 87/87).
- ✅ This owner report written.
- ✅ Every guard green (807/807 tests, 87/87 contrast, four lints, build).
- ✅ No mobile work — **M0 stays BLOCKED until the owner reviews and accepts this report.**

The desktop programme (D0–D5) is complete pending the owner's review.
