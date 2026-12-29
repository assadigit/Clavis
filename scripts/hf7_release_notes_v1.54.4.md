**What was actually wrong, in plain words**

- **The safety check that killed the app.** Every time you copy from Clavis, a 60-second timer later reads the clipboard back to check whether it still holds your copy (the auto-clear). That read carried a measurement mistake since v1.29.0, about two weeks ago: the code asked "how many **bytes** does the clipboard block hold?" and then read as if the answer counted **characters** — and a character is twice as big, so the read walked roughly twice the block, past its own end. Reading outside your own memory is the one mistake Windows never forgives: the process is killed on the spot. No dialog, no message — the app just closes by itself. The bigger the text sitting on the clipboard, the deeper the illegal read — which is why "copy something large elsewhere, then wait" was the killer combination, and why it felt random.
- **The same call was also missing two arguments.** The Windows function in question takes eight parameters; only six were passed. The missing two landed in whatever garbage happened to be on the stack — the same class of mistake that crashed a CI run when this code was first written (the warning note is still in the test file's header, and it was right).
- **The quiet part: the auto-clear never cleared.** Even when the illegal read stayed inside memory, the leftover bytes it dragged in meant the check-up never matched your copy — so the 60-second auto-clear has not fired once since v1.29.0. A copied secret just stayed on the clipboard until you copied something else. That is fixed too: this build clears your own copy 60 seconds later, exactly as designed, and still never touches anyone else's copy.
- **The two tray icons fit the same story.** A process killed by Windows never gets to remove its icon, and Explorer keeps drawing it until the mouse passes over it — a ghost. One dying process + one live one = two icons. (Honest limits below: we proved the crash in CI, not on a real desktop.)

**The fix**

- The read-back now converts exactly the units the clipboard block actually holds — never past its end — passes all eight arguments, and cuts at the text's end marker.
- Every clipboard open→close now rides one OS thread (a threading gap could otherwise leave the clipboard stuck open).
- **The app now speaks when it dies:** crash dumps land in `%APPDATA%\Clavis\Clavis-crash.log`, panics are caught and their stacks logged (the stack only — your values can never leak into a log, by construction), and the next boot marks the tray log with `previous-run-unclean` when the previous run died instead of quitting. If anything ever closes Clavis again, that file names the line.

**What we honestly reproduced, and what we did not**

- **Reproduced on a real Windows machine in CI:** the wrong read-back itself. A new test that drives the real clipboard read — the first one ever to do so — failed on the pre-fix code and passes on the fix, repeated 50 times; the crash capture was proven by a deliberate test panic landing in the crash log. The exact before/after is recorded in the decision log (§212).
- **Not reproduced outside your desktop:** the auto-close under your real workload, and the ghost icons — that is exactly what your smoke test is for.

**Your move (the smoke test, ~30 minutes):** update to v1.54.4 (in-app "Check for updates", or the installer from the release page), then:

1. Copy from Clavis, wait about 70 seconds, paste — the clipboard should be **empty** (the auto-clear working again).
2. Copy from Clavis, then copy some other text, wait 70 seconds, paste — the **other text** must still be there (the fail-safe still working).
3. Copy from Clavis, then copy a several-megabyte text in another app, wait 70 seconds — **Clavis stays running** (the crash path, closed).
4. Repeat copies for half an hour — the app stays up, **one** tray icon, and no ghost survives a hover.
