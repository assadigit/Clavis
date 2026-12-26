# Test Matrix

## Desktop gates (run from live repository instructions)
| Area | Verification | Required evidence |
|---|---|---|
| Token hygiene | `bun run lint:tokens` (from frontend) | command output + CI |
| Color contrast | `bun run check:contrast` | ratios/pairs report + CI |
| Component accessibility | axe tests via frontend test suite | test output |
| Frontend behavior | `bun run test` | test output |
| Frontend production build | `bun run build` | successful build |
| Go core | `go test ./internal/...` or documented platform command | test output |
| Formatting | `gofmt -l .` | no unexpected output |
| Static analysis | `go vet ./...` where supported | output |
| Runtime | open real desktop app | screenshot + smoke checklist |
| VLM | protocol in VLM_VISUAL_VERIFICATION.md | findings report |

## Mobile gates (run from live repository instructions)
| Area | Verification | Required evidence |
|---|---|---|
| TypeScript | `bun run typecheck` | command output |
| Core parity | `bun run test:core` | test output |
| Lint | `bun run lint` | command output |
| Token hygiene | `bun run lint:tokens` | command output |
| Color contrast | `bun run check:contrast` | ratios/pairs report |
| App build | live documented build command | artifact/build log |
| Runtime | emulator/real device | screenshots + smoke checklist |
| Security invariants | inspect unchanged relevant code/tests | evidence in report |
| VLM | protocol in VLM_VISUAL_VERIFICATION.md | findings report |

## Visual regression cases
- Light and dark themes.
- Brand blue active/selected/focus states.
- Success green on/off/success states.
- Warning, danger and info states.
- Main background vs sidebar/list/detail/elevated surfaces.
- Text primary/secondary/muted/disabled.
- Input border and focus.
- Row hover, selected and keyboard-focused states.
- Group expansion/collapse.
- Copy action feedback.
- Empty state.
- Toasts, menus, dialogs and sheets.
- Long names and truncated text.
- High-density list and sparse list.
- RTL and mixed-direction content.
- Small window / small phone / large phone / tablet if supported.

## Regression safeguards
- Use synthetic data fixtures.
- Do not use real credentials in screenshots.
- Compare before/after at matching viewport/device size and scale.
- Check keyboard navigation and touch interactions after spacing changes.
- Check scroll behavior and virtualization/performance if applicable.
- Check reduced-motion behavior.
- Do not accept screenshots with clipped content, overlapping controls or unreadable labels.
