# v1.47.0 release notes — UX Round 14: the owner's eleven asks (2026-12-25)

## The notes (to patch to the release)

**UX Round 14 — eleven asks, one round: the copy affordance's size, the avatar family, the reveal flow, the note editor, the note indicator, the folder create, the right-click menu, the ⋯ relocation, the asset list, the custom-fields box, and the chevron honesty.**

**What you'll notice**

- **The copy button in every list row is bigger and carries a subtle modern shadow.** It now fills the row's height as a clean square (36px) instead of the old small box, and the soft elevation lifts it off the row. The row height itself never changed.
- **The two identical-looking "avatar" boxes in the item header are gone.** Your item's icon is now clearly the prominent one (bigger, stronger border, soft shadow), and the small square beside it reads as what it is — the button to change the icon.
- **Revealing a secret no longer transforms the page.** Click Reveal and the dots become readable text *in the same box* — nothing moves, nothing re-mounts. An explicit pencil button appears beside it; clicking that is what opens the editor. Hide re-locks it.
- **The note section can be collapsed and re-opened** — a small pill that fills with color when a note exists (so you always know there's a note), and it opens on its text. A clickable "Note" marker also appears under the item title whenever the item has a note — clicking it opens the note editor.
- **The "..." menu moved to the top.** The item's Copy and "..." actions now sit at the top-right of the item panel, next to the title — the bottom bar keeps only Save / Full editor / the saved-time line.
- **Right-click any item in the list** for Open, Rename, and Remove — with icons. Right-clicking anything that isn't a row (like a text field) keeps the normal menu.
- **The New menu has a fourth entry — New folder.** In a folder view it creates a subfolder of that folder automatically.
- **Custom fields now sit in a clearly bordered box** (with the "No custom fields" line inside it when empty), matching the rest of the editor's visual language.
- **For your visual artist:** the complete commission list of icons/illustrations (with palette, line weight, and sizes) is in the repo at `docs/assets/artist/README.md` — eleven assets, from the empty-state illustrations to the note glyph and the onboarding hero.

**Try it (30 seconds):** right-click an item → Rename; reveal a secret and click the pencil; collapse the note pill and watch it keep its filled "note exists" color; open New → New folder.

**Honest notes:** the pale shadow is intentionally subtle (it was pixel-measured in both themes); the chevron honesty ask landed as a verified survey — every expand/collapse arrow in the app already only appears where something to expand exists (now pinned by tests). No vault or backup change, no migration. The phone app's matching round ships separately.
