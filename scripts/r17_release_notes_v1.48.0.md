# v1.48.0 release notes — UX Round 15: the owner's correction round (2026-12-26)

## The notes (to patch to the release)

**UX Round 15 — your correction round over the four screenshots: nine fixes to the item header, the right-click menu, deletions, the emoji picker, and the layout.**

**What you'll notice**

- **One copy button in the item header.** The extra copy button that sat right next to the title is gone — the one remaining copy sits in the top-right cluster, and it is the only button in the app that keeps a shadow (the one you drew the square around).
- **"Fullscreen edit" is now a pencil icon** in that same top-right cluster — same action, much smaller.
- **Click the avatar itself to change the icon/emoji.** The small extra square button is gone; your item's picture IS the picker now.
- **Right-click actually works now.** Rename edits the name *right in the list* (Enter saves, Escape cancels) — for items, groups and folders alike. Remove now really deletes. And the menu never gets cut off at the bottom of the window anymore — it flips up when there's no room below.
- **Every deletion now asks "Undo?"** Deleting an item, a group or a whole folder shows a short notification with an **Undo** button and a close × — and it disappears after 5 seconds instead of lingering. Undoing a folder restores everything exactly: subfolders back inside it, entries re-filed.
- **No more empty rectangles in the emoji picker.** Emojis your Windows can't render are filtered out automatically (it checks your own fonts), and the picker now has a close ✕ button.
- **You can't break the layout by dragging anymore.** The right panel has a minimum width — dragging the dividers stops before any column gets crushed (the "Pla…/Ri…" mess is gone).
- **Smaller details:** "Value visibility in the app" is no longer bold; the "Note · Optional" pill lost its border (the note box itself is the bordered one); the Plain/Rich buttons are ~33% smaller — they were accidentally rendering at full button size.

**Try it (30 seconds):** right-click a bottom item → Rename; delete an item → click Undo in the toast; click the avatar → pick an emoji; drag the list divider as far right as it goes — the detail panel stays readable.

**Honest notes:** emptying the trash has no Undo — that is permanent by design (the trash itself was the undo step). No vault or backup change, no migration. The phone app's matching round ships separately.
