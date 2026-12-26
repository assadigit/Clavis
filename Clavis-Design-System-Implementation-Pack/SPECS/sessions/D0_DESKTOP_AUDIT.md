# D0 — Desktop Current-State Audit

**Repository:** `assadigit/Clavis`  
**Scope:** Desktop only. No broad implementation changes.

## Agenda
1. Read repository instructions and product specification in full.
2. Inspect current branch, working tree, latest commits and CI.
3. Inspect `frontend/src/design-tokens.css` and all consumers.
4. Inspect existing token lint, contrast, axe and frontend tests.
5. Inspect current desktop screenshots/screens for main manager, popup, Settings, editor, empty state, list and modal.
6. Measure current entry rows, group headers, icons, action targets, separators, toolbar and panel spacing.
7. Audit current light/dark palette including exact green tokens and why they were chosen.
8. Identify existing accessibility debt and current known exceptions.
9. Establish a before-state screenshot set and test baseline.

## Checkpoints
- C0.1: Repository instructions/specs read; working tree and branch recorded.
- C0.2: Baseline tests/build run or blockers documented.
- C0.3: Token map lists current token name, value, usage, theme, source file and consumers.
- C0.4: Color-pair inventory includes every major real UI foreground/background pairing.
- C0.5: Spacing measurement table includes current measured values and screenshots.
- C0.6: Before screenshots captured using synthetic data, with secrets excluded.
- C0.7: Audit report and implementation plan committed/pushed.

## Required output
Create `docs/design-system/audit/desktop-current-state.md` with:
- Current architecture.
- Current token map.
- Exact existing green values and rationale.
- Current dark hue/surface map.
- Existing contrast gates and coverage gaps.
- Spacing measurements.
- Screens/screenshots inventory.
- Risk list and proposed changes.
- Explicit non-goals.

## Exit criteria
No implementation session begins until the audit is complete, baseline results are recorded, and the proposed desktop implementation is consistent with the live code.
