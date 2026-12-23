# v1.36.0 release notes — FLOWN (the green-rebrand round §161's release, 2026-12-22)

> **FLIGHT STATUS (2026-12-22, the flight record — FLOWN, read me first):**
> **v1.36.0 IS LIVE** (Release 492867651, releases/latest → v1.36.0). The
> flight, in order: the five-place stamp applied FRESH via
> `scripts/gr161_version_stamp.py` (the §125 byte-safe pattern — the git
> diff showed exactly the five version lines) on a clean tree with the FULL
> frontend gate set green (tsc+vite, vitest 678/678, token lint, contrast
> 53/53, string lint 106/0; zero Go files beyond the version constant —
> §143) → the stamp commit 5141d5d pushed, CI GREEN (run 51065871803) →
> the annotated tag v1.36.0 at 5141d5d (the doubled-word check clean)
> pushed → the Release workflow GREEN (run 51065911875) → both artifacts
> re-downloaded and byte-verified against GitHub's own digests
> (Clavis-Portable-1.36.0.exe 14,584,832 bytes sha256 62d62ee9…1398d468,
> PE32+ GUI x86-64 verified on the re-downloaded file;
> Clavis-Setup-1.36.0.exe 8,041,548 bytes sha256 c729ecea…83236ab) → the
> release title + the body below patched via the API → releases/latest →
> v1.36.0. §161's two asks live in v1.36.0; the phone twin's v0.35.0 flew
> the same window in its repo.

---

Title (for the release's name field):

# v1.36.0 — The new green everywhere, and a tidier Save row

## Body (for the release's notes field):

The colour round you asked for, plus the Save-row rework. **Nothing about
your data changes: no migration, no format change, every existing vault
and backup opens exactly as before.**

## What's new

- **The new green.** The app's light theme swaps the old green (#0C8018)
  for a fresher, slightly brighter one (#00873C) — you see it on the green
  Save buttons, on every switch while it is ON, on the "update available"
  state, and everywhere else green paint appears. Hovering or pressing a
  green button now deepens it to #00732F instead of nearly black. Small
  green TEXT and icons — the little "Copied" checkmark, the update card's
  tick — ride the darker #00732F, because the new green measured slightly
  too light against the grey page behind them (4.27:1, just under the
  readability line; the darker step measures a comfortable 5.54:1).
- **The dark theme is untouched.** Its own green family stays exactly as
  it was — verified pixel-for-pixel on before/after captures.
- **A tidier Save row.** In the item detail panel's bottom bar, the green
  Save button now sits at the same 36px height as the "Full editor"
  button beside it, at a fixed ~140px width, left-aligned — instead of
  the big stretched bar. The icon-only copy button next to it became an
  outlined button styled like "Full editor", so Save is now the only
  filled (solid) button in that row. The big editor windows keep their
  larger Save buttons.

## Device checklist (the spot checks)

- Light theme: check the greens — a green Save button, an ON toggle's
  track, the "Copied" checkmark (a touch darker than the button green).
  Hover a green button: it deepens, not blackens.
- Dark theme: the greens should look exactly the same as before.
- The item detail panel's bottom bar: Save left-aligned at "Full
  editor"'s height, the copy button beside it outlined (not a solid
  block), Save the only filled button in the row.
- The two standing owner-verify items from the earlier releases still
  ride along: the taskbar icon after a fresh logon, and the no-console
  self-update hand-off (check for a console window flashing when the
  app updates itself).

## Honest notes

- White text on the new green now measures 4.64:1 — comfortably inside
  the readability standard, but a tighter margin than the old green's
  5.10:1. If it ever reads too light on your screen, the fix is one line
  (one step darker) — say the word.
- The full editor window's copy button took the same outline treatment
  as the detail panel's (one consistent language everywhere). If you
  would rather keep that one filled, it is a one-word change.
