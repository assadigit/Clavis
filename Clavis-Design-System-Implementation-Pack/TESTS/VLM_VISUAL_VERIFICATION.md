# VLM Visual Verification Protocol

## Purpose
Use a vision-language model as a structured visual QA reviewer after each major visual milestone. VLM review supplements, but never replaces, automated tests or owner review.

## Safety gate — mandatory
- Use synthetic names and fake values only.
- Never capture a real token, password, note, document, clipboard value, account identifier or personal data.
- Inspect every screenshot before uploading it to a VLM.
- Do not submit screenshots containing real secret values to any external model/service.
- If a secret is visible, delete the artifact and recapture with synthetic fixtures.

## Capture protocol
For each screenshot record:
- Repository and commit hash.
- Desktop/mobile and app version.
- Theme and locale.
- Screen/state.
- Viewport dimensions and OS/device scale.
- Whether keyboard is visible.
- Screenshot path.
- Synthetic fixture ID.

Capture reference and implementation screenshots separately. Avoid stitching them into one image before evaluation.

## Required VLM review dimensions
1. Visual hierarchy: is the primary content/actions immediately clear?
2. Spacing: does the list breathe without wasting space? Are rows/groups consistent?
3. Alignment: do icons, labels, actions, counts and controls align?
4. Color: are surfaces distinct but cohesive? Is blue the primary brand? Is green restrained and semantic?
5. Dark mode: does it avoid generic charcoal and dominant navy? Does the blue family remain recognizable?
6. Contrast/readability: are labels, secondary text, icons and controls legible?
7. Density: can a user scan many entries efficiently?
8. State clarity: selected, hover, focus, enabled, disabled, success, warning and error states are distinguishable.
9. Localization: Persian RTL, English LTR and mixed text are correctly aligned.
10. Responsive behavior: no clipping, collisions, awkward truncation or inaccessible actions.
11. Platform appropriateness: desktop uses desktop conventions; mobile uses touch-native patterns.
12. Consistency: screens look like one product and use one design language.

## Prompt template

You are reviewing a Clavis UI implementation screenshot for visual quality and UX defects.

Context:
- Clavis is a private/offline credentials, prompts and notes manager.
- Brand blue in light mode is exactly #175DDC.
- Blue is the primary interaction/brand family.
- Green is semantic success/enabled state and must not look fluorescent in dark mode.
- Dark mode should use layered cool slate surfaces with restrained blue undertones, not generic charcoal and not a dominant navy cast.
- The entry list should have comfortable breathing room while preserving productivity-oriented density.
- This is [DESKTOP or MOBILE], [LIGHT or DARK], locale [LOCALE], screen [SCREEN].
- Reference image and implementation image are supplied separately.

Task:
Identify concrete defects, not general compliments. Do not invent unseen functionality.

For every finding provide:
- ID.
- Severity: Critical / High / Medium / Low.
- Exact screen region or approximate coordinates.
- What is wrong and visible evidence.
- Why it harms usability, accessibility or consistency.
- A specific correction.
- Whether it appears to be a regression or pre-existing issue.

Check hierarchy, spacing, alignment, typography, contrast, color roles, component consistency, clipping, truncation, state clarity and platform conventions.

Do not judge color contrast by eye alone; refer measured contrast reports. Do not recommend exposing real credentials or secret content.

## Severity definitions
- Critical: secret exposure, blocked primary workflow, severe broken layout or unusable control.
- High: major readability/contrast issue, overlapping/clipped primary content, broken navigation/action, serious RTL or touch issue.
- Medium: noticeable spacing/alignment inconsistency, unclear state, weak hierarchy, awkward truncation.
- Low: minor polish or non-blocking inconsistency.

## VLM issue log template
| ID | Severity | Screen/region | Evidence | Proposed fix | Verified after fix |
|---|---|---|---|---|---|

## Acceptance
- No unresolved Critical or High findings.
- Medium findings either fixed or explicitly accepted with reason.
- Re-run relevant automated tests after fixes.
- Capture final screenshots and update the report.
- Owner review remains the final subjective design acceptance.
