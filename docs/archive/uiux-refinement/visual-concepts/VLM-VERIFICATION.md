# Visual Concept and VLM Verification
Open `clavis-concept-board.png`. It is directional, not pixel-perfect. Written approved requirements take precedence.

Compare:
- Manager: familiar navigation, calmer folder/item rows, visible primary Copy, compact sidebar.
- Search: dedicated query/results state, highlighted matches, snippets, match type, explicit no-results.
- Mini-mode: compact Recent-first popup, one-click copy, persistent prominent Open Clavis.
- Android: conservative polish only; compare to Android's own baseline and preserve its mobile structure.

VLM procedure:
- Capture real app screenshots using supported build/run workflow.
- Use safe fixtures only; never capture real credentials.
- Capture Light/Dark and normal, hover/focus, selected, expanded, empty/no-results, secret-match states as relevant.
- Match viewport/window dimensions.
- Report concrete discrepancies in alignment, spacing, density, hierarchy, contrast, truncation and state visibility.
- Fix material differences and recapture.
- Store safe before/after screenshots in repo.
- VLM does not replace functional tests or accessibility checks.
