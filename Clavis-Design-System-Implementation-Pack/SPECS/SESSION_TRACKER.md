# Session Tracker

Update this file at the end of each session. Do not mark a session complete without its exit criteria.

| Session | Scope | Status | Commit | Tests | VLM | Notes |
|---|---|---|---|---|---|---|
| D0 | Desktop audit | COMPLETE | ef3d4d3 (docs/design-system/audit/desktop-current-state.md) | all frontend gates green (773/773 vitest, 61/61 contrast, token lint, string lint, build) | n/a (baseline captures only, 16 screenshots docs/assets/2026-12-26-d0-baseline-*) | audit-only session; no app code changed; Go gates deferred to CI (no Go toolchain locally) |
| D1 | Desktop semantic tokens | COMPLETE | 5933b8c — contract + dark rework in frontend/src/design-tokens.css; record at docs/design-system/d1-token-contract.md | all frontend gates green (783/783 vitest, 81/81 contrast, token lint, string lint, build, harness build) | spot review only (3 seats, dark-focused; VLM proper is D5) — dark mode "cool slate, not charcoal, no navy", emerald restrained, light confirmed unchanged; 16 both-theme captures docs/assets/2026-12-27-d1-* | aliases over legacy names (zero renames); dark success/danger = light's exact fills + white on-text; PAIRS 61→81 (audit gaps closed); 6 pin tests re-pinned + 10 new pins; no spacing work (held for D2); Go gates in CI |
| D2 | Desktop spacing/list | COMPLETE | 7e0db92 | all frontend gates green (796/796 vitest, 81/81 contrast, token lint, string lint, build, harness build) + the 17/17 verification battery (scripts/d2-probe.mjs) | n/a (VLM proper is D5) — 20 pixel-verified captures at docs/assets/2026-12-27-d2-* incl. the 44-vs-46 A/B pair | rows 36→46 (the A/B: 44 = 13 visible rows @1000×680, 46 = 13 — the pack's 46 default stands), headers 42, toolbar 42, tile 34, copy 32, column padding 12/8, group separation 12 — all through tokens; heights deterministic (the squeeze quirk dies); drag/drop + keyboard + aria + the 800×520 floor re-verified |
| D3 | Desktop component rollout | COMPLETE | (this commit) | all frontend gates green (803/803 vitest incl. 7 new D3 pins — the 796 untouched suite green, 81/81 contrast, token lint, string lint, build, harness build) | n/a (VLM proper is D5) — 16 pixel-verified captures at docs/assets/2026-12-28-d3-*: every scene 0.00/255 mean-abs-diff vs the D2 set (a pure name migration, pixel-identical) | alias consumption only (zero value changes, tokens+gate untouched); the two --gray-50 raw-scale escapes die into --surface-elevated (+2 redundant html.solid companions retire); the status-subtle trio adopted at its natural seats (4 standing warnings + the up-to-date line); the suite's pin-frozen seats stay frozen (map: docs/design-system/d3-migration-map.md); Go gates in CI |
| D4 | Desktop accessibility/tests | NOT STARTED | — | — | — | |
| D5 | Desktop VLM/final finish | NOT STARTED | — | — | — | |
| M0 | Mobile audit/parity | BLOCKED UNTIL D5 | — | — | — | |
| M1 | Mobile semantic tokens | BLOCKED UNTIL M0 | — | — | — | |
| M2 | Mobile spacing/components | BLOCKED UNTIL M1 | — | — | — | |
| M3 | Mobile accessibility/tests | BLOCKED UNTIL M2 | — | — | — | |
| M4 | Mobile VLM/final parity | BLOCKED UNTIL M3 | — | — | — | |
