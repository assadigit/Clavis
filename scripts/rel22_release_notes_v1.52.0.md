# v1.52.0 release notes — the eight-reports round: five fixes (2026-12-28)

## The notes (to patch to the release)

**Five fixes from your reports, in one release: more breathing room in the editors, no more white corners in dark mode, the mini-window telling you WHAT it copied, a one-click Unshare, and the folders behaving the way you asked.**

**What you'll notice**

- **The text editors feel roomier.** Every rich-text editing surface (item content, notes, group documents, the full editor) grew by two lines — less cramped, more modern. The plain-text mode at each seat grew with it, so switching modes never jumps.
- **Dark mode's white corners are gone.** On Windows 11, the mini popup (and the main window) had a thin white ring at the rounded corners — the window's hidden native background showing through. That background now follows your theme, live, even when you toggle dark mode or switch vaults mid-session.
- **The mini-window now tells you WHAT it copied.** After you hit the copy button, the row says **"GitHub token copied!"** (the item's own name) instead of a bare "Copied" — for whole groups too, so you always know what's on your clipboard.
- **The Shared list is honest now.** The Shared view's right panel lists every shared credential with a one-click **Unshare** button. Unsharing removes it from the shared list immediately, and the item stays in every group that uses it — no more digging into the editor and wondering whether the change landed.
- **The folders work the way you asked.** Clicking a folder in the sidebar now opens the folder's **contents** (the folder itself no longer appears again as a row inside the main view). The **FOLDERS** heading is now clickable — it opens the full folder tree in the main view. And the sidebar shows at most **5 folders**: your favorites (pinned) first, then the most-used and recent ones; everything else lives in the main tree view.

**No vault, data or migration change** — nothing to re-learn, nothing to back up first (though backups are always good practice).

**Try it (30 seconds):** flip Dark mode and summon the mini popup (Ctrl+Shift+Space) over a colored desktop — the corners blend into the panel now. Copy something — the row names the item. Click a folder in the sidebar — you see its contents, not the folder again.

**Honest notes:** all 810 frontend tests, the full Go gate set and the WCAG AA contrast checks are green, and CI built this release on a real Windows runner. **Known issues under active investigation:** the taskbar can occasionally show a leftover (ghost) icon after the app closes, the global shortcut can look dead while a ghost icon lingers, and the app has been reported closing itself in the background while in use — these share one suspected root (the December tray rounds) and are the next fix lane, with the full plan already recorded in the repo's HANDOFF. The human smoke test on your own Windows machine is yours as always — your eyes are the final word.
