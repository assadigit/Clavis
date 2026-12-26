# D3 — Desktop Component Rollout & Consistency

**Scope:** Apply approved semantic tokens and spacing tokens to remaining desktop components.

## Agenda
1. Audit remaining hardcoded colors/spacing after D1/D2.
2. Apply semantic roles to buttons, switches, inputs, checkboxes, radio controls, badges, toasts, banners, menus, dialogs, empty states and settings.
3. Ensure primary actions stay blue; success/enabled states use emerald; destructive actions use red; warnings use amber.
4. Make selected navigation visibly selected using surface + marker/icon/text, not color alone.
5. Refine input borders and focus-visible treatments.
6. Ensure dark surfaces are distinguishable without strong navy/charcoal shifts.
7. Check empty-state and illustration surfaces remain transparent/background-safe where applicable.
8. Preserve RTL and Persian typography.

## Checkpoints
- C3.1: Component inventory and migration map complete.
- C3.2: Buttons and stateful controls migrated.
- C3.3: Forms, inputs and overlays migrated.
- C3.4: Navigation, settings, empty states and notifications migrated.
- C3.5: No unintended component-specific hex/spacing drift.
- C3.6: Light/dark and RTL/LTR screenshot set captured.
- C3.7: Focused/full tests pass; commit/push complete.

## Exit criteria
All major desktop screens use the shared semantic tokens and spacing system. No functional redesign or security behavior changes.
