# v1.54.0 release notes — at-rest vault encryption (the seal, the recovery key, the key-loss screen) + the unseal dialog's honest copy + the .cvx import fix (2026-12-29)

## The notes (to patch to the release)

**The vault on disk can now be encrypted and bound to your Windows account — it keeps opening with no new password — and a password-protected recovery key turns a Windows reset, a new PC or a lost machine into a recoverable event instead of a lost vault. Sealing is opt-in, per vault: until you press the button, nothing about your day changes.**

**What you'll notice — Settings → Security, the new third card "Vault encryption"**

- **The card shows the active vault's state:** **"Plaintext"** with a **"Seal this vault"** button, or **"Sealed — this Windows account"** with **"Export a new recovery key"** and **"Decrypt back to plaintext"**.
- **Sealing, step by step:** click **"Seal this vault"** → choose **"Generate a strong password for me"** (or type your own, twice) → the **"Your recovery password — shown once"** screen — copy it somewhere safe NOW, Clavis never shows it again → **"Save the recovery key file"** → the Windows save dialog → save the `.cvx` file somewhere you will find it later. Clavis then re-opens the saved file with your password to PROVE the recovery key works, and only then encrypts anything — the toast **"The vault is sealed."** arrives when the escape hatch is already on disk.
- **Cancel anywhere, and nothing happens:** a canceled save dialog leaves the vault exactly as it was (just try again); a failed save aborts the seal. Nothing is encrypted before the recovery key file is safely written.
- **After the seal, your day is unchanged:** the vault opens on launch with no new password (Windows holds the key for your account), every save stays encrypted, and the automatic backups made from now on are encrypted too.

**What you'll notice — the escape hatch (the recovery key)**

- **Key loss gets its own screen, never a "damaged file" message:** if the sealed vault is opened under a different Windows account or PC (a Windows reset, a new machine, a moved portable vault), Clavis says "This vault was sealed under a different Windows account or PC. Use your recovery key to open it." → **"Choose the recovery key file"** → type the recovery password → **"Open with the recovery key"**. The vault opens, and it is sealed again under THIS account. Key loss and file damage are different states by design.
- **The refusals are honest:** a wrong password — "That password did not open the recovery key file." · a file that is not a recovery key — "That file is not a Clavis recovery key (CLAVIS-ENC1)…" · a key that belongs to another vault — "This recovery key does not open this vault." Your password never becomes the vault's key.
- **Export a new recovery key anytime** while the vault opens on this machine (a spare copy, or a new password) — the same custom-or-generated password choice, shown once, saved through the Windows save dialog.
- **The re-seal rule:** every seal writes a FRESH recovery key. If you decrypt and seal again, the previous recovery file no longer opens the vault — always keep the newest. The unseal dialog now says exactly this (in this release's copy fix).
- **Two halves of one key:** the recovery file AND its password. For your real vault, keep the file outside the Clavis data folder — ideally off the machine.

**What you'll notice — the way back**

- **"Decrypt back to plaintext"** stays your right: a confirm dialog explains the downgrade — **"Yes, decrypt it"** → "The vault is plaintext again."

**A quiet fix that affects everyone — encrypted-backup imports**

- Importing a password-protected `.cvx` backup now reads the file as raw bytes. In 1.53.0 the file first crossed a text decode that could alter the encrypted bytes in flight, so an import could be refused even with the right password. Plain `.json` imports are unchanged, byte for byte.

**What does NOT change**

- **Sealing is opt-in per vault.** An upgraded install that never presses "Seal this vault" behaves exactly as 1.53.0 — same file, same backups, same lock, same phone exports. Your existing vaults stay plaintext until you decide otherwise.
- **The app lock and the seal are two independent layers:** the PIN lock works exactly as before; the seal never asks for a password on its own machine, and the lock screen stays as it is.
- **The phone stays as it is:** "Export everything" keeps writing the plaintext `.json` the phone reads — the file you are expected to move; the vault on disk is what got sealed.
- **Sealing does not delete history:** the automatic backups made BEFORE the seal stay on disk as plaintext until the 30-day retention ages them out — Clavis never deletes your data unasked.

**Try it (on a throwaway vault first — about five minutes):** create a test vault with a few dummy items → Settings → Security → **"Seal this vault"** → generate → write the password down → save the recovery file → reboot → the vault opens silently, no password asked. Then **"Decrypt back to plaintext"** and watch the card return to "Plaintext". The full checklist (seal → reboot, a second-account key-loss simulation, the unseal, a `.cvx` export→import round-trip, the phone round-trip with an optional byte-exact check) lives in the repository at `docs/smoke-test-at-rest-vault-encryption.md`.

**Honest notes:** all 835 frontend tests, the full Go gate set (fmt, vet, tests — including the real Windows-DPAPI pins, run on a Windows runner in CI), the WCAG AA contrast checks and the Windows build are green, and CI built this release on a real Windows runner. What automation cannot cover is the live Windows feel of the seal choreography — the native save dialog, a real account-switch recovery, a real phone — your smoke test is the final word, as always. For your real vault: seal only after the smoke test passes on a test vault. **Once sealed, open that vault with Clavis 1.54.0 or newer only** — an older version cannot read the sealed file: it would treat it as damaged, keep the sealed bytes aside (as a `clavis-data.broken-…` file — nothing is deleted) and fall back to an older automatic backup or a fresh start. If that ever happens, update again rather than working in the old version.
