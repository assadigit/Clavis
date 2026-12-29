# v1.54.3 release notes — the freeze is FIXED: the stack photograph named the line, and the line led to a start-order mistake that had quietly disabled every vault action since the vault feature shipped (2026-12-30)

## The notes (to patch to the release)

**You did it: the file you sent back named the exact line, and that line led straight to the real bug — now fixed. Your data, your disk and the vault code itself were never the problem; the vault actions were simply never reached.**

**What was actually wrong, in plain words**

- **A start-order mistake.** Every time the app starts, it prepares two things in order: the vault machinery, and the data shelf it works on. The order was wrong — the vault machinery was handed an empty shelf, and the real shelf was connected a moment later to everything *except* the vault machinery. This has been true on every start since the multi-vault update; nobody noticed because nothing bad happens until you actually use a vault action.
- **The invisible crash that locked the door.** The first vault action at startup touches that empty shelf and crashes invisibly — the crash is caught and silenced by the app's plumbing, and it leaves a locked door behind it. Every later vault action — your "Create vault" — then waits behind that locked door forever. That was the freeze: your create was first in line at a door locked by a crash you never saw. It happened on every start, always, on every machine — you were simply the first person ever to try creating a vault (the encryption smoke test's first step).
- **Why the tests never caught it:** the automated tests build the app's parts correctly-wired by hand; the mistake lived in the one wiring line only the real app runs.

**The fix, and the guard behind it**

- **The wiring now hands the real shelf over explicitly** — the order of those two start steps can never produce the empty-shelf mistake again.
- **And a locked door can never happen again:** even if some future crash occurred at the same spot, it now kills that one action instead of locking everything behind it. One failed call, never a frozen feature.
- **The regression test fails in 2 seconds on the old code** and passes on the new — this exact freeze can never quietly return.

**What you'll notice:** creating, switching, renaming and removing vaults simply work — on your machine, for the first time. The honest 20-second message from 1.54.2 stays as a safety net, but you should never see it again.

**Your move:** update to v1.54.3, create the test vault — it should just work — then run the smoke-test checklist from the top (a throwaway test vault first; your real vault gets sealed only after that passes, as the checklist's golden rule says).

**Honest notes:** the full gate set is green — the frontend suite, the Go gates including the real-Windows tests in CI (both new regression pins run there: one replays the real start order end to end, one proves the locked-door crash can no longer poison the machinery), the WCAG contrast checks and the build. What automation still cannot cover is your machine's confirmation — that is the smoke test's job, as always.
