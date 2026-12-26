# General Rules — All Sessions

## A. Read-first / repository discipline
1. At every new session, read this pack, the current session file, repository `AGENTS.md`, README, current product spec, decision log, build log, handoff and relevant development/testing docs.
2. The live repository is authoritative. This pack is an implementation brief, not a replacement for existing repository rules.
3. Inspect the current branch, working tree, recent commits and active CI before editing.
4. Never assume a previous session completed something unless code, tests, logs and commit history prove it.
5. If the owner supplies credentials for a session, use only those credentials and only for that session's necessary tasks.

## B. Autonomy and checkpoints
1. Work autonomously within the approved scope.
2. Do not ask the owner routine implementation questions. Make safe, reversible decisions and document them in the repository decision log.
3. Stop and report only for a genuine blocker, destructive action, security-sensitive change, missing authorization or a decision that cannot safely be inferred.
4. Each session has a narrow focus. Do not pull future-session work forward.
5. At each checkpoint: inspect diff, run relevant tests, update build log, record decisions, commit and push.
6. Do not combine unrelated refactors with design work.
7. Preserve a clean, reviewable commit history. Never rewrite shared history or force-push unless explicitly authorized.

## C. Security and privacy
1. Clavis is a credentials/secret manager. Never reveal, log, print, screenshot, OCR, VLM-submit or include real secret values.
2. Use synthetic fixtures only. Masked placeholders such as `ghp_••••••••` may be used only when clearly synthetic.
3. Do not modify encryption, key storage, vault format, import/export semantics, clipboard privacy, redaction, offline guarantees, permissions or network behavior as part of this project.
4. Desktop must retain its existing no-network-at-runtime/privacy guarantees.
5. Mobile must preserve its fixed security invariants, including strict `clavis-data.json` compatibility, AES-256-GCM at rest with OS-keystore/keychain-wrapped key, manual import/export as the only sync, and redaction boundary.
6. Do not add analytics, telemetry, remote fonts, network image loads or third-party visual services.
7. Never put credentials into git, markdown, screenshots, issue comments, terminal transcripts or test artifacts.
8. VLM verification must use synthetic data only and approved local screenshots. Inspect screenshots for secrets before sending them to any VLM.

## D. Design-system architecture
1. Use existing token systems; do not create a competing theme framework.
2. Desktop: `frontend/src/design-tokens.css` is the current known token source; verify live path before changes.
3. Mobile: use existing `packages/tokens`; inspect actual source and exports before changes.
4. Components consume semantic tokens, not raw color literals.
5. Do not scatter hex values, spacing literals, radii or motion values through component styles.
6. Update token lint allowlists only when justified and documented. Never disable a gate to make a build pass.
7. Preserve current typography, localization, RTL behavior and platform conventions unless a specific audited defect is in scope.
8. Maintain a clear distinction between:
   - brand roles (primary, hover, active, focus, link),
   - surface roles (app, panel, raised, hover, selected),
   - text roles (primary, secondary, muted, inverse),
   - status roles (success, warning, danger, info),
   - control roles (border, disabled, focus, toggle track/thumb).
9. Never use color alone to convey selected, success, error or warning state.

## E. Color direction
1. Light brand blue is exactly `#175DDC`.
2. Keep the dark blue in the same hue family. Darker filled active surfaces are preferred; use an accessible foreground shade as needed.
3. Green is for success/enabled states, not primary navigation or primary CTAs.
4. Remove fluorescent/neon feeling from dark-mode green. Prefer restrained emerald, but choose final values from measured contrast and visual testing.
5. Do not replace current green blindly: current desktop token source documents a green rebrand (`#00873C`, `#00732F`) and existing contrast rationale. Audit the current token history and the current app before changing.
6. Avoid generic charcoal and avoid a dominant navy cast. Use layered cool slate surfaces with enough separation between app canvas, sidebar, list, detail and elevated panels.
7. Ensure semantic status colors remain recognizable in both themes.

## F. Accessibility
1. Target WCAG 2.2 AA.
2. Normal text: at least 4.5:1.
3. Large text: at least 3:1.
4. Essential UI boundaries/graphics: at least 3:1 where WCAG non-text contrast applies.
5. Focus indicators must be visible and not rely on color alone.
6. Add every actual foreground/background pairing to the contrast gate.
7. Verify alpha/transparency over the actual composited background; do not calculate an opaque approximation and call it complete.
8. Do not use disabled-state exemptions to justify poor contrast in controls that users need to understand.
9. Contrast scripts are necessary but do not replace runtime visual inspection.

## G. Spacing and usability
1. Improve breathing room without sacrificing Clavis's fast, information-dense workflow.
2. Desktop target: test 44–46px entry rows and approximately 42px group headers. Compare against current values and window constraints.
3. Do not assume every row should be a card. Prefer clean list rows and restrained separators.
4. Keep row actions aligned and discoverable. Preserve adequate hit areas.
5. Check drag/drop insertion, keyboard focus, arrow-key navigation, row selection and scrolling after spacing changes.
6. Mobile uses separate mobile-native spacing decisions and touch target checks.
7. Avoid arbitrary one-off margins. Extend the existing spacing scale only if necessary.

## H. Build, test and reporting
1. Run existing repository tests before changes to establish baseline where feasible.
2. Run focused tests after each change and full required tests at session exit.
3. Report exact commands and pass/fail outcomes. Never claim a test ran if it did not.
4. Record platform/environment limitations honestly.
5. Capture before/after screenshots at matching dimensions, zoom, OS scaling and state.
6. Keep `BUILD_LOG.md` updated; use `DECISIONS.md` for non-obvious choices if the repo has one.
7. Commit and push at each milestone, following repo-specific release/CI rules.
8. Never create a release or deploy unless the repository's established workflow and owner authorization permit it.
9. End each session with: summary, changed files, tests, screenshots, commit hash, remaining risks, next session pointer.

## I. VLM rules
1. Follow `TESTS/VLM_VISUAL_VERIFICATION.md`.
2. Use only synthetic vault entries.
3. Provide VLM with the reference image and implementation screenshot separately, not a stitched image that hides differences.
4. Ask VLM to identify concrete visual defects, not merely rate aesthetics.
5. Require coordinate/region, severity, evidence, and suggested correction for each finding.
6. Human/owner review remains necessary for subjective visual direction.
