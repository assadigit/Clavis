## What's new in 1.30.3

**The boot round, finished — the tray ghost that survived 1.30.2, and the upgrade trap underneath it, both fixed.** You reported that the problem persisted after the last release. You were right, and the audit found two reasons why — one deep in how Windows delivers its messages, one sitting in plain sight.

- **The deaf listener (why 1.30.2's signal watch never fired).** The "listen for the taskbar-rebuilt signal and rebuild the icon" layer added in 1.30.2 was wired to a kind of hidden window that Windows never sends that signal to. It installed fine and its tests passed — but the tests delivered the signal by hand, straight to the window, instead of the way Windows actually broadcasts it. In real life the listener was deaf: the only working layer left was the half-minute self-check, which heals the icon once, blind. 1.30.3 rebuilds the listener on the kind of window that genuinely receives the broadcast — the same kind the app framework itself uses — and its test now sends the real broadcast, the way Windows sends it.
- **The upgrade trap (why you kept seeing the old behavior at all).** This is the bigger one. When you download a new portable build and run it while the old copy is already running quietly (which is exactly the situation after every reboot — autostart has it running), the old copy stays in charge: the new file you launched exits as a duplicate, the old app's window opens instead, and — the trap — the "start with Windows" entry keeps pointing at the OLD file. So every reboot kept booting the old build, ghost and all, no matter how many times you downloaded and ran the new one. You were upgrading; Windows kept starting the version you upgraded from.
- **What 1.30.3 does about it.** Running a new build now takes over cleanly: the running copy recognizes that the launch came from a different build, hands its place over to the new file, and quits — the new build opens, becomes the one true copy, and the start-with-Windows entry follows it from the next boot. Double-clicking the same copy you're already running behaves exactly as before (its window opens). The icon rebuild also now cleans up after itself on Windows' own terms, so each rebuild leaves nothing behind.

This is the desktop half of the §132 round — the lockstep pair with the mobile's v0.30.3.

## The device checklist

- Download the new portable build, run it while the old Clavis is running — the NEW build's window opens (the old copy steps aside on its own), no restart needed.
- Reboot Windows with "Start with Windows" on — the key icon is beside the clock within a minute of the desktop settling, every time; hover it and it responds, no faded ghost under the mouse.
- After the reboot, open Settings → About (or check the window title): the running version is the one you last launched — the boot now follows the build you actually run.
- Left-click the icon for quick search, right-click for the menu — both work on the icon that came up at boot, without running the file again first.

## Notes

- No vault format change, no new setting, no new permission — this round is the tray-icon boot fix completed, plus the build hand-over.
- The hand-over only triggers for a launch from a genuinely different file — an everyday second double-click, a desktop shortcut, or the quiet autostart launch still just opens the window you know.
