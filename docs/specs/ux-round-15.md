# Spec — UX Round 15: the owner's correction round (ghj/565656/66/j.png)

> Agents: read AGENTS.md in the repo root first, and follow it for this whole task.

**Goal:** the owner's nine corrections to Round 14's landings, in both apps.
Desktop first; the phone mirrors where its own seats apply (its own lane).

## Scope — the asks

| # | Ask | Seats |
|---|-----|-------|
| 1 | One copy button at the heading (the name copy dies) | item-editor.tsx (inline + modal) |
| 2 | "Fullscreen edit" → an icon-only Pen button | item-editor.tsx + the footer's own launch retires |
| 3 | The avatar tile IS the picker trigger (the Sticker trigger dies) | item-editor.tsx both variants |
| 4 | Shadows: only the cluster Copy keeps one | globals.css, entry-list-row.tsx, item-editor.tsx |
| 5 | Un-bold "Value visibility in the app" | item-editor.tsx |
| 6 | Minimum widths: no column can crush another | column-sizes.ts, manager.tsx, design-tokens.css |
| 7 | Context menu: inline rename on the row, working remove, viewport overflow | row-context-menu.tsx, entry-list.tsx, tree-row.tsx |
| 8 | Note pill border → the note container instead | note-field.tsx / globals.css |
| 9 | Emoji tofu filtered + picker close button; every deletion gets an UNDO toast (close button, shorter) | emoji-picker.tsx, entry-icon-picker.tsx, store.go, service.go, manager-entry.tsx, sidebar.tsx |

## Plan

- **M1 — the heading (asks 1-4):** the name-copy twin dies in both variants;
  the fullscreen-edit labeled button becomes the icon-only Pen (same verb,
  title keeps the words); the footer's own "Full editor" retires (one
  launch, one home); the EntryTile avatar becomes the picker trigger (both
  variants); the shadow sweep leaves `--shadow-action` on the cluster Copy
  alone (the owner's drawn square) — the lg tile, the row copy, the ⋯
  trigger all go flat.
- **M2 — the context menu (ask 7):** the clamp measures the REAL panel ref
  (the `useDismiss` return) so the flip/viewport math engages; Rename swaps
  the row itself for an input (Enter commits, Escape cancels, blur commits —
  the sidebar's own U39 pattern) routed per row kind (updateItem /
  updateGroup / renameCategory); Remove keeps the deleteEntry seam (now with
  the A9 undo toast) and extends to folder rows (deleteCategory); folder rows
  gain the `data-clavis-*` attributes; real behavior tests replace the
  round-14 source-regex pins.
- **M3 — the delete rule (ask 9b):** one toast shape — UNDO where a verb
  exists, a close button, 5s duration. Go: `DeleteCategory` returns an
  undoToken (the undo ring extends to categories: the snapshot, the
  re-parented children, the unfiled entries restore exactly); the sidebar's
  delete rides it; `deleteEntry`'s toast drops 8s → 5s and gains the close
  button; trash purges show the done toast with a close button and NO undo
  (permanent by design — the recorded boundary).
- **M4 — the emoji seats (ask 9a):** a canvas glyph probe filters
  unsupported codepoints at load (no hardcoded list — honest per machine);
  a ✕ close button joins the emoji panel and the unified entry picker.
- **M5 — the layout + typography seats (asks 5, 6, 8, 9c):** the detail
  floor rises 160 → 280px; the manager's resizer maxes go dynamic (a drag
  stops when the detail would go below its floor; stored widths re-clamp at
  render); the visibility disclosure drops to regular weight; the note pill
  goes bare and the note editor keeps the `.clavis-editor-frame` border; the
  Plain/Rich pair pins its compact shape with a compound selector (24px
  floor — 33% smaller).

## Out of scope

- Overlay shadows (menus, modals, toasts) — structural depth, untouched.
- The phone's own build (its own lane after this one; the mirror audit
  records N/A with reasons).
- A version stamp / tag / release — the owner's own working order; this is
  the build session.

## Done criteria

- [ ] The heading row reads `[avatar] [title] [star] [Copy] [Pen] [⋯]` in
      both editor variants; clicking the avatar opens the picker.
- [ ] Exactly one shadowed button in the app (the cluster Copy); the
      lg tile, row copy and ⋯ trigger are flat.
- [ ] "Value visibility in the app" renders at regular weight.
- [ ] No drag of the sidebar/list handles can push the detail below 280px
      at any window ≥ the 800px minimum; the stored widths degrade
      gracefully on a smaller window.
- [ ] The row context menu never clips at the window edge (flip + clamp
      engaged, pinned by test); Rename edits the row in place; Remove
      deletes with the undo toast (pinned by behavior tests).
- [ ] The note pill is bare; the note editor carries the frame border.
- [ ] No tofu emoji renders in any grid (the probe filters them); both
      picker panels carry a close button that closes them.
- [ ] Every deletion toast (item, group, folder) carries UNDO + close at
      5s; trash purges carry close only; the folder delete restores
      exactly (children re-parented, entries re-filed) via its undo.
- [ ] The Plain/Rich pair renders at the 24px compact rhythm.
- [ ] Gates green: tsc+vite, vitest, lint:tokens, check:contrast, string
      lint, gofmt, GOOS=windows vet, go test ./internal/...
