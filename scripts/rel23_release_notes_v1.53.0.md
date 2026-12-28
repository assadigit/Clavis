# v1.53.0 release notes — the security protocol + the tray-stability round + your four follow-ups (2026-12-28)

## The notes (to patch to the release)

**One release, two big lanes and four of your follow-ups: Clavis can now lock itself with a PIN, your backups can now be encrypted with a password, and the taskbar ghost-icon / dead-shortcut / app-closes-itself family got the full fix round. This is the release where the Security tab arrives — the one 1.52.0 was missing.**

**What you'll notice — Security (the new 4th tab in Settings)**

- **Settings has a Security tab now.** Two cards live in it: the app lock and encrypted backups.
- **The app lock.** Set a PIN or password (4 characters minimum, entered twice). Once set, Clavis starts **locked on every launch**, shows a lock screen over BOTH windows (the manager and the Ctrl+Shift+Space mini popup — nothing readable peeks out, the popup hides instead), and can **re-lock itself after inactivity** (Never / 1 / 5 / 15 / 30 / 60 minutes — your choice). A **Lock now** button is always one click away. While locked, the app's backend simply refuses to serve your data — the lock screen is not just a curtain, the vault's contents genuinely do not cross to the window.
- **Honest cost of the lock:** there is no recovery path. Changing or removing the PIN demands the old one — a forgotten PIN means deleting the vault file and starting over. That is what a lock with no backdoor means.
- **Encrypted backups.** "Export encrypted backup" writes a `.cvx` file (AES-256-GCM, a PBKDF2-stretched password). Use the **generated password** (shown exactly ONCE, with a copy button and a "store it now" warning) or your own. Importing a `.cvx` asks for the password before showing anything. Your old plaintext `.json` backups keep importing exactly as before — nothing you already have breaks.
- **The PIN never leaks into the interface:** the stored verifier is redacted from every snapshot the app sends to its windows, and while locked, a compromised webview has nothing to read.

**What you'll notice — the taskbar behaving (the seven-step round)**

- **No more ghost icons.** The app now destroys its tray icon the moment it quits, on every quit path — the leftover/duplicate taskbar icon after closing had one root: the icon was left for Windows to clean up.
- **The icon in the overflow flyout stops being "lost".** A healthy icon tucked into the taskbar's overflow area was misread as missing — and each misread destroyed and recreated the icon, the ghost factory itself. The app now checks its own tray window instead of asking Windows where the icon is drawn.
- **The shortcut heals itself.** If the global shortcut collides at boot (usually a previous instance still exiting), Clavis retries about every 3 seconds behind a notice banner and recovers on its own — the "dead shortcut while a ghost lingers" report.
- **The self-close suspect is structurally gone.** The diagnosed root cause (a tray rebuild firing mid-shutdown and panicking) is now impossible: a quit flag stops every rebuild during teardown. This is the fix for the "app closes itself in the background" report — if it ever recurs, the log's tail will name it.
- **Updates no longer hang with two editions installed.** The updater's scripts now wait on this process's own ID, not the process name — the infinite hang when the portable and installed builds run side by side is gone.

**What you'll notice — your four follow-ups**

- **Custom fields can wear an emoji.** Each field row in the editor has a picker — a phone field can wear 📞. The glyph is pure UI decoration; it never rides copy lines or exports, so `FIELDNAME=value` stays machine-readable.
- **One filled custom field is enough to save.** You no longer need text in the main box first — one field row with content makes the item saveable, and its name derives from the first field.
- **The trash header is quieter.** Just the count; the "kept for 30 days, then purge" sentence moved out of the header (the empty trash state still states the rule once, honestly).
- **Document previews show ~2 paragraphs, not the whole text.** Longer documents get a **Read more / Show less** pair in the list preview instead of a mid-sentence cut.

**No vault format change** — old vaults stay byte-identical, nothing to migrate, nothing to re-learn. The lock's settings are additive; a locked vault opened by an older Clavis build simply opens unlocked.

**Try it (30 seconds):** Settings → Security → set a PIN → **Lock now** — both windows are curtains now; unlock with the PIN (the wrong PIN shakes). Export an encrypted backup and watch the one-time password panel, then import it back — it asks for the password. Give a custom field an emoji and save the item with only that field filled. Quit the app and watch the taskbar: one icon, gone the moment it should be.

**Honest notes:** all 822 frontend tests, the full Go gate set, the WCAG AA contrast checks and the Windows build are green, and CI built this release on a real Windows runner. What automation cannot cover is the live Windows feel — tray, hotkey, lock screens on your real desktop — your smoke test is the final word, as always. The auto-close fix removes the diagnosed root cause; if the symptom ever returns, `Clavis.log`'s last lines plus the Windows Event Viewer record will tell the tale.
