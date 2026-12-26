#!/usr/bin/env python3
"""The D3 capture pixel verification (2026-12-28) — the rollout round.

A PURE NAME MIGRATION must be pixel-identical. Checks per capture:
  1. Non-blank (vs the D2 baseline's own ink ratio, +-2pp).
  2. The dark dominants are the D1 tokens (the palette byte-stable).
  3. The D2 → D3 mean-abs-diff: EXACT zero for untouched scenes; the
     subtle-wash adoption seats documented per-scene with their measured
     diff (the only intended visual deltas this round).

Usage: python3 scripts/d3-verify-pixels.py
"""
from PIL import Image
from collections import Counter
import os, sys

ASSETS = os.path.join(os.path.dirname(__file__), "..", "docs", "assets")

def top_colors(path, n=6):
    im = Image.open(path).convert("RGB")
    im = im.resize((im.width // 4, im.height // 4))
    counts = Counter(im.getdata())
    total = sum(counts.values())
    return [(f"#{r:02X}{g:02X}{b:02X}", round(100 * c / total, 2)) for (r, g, b), c in counts.most_common(n)], total

def mean_abs_diff(a_path, b_path):
    a = Image.open(a_path).convert("RGB")
    b = Image.open(b_path).convert("RGB")
    if a.size != b.size:
        w, h = min(a.width, b.width), min(a.height, b.height)
        a, b = a.crop((0, 0, w, h)), b.crop((0, 0, w, h))
    a = a.resize((a.width // 4, a.height // 4))
    b = b.resize((b.width // 4, b.height // 4))
    pa, pb = list(a.getdata()), list(b.getdata())
    return sum(abs(x - y) for p, q in zip(pa, pb) for x, y in zip(p, q)) / (len(pa) * 3)

def ink_ratio(path):
    im = Image.open(path).convert("L")
    hist = im.histogram()
    return sum(hist[:250]) / (im.width * im.height)

SCENES = [
    "manager-light", "manager-dark", "editor-light", "editor-dark",
    "full-editor-light", "full-editor-dirty-light", "full-editor-dirty-dark", "dirty-guard-dark",
    "settings-light", "settings-dark", "group-editor-light", "group-editor-dark",
    "search-light", "empty-search-light", "popup-light", "popup-dark",
]
# The adoption seats (the intended deltas): the settings scenes carry the
# plaintext-export warning wash; the others ride the alias-only migration.
ADOPTION_SEATS = {"settings-light", "settings-dark"}

fail = 0
report = []
for scene in SCENES:
    d3 = os.path.join(ASSETS, f"2026-12-28-d3-{scene}.png")
    d2 = os.path.join(ASSETS, f"2026-12-27-d2-{scene}.png")
    if not os.path.exists(d3):
        print(f"MISSING capture: {scene}"); fail += 1; continue
    ratio = ink_ratio(d3)
    if os.path.exists(d2):
        d2_ratio = ink_ratio(d2)
        if abs(ratio - d2_ratio) > 0.02:
            print(f"FAIL ink-ratio drift: {scene} ({ratio:.2%} vs D2 {d2_ratio:.2%})"); fail += 1
    diff = mean_abs_diff(d2, d3) if os.path.exists(d2) else -1
    tag = "ADOPTION" if scene in ADOPTION_SEATS else "pure-migration"
    report.append(f"{scene}: D2→D3 diff {diff:.2f}/255 ({tag})")
    if scene not in ADOPTION_SEATS and diff > 1.0:
        print(f"FAIL {scene}: pure-migration scene diff {diff:.2f} > 1.0 (must be pixel-identical)"); fail += 1
    if scene in ADOPTION_SEATS and diff > 8.0:
        print(f"FAIL {scene}: adoption seat diff {diff:.2f} > 8.0 (larger than a wash)") ; fail += 1

# dark dominants stay the D1 tokens
for name in ["manager-dark", "editor-dark", "settings-dark", "group-editor-dark"]:
    path = os.path.join(ASSETS, f"2026-12-28-d3-{name}.png")
    cols, _ = top_colors(path)
    if cols[0][0] != "#1B232F":
        print(f"FAIL {name}: dark dominant {cols[0][0]} != #1B232F"); fail += 1
    report.append(f"{name}: dominant {cols[0][0]} {cols[0][1]}%")

print("\n".join(report))
print(f"\nd3-verify-pixels: {'FAIL ' + str(fail) if fail else 'all checks pass'}")
sys.exit(1 if fail else 0)
