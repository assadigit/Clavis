#!/usr/bin/env python3
"""UX Round 14 — the VLM verification helper.

Usage: python3 scripts/r14-vlm.py <image> <prompt-file-or-inline-text>

Calls `z-ai vision` (the round's VLM gate), strips the CLI's status
lines, and prints the model's verdict text. Exit 1 if the call fails.
"""
import json
import subprocess
import sys


def main() -> int:
    image = sys.argv[1]
    prompt = sys.argv[2]
    if len(sys.argv) > 3:  # a prompt file path
        with open(sys.argv[2], encoding="utf-8") as fh:
            prompt = fh.read()
    raw = subprocess.run(
        ["z-ai", "vision", "-p", prompt, "-i", image],
        capture_output=True,
        text=True,
        timeout=180,
    )
    out = raw.stdout
    start = out.find("{")
    if start < 0:
        print("VLM call failed:", raw.returncode, out[:400], raw.stderr[:200])
        return 1
    try:
        data = json.loads(out[start:])
        print(data["choices"][0]["message"]["content"])
        return 0
    except (json.JSONDecodeError, KeyError) as exc:
        print("VLM parse failed:", exc, out[:400])
        return 1


if __name__ == "__main__":
    sys.exit(main())
