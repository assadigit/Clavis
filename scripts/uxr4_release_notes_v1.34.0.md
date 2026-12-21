# v1.34.0 release notes — TO FLY (the S6 flight draft, 2026-12-22)

> **FLIGHT STATUS (2026-12-22, the S6 flight prep — TO FLY, read me first):**
> The stamp script (`scripts/uxr4_version_stamp.py`, the §125 byte-safe
> pattern) is ready; this notes draft is paste-ready. TO FLY: run the stamp
> script on a clean tree → the FULL gate set on the stamped tree → commit +
> push the stamp (CI green) → the annotated tag v1.34.0 (the doubled-word
> check clean) → push the tag → the Release workflow green → byte-verify both
> artifacts against GitHub's own digests → patch the release title + the body
> below via the API → `releases/latest` → v1.34.0 → flip this block to the
> flight record → the ledgers (CHANGELOG S6, DECISIONS, the HANDOFF block).
> The round's working credential is live this window; the standing
> owner-verify items from v1.33.0 ride the device checklist below.

---

Title (for the release's name field):

# v1.34.0 — UX Round 4: the polish pass, the editor's quiet, and the popup's manners

## Body (for the release's notes field):

This release carries the whole six-session UX Round 4 — your fifteen December
requests. The window chrome reads polished, the editor stopped wasting rows,
the popup answers a common keyword with a bounded legible list, and copying
got its own buttons exactly where your hands already are. **Nothing about
your data changes: no migration, no format change, every existing vault and
backup opens exactly as before.**

## What's new

- **The chrome polish.** Saved-confirmation toasts now pop at the CENTER of
  the screen (both windows, both themes); the "+ New" button is exactly the
  height of its neighbors; and a button label never wraps to two lines
  anymore ("Full editor" stays one line, ellipsizing gracefully only in the
  very narrowest column).
- **Rows that read level.** The list rows' headings sit level with their
  icons (the meta moved INLINE with the name, smaller and quieter at the
  11px tier), and the usage count now says "used 247 times", not "247×".
- **A Favorites empty state that tells the truth** — "You don't have any
  favorites yet. Star an entry from its row and it collects here."
- **The editor's quiet.** The plain/rich switch rides the VALUE label's own
  line (the wasted row between Value and the box is gone); a NEW note opens
  PLAIN — no toolbar — and the rich toolbar appears only when you engage
  rich features; Folder and Tags share ONE row with honest "(optional)"
  labels; the note stays optional and collapsible in the full editor.
- **Green toggles, light-red secrets.** Conventional toggles turn GREEN when
  on; the secret/private family turns a SOFT light red; off-states stay the
  quiet neutral track. The harsh pure-blue toggle is gone (both themes).
- **Copy buttons exactly where your hands are.** Every custom field carries
  its OWN copy button (ten postal codes as ten fields, each copyable
  individually — the current draft value, with the same privacy treatment
  the entry copy applies); every item's HEADING carries a copy button beside
  it (in the inline editor AND the full editor's title row).
- **Double-click renames a folder** on the sidebar — right in place, Enter
  commits, Escape cancels; the ⋯ menu's rename dialog still works too.
- **The popup answers "github" with manners.** Searching a common keyword no
  longer paints the wall of every hit: you get the top 10 results in a
  bounded, legible list (two-line rows that no longer collide), with an
  honest "14 more matches — keep typing to narrow" line, and only ONE row
  ever highlighted at a time.

## The device checklist (a few minutes — the standing checks I can't do from here)

1. Update to v1.34.0 (self-update finds it, or run the installer / swap the
   portable).
2. **The taskbar check (owner-verify, standing from v1.33.0):** reboot
   Windows once with Clavis set to start automatically — the tray icon
   should be alive and NOT fade near the mouse, one icon at any time. If
   anything looks wrong, send me the `Clavis.log` from Settings → Data →
   Open data folder — it says which mechanism fired.
3. **The no-console check (owner-verify, standing from v1.32.0):** let the
   app self-update live once — no black console window during the hand-off.
4. **The new round's spot checks:** a saved toast at the screen's center;
   the Secret toggle light red and Shared/favorites green; copy a custom
   field's value and an item's name from their new buttons; double-click a
   folder name to rename it; search a word that matches many entries in the
   popup (e.g. a service name) — a bounded 10-row list with the "N more"
   line, no colliding text, one highlighted row while hovering or arrowing.
5. **Both themes + فارسی:** dark and Farsi — the centered toast, the
   toggle colors, the copy buttons, the inline folder rename and the popup
   footer all read clean in every combination.

## Verified this round

The full gate set on the shipped tree: type-check + production build, the
complete test suite (651 tests — the round's +54 pins across the chrome,
rows, editor, affordances and the popup, plus 3 new Go units for the copy
verb), the design-token lint, the WCAG AA contrast gate (55 pairs — the
toggle family's four new non-text pairs included), the zero-English-literals
string gate — all green, plus the Go suite (10 packages) both locally and on
CI's Windows runner, and the Windows release build cross-checked. The
popup's bounded results were REPRODUCED from your screenshot's scenario
before the fix (the reproduction capture is on file), and every visual ask is
capture-verified in both themes, with VLM reads, at zoom.

## Two honest notes

- **The default-width editor header is tight.** At the default window size
  (1000×680), the inline editor's header shows the item's title and the
  "Fullscreen edit" button slightly abbreviated — both still visible, never
  hidden (this predates the round; the new copy button forced an honest
  shared space budget). If you'd like the header to read fully by default,
  the two one-session options are a wider default window or an icon-only
  Fullscreen button in narrow columns — say the word.
- **A pre-existing bug found and fixed along the way:** a stray piece of
  source-comment text had been painting inside the item editor since the
  previous round — caught by this round's capture discipline and removed.

## Nothing about the vault changes

No migration, no schemaVersion bump, no new stored fields. The new copy verb
reads only what the editor already holds; the popup's cap changes what it
RENDERS, never the ranking; backups, the clipboard-privacy formats, the
exports and the self-updater behave exactly as v1.33.0.
