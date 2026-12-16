# Session 2 — Copy-Ready Initiator Prompt

> Copy everything in the block below into a fresh session. Do not edit it before pasting.

```text
Read AGENTS.md in the repo root first and follow it for the whole session.

You are continuing the Clavis UI/UX Refinement project (Session 2 of 10). This is the repo assadigit/Clavis (desktop). Read, in order, before any coding:
1. AGENTS.md (repo root).
2. Clavis-UIUX-Refinement/specs/MASTER-SPEC.md, Clavis-UIUX-Refinement/agent-rules/AGENT-RULES.md, Clavis-UIUX-Refinement/visual-concepts/VLM-VERIFICATION.md, Clavis-UIUX-Refinement/templates/PROJECT-PROGRESS.md.
3. docs/audits/2026-12-17-uiux-refinement-s1-audit.md (the Session 1 audit — the search root cause and the roadmap you are executing).
4. docs/HANDOFF.md (top section = S1), CHANGELOG.md (top entry), docs/DECISIONS.md (§133).
5. git status / git log — resume from the current state; never redo completed work. S1 landed commit 02c517d (audit docs + the extracted package + baselines; zero code changes).

Session 2 objective — "search engine semantics repair + the harness popup mount". Bounded scope, four milestones:

M1 — Dev-harness Mini-mode mount. Extend frontend/src/dev-harness-entry.tsx (harness config: vite.harness.config.ts, entry dev-harness.html) with a second mount that renders the real Popup (popup.tsx / popup-root.tsx flow) against the same in-memory FAKE vault and mocked Wails runtime, including a "Redact content from search" toggle and a simulated contentMatches delay control. Why: the popup currently has no browser-runnable baseline; every later session's VLM gate needs it. Acceptance: popup renders Recent-first empty state, drills into groups/folders, copies (mocked), keyboard nav works; fake data only.

M2 — Engine semantics repair, SYMMETRIC in both mirrors. Tighten tier-1 matching in frontend/src/lib/clavis/search.ts AND internal/search/search.go (they are documented mirrors — keep them byte-equivalent in behavior):
- A word shorter than 3 characters must match only as a prefix (of name) or exact name; subsequence tier is closed to 1-2 char words.
- Subsequence matching gains a coverage floor (e.g. the matched word must cover >= ~25-33% of the field's runes) OR a contiguity bias — pick the simplest rule that makes "gh" find "GitHub token" while "graf" stops matching the Credentials-file document; document the rule in both file headers and docs/SPEC.md §5.1.
- CONTENT matching (ContentMatches Go + the harness mirror in dev-harness-entry.tsx + the frontend merge in searchEntries) matches a word only as a token prefix/whole-token-includes inside the content — never an unbounded cross-token subsequence. Secret values stay in the Go-side index ONLY if they already are; do not expand what crosses the envelope (ids only, ever).
- Empty query, #tag/@folder filters, tiers 3/2/1, AND semantics, Recent restoration: all preserved byte-for-byte.
Acceptance: query "f" no longer returns all rows; "graf" returns the Grafana-related entries and NOT the unrelated documents; "ghtk" still finds GitHub token; no-results state still works.

M3 — Selection stability + async ordering. In popup.tsx: make selection row-keyed (follow the selected row id, not the array index) so async content-id merges and row insertions cannot move the highlight; keep ArrowUp/Down/Enter/→/←/Esc/Backspace semantics exactly; ensure the "copied" row feedback still targets the right row. In entry-list.tsx: keep the flat list stable under late merges (no mid-list reordering of already-rendered rows within one query).

M4 — Regression tests + gates. Add vitest pins: single-letter/short-word filtering; content match scope (the graf case with the harness's fake data); delayed-contentMatches race (list must not reorder under the user; stale ids never merge); row-keyed selection. Add/extend Go tests in internal/search mirroring the same rules (go test ./internal/... must run green — obtain a Go toolchain locally if possible; if not, push and rely on CI ci.yml, and report honestly which you did). Run: bun run build, bun run test, bun run lint:tokens, bun run check:contrast, and the Go gates you can. VLM: capture popup Light/Dark Recent state, query state, no-results state from the extended harness with FAKE data only; store under docs/assets/2026-12-17-s2-*.png; report discrepancies.

Non-negotiables: Ctrl+Shift+Space unchanged; Mini-mode stays Recent-first, one-click copy (no confirmation), Open Clavis always visible; never expose secret values or secret-derived text in UI, logs, tests, fixtures or screenshots; no vault-format or dependency changes; no feature removals; engines stay mirrored; stay in scope (no visual redesign this session — UI states are S3/S4).

Session end: update Clavis-UIUX-Refinement/templates/PROJECT-PROGRESS.md, docs/HANDOFF.md, CHANGELOG.md, docs/DECISIONS.md (add-only); commit coherent work to main and push (standing approval per AGENTS.md §5; never force-push); report honestly — completed/remaining, tests run with results, VLM findings, commit hash + push status, estimated overall completion, and the complete copy-ready Session 3 prompt (Manager search UI — dedicated results state, Obsidian-style highlighting, snippets, match-type labels, counts, explicit no-results; per MASTER-SPEC "Manager search UI").
```
