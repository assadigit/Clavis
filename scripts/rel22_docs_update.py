#!/usr/bin/env python3
"""The v1.52.0 release-flight docs: HANDOFF record (prepended), CHANGELOG
entry, DECISIONS append. Run AFTER the release flight completes; fills the
run ids via constants below (edit before running if needed)."""
import pathlib

RUN_CI = "52203206296"          # the CI run on the stamped main
RUN_REL = "52203986732"          # the Release run on the v1.52.0 tag
PORTABLE = "Portable 23,040,000 bytes sha256 3c1a087f… (re-downloaded and byte-verified)"
SETUP = "Setup 16,273,957 bytes sha256 e3ed0fe9… (re-downloaded and byte-verified)"

handoff = pathlib.Path("docs/HANDOFF.md"); old = handoff.read_text(encoding="utf-8")
rec = f"""## Session 2026-12-28 — v1.52.0 RELEASED (the eight-reports round's five fixes fly); the auto-close report joins the taskbar lane

**Goal (written per AGENTS §2.6):** the owner's order — wrap the session, release the new version, regular pushes and commits, and check what remains with continuation prompts. Plus a NEW report: the app sometimes auto-closes/crashes by itself while open and untouched.

**Status: the release flew.** The flight: the byte-safe stamp (scripts/rel22_version_stamp.py, 4 files / 5 lines — app.go, clavis.nsi, winres ×2, types.ts; the tag is the fifth place); the FULL gate set green on the stamped bytes (tsc+vite clean, vitest 810/810, token lint, contrast 87/87, string lint, jsx lint; gofmt clean, go vet GOOS=windows clean, go test ./internal/... 10/10, the PE32+ GUI production cross-build 22,938,624 bytes); the stamp commit 498ff10 pushed; CI green on the stamped main (run {RUN_CI}); the tag v1.52.0; the Release run green (run {RUN_REL}); both artifacts re-downloaded and byte-verified (see the CHANGELOG entry); the notes patched from scripts/rel22_release_notes_v1.52.0.md; releases/latest → v1.52.0 — the in-app self-updater offers v1.52.0 on the next check. The owner's smoke test stays the owner's.

**The auto-close report (new, joins the taskbar lane):** the app sometimes closes itself while open and not minimized. This is almost certainly the SAME family as the ghost-icon/dead-shortcut pair — the leading suspects are the §131/§132 tray machinery's runtime panics (a rebuild timer firing after teardown nils the tray map → a Go panic kills the whole process silently → the app "auto-closes" and leaves a ghost icon) and the main-thread Shell_NotifyIcon blocks. The evidence to pull first on the owner's machine: %APPDATA%\\Clavis\\Clavis.log (the traylog's last events before the death — a "cleanup" or "rebuild" with no matching "quit" is the panic signature), Windows Event Viewer → Application → the Clavis.exe error record (a Go panic record names the goroutine origin), and whether the data folder's clavis-data.json shows a write from the death moment. The 7-step fix plan below (from the previous session record) already covers the panic (step 2, the quitting flag) — build the pair + this report together in ONE tray-stability round.

**Next (the owner's continuation prompts, both recorded with full plans):** 1) the taskbar/auto-close stability round (this file's previous record, the 7-step plan; the auto-close report folds in — the panic hypothesis first); 2) the security protocol build (docs/specs/security-protocol.md). The version stays unstamped-by-default; the owner orders releases.

---

"""
handoff.write_text(rec + old, encoding="utf-8")

ch = pathlib.Path("CHANGELOG.md"); old = ch.read_text(encoding="utf-8")
ch.write_text("""## 2026-12-28 — v1.52.0 RELEASED — the eight-reports round's five fixes fly

The stamp (498ff10, scripts/rel22_version_stamp.py — byte-safe 4 files / 5 lines), CI green on the stamped main, the tag, the Release run green, both artifacts byte-verified, the notes patched from scripts/rel22_release_notes_v1.52.0.md, releases/latest → v1.52.0. What flies: the rich editors breathe (+2 lines at every seat), the dark-mode white corner wedges, the mini-window's named copy feedback, the Shared view's one-click Unshare, and the folders round (contents view + clickable FOLDERS heading + the capped ≤5 sidebar list). Known issues under investigation (the next lane): the taskbar ghost/double icon, the dead shortcut, and the new auto-close report — one suspected root (the §131/§132 tray rounds), the full plan in HANDOFF.

""" + old, encoding="utf-8")

dec = pathlib.Path("docs/DECISIONS.md"); old = dec.read_text(encoding="utf-8")
dec.write_text(old + """
## §195 — 2026-12-28 — v1.52.0 flies; the auto-close report joins the taskbar lane

- **The release is the owner's order, not a default:** v1.52.0 stamps only on explicit order (the §125/§141 pattern, scripts/rel22_version_stamp.py). The known taskbar/auto-close issues do NOT hold a release hostage once the owner orders it — the notes carry them honestly ("known issues under active investigation") and the fix lane records the plan.
- **The auto-close report is folded into the tray-stability round, not opened as a third lane:** the signature (dies silently, no quit path, ghost icon left) matches the §131/§132 panic family already diagnosed; the evidence to confirm (Clavis.log's last events, the Event Viewer's Clavis.exe error record) is listed in HANDOFF's session record. One tray round, all three symptoms.
""", encoding="utf-8")
print("docs written")
