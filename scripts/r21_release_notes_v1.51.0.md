# v1.51.0 release notes — the design system lands: the dark rework, the roomy list, the accessibility pass (2026-12-26)

## The notes (to patch to the release)

**The big one: Clavis gets its own coherent design system — a reworked dark mode, a more comfortable entry list, and a full accessibility pass. Five careful rounds (D0–D5), every change measured, every color gated.**

**What you'll notice**

- **Dark mode is new.** Layered cool slate surfaces instead of the old flat navy cast, selection and active states in the deep end of the same brand blue with white text, and a calm emerald for success/save instead of the fluorescent green. Light mode keeps its exact look — byte-identical colors.
- **The entry list breathes.** Rows grow from 36 to 46 px, group headers sit at 42, and section gaps are consistent — comfortable without wasting space. Rows keep one steady height, long list or short.
- **Accessibility, verified.** Every text pair passes AA contrast (87 measured pairs), keyboard focus rings are clearly visible on every surface, disabled buttons are readable (they were near-invisible in places), and state changes are never color-alone.
- **One real bug fixed along the way:** a shared item's row could show no title at all at the default window size — the "shared" pill was squeezing the name out. The pill now shrinks first; the name always shows.
- **Also in this build:** the stray `/* … */` text that briefly appeared at the folder dropdown's bottom is gone, and a new automated guard makes sure that bug class can never ship again.

**No vault, data or migration change** — vault format, backups and settings carry over untouched. This is a visual and accessibility release; nothing to re-learn.

**Try it (60 seconds):** flip Dark mode → the surfaces read layered, calm, blue-family, not navy-flat; hover and keyboard-walk the list (arrow keys) → the focus ring is unmistakable; look at a shared credential in the list → its name is visible; open Settings with the theme switch → the disabled states read clearly.

**Honest notes:** the desktop app's release (the phone keeps its current look until the mobile programme runs, next). The Release build was byte-verified here; the human smoke test on your own Windows machine is yours as always — your eyes are the final word.
