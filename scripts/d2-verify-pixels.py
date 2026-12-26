#!/usr/bin/env python3
"""The D2 capture pixel verification (2026-12-27) — the spacing round.

Checks, per capture (the d1/d0 pattern):
  1. Non-blank (a real render, not a white page).
  2. The dark dominants are the D1 tokens (D2 touches ZERO colors —
     the palette must be byte-stable through the round).
  3. The light manager/editor seats sit close to the D1 captures
     (spacing moves pixels; colors must not).

Usage: python3 scripts/d2-verify-pixels.py
"""
from PIL import Image
from collections import Counter
import os

ASSETS = os.path.join(os.path.dirname(__file__), "..", "docs", "assets")

def top_colors(path, n=6):
    im = Image.open(path).convert("RGB")
    im = im.resize((im.width // 4, im.height // 4))
    counts = Counter(im.getdata())
    total = sum(counts.values())
    return [(f"#{r:02X}{g:02X}{b:02X}", round(100 * c / total, 2)) for (r, g, b), c in counts.most_common(n)], sum(counts.values())

def mean_abs_diff(a_path, b_path):
    a = Image.open(a_path).convert("RGB")
    b = Image.open(b_path).convert("RGB")
    if a.size != b.size:
        # crop both to the common size (the D1 pair may differ in height)
        w = min(a.width, b.width)
        h = min(a.height, b.height)
        a = a.crop((0, 0, w, h))
        b = b.crop((0, 0, w, h))
    a = a.resize((a.width // 4, a.height // 4))
    b = b.resize((b.width // 4, b.height // 4))
    pa, pb = list(a.getdata()), list(b.getdata())
    return sum(abs(x - y) for p, q in zip(pa, pb) for x, y in zip(p, q)) / (len(pa) * 3)

fail = 0
report = []

# 1. every capture non-blank — light scenes are legitimately near-white
#    (the Bitwarden near-white surfaces), so the bar is the D1 baseline's
#    own ink ratio for the same scene (+-2pp); dark scenes carry the
#    absolute 15% floor.
def ink_ratio(path):
    im = Image.open(path).convert("L")
    hist = im.histogram()
    return sum(hist[:250]) / (im.width * im.height)

for name in sorted(os.listdir(ASSETS)):
    if not name.startswith("2026-12-27-d2-"):
        continue
    scene = name.replace("2026-12-27-d2-", "")
    path = os.path.join(ASSETS, name)
    ratio = ink_ratio(path)
    d1_path = os.path.join(ASSETS, f"2026-12-27-d1-{scene}")
    if os.path.exists(d1_path):
        d1_ratio = ink_ratio(d1_path)
        if abs(ratio - d1_ratio) > 0.02:
            print(f"FAIL ink-ratio drift: {name} ({ratio:.2%} vs D1 {d1_ratio:.2%})")
            fail += 1
    elif "dark" in scene and ratio < 0.15:
        print(f"FAIL blank-ish dark: {name} ({ratio:.2%})")
        fail += 1
print(f"non-blank: {len([n for n in os.listdir(ASSETS) if n.startswith('2026-12-27-d2-')])} captures checked")

# 2. the dark dominants = the D1 tokens (the palette rides unchanged)
DARK_EXPECT = {"#1B232F": 60.0, "#0F141C": 4.0, "#141B26": 1.0}
for name in ["manager-dark", "editor-dark", "settings-dark", "group-editor-dark"]:
    path = os.path.join(ASSETS, f"2026-12-27-d2-{name}.png")
    cols, _ = top_colors(path)
    dom = cols[0][0]
    expected = "#1B232F"
    report.append(f"{name}: dominant {dom} {cols[0][1]}%")
    if dom != expected:
        print(f"FAIL {name}: dark dominant {dom} != {expected}")
        fail += 1


# 3. light diff vs the D1 captures (spacing moves pixels; colors must not)
for name in ["manager-light", "editor-light", "settings-light", "popup-light", "search-light"]:
    d1 = os.path.join(ASSETS, f"2026-12-27-d1-{name}.png")
    d2 = os.path.join(ASSETS, f"2026-12-27-d2-{name}.png")
    if not os.path.exists(d1):
        continue
    diff = mean_abs_diff(d1, d2)
    report.append(f"{name}: D1→D2 mean-abs-diff {diff:.1f}/255")
    if diff > 30:
        print(f"FAIL {name}: D1→D2 diff {diff:.1f} too large (colors should be stable)")
        fail += 1

# 4. the A/B pair: 44 vs 46 differ ONLY in row geometry — same palette
for theme in ["light", "dark"]:
    a = os.path.join(ASSETS, f"2026-12-27-d2-ab44-manager-{theme}.png")
    b = os.path.join(ASSETS, f"2026-12-27-d2-ab46-manager-{theme}.png")
    cols_a, _ = top_colors(a)
    cols_b, _ = top_colors(b)
    same_dominant = cols_a[0][0] == cols_b[0][0]
    diff = mean_abs_diff(a, b)
    report.append(f"ab44-vs-ab46 {theme}: dominants {cols_a[0][0]}/{cols_b[0][0]} same={same_dominant} diff {diff:.1f}/255")
    if not same_dominant:
        print(f"FAIL A/B {theme}: dominant mismatch {cols_a[0][0]} vs {cols_b[0][0]}")
        fail += 1

print("\n".join(report))
print(f"\nverify-pixels: {'FAIL ' + str(fail) if fail else 'all checks pass'}")
raise SystemExit(1 if fail else 0)
