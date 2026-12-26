# D4 — Desktop Automated, Contrast & Accessibility Verification

**Scope:** Test coverage, gates and fixes only. Avoid adding visual features.

## Agenda
1. Review current `docs/DEVELOPMENT.md` commands and CI.
2. Update token lint coverage for any new token source/aliases.
3. Update contrast script pair list for every real text/background and non-text control pair.
4. Verify alpha colors against composited surfaces where used.
5. Verify status fills with inverse text, muted text, selected states, focus rings, control borders, switch track/thumb.
6. Run axe accessibility tests across major screens.
7. Run frontend tests, type/build, Go tests and static checks per current repository guidance.
8. Fix regressions without disabling or weakening existing gates.

## Checkpoints
- C4.1: Test command inventory and baseline documented.
- C4.2: Token lint catches unauthorized literals.
- C4.3: Contrast gate covers actual token combinations and passes.
- C4.4: Axe tests pass or pre-existing exceptions are explicitly documented with evidence; no new exceptions without reason.
- C4.5: Frontend tests/typecheck/build pass.
- C4.6: Go tests and required static checks pass on supported environment.
- C4.7: CI run verified on pushed commit.
- C4.8: Test report, commit/push complete.

## Desktop commands to verify against current package scripts
- `cd frontend && bun run lint:tokens`
- `cd frontend && bun run check:contrast`
- `cd frontend && bun run test`
- `cd frontend && bun run build`
- `go test ./internal/...` or repository-prescribed full Windows test command
- `gofmt -l .`
- `go vet ./...` where supported
Use the live development guide as source of truth; do not blindly assume these commands remain unchanged.

## Exit criteria
Automated gates are meaningful, cover the new combinations, and pass. No gate may be bypassed to claim success.
