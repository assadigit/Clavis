#!/usr/bin/env python3
"""UX Round 14 — the pale-shadow pixel check.

The VLM reading of a downscaled capture can miss a .06/.08-alpha shadow
(the §172 lesson: the computed-style probe is authoritative — but a
pixel-level look settles 'is it visible at all').

Usage:
  1. scripts/r14-shadow-rect.txt holds one copy: "x,y,w,h" — the button's
     page rect + a 8px margin, produced by the harness probe below.
  2. This script crops that region from the capture and measures the
     darkest row of pixels BELOW the button's border (the shadow's
     footprint) against the row's background luminance.

The harness side (agent-browser eval) that produces the rect:
  (() => { const b = document.querySelector(
     '.clavis-row-action.clavis-btn-icon').getBoundingClientRect();
     return [b.x, b.y, b.width, b.height].join(','); })()
"""
import sys
from PIL import Image

MARGIN = 8


def main(path, rect_csv, label):
    x, y, w, h = (float(v) for v in rect_csv.split(","))
    im = Image.open(path).convert("L")
    # The crop: the button + margin, from the full screenshot.
    box = (int(x - MARGIN), int(y - MARGIN), int(x + w + MARGIN), int(y + h + MARGIN))
    crop = im.crop(box)
    print(f"{label}: button {w:.0f}x{h:.0f} at ({x:.0f},{y:.0f}); crop {crop.size}")
    # Row 1: the background band 3-5px above the button's top border — the
    # control. Row 2: the band 3-5px BELOW the bottom border (past the
    # border line itself, where the shadow paints).
    top_band = []
    for dy in (3, 4, 5):
        top_band += [crop.getpixel((cx, MARGIN - dy)) for cx in range(crop.width)]
    bot_band = []
    for dy in (3, 4, 5):
        bot_band += [crop.getpixel((cx, MARGIN + int(h) + dy)) for cx in range(crop.width)]
    top_min, top_mean = min(top_band), sum(top_band) / len(top_band)
    bot_min, bot_mean = min(bot_band), sum(bot_band) / len(bot_band)
    print(f"  band ABOVE border: min={top_min} mean={top_mean:.1f}")
    print(f"  band BELOW border: min={bot_min} mean={bot_mean:.1f}")
    # The shadow's tell: the below-band is darker than the above-band
    # (the 0 4px 12px @ .08 layer paints down, not up).
    verdict = "SHADOW PAINTS" if bot_mean < top_mean - 0.05 else "no measurable shadow"
    print(f"  → {verdict} (Δ={top_mean - bot_mean:.2f} luminance)")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2], sys.argv[3])
