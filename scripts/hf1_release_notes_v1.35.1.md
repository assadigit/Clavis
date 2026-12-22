# v1.35.1 release notes — the paste-ready draft (HOTFIX 1, 2026-12-22)

> **FLIGHT STATUS: not yet flown — this draft is written BEFORE the flight
> and its status block flips to the flight record when the release is
> live.**

---

Title (for the release's name field):

# v1.35.1 — Hotfix: the tree's headings sit level, the copy toast stops hanging

## Body (for the release's notes field):

A small hotfix with your two reports from the 447.png screenshot. **Nothing
about your data changes: no migration, no format change, every existing
vault and backup opens exactly as before.**

## What's new

- **The tree's headings sit level.** You spotted that item names (like
  "Github Token") sat almost centered on their icons, while the project
  rows' names floated toward the top. The cause: every project row
  reserved an invisible second line below the name (for its member count
  and hover details), and that reserved space pushed the name about
  eight pixels above the icon's middle. Now every row in the tree is ONE
  clean line: the member count ("· 2 items") sits beside the name — the
  same shape the folder headers already use — and appears on hover, the
  folder·tags details sit beside it the same way, and the shared badge
  sits on the line like it does everywhere else. Every name now sits
  exactly on its icon's middle, every row kind, measured and verified in
  both themes.
- **The "Copied" toast stops hanging.** The confirmation that appears
  after you copy something (for example "Copied Clavis.") used to sit on
  screen for about four seconds. It now clears in about one and a half —
  the same quick rhythm the row buttons' checkmark and the popup's
  "Copied" state already use. Error messages and other notices keep
  their longer, readable timing.

## Device checklist (the spot checks)

- Open the manager and look at the tree: every row's name should sit
  level with its icon — folder rows, project rows and item rows, one
  tidy family. Hover a project row: "· N items" should fade in right
  beside the name (not below it), with no jumping.
- Copy a project or an item from a row: the "Copied …" toast should
  clear quickly on its own.
- The two standing owner-verify items from the earlier releases still
  ride along: the taskbar icon after a fresh logon (the §153 tray
  lifecycle), and the no-console self-update hand-off (check for a
  console window flashing when the app updates itself).

## Honest notes

- The tree's hover details are still hover-only and still at the lighter
  0.85 opacity you approved in v1.35.0 — this hotfix only moves WHERE
  they live (beside the name instead of below it), not how they behave.
- One glyph, the harness's rocket icon, draws slightly bottom-heavy
  inside its tile — that's the icon's own shape at 16px, not a row
  alignment issue (the measured centers are exact).
