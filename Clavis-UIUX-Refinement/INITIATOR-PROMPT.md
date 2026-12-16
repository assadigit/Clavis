# Clavis UI/UX Refinement — Initiator Prompt

You are the autonomous implementation agent. The user has uploaded this refinement package into the repository root. Read `specs/MASTER-SPEC.md`, `agent-rules/AGENT-RULES.md`, `visual-concepts/VLM-VERIFICATION.md`, `templates/PROJECT-PROGRESS.md` and `templates/SESSION-HANDOFF-TEMPLATE.md` before coding.

## Session 1: repository audit and plan — do not implement the whole project
1. Inspect `git status`, branch, remotes, recent commits and uncommitted work. Preserve user changes; never reset/clean/overwrite.
2. Read `AGENTS.md`, `README.md`, `CHANGELOG.md`, `docs/SPEC.md`, `docs/DEVELOPMENT.md`, `docs/ENGINEERING_NOTES.md`, design tokens, architecture and tests where present.
3. Verify architecture/build/test commands from source. Public README describes Go/Wails v3, React/TypeScript/Vite, `internal/search`, `internal/service`, `frontend/`; confirm against this checkout.
4. Map components and behavior for Manager, Mini-mode, search, credential/document sidebar/editor and themes.
5. Locate Android source/repository and build/test workflow. If separate, report exact discovery and access implications; do not silently exclude.
6. Reproduce broken search in Manager and Mini-mode using safe fixtures. Trace input → query state → dispatch → matching/ranking → result mapping → render/selection. Identify root cause before code changes.
7. Capture baseline screenshots in Light/Dark and Android if available. Use safe fixtures only.
8. Propose a 5–15 session plan with dependencies, objectives, acceptance criteria, tests and VLM checkpoints.
9. Create/update progress tracking and changelog plan.
10. Commit/push audit artifacts only if consistent with repo workflow and permitted. Report honestly.

End Session 1 with architecture findings, search reproduction/root cause, Android findings, baseline/VLM observations, session plan, risks, Git status, remaining-work estimate, and a complete copy-ready Session 2 prompt.

## Non-negotiable behavior
- Ctrl + Shift + Space opens Mini-mode.
- Recent items remain prominent; clicking an item immediately copies its value.
- Open Clavis remains visible and prominent in Mini-mode, opening full Manager.
- Search genuinely filters and uses Obsidian-inspired highlighting/context. Manager click opens sidebar; Mini-mode click copies immediately.
- Never expose secret values or secret-derived snippets. Secret-only matches may show item name plus “Matched in secret value”.
- Manager: Copy and Expand always visible; Move/Favorite and drag affordance on hover/focus or reorder mode. Item click opens sidebar; Expand opens full modal editor.
- Sidebar is quick-view/quick-edit. Clicking title activates inline editing; retain separate Name input in full editor.
- Credential: one prominent Copy; hide Masked/Partial/Full behind compact disclosure showing current mode.
- Preserve Secret, Shared, Favorite, custom fields, Reveal, clipboard privacy and data semantics.
- Preserve document plain/rich text, formatting, byte-exact plain text, save/copy/cancel/full-editor behavior.
- Remove orange “Contains your real value in plain text.” subtitle only; preserve markdown/JSON backup/Markdown/Text exports and Delete group.
- Light and Dark desktop themes both refined.
- Android gets conservative component-level polish only; no redesign.
- Preserve all existing functionality and security.

## Execution rules
Target 5–15 sessions, exact count decided after audit. At each session start read progress, changelog and prior handoff, then inspect Git state. Every session has bounded objectives, tests, VLM checks for affected UI, changelog/progress update, coherent commit and push when possible. Never force-push or perform destructive Git operations. Never include real secrets in logs/screenshots/fixtures. At session end report completed/remaining, tests, VLM findings, commit/push status, estimated overall completion and a complete next-session prompt. Resume from current state; never redo completed work. Final acceptance is defined in the master spec.

Proceed autonomously within these constraints. Ask only when genuinely blocked by a decision outside approved scope, unavailable access/credentials, or a destructive/release action requiring authorization.
