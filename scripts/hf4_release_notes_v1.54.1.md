# v1.54.1 release notes — the "New vault" box can no longer go silent; vault operations log their steps (2026-12-29)

## The notes (to patch to the release)

**A small hotfix for the "New vault" box: if the app ever fails to answer a create, the box now says so instead of sitting there with a button that looks clickable but isn't — and the app logs what happened, so the cause can be found. Everything else is exactly 1.54.0 (the at-rest vault encryption round).**

**What you'll notice — the "New vault" box**

- **While the vault is being created the button reads "Creating…"** — you can tell the app is working on it.
- **If it takes longer than 8 seconds, an honest note appears:** "Clavis is taking longer than usual. The vault may still be created — check the vault list; you can close this box with the × and try again." The × always closes the box.
- **A create that is refused or fails re-enables the button** instead of leaving it dead; the refusal's words appear as before.
- The Farsi interface carries the same two sentences.

**What changed under the hood**

- Creating or switching a vault now writes **privacy-safe step timings to `Clavis.log`** (event names and durations only — never vault names, ids or file paths), plus a **"stuck" line naming the last step that completed** if a vault operation never finishes. So if "the box did nothing" ever happens again, the log tells exactly where it stopped.

**Honest notes:** this hotfix does **not** claim to fix the cause of the report it answers — "Create vault was blue but not clickable": on the first smoke-test pass a test vault could not be created. The report could not be reproduced in the automated tests or in a real browser engine, so the fix here is what can honestly be built: the box can no longer trap you silently, and the log will name the step if it happens again. **If it does, send the last lines of `%APPDATA%\Clavis\Clavis.log`** — the `vault:` lines are the evidence (the log is safe to share by design). A one-off is possible too: closing the box with × and creating the vault again may simply work.

All 837 frontend tests, the Go gate set (including the new log pin on a real Windows runner in CI), the WCAG AA contrast checks and the Windows build are green; CI built this release on a real Windows runner. Your Windows desktop is still the final word — the smoke-test checklist lives in the repository (`docs/smoke-test-at-rest-vault-encryption.md`), and it starts with creating a test vault.
