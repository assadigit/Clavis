# D1 — Desktop Semantic Color System

**Scope:** Desktop token architecture and theme colors only. Do not redesign list spacing in this session.

## Agenda
1. Use D0 findings; confirm no source drift.
2. Define semantic tokens for brand, surfaces, text, borders, controls, focus and statuses.
3. Refine dark surfaces toward cool midnight/mineral slate, avoiding generic charcoal and overly navy hue.
4. Keep light brand blue exactly `#175DDC`.
5. Define dark blue roles: deeper blue for filled active/selected surfaces; accessible blue-family foreground/icon/focus values as required.
6. Rework dark green family to restrained emerald; preserve green's semantic meaning and inspect current `#00873C` / `#00732F` lineage.
7. Preserve existing token names/compatibility where possible; migrate aliases safely.
8. Ensure light theme is preserved unless a measured accessibility defect justifies a correction.

## Semantic token families required
- Brand: primary, hover, pressed, subtle surface, foreground, focus.
- Surface: app, sidebar, list, detail, card, elevated, hover, selected, overlay.
- Text: primary, secondary, muted, disabled, inverse.
- Border: default, strong, control, subtle, focus.
- Status: success, warning, danger, information; each with foreground, fill, subtle background, hover/strong and inverse text where applicable.
- Controls: toggle on/off track, thumb, checkbox/radio, selection marker.
- State: hover, active, selected, disabled, focus-visible.

## Checkpoints
- C1.1: Semantic token contract documented.
- C1.2: Light/dark token maps reviewed against D0.
- C1.3: Contrast calculations for every intended pair.
- C1.4: Existing CSS/components migrated without raw color literals outside token source.
- C1.5: `lint:tokens`, `check:contrast`, frontend tests and type/build checks pass.
- C1.6: Light/dark screenshots show intended identity.
- C1.7: Token documentation, build log, decisions, commit and push complete.

## Exit criteria
A complete token-driven desktop color system exists; existing components render correctly in both themes; contrast gate is updated rather than weakened. No spacing redesign in this session.
