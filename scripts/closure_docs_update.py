#!/usr/bin/env python3
"""The session-close docs: HANDOFF's final record prepended (cont. 7 —
the owner's smoke-test PASS on v1.54.3, the at-rest round closed as
owner-verified, the polish list left open), CHANGELOG entry, DECISIONS
§211 (the round's closure). Run once at close."""
import pathlib

handoff = pathlib.Path("docs/HANDOFF.md")
old = handoff.read_text(encoding="utf-8")

RECORD = """## Session 2026-12-30 (cont. 7) — CLOSE: the smoke test PASSES on v1.54.3 — the at-rest round is owner-verified

**Goal (written per AGENTS §2.6):** the owner's v1.54.3 report and the session's wrap-up order — record the pass, close the round, leave the repo fully pushed/released.

**The owner's report, verbatim in substance:** "1. new vault worked. 2. seal worked. 3. Password worked for inactivity. I think we're good to go now. there are some polishes needed but nothing urgent right now." — the three essentials on the real Windows desktop: **the create** (the §210 fix confirmed live: the vault verbs work for the first time since v1.23.0), **the seal** (the at-rest encryption choreography completed on the test vault), and **the inactivity lock**. Not reported (recorded honestly, not claimed): the checklist's deeper optional steps — the second-account key-loss simulation, the `.cvx` export→import round-trip, the phone round-trip — the owner called the round good to go on the essentials; the checklist stays in the repo for any future run.

**Status: DONE — the at-rest vault encryption round (DECISIONS §200–§204, flown as v1.54.0) is closed as owner-verified, and the v1.54.x freeze saga is closed with its root cause fixed and live-confirmed (§209→§210: instrument → photograph → fix).** The v1.54.3 line: main 8f24666 (clean, == origin), the tag v1.54.3, releases/latest → v1.54.3 (both assets byte-verified at the flight), CI green on every pushed commit including the docs.

**Open, not urgent (the owner's "polishes" — none blocks anything):**
1. The §207 A/B: the disabled PRIMARY button still reads blue at 0.7 opacity — A (recommended) gives the disabled primary a visibly inactive surface.
2. The older-build fine-print follow-up from §206: one line in the smoke-test checklist and one in the at-rest spec's older-build section ("an older build (≤1.53.0) cannot refuse a sealed vault — open a sealed vault with 1.54.0+ only").
3. The two tidy-up leftovers: docs/specs/security-protocol.md's stale "awaiting build" header, and the Clavis-Design-System-Implementation-Pack (folder + zip) at the repo root (AGENTS §8's program-package rule — its programme closed at v1.51.0).

**Standing limits:** the §125 rule (the version stamps only on the owner's explicit release order) keeps standing. The session's GitHub token: used for the pushes/API calls of this session, stored only in the untracked work/.env outside the repo, deleted at this close — **the owner should revoke it** (its purpose is served).

---

"""

assert old.startswith("## Session 2026-12-30 (cont. 6)"), "the expected top record is missing — check the file"
handoff.write_text(RECORD + old, encoding="utf-8")

ch = pathlib.Path("CHANGELOG.md"); old = ch.read_text(encoding="utf-8")
ch.write_text("""## 2026-12-30 (cont. 3) — CLOSE: the smoke test passes on v1.54.3; the at-rest round is owner-verified

The owner's report on v1.54.3: the new vault worked (the §210 fix confirmed live on the real desktop — the vault verbs' first success since v1.23.0), the seal worked, the inactivity lock worked. "Good to go; some polishes needed but nothing urgent." The at-rest vault encryption round (flown as v1.54.0) is closed as owner-verified; the v1.54.x freeze saga closes with its root cause fixed and live-confirmed (the instrument → photograph → fix arc, DECISIONS §209–§210). Left open, not urgent: the §207 disabled-primary A/B, the older-build fine-print lines (the checklist + the spec), the two tidy-up leftovers (the security-protocol spec's stale header; the design-system pack at the repo root). Repo state at close: main 8f24666 clean == origin, the v1.54.3 tag and release live, releases/latest → v1.54.3, CI green on every pushed commit.

""" + old, encoding="utf-8")

dec = pathlib.Path("docs/DECISIONS.md"); old = dec.read_text(encoding="utf-8")
assert "## §211" not in old, "§211 already exists"
dec.write_text(old + """
## §211 — 2026-12-30 — the at-rest round closes as owner-verified; the v1.54.x freeze arc's record and what stays open

- **The owner's v1.54.3 pass report:** "1. new vault worked. 2. seal worked. 3. Password worked for inactivity. … we're good to go now. there are some polishes needed but nothing urgent." The three essentials confirmed on the real Windows desktop. The checklist's deeper optional steps (the second-account key-loss simulation, the `.cvx` round-trip, the phone round-trip) were not reported; the owner is the final word (the house rule) and called the round good — the checklist stays in the repo for any future run.
- **The v1.54.x freeze arc, closed:** the v1.54.0 report ("Create vault not clickable") → §207 (the dialog hardening + the step trace; the blind-fix declined) → v1.54.1 (still frozen, `last=` empty) → §209 (the stack-photograph instrument + the 20 s honest refusal; the "machine-specific" verdict — corrected by §210) → v1.54.2 (the photograph: the create parked at Create's first mutex Lock with no holder) → §210 (the root cause: main()'s empty-shell boot wired a nil store into the controller; the boot list panicked inside the explicit mutex section; net/http recovered it and the lock stayed held — every vault verb dead on every real boot since v1.23.0) → v1.54.3 (the parameter fix + the poison-class guard, both-direction-proven pins) → **live-confirmed by the owner's create**. The arc is the house case study for the instrument-first pattern: each of the owner's retries was converted into the decisive datum, and no fix shipped without the named cause.
- **What stays open (the owner's "polishes", none urgent, recorded in HANDOFF):** (1) the §207 A/B — the disabled primary's blue-at-0.7-opacity read (A recommended: a visibly inactive surface); (2) the older-build fine-print follow-up from §206 — one line in the smoke-test checklist and one in the at-rest spec's older-build section (a ≤1.53.0 build cannot refuse a sealed vault); (3) the two tidy-up leftovers — the security-protocol spec's stale "awaiting build" header, and the design-system pack at the repo root (AGENTS §8's program-package rule). Revisit: whenever the owner orders the polish round.
- **Credentials:** the session's GitHub token was used for the pushes and API calls, stored only in the untracked work/.env outside the repo (never in any tracked file, commit, log or report), and deleted at this close — the owner revokes it (its purpose is served). The §125 rule keeps standing for future versions.
""", encoding="utf-8")
print("docs written")
