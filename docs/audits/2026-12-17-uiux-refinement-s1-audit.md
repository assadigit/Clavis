# UI/UX Refinement — Session 1 Audit (Repository, Search Defect, Android, Baseline)

> Agents: read AGENTS.md in the repo root first, and follow it for this whole task.

Date: 2026-12-17. Scope: the Clavis UI/UX Refinement package (`Clavis-UIUX-Refinement/`, now extracted at the repo root — the owner's upload `Clavis-UIUX-Refinement.zip` was present but NOT yet extracted; extraction done this session, see DECISIONS §133). Session 1 is audit and planning only: **no product code was changed.**

## 1. Git state

- Default branch `main`, HEAD `c9d77e4` ("Add files via upload" — the zip), tree clean, no uncommitted user work. Origin `https://github.com/assadigit/Clavis.git`.
- Other branches: `engineering/hardening-pass`, `feat/library-ux-lockstep` (historical; untouched).
- Desktop app current: **v1.30.3 live** (Release 485227728, both artifacts byte-verified per §132). Mobile twin: **v0.30.3 live** (Release 485247294). Both repos' ledgers (HANDOFF/CHANGELOG/DECISIONS/BUILD_LOG) are current and end at the closed §132/W9 lockstep pair.
- Test baseline re-verified this session on a fresh clone: `bun run test` → **vitest 340/340** (the one unhandled teardown error in `content-search.test.ts` is the documented pre-existing flake, §132). Go toolchain is not present in this audit sandbox; the Go core's green state is taken from the §132 CI record (run 49864106319) and must be re-run in the first code session.

## 2. Architecture map (verified from source, not from README claims)

- **Wails v3.0.0-beta.33** (pinned in `go.mod`) + React 19 + TS5 strict + Vite 6 + Tailwind 4; styling token-driven via `frontend/src/design-tokens.css` (root copy `design-tokens.css`); CI gates: token lint, AA contrast, axe a11y, vitest, Go fmt/vet/test/release-build/govulncheck.
- Two windows: Manager (`manager.html` → `manager-entry.tsx` → `Manager` in `components/clavis/manager.tsx`, three columns: `Sidebar` / `EntryList` / detail `ItemEditor`-or-`GroupEditor`) and the popup (`popup.html` → `popup-entry.tsx` → `PopupRoot` → `Popup` — the "Mini-mode"). Cross-window sync: `clavis:manager-shown` + `clavis:data-changed` events + visibilitychange refetch.
- Pure core: `internal/service` (dispatcher GetState/Dispatch — 43 verbs), `internal/store` (vault, atomic writes, backups, trash, undo), `internal/search` (Go mirror of the TS engine), `internal/exchange`, `internal/clipboard` (privacy formats), `internal/system`, `internal/updater`, `internal/popupmath`.
- Redaction envelope: values never cross to the webview (state snapshot is value-redacted; `getValue`/`getGroupDocument` fetch on demand; `contentMatches` returns **ids only**).
- Build flow (from DEVELOPMENT.md, verified): `cd frontend && bun install && bun run build` (tsc+vite) → `go test ./internal/...` → `GOOS=windows GOARCH=amd64 CGO_ENABLED=0 go build -tags production …`. Release via tag `vX.Y.Z` → `release.yml` (windows-latest, NSIS + portable exe, five-place version guard).
- **Dev harness** (`vite.harness.config.ts` + `dev-harness.html` + `src/dev-harness-entry.tsx`): the real Manager in a plain browser against an in-memory FAKE vault (Wails runtime mocked). It is the VLM/verification vehicle. **Gap: it mounts only the Manager — the popup (Mini-mode) has no harness mount.**

## 3. The search defect — reproduced, root-caused

The owner's report (MASTER-SPEC "Search is critical functional repair"): queries don't filter correctly, unrelated/random items stay visible or get selected, no trustworthy query context. Reproduction in the live harness (fake fixtures — privacy-safe):

- **R1 — "no visible filtering" for short queries.** Query `f` (single letter) returns **all 8 live rows**. Root cause: tier-1 matching accepts a word as a case-insensitive *subsequence* of *any* indexed field (`wordTier` in `lib/clavis/search.ts`, mirrored in `internal/search/search.go`). A 1–2 letter word is a subsequence of nearly every name/key/note/tag/field-name. Filtering is *correct per the documented algorithm* but *useless as filtering* at short lengths.
- **R2 — unrelated rows in results.** Query `graf` returns 4 rows: the intended `FAKE Grafana token` **plus three unrelated entries** (`FAKE Credentials file` doc, `FAKE Launch brief` rich doc, `FAKE Lighthouse prompt`) — because the §71 W2 *content* pass (`contentMatches`, Go + harness mirror) applies the same unbounded subsequence rule to full contents (values, custom-field values, whole documents). Any 4 letters appearing in order anywhere inside a 400-char document match (in the fake doc: `g`(github) … `r`(Cloudflare) … `a`(API) … `f`(abcdef)). Tier 1 = "note-like hit", so these rank beside real hits with **no indication of why they matched**.
- **R3 — async list instability ("random selection").** `useContentIds` fires one Go `contentMatches` call per keystroke; ids merge in a **second render pass** after the promise resolves (seq-guarded, so no stale overwrite — but rows insert/reorder *after* the first paint). The popup's selection is **index-based** (`selIdx = Math.min(sel, rows.length − 1)` in `popup.tsx`), not row-keyed, so when rows change under the user the highlighted row changes without input; the Manager flat list likewise re-renders with tier-1 rows appended mid-list. Perceived as "unrelated/random items remain visible or selected".
- **R4 — no query context anywhere.** No match highlighting, no snippets, no match type/location labels, no live result count, no visible query state distinct from the normal list (the Manager's tree silently swaps to a flat list — same chrome, so users can't tell they are "in search"). The only no-results affordance is one muted text row. This is the "no trustworthy query context" complaint.
- **What is NOT broken:** AND semantics, #tag/@folder filters, ranking tiers, empty-query Recent/browse restoration, the no-results state for impossible queries (`zzzzq` → "Nothing found — try another word."), and privacy (ids-only content pass; values never cross the envelope; there are no snippets today, hence nothing secret-derived to leak).

**Root-cause statement:** the engine is *functionally sound but semantically over-permissive at tier 1* (subsequence over unbounded metadata + content text), the integration *lacks selection stability* (index-based selection + async merge), and the presentation *lacks any search affordances* (no highlighting/context/count/state). Fix must land symmetrically in BOTH engines (`lib/clavis/search.ts` + `internal/search/search.go` — they are documented mirrors and mobile keeps a third copy in `packages/core/src/search`).

## 4. Android — discovery and access

- **Separate repo: `assadigit/Clavis-mobile`** (public, default branch `main`, HEAD `69529ae`, v0.30.3). Expo SDK 58 + React Native + TypeScript, bun workspaces (`packages/core|app|strings|tokens`, `modules/clipboard-html`), vitest parity suite (549/549 at §129 record), token/contrast gates, `scripts/build-all.sh` on a GitHub Actions windows…linux runner via per-version `release-v0.3x.yml` workflows (current armed: `release-v0.30.3.yml`), signed arm64 APK, `keys/release.jks` keystore in-repo.
- The core search engine is ported 1:1 (`packages/core/src/search/search.ts` + tests) — the same permissiveness profile exists there; conservative, symmetric fix only (spec: "fix search behavior if applicable", "no redesign").
- Access: public clone works without a token; the owner provided a repo-selected PAT for pushes (used this session for the audit push; not stored anywhere — see §6).
- Per MASTER-SPEC: Android gets conservative component-level polish only; it is compared against **its own** baseline, never the desktop concept board.

## 5. Baseline captures (safe fixtures only)

VLM-verified screenshots in `docs/assets/` (all FAKE harness data; no real vault data was ever rendered):

- `2026-12-17-s1-manager-light.png` / `2026-12-17-s1-manager-dark.png` — Manager, Light + Dark. Confirms the spec's noise findings: persistent drag grips on every row, permanently visible Copy/Favorite/Expand clusters on every row, heavy name truncation, folder counts as separate subtext lines.
- `2026-12-17-s1-sidebar-item-light.png` — sidebar detail for a selected item: `Name` is a permanent `<input>` (not click-to-edit), "Value visibility" Masked/Partial/Full radio group always exposed, one "Copy value", "Full editor" buttons.
- `2026-12-17-s1-search-graf-flat-list.png` — the Manager search state for `graf` (R2 above): indistinguishable chrome from browse mode, no highlighting/count/snippets.
- **Not yet captured (honest gaps):** Mini-mode/popup baseline (harness mounts only the Manager — harness extension is Session 2's first task) and Android baseline (needs the mobile repo's own harness/emulator captures in its repo — Session 9's first task). Concept board: `Clavis-UIUX-Refinement/visual-concepts/clavis-concept-board.png` reviewed via VLM — directional reference for the search-results state (query chip, count, "Sort by: Relevance", yellow match highlighting, snippets, empty state), Mini-mode (Recent + "See all →", footer keycaps, prominent blue "Open Clavis"), light+dark desktop, conservative Android panels.

## 6. Git/tracking actions this session

- Extracted the uploaded package to `Clavis-UIUX-Refinement/` at the repo root (the owner's stated intent; recorded in DECISIONS §133 alongside the AGENTS.md "single agent-rules file" tension — the package's `agent-rules/AGENT-RULES.md` is kept as the owner's uploaded file, not merged into root `AGENTS.md` this session).
- Wrote this audit; updated the package's progress tracker (`Clavis-UIUX-Refinement/templates/PROJECT-PROGRESS.md`), `docs/HANDOFF.md`, `CHANGELOG.md`, `docs/DECISIONS.md`.
- Committed and pushed the audit artifacts to `main` (docs + assets only; zero code changes; credentials used for the push but never stored or printed).

## 7. Session roadmap (10 sessions total; S2–S10 remaining)

Per MASTER-SPEC execution rules — bounded objectives, tests + VLM gates per session, ledger updates, coherent commit, honest reporting. Version discipline: this is a UI round — it ships as the next lockstep pair (desktop v1.31.0 + mobile v0.31.0) **only** at the final acceptance session, not per-session; intermediate sessions commit to `main` without tagging.

- **S2 — Harness popup mount + search engine semantics repair.** (a) Extend `dev-harness-entry.tsx` with a Mini-mode mount (the popup against the fake vault) so every later session's VLM gate can cover the popup; (b) tighten tier-1 semantics symmetrically in `lib/clavis/search.ts` + `internal/search/search.go` (short words require prefix; bounded subsequence length ratio; content words match on token-prefix, not unbounded subsequence); (c) row-keyed popup selection (selection follows the row, not the index) + async-merge ordering rules; (d) regression tests: delayed-`contentMatches` race pins, short-query filtering pins, Go+TS mirror parity pins. Gates: vitest, `go test ./internal/...` (Go toolchain required this session), token lint, contrast, harness VLM of popup Light/Dark.
- **S3 — Manager search UI.** Dedicated identifiable search-results state (query chip with clear, live count, "searching…" vs results vs explicit no-results), Obsidian-inspired match highlighting in names + safe snippets, match-type labels (Name/Note/Document/Custom field/Value; secret-only hits → "Matched in secret value" with **no** matched text), result click opens the sidebar. Tests: per-state unit pins + a11y; VLM: search states, both themes.
- **S4 — Mini-mode search + stability.** Recent-first on empty query (preserved), typing transitions to true results with compact highlight/context, one-click copy unchanged (no confirmation), Open Clavis visible in Recent AND search states, keyboard nav preserved, selection stability under async merges, Ctrl+Shift+Space untouched. Tests + VLM both themes; secret-privacy test pins.
- **S5 — Manager hierarchy & item rows.** Row density/tree spacing, folder counts inline with heading ("Prompts · 4"), Move/Favorite on hover/focus only (keyboard-reachable), drag handles hidden until hover/focus/reorder mode (drag/drop preserved), indentation/grouping, focus parity. VLM: normal/hover/focus/selected states.
- **S6 — Detail sidebar quick-view/quick-edit.** Click-title inline edit (Enter commit/Esc cancel/outside-click per existing safe-save semantics; not a permanent input), one prominent Copy, Masked/Partial/Full behind a compact disclosure showing current mode (all three states + persistence preserved), duplicate controls audited before removal, quiet save feedback, overflow actions preserved.
- **S7 — Editors + overflow/custom fields.** Document editor polish (plain/rich, toolbar, stats, save/copy/cancel/full-editor, byte-exactness), credential editor helper-text reduction, remove the orange "Contains your real value in plain text." subtitle only, compact custom-fields empty state + Add field, export/Delete group semantics untouched.
- **S8 — Visual system pass, Light + Dark equal.** Tokens as source of truth, state tuning (hover/focus/selected/disabled), popovers/overlays, contrast AA, no layout shift on hover; full-app VLM sweep + axe gate.
- **S9 — Android conservative polish (Clavis-mobile repo).** Own-baseline captures, duplicate Copy removal, three-state visibility disclosure, verbose text/spacing reduction, search defect fix mirrored in `packages/core`, safe highlighting where feasible, touch targets preserved; mobile repo's own ledgers + release ritual (verify-only stamp unless code changes; if code changes, the full D52 stamp + armed release workflow per its conventions).
- **S10 — Final acceptance + lockstep release.** Full matrix from MASTER-SPEC "Final acceptance", regression sweep (all gates both repos), remaining VLM comparisons, docs/changelog/handoffs current, known-issues list; version stamp + release flights per both repos' rituals.

Dependencies: S2 → S3/S4 (engine + harness first); S3+S4 independent of each other; S5–S8 desktop-only, can interleave; S9 after S2 (engine semantics mirrored) but otherwise independent; S10 last. Estimated effort: ~9 working sessions; risks: Go toolchain availability in this environment (mitigation: GitHub CI runs every push), popup harness fidelity, and Android release-runner constraints.

## 8. Known risks / open items

1. Go toolchain absent in the audit sandbox — Go-side changes must be CI-verified (or a local Go install obtained in S2).
2. AGENTS.md declares itself the only agent-rules file; the package's `agent-rules/AGENT-RULES.md` coexists by owner instruction this round (DECISIONS §133) — merge or retire at project end.
3. Version naming for the release pair (v1.31.0/v0.31.0 stair-step vs shared series) is the owner's call per §127 — asked in the report, default recommended = stair-step, unchanged.
4. Baseline gaps: popup + Android (planned S2/S9 first tasks).
