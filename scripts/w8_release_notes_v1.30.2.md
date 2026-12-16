## What's new in 1.30.2

**The boot round — the tray icon that vanished after a restart, fixed.** You reported it on the portable build: after every Windows restart Clavis starts (autostart is on) but "goes out of the taskbar" — a faded ghost remains where its icon should be, and the file has to be run again by hand. Previous versions never showed you this.

- **What was happening.** Clavis really did start every time — the app was alive, but its tray icon got lost in a race with Windows itself: while the desktop is still coming together at startup, Windows can rebuild its taskbar (the strip that holds the clock and the small icons), and an icon registered just before that rebuild turns into exactly the faded ghost you saw. With Clavis set to start quietly (no window, tray only), a lost icon means nothing at all to see or click — the app looks gone until you run the file again, which simply brings its window back up.
- **What 1.30.2 does about it.** Clavis now listens for Windows' own "the taskbar was just (re)created" signal and rebuilds its icon every single time that signal fires — no waiting, no missed second chance. On top of that, a quiet start now double-checks its icon once, about half a minute after the desktop settles: if the icon was healthy this is invisible; if anything slipped past, this is the icon coming back. A ghost can no longer survive the boot.
- **Nothing else changed.** The start-with-Windows setting, the quiet tray-only start, your data, your vaults — all exactly as before. The phone needed no change (it has no tray); its version number rides along as always.

This is the desktop half of the §131 round — the lockstep pair with the mobile's v0.30.2.

## The device checklist

- Reboot Windows with Clavis's "Start with Windows" on — the key icon is beside the clock within a minute of the desktop settling, every time.
- If your machine flashes its taskbar icons twice while starting (some do), the Clavis icon still ends up present — watch for it re-appearing on its own.
- Hover the tray icon — it responds (tooltip with your shortcut); no faded ghost that vanishes under the mouse.
- Left-click the icon for quick search, right-click for the menu — both work on the icon that came up at boot, without running the file again first.

## Notes

- No vault format change, no new setting, no new permission — this round is entirely about the tray icon surviving the Windows startup race.
- If you ever prefer Clavis to open its window at startup instead of sitting quietly in the tray, that would be a one-line change in a future round — say the word and it ships next time.
