## What's new

**Clipboard history.** Copy something, then lose the previous item — now it is one step away:

- **Turn it on:** Settings → General → **Clipboard history** — one switch, **off by default**. The setting belongs to this PC, not your vault: importing a backup or switching vaults can never turn recording on.
- **Open the list:** in the mini window, press **Ctrl+H** (or the new button in the footer). Your latest copies, **newest first**, each row a one-line preview and **how long ago** it was copied. Arrows move, **Enter or click copies it back** (the same "Copied" beat as always, then the window closes), **Esc or Backspace goes back**, and **Clear all** in the header empties the list in one click — the Windows clipboard itself is left alone.
- The list holds your **latest 20 copies from any app**, updates live while open, and lives in memory only: quitting Clavis or restarting the PC erases it. 10 rows show at a time; the rest scroll inside the window.
- **Secrets copied from Clavis itself are never listed** — they are already one search away in your vault.

**The honest limits:** passwords you copy from other apps are shown readable in the list; if two copies happen within milliseconds of each other, only the last may be kept; the list shows 10 rows and scrolls to the full 20.

**Two Farsi fixes:** turning a switch ON no longer throws its knob out of the track — it travels toward the end side, exactly as the English layout does. And the back arrow (a folder's header in the mini window, and the new list's) points the way you came: left in English, right in Farsi.

## How it was verified

All six frontend gates (build · 981 tests · the four lints · contrast 87/87 AA), and the full Go suite on Windows CI — the real clipboard watched end to end on the runner (Persian, emoji, long text, a busy clipboard, the privacy marks) and a search through every file under the data folder proving no copy ever lands on disk. The screens were walked in the dev harness through the real UI (light + dark, English + Farsi/RTL, all three interface sizes). The one thing this build cannot do for you: the final feel on your own screen — after updating, a ~3-minute walk: turn the switch on in Settings → General, open the mini window, press Ctrl+H, copy one back, Clear all; in Farsi, flip a switch on and open a folder's back arrow; and check Win+V after restoring a private copy (a restored private copy stays out of Windows' own clipboard history).

## Updating

In-app "Check for updates", or download **Clavis-Setup-1.58.0.exe** (installer) / **Clavis-Portable-1.58.0.exe** (portable) below. Installed and portable builds share the same vault at `%APPDATA%\Clavis`; nothing about your data changes. The clipboard-history switch is not part of the vault — each PC keeps its own choice.
