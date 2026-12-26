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
