#!/usr/bin/env python3
"""M0 — stitch the three deferred ledger blocks (the §63 pattern) from
docs/audits/2026-12-08-multi-vault.md's appendix into the three ledger
files, byte-safely:

  Block 1: docs/DECISIONS.md   — append §67 at the end
  Block 2: CHANGELOG.md        — insert the session (d) entry before
                                 "## 2026-12-08 — session (b)"
  Block 3: docs/HANDOFF.md     — prepend the session (d) entry at the top

The blocks are extracted FROM THE AUDIT FILE ITSELF (fenced markdown
blocks in the appendix), never retyped — the audit says the blocks are
final, do not reword. Idempotence: refuse to run twice (markers checked).
"""
import re
import sys

AUDIT = "docs/audits/2026-12-08-multi-vault.md"
DECISIONS = "docs/DECISIONS.md"
CHANGELOG = "CHANGELOG.md"
HANDOFF = "docs/HANDOFF.md"


def extract_blocks():
    text = open(AUDIT, encoding="utf-8").read()
    # The appendix has exactly three ```markdown fenced blocks.
    blocks = re.findall(r"```markdown\n(.*?)```\n", text, flags=re.S)
    if len(blocks) != 3:
        sys.exit(f"expected 3 fenced blocks in the audit, found {len(blocks)}")
    return blocks


def main():
    b_decisions, b_changelog, b_handoff = extract_blocks()

    # Each block must end with exactly one newline for clean appends.
    def norm(b: str) -> str:
        return b if b.endswith("\n") else b + "\n"

    b_decisions, b_changelog, b_handoff = norm(b_decisions), norm(b_changelog), norm(b_handoff)

    # ---- Block 1: DECISIONS.md — append §67 at the end ----
    d = open(DECISIONS, encoding="utf-8").read()
    if "## v1.23.0 planning additions" in d:
        sys.exit("DECISIONS.md already carries §67 — refusing to run twice")
    if not d.endswith("\n"):
        d += "\n"
    # One blank line between the existing tail and the new section header.
    new_d = d + "\n" + b_decisions

    # ---- Block 2: CHANGELOG.md — insert before the session (b) marker ----
    c = open(CHANGELOG, encoding="utf-8").read()
    marker = "## 2026-12-08 — session (b)"
    if "session (d): the vault round opens as a design session" in c:
        sys.exit("CHANGELOG.md already carries the session (d) entry — refusing to run twice")
    idx = c.find(marker)
    if idx < 0:
        sys.exit("CHANGELOG.md: session (b) marker not found")
    new_c = c[:idx] + b_changelog + "\n" + c[idx:]

    # ---- Block 3: HANDOFF.md — prepend at the top ----
    h = open(HANDOFF, encoding="utf-8").read()
    if "Session 2026-12-08 (d)" in h:
        sys.exit("HANDOFF.md already carries the session (d) entry — refusing to run twice")
    new_h = b_handoff + "\n" + h

    for path, content in ((DECISIONS, new_d), (CHANGELOG, new_c), (HANDOFF, new_h)):
        with open(path, "w", encoding="utf-8", newline="") as fh:
            fh.write(content)
        print(f"stitched: {path} (+{len(content)} bytes total)")

    # Byte-safety proof: the appended/inserted content matches the audit's
    # blocks verbatim (byte comparison, not string equality of re-parses).
    d2 = open(DECISIONS, "rb").read()
    assert b_decisions.encode("utf-8") in d2, "DECISIONS block not byte-identical"
    c2 = open(CHANGELOG, "rb").read()
    assert b_changelog.encode("utf-8") in c2, "CHANGELOG block not byte-identical"
    h2 = open(HANDOFF, "rb").read()
    assert b_handoff.encode("utf-8") in h2, "HANDOFF block not byte-identical"
    print("byte-verified: all three blocks present verbatim")


if __name__ == "__main__":
    main()
