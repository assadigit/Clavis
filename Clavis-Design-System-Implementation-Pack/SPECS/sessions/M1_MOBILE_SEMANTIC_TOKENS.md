# M1 — Mobile Semantic Token System

**Scope:** Mobile token package and theme mapping only. No layout redesign.

## Agenda
1. Use M0 parity map.
2. Extend/reconcile existing `packages/tokens` rather than create a parallel system.
3. Implement semantic brand, surface, text, border, status, control, focus and selection roles.
4. Preserve light brand blue `#175DDC`.
5. Use the same blue family in dark mode, with deeper filled active states and accessible foreground values.
6. Replace fluorescent-feeling dark green with restrained emerald, guided by measured contrast.
7. Keep token naming and exports typed and stable.
8. Update token lint and contrast gate inputs, without disabling checks.
9. **Quiet the between-item separator hairlines where the M0 audit flagged them (the post-D5 addition, desktop v1.51.1 / desktop DECISIONS §192, owner's 455.png report):** the token(s) drawing the 1px lines between list items must hold roughly the light theme's own relative step over their surface (~1.1–1.2:1) and stay UNDER the raised/elevated surface tier in both themes — in dark mode especially, a hairline at ~1.26:1 / +59% relative reads as clutter (the owner's words). Keep the between-item separator a distinct, quieter role from structural borders; do not lower structural borders. Desktop's shipped reference: dark hairline `#222C3A` on panel `#1B232F` (1.12:1, under raised `#252F3D`); light `#E6ECF2` on `#FCFCFD` (1.16:1, unchanged). Add the measured hairline↔surface pairs to `check:contrast`'s boundary/non-text list (report-only decorative records are fine — the desktop's §189/§192 stance) so drift fails loudly.

## Checkpoints
- M1.1: Token API and current consumers audited.
- M1.2: Semantic mapping documented.
- M1.3: Light/dark token values and pair calculations reviewed.
- M1.4: Existing screens consume shared semantic tokens.
- M1.5: `lint:tokens`, `check:contrast`, typecheck and relevant tests pass.
- M1.6: Theme screenshots captured.
- M1.7: Commit/push and build log complete.

## Exit criteria
Mobile has a complete semantic token system that matches desktop roles while remaining React Native-native. No data/core/security changes.
