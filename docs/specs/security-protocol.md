> Agents: read AGENTS.md in the repo root first, and follow it for this whole task.

# Security protocol — spec (v1, awaiting build)

**Owner's order (2026-12-27):** a Security tab in Settings with: (a) an app
lock — Clavis asks for a custom PIN or password to open; (b) re-lock after X
minutes of standby; (c) encrypted backups — generate backup → encrypt → an
auto-generated long password OR a user-defined one; re-import needs the
password, so a stolen JSON backup is unusable in another instance ("you can
polish the idea").

## Goal

One Security tab that turns a personal, no-account local app into a
lockable one: a lock screen gate in BOTH windows, a Go-enforced boundary
(not just a UI cover), and password-protected backup files.

## Scope

1. **Settings → Security tab** (4th tab; `settings-view.tsx` — extend the
   `SettingsTab` union + `SETTINGS_TAB_ORDER` + `tabDefs` + the panel
   conditional; new keys en+fa `settings.tabSecurity` + the section copy;
   re-pin `settings-view.test.tsx:101-110` "renders the three tabs" → four).
2. **App lock (PIN or password, min 4 chars)** — new additive Settings
   fields (omitempty, the model.go:107-132 pattern): `SecurityLockEnabled
   bool`, `SecurityPinHash string`, `SecurityIdleMinutes int` (0 = never).
   - Hash: PBKDF2-HMAC-SHA256 (Go stdlib `crypto/pbkdf2`), 32-byte random
     salt, ~210k iterations, constant-time compare. Stored in the vault's
     Settings; **must be added to the state redaction list** so the hash
     never reaches the webview (check `settings_redact_test.go`).
   - Runtime lock state lives in `internal/service` (mutex + unlocked flag
     + hash verify), set at boot from settings: **the app boots LOCKED**
     when the lock is enabled.
   - Verbs through the dispatch core: `securityVerifyPin` (candidate →
     ok), `securityLockNow` (relock), `securitySetPin` (change/remove with
     the old PIN required). While locked, `GetState` returns a locked
     marker with NO data, and the refusal gate (the top of `dispatch()`;
     status 423, "Clavis is locked. Unlock it first.") refuses, before the
     store is touched: the value-bearing verbs (`getValue`,
     `getGroupDocument`, `copy`, `copyText`, `contentMatches`) and — since
     DECISIONS §214 (2026-12-30, session S1b) — the whole import family,
     both imports and the previews included: the vault import
     (`importBackupPreview`, `importBackup`, `restoreBackup`) and the
     entry-level imports (`importFilesPreview`, `importFilesApply`,
     `importFolderPreview`, `importFolderApply`); and — since DECISIONS
     §216 (2026-12-30, session S1c, the owner's A on the audit) — the
     destructive actions, because a locked app cannot destroy data
     (`resetAllData`, `deleteEntry`, `purgeEntry`, `emptyTrash`), plus the
     two group copy verbs, value-bearing like the five
     (`getGroupCopyText`, `copyGroupMarkdown`). The window-callable
     `ContentMatches` binding holds the lock inside the service method as
     well (its seam sits beside `dispatch()`), so both doors answer
     alike. The lock screens never call these, and a new device imports
     its backup before any lock exists. The popup's hotkey opens the
     lock screen, not the palette.
3. **Lock screens in both windows** — a `LockScreen` component (PIN input,
   unlock button, wrong-PIN shake); manager-entry + popup-root render it
   when `state.locked`; a `clavis:locked` / `clavis:unlocked` event pair
     broadcasts the state across windows. Idle timer: the manager window
   (always alive) tracks activity (pointer/key events) and calls
   `securityLockNow` after `SecurityIdleMinutes` of standby; the popup
   hides itself on lock.
4. **Encrypted backups** — format: text header `CLAVIS-ENC1\n` + one JSON
   line `{kdf:"pbkdf2-sha256",iter,salt,nonce}` + AES-256-GCM ciphertext
   of today's exact backup JSON (key = PBKDF2(password, salt, 600k, 32)).
   New module `internal/backupcrypto` (pure, table-driven tests round-trip
   + wrong-password + tampered-cipher). Export flow: the Data tab's backup
   export grows an "Encrypt this backup" choice — custom password (with
   confirm) or "generate" (a 20-char crypto/rand password over a safe
   alphabet, shown ONCE with a copy button + "store it now" warning);
   filename suffix `.cvx`. Import: sniff the magic header → password
   prompt → decrypt → the existing import preview/merge path (old
   plaintext `.json` keeps working untouched). Shell side: `ExportSave`
   grows an encrypted branch; the FE sends the password via the existing
   call() seam, never logs it.

## Out of scope (this spec, deliberately)

- Encrypting the live `clavis-data.json` or the automatic daily backups at
  rest: it breaks the mobile's strict format compatibility and the
  recovery flows (corrupt-file auto-recovery, human-readable debugging).
  The mobile app solves at-rest with an OS-keystore-wrapped key; a desktop
  equivalent (DPAPI-bound vault) is a separate, owner-decision round.
- Biometrics, auto-lock on clipboard use, per-vault locks.

## Done criteria

Every verb table-tested in `internal/service` (locked refusals included),
`internal/backupcrypto` round-trip pinned, the 4-tab settings render
pinned, lock screens in both windows pinned via the dev harness, all six
frontend gates + the Go gates green, DECISIONS entry for the KDF choices
and the at-rest scope cut.
