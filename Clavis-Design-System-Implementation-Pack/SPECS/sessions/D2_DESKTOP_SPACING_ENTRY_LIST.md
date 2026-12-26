# D2 — Desktop Comfortable Spacing & Entry List

**Scope:** Desktop spacing scale and entry-list/group-tree UX. No broad color redesign.

## Agenda
1. Re-read D0 measurements and current tree implementation.
2. Introduce or normalize the existing 4px spacing scale without duplicating token systems.
3. Prototype 44px and 46px entry-row variants; compare against current height.
4. Target approximately 42px group headers.
5. Target approximately 34px entry icon containers and 32px visible copy/action controls, while verifying hit target.
6. Set icon/title gap around 12px; group separation around 12px; list inline padding around 12px; list block padding around 8px.
7. Evaluate toolbar around 42px without shrinking existing controls.
8. Test long titles, truncation, many groups, nested folders, drag/drop and scrolling.
9. Verify keyboard navigation and focus positions after row height changes.

## Checkpoints
- C2.1: Before measurements and D0 constraints reviewed.
- C2.2: Shared spacing tokens defined/reused.
- C2.3: 44px vs 46px comparison screenshots captured at identical dimensions.
- C2.4: Chosen row height documented with reason; default target 46px unless density/window constraints prove 44px better.
- C2.5: Group header, icon, action, padding and group-gap values tokenized.
- C2.6: Drag/drop, keyboard, selection, scroll and resizing checks pass.
- C2.7: Commit/push and build-log update complete.

## Exit criteria
The entry list has visibly more breathing room, retains practical information density, and all tree/list behaviors still work. Do not increase every component's padding indiscriminately.
