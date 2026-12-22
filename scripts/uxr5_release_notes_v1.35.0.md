# v1.35.0 release notes — FLOWN (the S6 flight record, 2026-12-22)

> **FLIGHT STATUS (2026-12-22, the flight record — FLOWN, read me first):**
> **v1.35.0 IS LIVE** (Release 492678913, releases/latest → v1.35.0). The
> flight, in order: the five-place stamp applied FRESH via
> `scripts/uxr5_version_stamp.py` on a clean tree with the FULL gate set
> green on the stamped tree (tsc+vite, vitest 671/671, token lint, contrast
> 53/53, string lint 106/0, gofmt, go vet host + GOOS=windows, go test
> ./internal/... 10/10, the PE32+ GUI cross-build — go 1.27.5 re-fetched
> per §143) → the stamp commit 94db535 pushed, CI GREEN (the run's Go +
> Frontend jobs both success) → the annotated tag v1.35.0 at 94db535 (the
> doubled-word check clean) pushed → the Release workflow GREEN (run
> 51041368140) → both artifacts re-downloaded and byte-verified against
> GitHub's own digests (Clavis-Portable-1.35.0.exe 14,584,832 bytes sha256
> b5b4be22…d5caa7, PE32+ GUI x86-64 verified on the re-downloaded file;
> Clavis-Setup-1.35.0.exe 8,041,371 bytes sha256 609e2c48…cb113b) → the
> release title + the body below patched via the API → releases/latest →
> v1.35.0. The ledgers (CHANGELOG S6, DECISIONS §159, the HANDOFF
> round-close block) landed on the same window. The round is CLOSED: all
> nine asks (U49–U57) live in v1.35.0. The owner's A/B answers are on
> record: (A) "it's okay" — the 0.85 whisper keeps its lightness (the AA
> lever stays one line in globals.css); (B) "release" — this flight.

---

Title (for the release's name field):

# v1.35.0 — UX Round 5: the owner's nine asks — the hover whisper, all-green toggles, Edit-in-Clavis, and the corner copy + star

## Body (for the release's notes field):

This release carries UX Round 5 — your nine direct requests, one build
session, every ask live. The list rows went quiet, the toggles found one
color, the popup learned to open what it finds, and the editor's corner
collects the actions your hands reach for. **Nothing about your data
changes: no migration, no format change, every existing vault and backup
opens exactly as before.**

## What's new

- **The meta whisper.** The small second lines under the tree's rows
  ("document · 416 chars", the folder·tags meta) are hidden at idle and
  reveal themselves on hover — also on keyboard focus and selection — at a
  lighter 0.85 opacity, hugging the name at half the old gap. Every row
  keeps one uniform height, so nothing shifts or leaves dead gaps.
- **Every ON toggle is green.** Secret, Shared, favorites, quick-add —
  every switch speaks the same conventional green when on (the light-red
  secret tint from v1.34.0 is retired at your ask). Off stays the quiet
  neutral track.
- **The popup can OPEN what it finds.** Search works in the popup — and
  now a real "Edit in Clavis" button in the footer opens THAT entry's page
  in the manager, ready to edit (it rides the same verb Ctrl+E uses). One
  honest shape note: accessibility rules forbid buttons inside the result
  rows themselves, so the button acts on the highlighted row — hovering or
  arrowing picks the row it opens. A folder selection disables it.
- **"Copy document" moved to the corner.** The document group's big
  copy button is gone from the middle of the sidebar; a compact glass
  button now sits top-right in the editor header, right beside the
  heading — `Item heading [copy][star]` — with the same copy behavior and
  clipboard-privacy treatment.
- **ONE icon picker.** The two separate emoji/icon triggers are unified:
  one trigger, and the panel opens with an "Emoji | Icon" choice first
  (it seeds from what the tile already shows). A pick is exclusive — an
  emoji retires the icon name and vice versa — and the one clear removes
  both.
- **Folder + Tags share one row** in the group editor (mirroring the item
  editor's own one-row shape) — `[folders] [tags]`, wrapping to stacked
  only below the resize floor.
- **The unfilled mode buttons got their hairline.** The Plain text / Rich
  text pair's quiet half now carries a light-blue border in both themes,
  so it no longer blends into the background — the whole pair reads as
  two bounded states.
- **The Star replaced the favorites toggle.** No more "Add to favorites"
  row in the editors: a Star button rides the header's top-right corner
  (next to the copy button on document groups), filled when favorited,
  outline when not — same confirmation flow as before.
- **The Saved line speaks the time.** Saving no longer just says
  "Saved" — it reads "Saved 4:02 AM, Thu, Aug 2026" (your example's
  shape, locale-aware — Farsi gets its own format), in both editors.

## The device checklist (a few minutes — the standing checks I can't do from here)

1. Update to v1.35.0 (self-update finds it, or run the installer / swap
   the portable).
2. **The taskbar check (owner-verify, standing from v1.33.0):** reboot
   Windows once with Clavis set to start automatically — the tray icon
   should be alive and NOT fade near the mouse, one icon at any time. If
   anything looks wrong, send me the `Clavis.log` from Settings → Data →
   Open data folder — it says which mechanism fired.
3. **The no-console check (owner-verify, standing from v1.32.0):** let
   the app self-update live once — no black console window during the
   hand-off.
4. **The round's spot checks:** hover a tree row (the meta line whispers
   in, lighter, tight under the name — nothing at idle, no row jumping);
   flip the Secret toggle (green like the rest now); in the popup, search
   a keyword, move to the hit you want, click "Edit in Clavis" — that
   entry's page opens in the manager; open a document group (the corner
   reads [copy][star], Folder and Tags on one row, the Plain/Rich pair
   bordered); pick an icon, then an emoji (one trigger, the choice first,
   the previous pick retires); star an entry from the header; save an
   edit and read the timestamp.
5. **Both themes + فارسی:** dark and Farsi — the whisper, the green
   toggles, the corner cluster, the one picker, the hairline and the
   saved stamp all read clean in every combination.

## Verified this round

The full gate set on the shipped tree: type-check + production build, the
complete test suite (671 tests — the round's 20 new pins across the
whisper, the toggles, the picker, the popup footer and the saved stamp),
the design-token lint, the WCAG AA contrast gate (53 pairs — the two
retired light-red pairs removed with their token), the
zero-English-literals string gate, gofmt + go vet both platforms, the Go
suite (10 packages) and the Windows release build cross-checked — all
green, plus CI on every push. Every visual ask is capture-verified in
both themes, with VLM reads and DOM probes at zoom (eight captures under
docs/assets/2026-12-22-r5-*).

## Two honest notes

- **The whisper's lightness vs AA (your call, answered: keep it).** The
  revealed 0.85 meta line measures ~4.4:1 on the light theme — a hair
  under the 4.5:1 AA bar for text that small — an inherent trade of the
  "lower opacity" ask. You said it's okay; the lever stays one line in
  globals.css (0.85 → 1.0 restores AA) if it ever reads too faint.
- **The popup's edit button lives in the footer, not per-row.** The
  accessibility gate forbids buttons inside the result rows (screen
  readers can't make sense of them there; all restructure shapes were
  tried and rejected with evidence). The footer button acts on the
  selected row — hovering or arrowing IS the choice.

## Nothing about the vault changes

No migration, no schemaVersion bump, no new stored fields. The icon
picker's exclusivity is a UI-side interpretation of what the entry
already stores; backups, the clipboard-privacy formats, the exports and
the self-updater behave exactly as v1.34.0.
