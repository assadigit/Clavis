# Clavis UI/UX Refinement — Master Specification
Version 1.0. Approved direction; implementation details require repository audit.

## Mission and design direction
Refine Clavis in the **Refined Bitwarden** direction: preserve the familiar Clavis identity and workflows, improve hierarchy, spacing, density, typography and interaction states. Substantially improve individual components only where the current design is inefficient. Do not redesign everything or remove features for visual simplicity.

## Scope
### Desktop Manager
- Improve folder hierarchy, spacing, typography, item-row density and visual hierarchy.
- Keep familiar navigation/library structure.
- Reduce persistent visual noise from drag handles and infrequent actions.
- Detail sidebar is quick-view/quick-edit, not a full editor.
- Preserve credential/document editor capabilities.

### Desktop Mini-mode — high priority
- Preserve activation shortcut exactly: **Ctrl + Shift + Space**.
- Keep Recent items prominent; user relies on them daily.
- Clicking an item immediately copies its value. Do not add a confirmation or Enter-to-copy requirement to mouse interaction.
- Keep **Open Clavis** permanently visible and prominent; it opens the full Manager. Never hide it in a menu.
- Keep popup compact and fast; it is not a miniature Manager.
- Preserve existing keyboard navigation; inspect before changing key mappings.

### Android — conservative polish only
- Android is a full-featured companion/port, but user explicitly does NOT want a mobile redesign.
- Preserve its visual identity, navigation, layouts, gestures and established workflows.
- Apply only relevant component-level polish: remove duplicate Copy controls, compact rarely used settings, reduce unnecessary explanatory text, improve local spacing, and fix search behavior if applicable.
- Do not transplant desktop sidebars/layout/navigation onto Android.
- Discover the Android source/repository and build/test process. If separate, document exact findings; do not silently omit it.

## Search: critical functional repair + UX redesign
Search is reported broken in Manager and Mini-mode: queries apparently do not filter correctly, unrelated/random items remain visible or selected, and there is no trustworthy query context. Treat this as a functional defect.

### Investigate before patching
Trace input state → query normalization → dispatch → matching/ranking → result IDs → rendering → selection. Inspect shared Go search/index logic and both frontend consumers. Determine whether root cause is core search, frontend integration, stale state, async races, result mapping or selection. Reproduce with deterministic safe fixtures. Do not assume the backend is wholly broken or correct.

### Shared semantics
- Manager and Mini-mode use consistent matching rules/source of truth.
- Preserve intended searchable scope: names, notes, document contents, values and custom fields, subject to security and current semantics.
- Live results, accurate counts where practical, clear loading/empty/no-results/error states.
- No stale responses overwriting newer queries.
- No unrelated/random rows or arbitrary selection.
- Empty query restores intended Recent/browse state.

### Manager search UI
- Dedicated, clearly identifiable search-results overlay/state; do not leave ordinary folder list looking unchanged.
- Query remains visible.
- Obsidian-inspired highlighting of matched terms in names and safe snippets.
- Show contextual snippets and match location/type where known (Name, Note, Document, Custom field, Value).
- Clicking a result opens that item in the right sidebar.
- Explicit no-results state.

### Mini-mode search UI
- Empty query retains Recent-first behavior.
- Typing transitions to real query results.
- Compact match highlighting/context.
- Clicking a result immediately copies its value.
- Open Clavis remains visible in Recent and search states.

### Secret handling
- Secret values may participate in matching if safe and consistent with existing semantics.
- Never reveal secret values, matched secret substrings or snippets derived from secrets in UI, tooltips, accessibility labels, logs, diagnostics or screenshots.
- If a match occurs only inside a secret value, show item name and neutral text such as “Matched in secret value”; never show matched text.
- Preserve masking, clipboard privacy and Copy payload behavior. Test privacy explicitly.

## Manager hierarchy and item rows
Approved:
- Copy always visible and prominent.
- Expand always visible; it opens the full modal editor.
- Move and Favorite are rare actions: show on hover/focus, not permanently.
- Drag handles hidden until hover/focus or appropriate reorder mode; preserve drag/drop.
- Clicking an item opens it in the right sidebar.
- Folder counts compact and easy to scan, close to folder heading.
- Reduce excess gap between folder heading and count (e.g. “Prompts” / “4 entries”).
- Improve indentation, spacing and grouping.
- Hover-only actions must also be keyboard-focus accessible.
- Preserve tree expand/collapse, ordering and folder/group semantics.

## Detail sidebar: quick-view/quick-edit
- Clicking displayed item title activates inline title editing.
- Title is not permanently an input; show subtle hover/focus affordance.
- Focus automatically. Enter commits; Escape cancels. Outside-click follows existing safe save semantics; never silently lose edits.
- Keep separate Name input in full editor; inline editing supplements it.
- Keep one prominent Copy action. Remove duplicates only after verifying they truly duplicate the same behavior.
- Saving feedback should be unobtrusive; avoid a large permanent Saved button if equivalent quiet feedback is possible.
- Preserve useful overflow actions.

### Credential
- One prominent Copy button only; remove redundant duplicate controls.
- Preserve Reveal, Secret, Shared, Favorite and all security behavior.
- Reduce verbose helper text and vertical overhead without obscuring meaning.
- “Value visibility in the app” has Masked / Partial / Full and is rarely used. Preserve all three states and persistence, but hide the segmented control behind a compact expandable disclosure. Collapsed row displays current mode (e.g. Masked). It is not a binary toggle.
- Selecting a mode updates the existing setting; do not conflate with Secret or clipboard behavior.

### Document
- Preserve Plain text / Rich text, formatting toolbar, stats, Save document, Copy formatted, Cancel and full editor.
- Preserve byte-exact plain-text behavior and rich-text formatting semantics.
- Targeted spacing, typography, borders and responsive sizing only.
- Preserve unsaved-change/discard guard and save semantics.
- Remove redundant copy controls only where genuinely identical.

### Overflow menu and custom fields
- Keep Copy all as markdown, Export JSON (backup-safe), Export Markdown, Export Text, Delete group and existing behavior.
- Remove orange explanatory text “Contains your real value in plain text.” Do not replace with another prominent warning. This is text-only cleanup; preserve export functionality.
- Preserve custom-field add/edit/remove and group-copy/export behavior.
- Empty state should be compact (e.g. “No custom fields”) with Add field action; remove unnecessary explanatory paragraphs from default view.

## Visual system
- Preserve existing Clavis brand and blue accent unless source audit establishes otherwise.
- Light and Dark themes both receive equal desktop refinement.
- Inspect existing design tokens and use them as source of truth.
- Tune surfaces, borders, contrast, selected/focus/hover/disabled states, popovers and overlays in both themes.
- Avoid unrelated accent colors/decorative gradients.
- Accessible contrast and keyboard focus; avoid layout shifts on hover.

## Android boundaries
- Conservative refinement only; preserve mobile layout/navigation/gestures.
- One prominent Copy where duplicate controls are identical.
- Hide rarely used three-state visibility behind compact disclosure showing current state.
- Reduce verbose helper/empty-state text and excessive spacing where clearly beneficial.
- Keep touch targets accessible.
- Fix search defects and apply safe highlighting/context where feasible.
- No broad redesign or desktop UI transplant.

## Non-goals / regressions prohibited
Do not change copy payloads, group-copy formats, export/import formats, backup behavior, clipboard privacy, masking, secret handling, shared credentials, favorites, tags, custom fields, drag/drop, keyboard navigation or recent ordering without explicit approval. Do not change Mini-mode shortcut, remove Open Clavis, redesign Android, replace design system wholesale, commit secrets or real vault data. Generated concepts are directional; written requirements win where conflict exists.

## Repository audit — Session 1
Public README describes Windows 10/11 tray app, Go/Wails v3, React/TypeScript/Vite, `internal/search`, `internal/service`, `frontend/`, `frontend/src/design-tokens.css`, `docs/SPEC.md`, `docs/DEVELOPMENT.md`, `docs/ENGINEERING_NOTES.md`, `AGENTS.md`, `CHANGELOG.md`. Verify all in checked-out branch; do not assume.
1. Inspect git status, branch, remotes, recent commits and uncommitted changes. Preserve user work.
2. Read AGENTS.md, README, changelog, docs/specs, dev notes, tokens, tests.
3. Map components and feature behavior.
4. Locate Android source/repo and build/test workflow.
5. Capture safe baseline screenshots Light/Dark and relevant window sizes.
6. Reproduce search defect with privacy-safe fixtures.
7. Trace search root cause.
8. Propose 5–15 sessions with objectives, dependencies, acceptance criteria and VLM gates.
9. Add progress tracker and changelog plan.
Do not implement the whole project in Session 1.

## Testing and VLM
Functional tests: existing/nonexistent/partial/multiword queries; name/note/document/custom-field/value matches; secret search privacy; rapid query changes/race conditions; empty query; Manager result opens sidebar; Mini-mode result copies; Recent ordering; Open Clavis from all states; Ctrl+Shift+Space; folder tree and keyboard/drag/drop; copy credential/document/group/custom fields; visibility persistence; title inline edit commit/cancel/outside-click; import/export/backup/clipboard privacy; Android regressions.
VLM: actual app screenshots, safe fixtures only. Compare Manager, Mini-mode (including Open Clavis), search result/highlight/no-results/secret-match, credential/document sidebar/editor, Light/Dark. Android compared to its own pre-change baseline, not desktop concept. Inspect normal, hover, keyboard focus, selected, disabled, expanded and empty states at relevant sizes/DPI. Report and fix material mismatches. VLM does not replace tests/accessibility.

## Multi-session execution and Git
Target 5–15 sessions; determine exact count after audit. Each session:
1. Read progress, changelog, prior handoff and inspect Git state.
2. Confirm branch/dirty tree; preserve user changes.
3. Implement bounded objectives.
4. Run relevant unit/integration/build tests.
5. VLM-check affected UI and fix material regressions.
6. Update changelog and progress/handoff.
7. Commit coherent work and push to correct remote/branch if permitted.
8. Report hash and push status honestly.
Never force-push, rewrite history, delete branches or deploy/release without explicit authorization. Never claim tests/push/VLM occurred unless they did.

### Mandatory session-end report
Session/objective; completed work; tests and results; VLM states/findings/fixes; commit hash/push status; known risks; estimated overall completion and remaining sessions/effort; next objectives/dependencies; complete copy-ready next-session prompt. Next prompt must resume from current state/changelog/handoff, never restart completed work.

## Final acceptance
All approved requirements implemented or evidenced as blocked; search correct across Manager/Mini-mode and Android where applicable; Mini-mode preserves Recent, one-click copy, Open Clavis, Ctrl+Shift+Space; redundant Copy removed only when truly redundant; visibility disclosure preserves three states; Light/Dark verified; Android remains recognizably the same app; security and regression tests pass; VLM comparisons complete; docs/changelog/handoffs current; work committed/pushed where possible; final report lists known issues.
