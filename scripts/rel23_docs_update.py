#!/usr/bin/env python3
"""The v1.53.0 release-flight docs: HANDOFF record closed in place (the
session goal was written at open per AGENTS §2.6; this replaces the
'in flight' status with the landed one), CHANGELOG entry prepended,
DECISIONS §199 appended. Run after the flight completes; the run ids and
artifact digests are the real ones below."""
import pathlib

RUN_CI = "52285258760"          # the CI run on the stamped main (5d028db)
RUN_REL = "52285714798"         # the Release run on the v1.53.0 tag
PORTABLE = "Portable 23,109,632 bytes sha256 e79f9d38… (re-downloaded and byte-verified)"
SETUP = "Setup 16,297,510 bytes sha256 dfce3c9c… (re-downloaded and byte-verified)"

handoff = pathlib.Path("docs/HANDOFF.md")
old_text = handoff.read_text(encoding="utf-8")

OPEN_STATUS = """**Status at open (the gates just ran green on the stamped bytes):** tsc+vite clean; vitest **822/822**; the three lints (tokens/strings/jsx) + contrast **87/87** clean; gofmt clean; go vet green both on linux and GOOS=windows; go test ./internal/... **11/11 ok**; the PE32+ GUI production cross-build green (dist/Clavis.exe **22,989,312 bytes**). The tag follows CI green on the stamped main. **The record closes when the Release run lands.**"""

CLOSED_STATUS = f"""**Status: DONE — v1.53.0 is live.** The flight, end to end: the byte-safe stamp (7f874f2, scripts/rel23_version_stamp.py, 4 files / 5 lines — app.go, clavis.nsi, winres ×2, types.ts; the tag is the fifth place); the FULL gate set green on the stamped bytes (tsc+vite clean, vitest 822/822, the three lints + contrast 87/87, gofmt clean, go vet green on linux and GOOS=windows, go test ./internal/... 11/11 ok, the PE32+ GUI production cross-build 22,989,312 bytes); the paste-ready notes (5d028db); CI green on the stamped main BEFORE the tag (run {RUN_CI}); the tag v1.53.0; the Release run green (run {RUN_REL}); both artifacts re-downloaded and byte-verified ({PORTABLE}; {SETUP}); the notes patched from scripts/rel23_release_notes_v1.53.0.md; releases/latest → v1.53.0 — the in-app self-updater offers v1.53.0 on the next check. The owner's smoke test on the real Windows desktop stays the owner's — tray, hotkey, lock screens and the update path are runtime behaviors no sandbox can exercise.

**What v1.53.0 flies:** the tray-stability round (all 7 steps of the §196 plan — the quit-path NIM_DELETE + the quitting flag, the window-count probe, the probe-gated hidden rebuild, the relay timeout abort, the ~3s×10 hotkey retry, the updater's PID wait), the security protocol per docs/specs/security-protocol.md (§197 — the Security tab as the 4th Settings tab, the app lock with both lock screens + idle re-lock + the 423 refusals, the CLAVIS-ENC1 encrypted backups with the .cvx suffix), and the five-item round's four fixes (§198 — the per-field emoji, the one-field save gate, the trash header's count-only line, the ~2-paragraph Read more). Item 3 of the five-item round (the missing Security tab) closes with this flight: the installed exe finally carries it.

**Repo state:** clean tree on main; the v1.53.0 tag and its release are the fifth version place; nothing unreleased is sitting on main. **Standing limits:** the §125 rule (the version stamps only on the owner's explicit release order) keeps standing for future versions."""

assert OPEN_STATUS in old_text, "the open-status paragraph was not found verbatim — check the file"
new_text = old_text.replace(OPEN_STATUS, CLOSED_STATUS, 1)
assert new_text != old_text
handoff.write_text(new_text, encoding="utf-8")

ch = pathlib.Path("CHANGELOG.md"); old = ch.read_text(encoding="utf-8")
ch.write_text(f"""## 2026-12-28 (late night) — v1.53.0 RELEASED — the two-lane build + the five-item follow-up fly

The owner ordered the release in the wrap-up message. The stamp (7f874f2, scripts/rel23_version_stamp.py — byte-safe 4 files / 5 lines), the full gate set green on the stamped bytes, CI green on the stamped main (run {RUN_CI}), the tag, the Release run green (run {RUN_REL}), both artifacts re-downloaded and byte-verified ({PORTABLE}; {SETUP}), the notes patched from scripts/rel23_release_notes_v1.53.0.md, releases/latest → v1.53.0. What flies: the seven-step tray-stability round (the ghost/double taskbar icon, the dead shortcut, the auto-close panic family), the Security tab + the app lock + the CLAVIS-ENC1 encrypted backups (the "no security tab" report closes — the installed exe finally carries it), and the four follow-ups (the per-field emoji, the one-field save gate, the trash header's count-only line, the ~2-paragraph Read more). No vault format change; old plaintext backups keep importing.

""" + old, encoding="utf-8")

dec = pathlib.Path("docs/DECISIONS.md"); old = dec.read_text(encoding="utf-8")
dec.write_text(old + f"""
## §199 — 2026-12-28 (late night) — v1.53.0 flies on the owner's wrap-up order

- **The release order is the wrap-up message itself:** "make sure you commit push deploy and release and push to code" — the §125/§195 rule (stamps only on explicit order) is satisfied; the no-release limit recorded in HANDOFF is spent for this flight and the rule keeps standing for future versions.
- **One release, not three:** the tray-stability round (§196), the security protocol (§197) and the five-item follow-up (§198) were built as separate lanes but fly together as v1.53.0 — a minor bump earned by the security protocol (a feature), with the fixes and follow-ups riding along; v1.52.0 is the installed floor and every lane was already CI-green on main.
- **The version-lag answer ships as a release, not a code change:** the "no security tab in 1.52" report closes by the stamp, exactly as §198 predicted — the v1.53.0 artifacts carry the Security tab, the app lock and the encrypted backups.
- **The flight keeps the §195/§191 sequence:** full gates on the stamped bytes first, CI green on the stamped main BEFORE the tag, then the tag → the Release run → both artifacts re-downloaded and byte-verified (sizes + sha256) → the notes patched → latest confirmed → the docs close.
""", encoding="utf-8")
print("docs written")
