# M3 — Mobile Accessibility, Automated Gates & Regression

**Scope:** Verification and test coverage for mobile.

## Agenda
1. Review current package scripts and CI gates.
2. Extend token lint and contrast checks to all new semantic combinations.
3. Test text and icon contrast in both themes.
4. Test touch targets, accessibility labels/roles, focus/reading order and screen-reader semantics where supported.
5. Test dynamic font sizing and text wrapping/truncation.
6. Test Persian RTL and mixed-direction content.
7. Run typecheck, core parity suite, lint, token lint, contrast gate and app build.
8. Verify no security/core behavior or permission changes.

## Checkpoints
- M3.1: Baseline and command list recorded.
- M3.2: Contrast and token gates pass.
- M3.3: Accessibility checks pass or existing exceptions are documented with evidence.
- M3.4: Typecheck, tests, lint and build pass.
- M3.5: Core parity/security invariants verified unchanged.
- M3.6: CI verified on pushed commit.
- M3.7: Commit/push complete.

## Commands to verify against live package scripts
- `bun run typecheck`
- `bun run test:core`
- `bun run lint`
- `bun run lint:tokens`
- `bun run check:contrast`
- Current documented app build command(s)
Do not assume package scripts remain unchanged; inspect package.json and repository docs.
