# v1.54.2 release notes — the create-freeze instrument: the app now photographs the exact stuck line, and a vault action can no longer hang the button forever (2026-12-29)

## The notes (to patch to the release)

**This is the follow-up to your report — "it just said Creating… and took forever." Your log told us exactly where the freeze sits: inside the vault-creating code itself, before any of the Windows steps it logs one by one. Everything on that path has been read line by line and none of it can hang by design — so the freeze lives somewhere only your machine can show us. This build makes your machine show it, and it stops the endless wait while it does.**

**What you'll notice — the endless "Creating…" is gone**

- **A vault action that cannot finish now answers honestly after about 20 seconds:** "Creating the vault took too long — nothing was lost. Try again; if it keeps failing, send the Clavis.log file (and Clavis-stacks.txt beside it)." The button comes back. No dialog ever hangs on "Creating…" again (switching vaults gets the same protection). Nothing is lost in a refused create — and if it half-landed, the vault simply appears in the list.
- **The 8-second note stays as it was:** "this is taking longer than it should" — then at 20 seconds the honest refusal replaces the endless wait.
- **You can still close the dialog anytime with the ×**, as in 1.54.1.

**What this build asks of you — one more try, and it pays either way**

- **Install this version and try creating a test vault again.** If it works, the freeze was transient and you can continue the smoke test exactly where it stopped. If it refuses after ~20 seconds, **two files now exist side by side in the same folder as before** (`Clavis.log` and the new `Clavis-stacks.txt` — the app writes the second one automatically at the moment a vault action gets stuck). **Send both files, the same way you sent the log.** The second file is a photograph of the exact line the app was frozen on — with it, the next build fixes the cause instead of measuring it.

**What this release does NOT claim**

- **It does not claim to fix the freeze itself.** The root cause is still unnamed: the code path is fully read and bounded, every automated test (including the real-Windows ones) passes it, and your machine is the only one that reproduces it. The stack file is how we stop guessing. What IS fixed: a stuck action can no longer leave you waiting forever — that part is guaranteed by design and pinned by tests.

**Honest notes:** the full gate set is green — the frontend suite (unchanged in this build), the Go gates including the Windows-only tests on a real Windows runner in CI, and the build. What automation cannot cover is your machine's freeze — that is exactly what the new stack file is for.
