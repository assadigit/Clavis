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
9. **Audit the separator hairlines (the post-D5 addition, desktop v1.51.1 / desktop DECISIONS §192, owner's 455.png report):** find the mobile token(s) that draw the 1px lines BETWEEN list items (list rows, setting rows, member lists — NOT structural borders), measure each against its real surface in BOTH themes, and flag any that over-contrast. The desktop's measured rule: a between-item hairline must stay under the raised-surface tier and hold roughly the light theme's own relative step (~1.1–1.2:1, a ≤6% relative jump); the desktop's dark hairline at 1.26:1 / +59% read as "visual clutter and noise" to the owner and was stepped down (#2A3444 → #222C3A on panel #1B232F). Record the mobile numbers in the parity matrix — M1 decides the fix from the audit's evidence.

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
