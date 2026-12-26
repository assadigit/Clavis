# M0 — Mobile Current-State Audit & Desktop Parity Map

**Start only after Desktop D5 is complete and accepted.**

**Repository:** `assadigit/Clavis-mobile`  
**Scope:** Mobile audit and planning only. Do not begin visual implementation.

## Agenda
1. Read mobile `AGENTS.md`, `docs/SPEC.md`, `DECISIONS.md`, `BUILD_LOG.md`, `HANDOFF.md`, architecture and current token docs.
2. Inspect current branch, worktree, latest commits, CI and release workflow.
3. Inspect `packages/tokens`, token lint and contrast tooling.
4. Inventory screens, navigation, settings, forms, editors, empty states, list rows, status feedback and modal/sheet patterns.
5. Record current theme and color values; identify existing mobile-specific token semantics.
6. Map each approved desktop semantic role to mobile token role.
7. Identify native platform differences: safe areas, keyboard, touch targets, gestures, scroll, bottom navigation/sheets.
8. Record security and data invariants before any visual work.

## Checkpoints
- M0.1: Desktop D5 completion verified.
- M0.2: Mobile repo instructions/spec/decisions/handoff read.
- M0.3: Existing token and contrast architecture documented.
- M0.4: Mobile screen inventory and baseline screenshots complete.
- M0.5: Desktop-to-mobile semantic parity matrix complete.
- M0.6: Native adaptation plan and risks documented.
- M0.7: Audit committed/pushed.

## Exit criteria
Mobile implementation plan respects current mobile architecture and preserves all security/data invariants. No mobile implementation before this audit is complete.
