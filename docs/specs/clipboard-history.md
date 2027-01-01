> Agents: read AGENTS.md in the repo root first, and follow it for this whole task.

# Spec: Clipboard history (Clavis desktop)

Date: 2027-01-01. Audit: `docs/audits/2027-01-01-clipboard-history-audit.md`.

## Goal
If you copy something new and lose the previous item, open the mini window and copy it again.

## Decided by the owner
- A setting, **off by default**.
- Keeps the latest **20** copies and shows all 20.
- **Records everything**, including passwords copied from other apps.
- Kept **in memory only**. Quitting Clavis or restarting the PC erases it.
- A button in the mini window opens the list. A clear-all button empties it.

## Decided in planning (owner may change)
| # | Decision | Reason |
|---|---|---|
| D1 | Windows desktop only | Android blocks background clipboard reading |
| D2 | Text only, no images or files | Covers the problem with far less risk |
| D3 | Secrets copied **from Clavis itself** are not recorded | They are already one search away |
| D4 | Ordinary (non-secret) Clavis copies are recorded | They are copies like any other |
| D5 | The on/off switch is per PC, in its own small file in `%APPDATA%\Clavis` | Importing a backup or switching vault must never turn recording on |
| D6 | Turning the setting off stops watching and erases the list | Off means off |
| D7 | Recording continues while locked; the list cannot be read until unlock | The lost item is still there afterwards |
| D8 | Switching vault erases the list | Avoids showing it under a different lock setting |
| D9 | Same text copied again moves to the top, no duplicate | 20 slots stay useful |
| D10 | Empty or space-only text is ignored; text over 100,000 characters is skipped, never cut | A restored item must be exact |
| D11 | Clear all empties the list only, not the current Windows clipboard; one click, no confirmation | It does what its label says |
| D12 | Restoring behaves like any mini-window copy: "Copied", then the window closes | One habit to learn |

## Out of scope
Images and files, search inside history, pinning items, saving history to disk, syncing, mobile, pasting automatically into other apps.

## Behaviour

### Settings (manager window)
New card **Clipboard history**, one switch, default off. Helper text:
"Remembers your last 20 copied texts, including passwords, until you quit Clavis."
The switch works on a read-only vault.

### Mini window
- Setting off: nothing changes. No button.
- Setting on: a button in the footer — a labeled glass button like its neighbours since the owner's v1.59.1 walk (clipboard-history icon + the label "Clipboard History"; tooltip "Clipboard history"). Shortcut **Ctrl+H**. (It was an icon-only square until that walk: "the clipboard icon must be the same size as the others".)
- The list replaces the normal results, like opening a folder. Newest first. Each row: one-line preview (first 200 characters, line breaks shown as spaces) and how long ago — **the first minute in exact seconds** (the owner's v1.59.1 walk: "just now" cannot tell 20 seconds from 50), then minutes, hours, days; the exact clock time rides the row's tooltip.
- Arrows move, Enter or click copies, Esc or Backspace goes back.
- Header holds **Clear all**.
- Empty state: "Nothing copied yet."
- The list scrolls inside the window and updates live while open.
- Every new window show starts on the normal view.

### Restoring
- The text is put back byte for byte.
- If the original was marked private by its source app, write it **with** Clavis's privacy formats and arm the 60-second auto-clear.
- Otherwise write it plainly, cancel any pending auto-clear, and do not arm a new one.
- The restored item moves to the top.

## Technical design
- **`internal/cliphistory/`** (new)
  - Pure engine: add, dedupe, cap 20, get by id, touch, clear, enable/disable. Thread-safe, unit tested, no Windows calls.
  - Windows watcher: dedicated locked OS thread, hidden window, `AddClipboardFormatListener`, following `traywatch_windows.go`. Removed when disabled. Non-Windows stub.
  - Each entry: id, text, private flag, time.
- **`internal/clipboard/`**
  - Secret writes by Clavis also set a registered format `ClavisNoHistory`. The watcher skips anything carrying it (D3). No timing guesswork.
  - Export a safe read by reusing the fixed `ReadText` logic.
  - Private flag: the source set `ExcludeClipboardContentFromMonitorProcessing`, or set `CanIncludeInClipboardHistory` or `CanUploadToCloudClipboard` to 0. It changes restoring only, never recording.
  - Add a write that does not arm auto-clear.
- **App layer:** `app_cliphistory.go` (new). Actions `clipHistoryGet`, `clipHistoryCopy{id}`, `clipHistoryClear`, `clipHistorySetEnabled{on}`. Get and Copy refuse while locked. Event `clavis:cliphistory-changed`.
- **Frontend:** `popup/clipboard-history.tsx` and `settings/clipboard-history-card.tsx` (new). Strings in `en.ts` and `fa.ts`. Fake actions in the dev harness. The webview receives previews and ids only.
- **No new dependencies.**

### What S1 delivered (the contract S2 builds on)
- `clipHistoryGet` → `{ ok, enabled, items: [{ id, preview, private, at }] }`, newest first. `preview` is the first 200 characters on one line; `at` is an RFC 3339 time. Nothing else crosses.
- `clipHistoryCopy{id}` → `{ ok, copied }`; a stale id answers `ok: false` with status 404 and "That copy is no longer in the list."
- `clipHistoryClear` → `{ ok }`.
- `clipHistorySetEnabled{on}` → `{ ok, enabled }`.
- Event `clavis:cliphistory-changed` with `{ enabled }` fires on every list change and every switch change: re-fetch with `clipHistoryGet`.
- While locked, all four answer `ok: false` with status 423 and "Clavis is locked. Unlock it first."
- The switch is per PC (`clipboard-history.json` in `%APPDATA%\Clavis`), so the Settings card works on a read-only vault and survives imports and vault switches.

### What S2 delivered (the screens)
- `settings/clipboard-history-card.tsx` (new): the card in Settings → General — one switch (the shared Toggle carries the title as its label), the pinned helper, and a second line saying where the list opens. It reads the switch through `clipHistoryGet` at mount, flips it through `clipHistorySetEnabled`, and follows the event's `{ enabled }` without a re-fetch. Never a vault verb.
- `popup/clipboard-history.tsx` (new): the hook, the list view and the footer button; `popup.tsx` and `settings-view.tsx` carry only the wiring lines. Setting off → nothing renders and Ctrl+H is left alone. On → the icon button + Ctrl+H open the list, which replaces the search box and the results (search inside history is out of scope).
- **The visible budget is 10 exact 28 px rows, then the list scrolls inside the window** (the palette's own 10-row budget); all 20 rows are in the list and the header says "N of 20". The list's keys are caught at the window while it shows, so they work wherever focus rests. The copied beat is the palette's own ("Copied", then the window closes 500 ms later); a private row also gets the ordinary secret copy's note.
- Strings: the `clipHistory` block in `en.ts` and `fa.ts` (title, helper, how-to, Clear all, the empty state, the count, the "how long ago" shapes — seconds/minutes/hours/days since the v1.59.1 walk — and the footer button's label).
- The harness: `frontend/dev-harness/fake-clip-history.ts` (the four verbs on the same seam + the same event) and `clip-controls.tsx`.
- The decisions and the test adaptations: DECISIONS §231.

## Safety rules
- Clipboard text is never written to disk, logs, crash logs, exports or backups.
- A failed or locked clipboard read skips that item. It never blocks or crashes the app.

## Known limits
- Passwords from other apps are shown readable in the list.
- A password you select and copy by hand inside a Clavis editor is recorded like any copy.
- If two copies happen within milliseconds, only the last may be caught.

## Plan

### S1: the engine (nothing visible changes)
- **M1** Engine with unit tests.
- **M2** Windows watcher, marker format, plain write, with real tests on the CI Windows runner (long text, Persian, emoji, empty, non-text, clipboard busy, private flags).
- **M3** App wiring, per-PC switch file, the four actions, lock and vault-switch rules, tests.

### S2: the screens
- **M1** Settings card.
- **M2** Mini-window button and list.
- **M3** Harness walk (light, dark, Farsi/RTL, three interface sizes), all gates, docs. Then ask the owner whether to release.

**No version bump or release without the owner's explicit order.**

## Done when
Checked in S1 (the backend, on the Windows CI runner) unless marked S2.
- [x] Off by default on new and upgraded installs; while off, no listener is registered
- [x] Copying 25 different texts leaves the newest 20
- [x] Copying the same text twice shows it once, on top
- [x] A password from another app is listed; restoring a private one stays out of Win+V (S1: the recording with its private flag and the private restore write are tested; S2: the list screen is built and walked in the harness; the owner's walk on the released v1.58.0, 2027-01-01: a private-marked copy from another app was restored back through the list and Win+V was opened — nothing raised, the walk clean)
- [x] A secret copied from Clavis is not listed
- [x] Restored ordinary text is still on the clipboard after 60 seconds (the plain restore arms no auto-clear)
- [x] Restored text is byte-exact, including Persian, emoji and line breaks
- [x] Locked: the list cannot be opened or copied from (all four actions refuse; the lock screen is S2)
- [x] Clear all, turning off, quitting and switching vault each erase the list
- [x] Nothing from the history appears in any file under `%APPDATA%\Clavis` (every file under a test data root is searched after a full session)
- [x] Footer fits at Small, Normal and Large, left-to-right and right-to-left (S2: measured in the harness at every step, light and dark — the footer's scroll width equals its client width and every child sits inside it; screenshots in `docs/assets/2027-01-01-clip-history-popup-*.png`; the real WebView2 walk is the owner's)
- [x] Frontend gates, `go test ./internal/...` and CI are green (S1: Go and CI green; S2: all six frontend gates — build · 975 tests · tokens · strings · jsx · contrast — and CI green on main)
- [x] Owner's walk on a real Windows PC (v1.58.0, 2027-01-01 — the owner's report: the Settings → General switch turned on, the mini window, Ctrl+H, one copy back, Clear all; in Farsi, a switch flipped on and a folder's back arrow opened; Win+V after a private restore — every step walked, nothing raised)
