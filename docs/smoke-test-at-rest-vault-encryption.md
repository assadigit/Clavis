# Clavis smoke test — the at-rest vault encryption round (the owner's checklist for the real Windows desktop)

> For you, the owner, on your real Windows 10/11 machine. Everything the
> sandbox and the CI runner could test is already green; what remains is the
> one thing only your machine can prove — the real Windows account flows.
> Take your time; the whole list is about 30–45 minutes. Button names are
> quoted in English (the Farsi UI carries the same buttons — the key names
> are given in parentheses where they matter).

## Before you start

- **Which build:** these features do NOT exist in your installed v1.53.0 —
  they ride the NEXT release. Run this checklist after you order the release
  and update (in-app "Check for updates", or the installer from the GitHub
  release page).
- **The golden rule: run everything on a throwaway test vault first.** Your
  real vault stays exactly as it is until you decide to seal it — sealing is
  per vault and opt-in, and the new build changes nothing on disk until you
  press "Seal this vault".
- **Have ready:** a pen (or a safe place to paste one password), and — for
  Part 2 only — the ability to create a second local Windows user account
  (a normal Windows setting, no tools needed). A USB stick or the shared
  Public folder is enough to move one folder across accounts.
- **Create the test vault:** in the Manager window, top-left vault switcher →
  **"Manage vaults…" → "New vault…"** → name it `Seal test` → **"Create
  vault"**. Add 3–4 dummy items to it (a password item, a note, a document,
  one with custom fields — enough to recognise everything later). Switch to
  it as the active vault.
- Optionally, run **Data tab → "Export everything"** NOW and keep that
  `.json` file — it is the reference copy for Part 5's byte-exact check.

## Part 1 — Seal → reboot → the vault opens silently

1. **Settings → Security tab** → the third card, titled
   **"Vault encryption"** (`رمزگذاری مخزن`). With the test vault active you
   should see the state line **"Plaintext"** and the button
   **"Seal this vault"** (`مهر کردن این مخزن`).
2. Click **"Seal this vault"**. In the dialog, choose
   **"Generate a strong password for me"**.
3. **The write-down screen appears** — "Your recovery password — shown
   once". Copy the password somewhere safe NOW (there is a copy button).
   Clavis will never show it again.
4. Click **"Save the recovery key file"** → the Windows save dialog opens →
   save the `.cvx` file somewhere you can find it (the Desktop is fine for
   the test). Expect the toast **"Recovery key saved: …"**.
5. The seal commits. Expect the toast **"The vault is sealed."** and the
   card's state line flips to **"Sealed — this Windows account"**
   (`مهر‌شده — این حساب کاربری ویندوز`).
   - Cancel the save dialog instead (before step 5) on a second pass if you
     like: the vault must stay "Plaintext" and everything stays retryable.
6. **Reboot Windows.** Launch Clavis again.
   - **What you should see:** the vault opens with NO new password — the
     items are all there, the popup (Ctrl+Shift+Space) searches them. If
     you use the app lock, you see the lock screen exactly as always, and
     after unlocking, the items are there. The seal never asks for a
     password on its own machine; that is the whole design.
   - Worth a look while you are here: **Data tab → "Open data folder"** →
     your vault's folder → `clavis-data.json` now opens as binary garbage
     (it starts with `CLAVIS-VAULT1`) — that is the sealed file. The
     `backups` folder's NEWEST backup is also garbage; the older ones (from
     before the seal) are still readable — see the fine print below.

## Part 2 — The recovery round-trip (key loss, simulated for real)

Key loss means: the vault was sealed under a DIFFERENT Windows account or
PC. On one machine, the honest simulation is a second Windows account —
Windows keeps its encryption keys per account, so this is the real scenario,
not an approximation.

1. Still on the owner account, with the sealed test vault active: press
   **Win+R**, type `%APPDATA%`, Enter → copy the whole **`Clavis`** folder
   to a USB stick (or `C:\Users\Public`).
2. Create a local test user: Windows Settings → Accounts → Other users →
   Add account → "I don't have this person's sign-in information" → "Add a
   user without a Microsoft account". Any name (`smoketest`), any password.
   (If you would rather not create an account, skip Part 2 — but then the
   recovery flow stays unverified until a real new PC, which is exactly the
   moment you would not want to find out.)
3. Copy the Clavis **portable exe** (the single-file edition from the
   release page — the installed edition works too if you install it for
   that account) onto the same stick.
4. **Sign in as the test user.** Press Win+R → `%APPDATA%` → Enter → copy
   the `Clavis` folder from the stick into that folder (so it is
   `%APPDATA%\Clavis` for the test user too).
5. Run the portable exe.
   - **What you should see:** the **key-loss screen** — "This vault was
     sealed under a different Windows account or PC. Use your recovery key
     to open it." (`این مخزن زیر حساب کاربری یا رایانهٔ دیگری از ویندوز
     مهر شده است…`). NOT a "damaged file" message — key loss and damage
     are different states by design.
6. Click **"Choose the recovery key file"** → pick the `.cvx` file from
   Part 1 → type the recovery password you wrote down →
   **"Open with the recovery key"**.
   - **What you should see:** the vault opens — same items, and it is
     sealed again, now under the TEST account (the Security tab says
     "Sealed — this Windows account"). The recovery re-wraps the same key
     for this account; your password does not become the vault's key.
7. Negative pass, one minute: pick a WRONG password once — you should see
   Go's refusal verbatim ("That password did not open the recovery key
   file.") and the screen stays; pick a random non-Clavis file once — "That
   file is not a Clavis recovery key (CLAVIS-ENC1)."
8. Sign back into your own account. Your own `Clavis` folder was never
   touched — Part 2 worked on a copy. (If you are done with the test user,
   you can delete the Windows account and wipe the stick.)

## Part 3 — The unseal (the deliberate downgrade)

Back on your own account, with the sealed test vault active:

1. Settings → Security → "Vault encryption" card →
   **"Decrypt back to plaintext"** (`رمزگشایی و بازگشت به خام`).
2. The confirm dialog explains the downgrade. Click **"Yes, decrypt it"**.
3. **What you should see:** the toast **"The vault is plaintext again."**
   and the card's state line back to **"Plaintext"** with the
   "Seal this vault" button.
4. Proof on disk: Data tab → "Open data folder" → the vault's
   `clavis-data.json` opens in Notepad as readable JSON again.

## Part 4 — A `.cvx` encrypted-backup export → import round-trip

(Also the live proof of this round's fixed binary read — the old build
could corrupt an encrypted import in flight.)

1. With the test vault active (sealed or plaintext — either state), open
   **Settings → Security → the "Encrypted backups" card** →
   **"Make an encrypted backup"** → **"Generate a strong password for me"**
   → write the password down → save the `.cvx` file (the Desktop is fine).
2. **Settings → Data tab → "Import backup"** → pick that same `.cvx` file.
   - **What you should see:** the password prompt — "This backup is
     password-protected. Type the password it was sealed with:" — and after
     typing it, the normal import preview ("The backup contains N items, M
     groups and K folders."). Choose **"Merge"**; the result toast reads
     "Imported — added 0, updated 0, skipped N" (everything matched
     itself — that IS the round-trip proof).
3. Wrong password once: "That password did not open the backup." and
   nothing is imported.

## Part 5 — The phone round-trip (a sealed vault feeds the phone, byte-exact)

1. Make sure the test vault is **sealed** again (re-run Part 1 if you
   unsealed it and did not re-seal; if you re-sealed, note the NEW recovery
   file + password — see the fine print).
2. **Settings → Data tab → "Export everything"**
   (`خروجی گرفتن از همه‌چیز`) → save the `.json`.
   - This export is plaintext ON PURPOSE: the phone reads only plaintext
     backups, so the crossing stays unchanged (that is the design — the
     export is a file you are expected to move; the vault on disk is what
     got sealed).
3. Move the `.json` to the phone, open Clavis on the phone → its data
   tools → **"Import backup"** → pick the file → **"Merge"**.
   - **What you should see:** the phone reports "The backup contains N
     items…" and after merging, every item, group, folder, custom field and
     document is there and matches.
4. **The byte-exact check (optional, 2 minutes):** compare the `.json` you
   exported in "Before you start" (plaintext vault) with the one from step
   2 (sealed vault). Open Command Prompt and run:
   `fc /B "path\to\before-seal.json" "path\to\after-seal.json"`
   — it must answer **"no differences encountered"**. (The desktop test
   suite already pins this guarantee; this is you seeing it with your own
   files.)

## What to report back

Copy this into your reply and fill it in — that becomes the round's live
verification record:

```
Part 1 seal + reboot + silent open:  PASS / FAIL (what happened:)
Part 2 key-loss screen + recovery:   PASS / FAIL (+ wrong password refused: Y/N)
Part 3 unseal:                       PASS / FAIL
Part 4 .cvx export → import:         PASS / FAIL
Part 5 phone round-trip:             PASS / FAIL (+ fc /B identical: Y/N/NA)
Anything odd, screenshots welcome:
```

## The honest fine print

- **Sealing does not delete history.** The automatic backups made BEFORE
  the seal stay on disk as plaintext until the 30-day retention ages them
  out (Clavis never deletes your data unbidden). After you seal your REAL
  vault and the smoke test passes, if you want the old plaintext backups
  gone sooner, say so — a tiny follow-up can clear them on your order
  (they are in the data folder's `backups` subfolder).
- **The recovery file and its password are two halves of one key.** For
  your real vault, store the file OUTSIDE the Clavis data folder — ideally
  off the machine (a password manager attachment, a printed USB stick in a
  drawer). If the PC dies with the file on it, the vault is gone; the
  password alone opens nothing either.
- **A re-seal writes a NEW recovery key.** Seal → unseal → seal again makes
  a fresh envelope key and a fresh recovery file; the previous recovery
  file no longer opens the vault. Always keep the newest. (Note: the unseal
  dialog's sentence "The recovery key file stays valid" is broader than
  this reality — a copy-precision question is flagged for you in the
  session report.)
- The phone repo was not touched by this round; the phone keeps reading
  plaintext backups exactly as before.
