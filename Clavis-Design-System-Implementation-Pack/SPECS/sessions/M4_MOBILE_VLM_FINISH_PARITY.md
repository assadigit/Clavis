# M4 — Mobile VLM Verification, Final Corrections & Cross-Platform Closeout

**Scope:** Mobile visual acceptance and final desktop/mobile consistency report.

## Agenda
1. Capture app screenshots on representative supported device sizes.
2. Use synthetic vault fixtures only.
3. Capture light/dark and English/Persian states.
4. Run VLM review using the common protocol.
5. Verify and prioritize findings; fix critical/high defects.
6. Re-run mobile automated gates after visual changes.
7. Compare semantic roles across desktop/mobile.
8. Document intentional platform differences.
9. Confirm no secret data or security invariants were exposed/changed.
10. Commit/push and produce final report.

## Required screenshot matrix
- Main list with multiple groups and entries.
- Empty state.
- Item detail/editor.
- Settings/appearance.
- Success, warning and destructive feedback.
- Switches and selected states.
- Light/dark.
- English LTR/Persian RTL.
- Small and large supported phone sizes; tablet if supported.
- Keyboard visible and hidden where relevant.

## Checkpoints
- M4.1: Device/simulator matrix and screenshots complete.
- M4.2: VLM findings logged with severity and evidence.
- M4.3: Critical/high findings fixed and rechecked.
- M4.4: Full mobile test gates pass after fixes.
- M4.5: Desktop/mobile semantic parity matrix complete.
- M4.6: Intentional platform differences documented.
- M4.7: Final report, commits and CI evidence complete.

## Exit criteria
Mobile visual work is complete, desktop/mobile share a consistent semantic design language, and platform-specific UX remains appropriate.
