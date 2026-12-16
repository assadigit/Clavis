# Project Progress
- Current session: 2 complete (S1 audit + roadmap; S2 engine + harness); next: S3
- Overall completion: ~20% (S1 audit/roadmap + S2 engine repair/harness done; UI work 0%)
- Planned sessions: 10 total (S1–S2 done; S3–S10 remaining; within the 5–15 target)
- Current branch: main
- Last commit: S2 the engine+harness round (the semantics repair in both mirrors + the Mini-mode harness mount + the row-keyed selection + the regression pins and VLM captures — see CHANGELOG / HANDOFF for the hashes)
- Last push: 2026-12-17 (S2 code + tests + six popup VLM assets + the four ledger docs)
- Current phase: Engine semantics + harness — COMPLETE; entering S3 (the Manager search UI)

## Completed
- Scope and decisions captured (MASTER-SPEC, AGENT-RULES, VLM-VERIFICATION read in full).
- S2 (M1): the dev harness renders the REAL Popup against the FAKE vault (the "Redact content from search" toggle, the contentMatches delay slider 0–2000 ms, the Dark toggle, `?mode=popup` clean captures; controls anchored to the viewport bottom after the overlap find).
- S2 (M2): the semantics repair, symmetric TS+Go — the SHORT-WORD GUARD (1–2 runes: name prefix/exact only), the COVERAGE FLOOR (subsequence ≥ 1/4 of field runes), the CONTENT TOKEN RULE (token prefix / whole-run-in-token / segment walk; the cross-token scatter CLOSED; ids-only envelope untouched). Documented in both file headers + SPEC §5.1; choices in DECISIONS §134.
- S2 (M3): the popup selection is ROW-KEYED (kind:id, nearest-survivor fallback) — the async merge can no longer steal the highlight; the EntryList holds the first-painted order within a query and appends late-merged rows.
- S2 (M4): 7 new frontend pins (search-s2, popup-s2) + Go mirrors (s2_test.go + the closed scatter cases) + the tightened old expectations; gates green (tsc+vite, 347/347, token lint, AA 30/30; Go via CI on the push); six VLM captures re-shot clean and verified (Light/Dark × Recent/graf/no-results): `docs/assets/2026-12-17-s2-popup-*.png`.
- Visual concept board supplied and VLM-reviewed (directional only).
- S1: repository + git state audited (clean tree, main @ the zip upload; v1.30.3/v0.30.3 live).
- S1: architecture mapped from source (Wails v3 beta.33 + React 19 + Vite 6; two windows; redaction envelope verified).
- S1: package extracted to `Clavis-UIUX-Refinement/` at repo root (the zip was not extracted; now it is — DECISIONS §133).
- S1: Android located — separate repo `assadigit/Clavis-mobile` (Expo SDK 58 + RN + TS, bun workspaces, per-version release workflows, v0.30.3 live).
- S1: search defect reproduced + root-caused (over-permissive tier-1 subsequence on metadata AND content; index-based popup selection + async content-merge instability; zero query context affordances). Engine sound; semantics + UX at fault. See `docs/audits/2026-12-17-uiux-refinement-s1-audit.md`.
- S1: baseline screenshots captured + VLM-reviewed (Manager Light/Dark, sidebar item, search state — fake fixtures only): `docs/assets/2026-12-17-s1-*.png`.
- S1: 10-session roadmap with checkpoints/tests/VLM gates defined.

## Remaining
- S3: Manager search UI (dedicated state, highlighting, snippets, match types, counts, no-results, secret-safe).
- S4: Mini-mode search UI + behavior (Recent-first, one-click copy, Open Clavis, keyboard nav).
- S5: Manager hierarchy + item rows (density, inline counts, hover-only rare actions, drag affordances).
- S6: sidebar quick-view/quick-edit (inline title edit, one Copy, visibility disclosure).
- S7: editors + overflow/custom-fields polish (orange subtitle removal, compact empty state).
- S8: visual system pass Light + Dark (tokens, states, AA, no layout shift).
- S9: Android conservative polish in `assadigit/Clavis-mobile` (own baseline; mirrored search fix).
- S10: final acceptance + lockstep release + known-issues report.

## Risks
- Go toolchain still not present in the sandbox — the S2 Go half was CI-verified on the push (green); every later Go-touching session does the same (or installs a local toolchain).
- S2+ sessions must prefer guard-clearing words when pinning popup/search behavior against FAKE fixtures ("FAKE"-prefixed names push real words off position 0) — the arithmetic should be documented in each pin (the "git" lesson, DECISIONS §134).
- Popup/Mini-mode has no dev-harness mount yet (S2 builds it); Android baseline pending (S9).
- AGENTS.md "single agent-rules file" vs the package's `agent-rules/AGENT-RULES.md` — coexisting by owner instruction this round; merge/retire decision at project end (DECISIONS §133).
- Version naming for the release pair is the owner's call (§127); recommended default: stair-step v1.31.0/v0.31.0.
