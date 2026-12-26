# D5 — Desktop VLM Visual Verification & End-to-End Finish

**Scope:** Final desktop-only visual QA, corrections, evidence and completion report.

## Agenda
1. Build/run the desktop application using the repository's production-appropriate process.
2. Capture synthetic-data screenshots for all required screens and states in light and dark modes.
3. Match screenshot dimensions, window size, OS scaling and zoom to D0 references.
4. Run VLM review using `TESTS/VLM_VISUAL_VERIFICATION.md`.
5. Review VLM findings; verify each finding manually before changing code.
6. Fix critical/high issues and re-capture affected screens.
7. Run full D4 test suite after visual corrections.
8. Confirm no secrets appear in screenshot artifacts.
9. Produce desktop completion report and commit/push.

## Required screenshot matrix
- Manager: light and dark, no item selected.
- Manager: light and dark, selected item/detail visible.
- Entry list: grouped folders, long names, many entries.
- Settings: appearance, enabled/disabled switches, shortcut controls.
- Item/group editor and validation states.
- Empty state.
- Popup/quick search.
- Menus, dialogs, toast/success, destructive confirmation.
- Persian RTL and English LTR.
- Narrowest supported desktop window and normal desktop window.

## Checkpoints
- C5.1: All screenshots captured with synthetic data.
- C5.2: VLM report includes issue, severity, screenshot region/evidence and proposed fix.
- C5.3: High/critical defects fixed and rechecked.
- C5.4: Full automated tests re-run after final visual changes.
- C5.5: Desktop completion report and parity baseline committed/pushed.
- C5.6: Desktop phase marked COMPLETE.

## Exit criteria
Desktop implementation is finished end-to-end. Only after this session is accepted may M0 begin.
