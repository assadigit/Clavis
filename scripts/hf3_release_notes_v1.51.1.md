# v1.51.1 release notes — the quiet fix: dark mode's item separators stop shouting (2026-12-26 night)

## The notes (to patch to the release)

**A small visual fix: the thin lines between list items in dark mode are much quieter now — same calm look light mode always had.**

**What you'll notice**

- **Dark mode only, one thing:** the hairlines separating entries in the list (and the quiet bound around a group's member list) were too strong — they read as visual clutter. They now sit one gentle step off the background, matching the exact relationship light mode has always used. If you found dark mode "noisy," that noise is gone.
- **Nothing else moved.** Every structural border — the window columns, input fields, buttons, cards — is untouched, and **light mode is pixel-identical** to v1.51.0 (the changed value exists only in the dark theme).

**No vault, data or migration change** — this is one color token in the dark theme. Nothing to re-learn, nothing to back up first (though backups are always good practice).

**Try it (20 seconds):** flip Dark mode and look at the entry list — the rows read as one calm column with a whisper of separation between items, instead of a stack of bright lines.

**Honest notes:** the fix was verified pixel-by-pixel against the previous build (only the separator lines changed — literally nothing else on screen moved), all 807 frontend tests and 87 contrast checks green, and CI built this release on a real Windows runner. The human smoke test on your own Windows machine is yours as always — your eyes are the final word.
