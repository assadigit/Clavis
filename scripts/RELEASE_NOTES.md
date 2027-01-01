## What's new

**The three things you reported after walking v1.59.0, all fixed:**

- **The mini window's footer is one labeled family now.** "Edit in Clavis" became **Edit**, the clipboard icon became a labeled button — **Clipboard History** — and "Open Clavis" stayed. All three buttons measure the same height with the same icon size, in English and Farsi («ویرایش» · «تاریخچهٔ کلیپ‌بورد»), at every interface size (Small / Normal / Large), and the bar still fits the mini window with room to spare.
- **The clipboard history tells the exact age of every copy.** Instead of "Just now", a fresh copy reads **"0 sec ago"**, then **"20 sec ago"**, **"50 sec ago"** — counting up live while the list is open — so you can tell the 20-second-old copy from the 50-second-old one, exactly as you asked. Hovering a row still shows the full clock time; older copies still say minutes, hours, days.
- **The item picture is 20 % smaller.** The picture inside the big square box on an entry's page went from 80px to **64px** (inside your 20–30 % band, at the size your red square drew). The box itself keeps its 98×98 size, and the emoji in that seat match.

## How it was verified

All six frontend gates (build · 1,024 tests · the four lints · contrast 87/87 AA) and the full CI suite on GitHub's Windows runner, on the exact released tree. The screens were re-walked in the dev harness through the real UI (light + dark, English + Farsi/RTL, every interface size) with the three buttons measured equal at every scale and the seconds watched counting up live; a vision model reviewed the shots, and its one complaint (a "clipped" footer) was measured against the page and found false — every button sits 5px above the window's edge. A ~1-minute re-check after updating: open the mini window (Ctrl+Shift+Space) → press Ctrl+H and read the ages → look at the footer's three buttons → open an entry and look at its picture.

## Updating

In-app "Check for updates", or download **Clavis-Setup-1.59.1.exe** (installer) / **Clavis-Portable-1.59.1.exe** (portable) below. Nothing about your data changes — this patch touches only those three screens.
