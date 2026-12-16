#!/usr/bin/env python3
"""§132 FLIGHT (2026-12-16) — the flight records graft: DECISIONS §132's
flight paragraph, BUILD_LOG's closeout, CHANGELOG's session body extended,
HANDOFF rewritten for the shipped state (the bd9a4f7 pattern)."""
from pathlib import Path

D = Path("/home/z/my-project/repos/Clavis")

FLIGHT = "**The §132 FLIGHT (2026-12-16, the sixth window): RESOLVED — v1.30.3 RELEASED, the W9 lockstep pair CLOSED.** main pushed `bd9a4f7..b94c48e` (clean fast-forward) → CI GREEN on the round's commit (run 49864106319 — every step green on both jobs, the Windows runner's `go test` executing the REWRITTEN broadcast round-trip: two real HWND_BROADCAST broadcasts, both delivered through the top-level watch window; the relay's held/free mutex pair beside it; the gofmt gate green on the tab-repaired blobs) → the annotated tag `v1.30.3` at b94c48e (the doubled-word check clean) → the Release workflow GREEN (run 49864887139) → **Release 485227728 live** (https://github.com/assadigit/Clavis/releases/tag/v1.30.3), both artifacts re-downloaded and byte-verified against GitHub's own asset digests — **Clavis-Portable-1.30.3.exe 14,427,648 bytes, sha256 f31836879a6fa9f3b63f309e6cb985352713fa8406e92b4f22ffcf268058cb72** (PE32+ GUI x86-64, MZ/PE/machine 0x8664/GUI-subsystem verified on the re-downloaded file) and **Clavis-Setup-1.30.3.exe 7,992,879 bytes, sha256 2a5face263cc873deb01673a6795a9bd7732d71e91a56b285ddfbe0c07df8d64** (NSIS installer) — `releases/latest` → v1.30.3, the descriptive title (\"v1.30.3 — The persistence round: the tray ghost finished off, and the upgrade trap closed\") + the full notes body (the W9 what's-new + the device checklist + the byte-digest note) patched via the API.\n\n**The lockstep twin:** verify-only + the v0.30.3/vc35 stamp (the phone has no tray and no Run key — nothing to fix; the pair rides as always) — the twin's own flight is its repo's record.\n"

# DECISIONS: append the flight paragraph before the twin line (replace the
# round's closing "Tests." paragraph tail marker is unstable; instead append
# after the last line of §132's Tests paragraph, i.e. at the file end).
dec = D / "docs/DECISIONS.md"
t = dec.read_text(encoding="utf-8")
assert t.rstrip().endswith("(`scripts/w9_version_stamp.py`)."), "DECISIONS §132 tail moved"
dec.write_text(t.rstrip() + "\n\n" + FLIGHT, encoding="utf-8")
print("DECISIONS: §132 flight appended")

# BUILD_LOG: the closeout entry.
blog = D / "docs/BUILD_LOG.md"
t = blog.read_text(encoding="utf-8")
assert t.rstrip().endswith("the flight's CI green is their proof."), "BUILD_LOG tail moved"
closeout = "\n- **The v1.30.3 FLIGHT (2026-12-16, the sixth window):** main `bd9a4f7..b94c48e` → CI GREEN (run 49864106319, every step both jobs — the Windows runner's go test executed the rewritten HWND_BROADCAST round-trip and the relay's mutex pair) → the annotated tag v1.30.3 at b94c48e (doubled-word check clean) → the Release workflow GREEN (run 49864887139) → **Release 485227728 live**, both artifacts re-downloaded and byte-verified against GitHub's own asset digests (Portable 14,427,648 bytes sha256 f3183687…cb72; Setup 7,992,879 bytes sha256 2a5face2…8d64), releases/latest → v1.30.3, the descriptive title + the full notes patched via the API.\n"
blog.write_text(t.rstrip() + closeout, encoding="utf-8")
print("BUILD_LOG: closeout appended")

# CHANGELOG: extend the session body with the flight sentence.
cl = D / "CHANGELOG.md"
t = cl.read_text(encoding="utf-8")
anchor = "The mobile half is verify-only + the v0.30.3/vc35 stamp.\n"
assert t.count(anchor) == 1, "CHANGELOG anchor moved"
flight_sentence = ("The mobile half is verify-only + the v0.30.3/vc35 stamp. "
    "**The §132 FLIGHT (2026-12-16, the sixth window): RESOLVED — v1.30.3 RELEASED, the W9 lockstep pair CLOSED.** "
    "main `bd9a4f7..b94c48e` → CI GREEN (run 49864106319 — the Windows runner executed the REWRITTEN broadcast round-trip: two real HWND_BROADCAST broadcasts both delivered through the top-level watch window, and the relay's held/free mutex pair beside it) → the annotated tag v1.30.3 at b94c48e (the doubled-word check clean) → the Release workflow GREEN (run 49864887139) → **Release 485227728 live** (https://github.com/assadigit/Clavis/releases/tag/v1.30.3), both artifacts re-downloaded and byte-verified against GitHub's own asset digests — **Clavis-Portable-1.30.3.exe 14,427,648 bytes, sha256 f31836879a6fa9f3b63f309e6cb985352713fa8406e92b4f22ffcf268058cb72** and **Clavis-Setup-1.30.3.exe 7,992,879 bytes, sha256 2a5face263cc873deb01673a6795a9bd7732d71e91a56b285ddfbe0c07df8d64** — releases/latest → v1.30.3, the descriptive title + the full notes patched via the API.\n")
cl.write_text(t.replace(anchor, flight_sentence, 1), encoding="utf-8")
print("CHANGELOG: flight sentence grafted")

# HANDOFF: rewrite the session header for the shipped state.
ho = D / "docs/HANDOFF.md"
t = ho.read_text(encoding="utf-8")
old_head = "**Status: DONE at the working tree, all gates green; the flight (push → CI → tag → release → byte-verify) is this window.**"
new_head = ("**Status: DONE and RELEASED — v1.30.3 is live (Release 485227728). The flight:** main `bd9a4f7..b94c48e` → CI GREEN (run 49864106319 — the Windows runner executed the rewritten HWND_BROADCAST round-trip and the relay's mutex pair) → the annotated tag v1.30.3 at b94c48e → the Release workflow GREEN (run 49864887139) → both artifacts re-downloaded and byte-verified against GitHub's own asset digests (Clavis-Portable-1.30.3.exe 14,427,648 bytes, sha256 f3183687…cb72; Clavis-Setup-1.30.3.exe 7,992,879 bytes, sha256 2a5face2…8d64), releases/latest → v1.30.3, the descriptive title + the full notes patched via the API. The W9 lockstep pair is CLOSED (the mobile's v0.30.3/vc35 stamp rides its own window).**")
assert t.count(old_head) == 1, "HANDOFF head moved"
ho.write_text(t.replace(old_head, new_head, 1), encoding="utf-8")
print("HANDOFF: session rewritten for the shipped state")
