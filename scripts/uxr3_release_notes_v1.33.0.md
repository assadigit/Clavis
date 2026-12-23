# v1.33.0 release notes — FLOWN (the S5 flight record, 2026-12-20)

> **FLIGHT STATUS (2026-12-20, the flight record — FLOWN, read me first):**
> **v1.33.0 IS LIVE** (Release 489764444, releases/latest → v1.33.0). The resume
> record below is kept as history; everything it listed as TO FLY was flown, in
> order, on the fresh credential: M1 had landed green (9075574 + 7af8d55); the
> stamp was applied FRESH via `scripts/uxr3_version_stamp.py` (the held stamp
> reverted unlanded per the five-places-in-sync rule) with the FULL gate set
> green on the re-stamped tree (tsc+vite, vitest 597/597, token lint, contrast
> 51/51, string lint 100/0, gofmt, go vet host + GOOS=windows, go test
> ./internal/... 10/10, the PE32+ cross-build) → the stamp commit dd6eda3 pushed,
> CI GREEN (run 50590371562) → the annotated tag v1.33.0 at dd6eda3 (doubled-word
> check clean — the v1.25.0 «توکن توکن» lesson held) pushed → the Release workflow
> GREEN (run 50590796713) → both artifacts re-downloaded and byte-verified against
> GitHub's own digests (Clavis-Portable-1.33.0.exe 14,573,568 bytes sha256
> 906c6b89…f542; Clavis-Setup-1.33.0.exe 8,037,158 bytes sha256 cfd09729…f456) →
> the release title + the body below patched via the API → releases/latest →
> v1.33.0. The ledgers (CHANGELOG S5, DECISIONS §153, the HANDOFF session block)
> landed on the same window. The round is CLOSED; the two owner-verify items ride
> the device checklist in the notes below.
>
> *Previous status (the resume record this flight executed, kept for the history):*
> The session's GitHub token died mid-flight (401 Bad credentials from ~05:45 UTC
> — it authenticated earlier in the same session, then GitHub refused it; most
> likely revoked on GitHub's side). M1 (the taskbar heal) LANDED on main green:
> 9075574 (the four modules) + 7af8d55 (the shell wiring), CI green on both
> pushes. M2 was PREPARED but NOT flown: the five-place stamp to 1.33.0 was
> applied with `scripts/uxr3_version_stamp.py` and the FULL gate set ran green
> on the stamped tree (tsc+vite, vitest 597/597, token lint, contrast 51/51,
> string lint 100/0, gofmt, go vet host + GOOS=windows, go test ./internal/...
> 10/10, the PE32+ cross-build) — then the stamp was REVERTED and held UNLANDED
> per the five-places-in-sync rule (a stamped main without its tag is a 4/5
> mismatch). The tag → Release workflow → byte-verify → releases/latest needed a
> working push credential (the MCP plugin can commit file contents but cannot
> push tag refs or create releases). The three big ledgers (CHANGELOG entry,
> DECISIONS §153, the HANDOFF session block) were likewise held for the same
> git push — their content was drafted in the S5 session record. TO FLY: fresh
> PAT → run the stamp script → re-run the gates → commit + push the stamp →
> annotated tag v1.33.0 (doubled-word check) → push the tag → Release workflow
> green → byte-verify both artifacts against GitHub's digests → patch the
> release title + the notes below via the API → releases/latest → the ledgers.

---

Title (for the release's name field):

# v1.33.0 — UX Round 3: a calmer editor, columns that breathe, search like Obsidian, and the taskbar heal

## Body (for the release's notes field):

This release carries the whole five-session UX Round 3 — your twelve December
requests. The editor got simpler and safer at once; the Manager's columns now
answer the drag; every search hit shows WHERE the keyword lives; and the
taskbar ghost icons got their diagnosis kit plus three hardening fixes.
**Nothing about your data changes: no migration, no format change, every
existing vault and backup opens exactly as before.**

## What's new

- **A simpler, safer editor.** The Advanced section and its Key field are gone
  (keys keep riding group copies and exports automatically); the optional Note
  sits behind a quiet collapsed row; the green Save is bigger and always
  visible, pinned to the editor's foot; and changing a discrete control (icon,
  toggles, folder, tags) asks "Save changes?" first — typing never interrupts
  you. A dirty draft is never silently thrown away on selection change
  anymore: it asks Save / Discard / Stay.
- **Paste arrives clean.** Anything you paste into a note or document lands as
  YOUR words — colors, fonts and backgrounds from the source die at the door
  (a paste from a dark-mode app no longer paints a dark block).
- **A modern font for values.** The "DOS font" look is gone: values, previews
  and masked fields render in the modern UI typeface; Farsi values keep their
  proper Vazirmatn shape everywhere.
- **Document groups edit in place.** Click a document group and the editor is
  right there — no reveal step, ready to paste when the document is empty.
- **Columns that breathe.** Drag the dividers between sidebar / list / detail
  to any width you like (keyboard arrows work too, double-click resets);
  widths are remembered per device, within sane limits.
- **A calmer palette for "on" states.** Tabs, preset chips, chosen options and
  the favorited star use a softer pastel blue — while real actions, selection
  and focus keep the strong blue. On means on; it doesn't shout anymore.
- **Search like Obsidian.** Every content hit — secret values and document
  bodies included — now shows a short, highlighted snippet of where the match
  lives, with the keyword always visible, at every width, in both windows,
  in both themes, in Farsi too. The redact-content toggle still silences
  everything, and the vault snapshot stays redacted.
- **The taskbar heal.** The fading/multiplying tray icons got exactly what the
  diagnosis needed: a lifecycle log (see the checklist below), rebuilds that
  wait for the desktop to settle instead of stampeding, a health check before
  rebuilding a healthy icon, and a clean hand-off when a new build takes over
  (the old icon is removed before the new one appears).

## The device checklist (a few minutes — the two checks I can't do from here)

1. Update to v1.33.0 (self-update finds it, or run the installer / swap the
   portable).
2. **The taskbar check (owner-verify #1):** reboot Windows once with Clavis
   set to start automatically — the tray icon should be there, alive, and NOT
   fade when the mouse passes near it; only ONE Clavis icon at any time. Then
   hover the icon, click it (the quick search opens), and — if you have both
   builds handy — run the new portable while the old one runs: the old icon
   should vanish and the new build's Manager opens, one icon the whole way.
   If anything looks wrong: open Clavis → Settings → Data → Open data folder
   and send me the `Clavis.log` file you'll find there — it records every
   tray add/remove, every taskbar event and the hand-over, and it says which
   of the three suspect mechanisms fired. No secrets are ever written to it.
3. **The no-console check (owner-verify #2, standing from v1.32.0):** let the
   app update itself live once — during the download/install hand-off there
   must be NO black console window. The flag is test-pinned; your machine is
   the final word.
4. **Search:** type letters of a word you know lives inside a secret value or
   a document — you now see the short highlighted snippet with the keyword
   visible; the redact toggle still silences it.
5. **Columns:** drag the dividers; arrows resize, double-click resets; the
   widths survive a restart.
6. **Both themes + فارسی:** toggle Dark and switch the language — the pastel
   active states, the star, the search snippets and the editors read clean in
   all four combinations.

## Verified this round

The full gate set on the shipped tree: type-check + production build, the
complete test suite (597 tests — the round's +81 pins across the editor,
paste, font, columns, palette and search), the design-token lint, the WCAG AA
contrast gate (51 pairs), the zero-English-literals string gate — all green,
plus the Go suite (10 packages, the new tray-log and tray-health suites
included) both locally and on CI's Windows runner, and the Windows release
build cross-checked. The taskbar work is unit-pinned where the sandbox can
pin it and honestly owner-verified where it cannot (the checklist above).

## Nothing about the vault changes

No migration, no schemaVersion bump, no new stored fields this round. The
search widening is a display-side answer only (the stored vault stays
redacted in every snapshot); backups, the clipboard-privacy formats, the
exports and the self-updater behave exactly as v1.32.0.
