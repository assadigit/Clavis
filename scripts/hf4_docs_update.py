#!/usr/bin/env python3
"""The v1.54.1 hotfix flight docs: HANDOFF record closed in place (the
session goal was written at open per AGENTS §2.6; this replaces the
'at open' status with the landed one), CHANGELOG entry prepended,
DECISIONS §208 appended. Run after the flight completes; the run ids and
artifact digests are the real ones below."""
import pathlib

RUN_CI = "52437201327"          # the CI run on the stamped main (7d55ba0)
RUN_REL = "52437599662"         # the Release run on the v1.54.1 tag
PORTABLE = "Portable 23,208,448 bytes sha256 725dca9f… (re-downloaded and byte-verified against GitHub's own digest; PE32+ GUI, its version resource 1.54.1.0, the Go image carries 1.54.1 and the trace's event names, zero 1.54.0)"
SETUP = "Setup 16,331,248 bytes sha256 78c50615… (re-downloaded and byte-verified against GitHub's own digest; the NSIS installer)"

handoff = pathlib.Path("docs/HANDOFF.md"); t = handoff.read_text(encoding="utf-8")
OPEN = "**Status at open (the order received; the stamp not yet applied):** main = 8ef395b"
assert t.count(OPEN) == 1
start = t.index(OPEN); end = t.index("\n\n---", start)
CLOSED = f"""**Status: DONE — v1.54.1 is live.** The flight, end to end: the byte-safe stamp (0f5b798, scripts/hf4_version_stamp.py, 4 files / 5 lines — app.go, clavis.nsi, winres ×2, types.ts; the tag is the fifth place); the FULL gate set green on the stamped bytes (tsc+vite clean, vitest 837/837, the three lints + contrast 87/87, gofmt clean, go vet green on linux and GOOS=windows, go test ./internal/... 12/12 ok, the PE32+ GUI production cross-build 23,104,000 bytes — the no-syso local build); the paste-ready notes (7d55ba0); CI green on the stamped main BEFORE the tag (run {RUN_CI}, attempt 1 — both check-runs success, every Windows step ran); the tag v1.54.1 (annotated → 7d55ba0); the Release run green (run {RUN_REL}, attempt 1 — the version guard, the syso, the production build, the NSIS installer, the publish); both artifacts re-downloaded and byte-verified ({PORTABLE}; {SETUP}); the notes patched from scripts/hf4_release_notes_v1.54.1.md (the body byte-identical; the title in the §70 descriptive style); releases/latest → v1.54.1 — the in-app self-updater offers v1.54.1 on the next check (the atom fallback and both asset URLs verified anonymously at the exact byte sizes). The hotfix carries ONLY the §207 hardening + the instrument; everything else is exactly v1.54.0. The owner's smoke test resumes on this build — it starts with creating the test vault; a repeat now leaves a "vault:" line in Clavis.log naming the step.

**What the owner should do now:** update to v1.54.1 (in-app "Check for updates", or the installer from the release page) → create the test vault again. If the box says "Creating…" and the slow note appears, wait a moment, check the vault list, close with the ×; if it repeats, send the tail of `%APPDATA%\\Clavis\\Clavis.log` (the "vault:" lines — a "stuck" event names the last completed step). Then the smoke-test checklist from the top.

**Repo state:** clean tree on main; the v1.54.1 tag and its release are the fifth version place; nothing unreleased is sitting on main. **Standing limits:** the §125 rule (the version stamps only on the owner's explicit release order) keeps standing for future versions."""
handoff.write_text(t[:start] + CLOSED + t[end:], encoding="utf-8")

ch = pathlib.Path("CHANGELOG.md"); old = ch.read_text(encoding="utf-8")
ch.write_text(f"""## 2026-12-29 (cont. 4) — v1.54.1 RELEASED — the create-vault hotfix flies (the box never goes silent; the vault verbs log their steps)

The owner ordered the hotfix release ("Release v1.54.1 now"). The stamp (0f5b798, scripts/hf4_version_stamp.py — byte-safe 4 files / 5 lines), the full gate set green on the stamped bytes (vitest 837/837, the three lints + contrast 87/87, gofmt, vet on linux + GOOS=windows, go test ./internal/... 12/12, the PE32+ cross-build), CI green on the stamped main BEFORE the tag (run {RUN_CI}), the tag v1.54.1, the Release run green (run {RUN_REL}), both artifacts re-downloaded and byte-verified against GitHub's digests ({PORTABLE}; {SETUP}), the notes patched from scripts/hf4_release_notes_v1.54.1.md, releases/latest → v1.54.1. What flies: ONLY the §207 hardening (the create dialog's "Creating…" busy label, the honest slow note after 8 s with the × live, refused/rejected creates re-enable) + the instrument (the Go vault verbs' privacy-safe step trace to Clavis.log with a "stuck" event naming the last completed step) — everything else is exactly v1.54.0. The notes say plainly that this does not claim to fix the cause of the report it answers. The owner's smoke test resumes here: create the test vault; a repeat now leaves a diagnosable log.

""" + old, encoding="utf-8")

dec = pathlib.Path("docs/DECISIONS.md"); old = dec.read_text(encoding="utf-8")
assert "## §208" not in old
dec.write_text(old + f"""
## §208 — 2026-12-29 (cont. 4) — v1.54.1 flies on the owner's order: the create-vault hotfix

- **The release order is the owner's answer to the triage's question** ("Release v1.54.1 now") — the §125/§195 rule (stamps only on explicit order) is satisfied; the limit is spent for this flight and the rule keeps standing.
- **The version call: 1.54.0 → 1.54.1 (a patch) — the owner's number, and the right shape:** the hf1 v1.35.1 / hf3 v1.51.1 precedent (a single fix, not a feature — no new user-visible capability beyond the honest box), everything else byte-for-byte the at-rest round. The stamp is the hf pattern (scripts/hf4_version_stamp.py), the notes the honest-hotfix shape: what the box now does, what the log now carries, and what this release does NOT claim to fix.
- **One release, two things, nothing else:** the §207 hardening (the dialog never traps on a silent verb) and the instrument (the vault verbs' step trace to Clavis.log with the "stuck" event). Both are needed together on the real desktop: the first keeps the owner unblocked and honest about what may have happened; the second is how the un-reproduced hang gets found on the machine where it lives (the Windows OS half runs nowhere else).
- **The flight keeps the §195/§199/§191 sequence, with the evidence:** full gates on the stamped bytes first (0f5b798); CI green on the stamped main BEFORE the tag (run {RUN_CI} on 7d55ba0 — both check-runs, every Windows step ran incl. the new Go pin); the annotated tag → 7d55ba0; the Release run (run {RUN_REL}) green through the version guard, the syso, the production build, the NSIS installer and the publish; both artifacts re-downloaded and byte-verified against GitHub's own digests ({PORTABLE}; {SETUP}); the notes patched from the paste-ready file (byte-identical body, the §70 title style); releases/latest → v1.54.1, the atom fallback and the asset URLs verified anonymously.
- **The owner's next move is the smoke test from the top on v1.54.1:** creating the test vault is its first step. A repeat now leaves a "vault:" line in Clavis.log naming the last completed step — the root-cause hunt starts there (DECISIONS §207's reading: the first submit's verb never answered). Revisit: the owner's report.
- **Still open for the owner (§207's A/B, not touched by this flight):** the primary seat's disabled look (blue at 0.7, the D4 §189 dim) — a design call, to be made before any change.
""", encoding="utf-8")
print("docs written")
