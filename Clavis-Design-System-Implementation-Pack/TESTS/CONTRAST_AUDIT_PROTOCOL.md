# Contrast Audit Protocol

## Standard
Target WCAG 2.2 AA:
- Normal text: 4.5:1.
- Large text: 3:1.
- Non-text UI components/meaningful graphical objects: 3:1 where applicable.
- Focus indicators: evaluate visibility and applicable contrast requirements.

## Required pair inventory
For both themes, include:
- Primary text on app, sidebar, list, detail, card, raised and selected surfaces.
- Secondary and muted text on every surface where used.
- Link/brand text on normal and selected surfaces.
- Primary button label on button fill.
- Success/warning/danger/info labels on their fills.
- Inverse text on status and primary fills.
- Icon/control boundary against adjacent surfaces.
- Input border against input and surrounding surface.
- Switch track and thumb in on/off states.
- Checkbox/radio active/inactive states.
- Focus ring against component and adjacent surface.
- Selected marker/bar against row and surface.
- Toast/banner text and icons.
- Overlay text and controls.
- Alpha/translucent values composited against every actual underlying surface.

## Rules
1. Use actual final token values, not the values in visual concept images.
2. Include all real pairings in the repository's existing contrast gate.
3. Do not lower thresholds or remove pairs to make checks pass.
4. Where a color is decorative and not essential, document that usage; do not reuse it for essential information.
5. Disabled controls may have WCAG exemptions but still require reasonable legibility.
6. Contrast gate success is not enough: inspect actual app screenshots.

## Report format
For every pair record:
- Theme.
- Foreground token and hex.
- Background token and hex.
- Calculated ratio.
- Required threshold.
- Pass/fail.
- Component/use.
- Any alpha/compositing assumptions.
