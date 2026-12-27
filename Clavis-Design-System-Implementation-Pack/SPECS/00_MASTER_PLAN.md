# Master Plan — Clavis Design System & UX Refinement

## 1. Objective

Deliver a coherent, accessible, polished design system across Clavis Desktop and Clavis Mobile, while preserving all existing behavior, data compatibility, privacy and security guarantees.

The owner wants:
- A consistent blue-led identity based on the exact light-mode brand blue `#175DDC`.
- Dark mode that remains blue-compatible but avoids generic charcoal and overly navy surfaces.
- Dark-mode active/selected states to use a deeper shade from the same brand-blue family, with accessible foreground/icon treatments.
- Green used for success and enabled states, but no ugly fluorescent/neon green in dark mode.
- A complete semantic color system for both themes.
- More breathing room in desktop entry rows and group sections, without making the app wastefully spacious.
- Equivalent visual quality on mobile, implemented in separate mobile-focused sessions.
- Visual verification using screenshots and VLM review, not only code/test success.

## 2. Non-negotiable order

### Phase A — Desktop first, complete end-to-end
D0 Audit → D1 Color/semantic token system → D2 Desktop spacing and entry list → D3 Desktop component rollout → D4 Desktop automated/accessibility verification → D5 Desktop visual verification, corrections and finish.

Desktop is not considered finished until D5 exit criteria pass and the owner-facing report exists.

### Phase B — Mobile second, separate sessions
M0 Mobile audit and desktop-parity mapping → M1 Mobile token implementation → M2 Mobile layout/spacing/component adaptation → M3 Mobile accessibility and automated gates → M4 Mobile VLM verification, corrections and finish.

### Phase C — Cross-platform closeout
M4 includes final parity matrix and documentation. Do not begin mobile until Desktop D5 is complete.

## 3. Shared visual principles

### Brand
- Light-mode brand blue is exactly `#175DDC`.
- Blue is the primary brand/interaction family: primary actions, navigation, focus, selection and links.
- Dark mode should use a darker/deeper blue family for filled active surfaces and preserve sufficient contrast for text/icons. A lighter tint from the same blue family may be used for foregrounds/focus where contrast requires it. Do not force one identical hex into every role.
- Green is semantic: success, enabled toggles, successful confirmation. It is not a second primary brand.
- Red = destructive/error; amber = warning; blue = information.
- Neutrals must be cool slate with a restrained blue undertone, not generic charcoal and not dominant navy.

### Dark mode
- User dislikes current dark-mode hue and fluorescent-looking green.
- Explore neutral mineral/midnight slate surfaces with restrained blue undertone.
- Do not use the generated visual concept as an excuse to introduce glass blur, gradients, glow, shadows or visual effects where the current product design system intentionally uses flat surfaces.
- Preserve established component geometry and product character unless audit identifies a clear UX issue.
- **Separator hairlines (added after desktop v1.51.1, owner's 455.png report, desktop DECISIONS §192):** the 1px lines that separate list items must read as whispers, never clutter. In dark mode a hairline that measures ~1.26:1 against its panel (an ~8 L* step, a ~59% relative jump) reads as visual noise — the owner-approved light theme sits at 1.16:1 (a ~6% relative step). Rule: a between-item hairline stays under the theme's raised/elevated surface tier in both themes, and its relative step over the panel should match light mode's own relationship (~1.1–1.2:1). Structural borders (columns, controls, inputs, cards) are a different role and are NOT lowered. The desktop's shipped answer for reference: dark `--divider` `#2A3444` → `#222C3A` on panel `#1B232F` (hue-215 cool slate). Mobile M1 must audit its own list-separator token against this rule and quiet it if it over-contrasts.

### Spacing
Desktop initial design target to evaluate:
- Standard entry row: 44–46 CSS px (start at 46px, compare 44px).
- Group header: about 42px.
- Entry icon container: about 34px.
- Copy/action target: 32px visual control, with an adequate hit area.
- Icon-to-title gap: 12px.
- Group separation: 12px.
- List horizontal padding: 12px.
- List vertical padding: 8px.
- Toolbar height: about 42px.
- Base spacing scale: 4, 8, 12, 16, 20, 24, 32px.
These are targets for measured prototype comparison, not permission to override current constraints. Audit current actual sizes and ensure rows, drag/drop, keyboard navigation, scroll behavior and window minimum dimensions remain correct.

Mobile must define its own spacing decisions in dp/React Native layout units. Do not copy desktop row heights mechanically. Respect platform touch target guidance, device safe areas, keyboard, gesture and scrolling behavior.

## 4. Important current-source observations

Desktop repository documentation identifies:
- `frontend/src/design-tokens.css` as the live token source.
- Existing `lint:tokens` and `check:contrast` gates.
- Existing axe-based accessibility tests and frontend tests.
- Existing Go test/build procedures.
- A current token history that already contains semantic roles, status families, spacing, radius and motion tokens.
- The current green scale includes `#00873C` and `#00732F` in light mode, and current dark theme has a notably bright green success/switch family. Audit current source and current screenshots before making changes; do not assume earlier draft palette values are current.

Mobile repository documentation identifies:
- `packages/tokens` as the token package.
- Existing `lint:tokens` and `check:contrast` commands.
- Existing TypeScript, lint and core parity tests.
- Security and vault compatibility invariants that must not be changed by this design project.

## 5. Deliverables

Desktop:
- Audited current-state report.
- Approved semantic token map for light/dark.
- Revised desktop theme and component implementation.
- Improved entry-list spacing.
- Automated token and contrast checks updated and passing.
- Screenshots for light/dark, key screens and states.
- VLM review log with issues, severity, fixes and re-checks.
- Build/test results and commit references.

Mobile:
- Mobile-specific audit and parity map.
- Mobile token mapping using existing `packages/tokens`.
- Mobile-native spacing and component implementation.
- Existing token/contrast gates updated and passing.
- Screenshots from representative device sizes and states.
- VLM review log.
- Security/core invariants regression evidence.
- Build/test results and commit references.

Cross-platform:
- Semantic role parity matrix.
- Documented intentional platform-specific differences.
- Final implementation and verification summary.

## 6. Definition of complete

A phase is complete only when:
1. Its source changes are committed and pushed.
2. Required tests were actually run and results recorded.
3. Visual screenshots were captured from the running app.
4. VLM checks were performed using the supplied protocol.
5. High/critical visual or accessibility defects are fixed and rechecked.
6. Build log and decisions are updated.
7. No unapproved feature/security/data-model changes were introduced.
