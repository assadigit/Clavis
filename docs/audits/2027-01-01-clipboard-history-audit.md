> Agents: read AGENTS.md in the repo root first, and follow it for this whole task.

# Audit: what clipboard history touches (2027-01-01, code at 4c72648, v1.57.0)

Read-only code reading. Nothing was built or run.

## What exists today
- **Writing the clipboard:** `internal/clipboard/clipboard.go` `WriteText(text, excludeFromHistory)`. Every successful write arms the 60-second auto-clear (`autoclear.go`).
- **Privacy formats:** `clipboard_windows.go` `writeText` adds the three "keep out of history" formats when the payload is secret, and empties the clipboard if any of them fails.
- **Reading:** `autoclear_windows.go` `ReadText`, used only to verify before auto-clear. It was fixed in v1.54.4 after an access violation that killed the app.
- **Watching for changes:** none. No clipboard listener exists.
- **Hidden window + own message loop:** `internal/system/traywatch_windows.go` is the pattern to follow.
- **Copy flow:** `internal/service/service.go` (`writeToClipboard`, actions `copy`, `copyGroupMarkdown`, `copyText`).
- **Lock:** `app.go` `Dispatch` hides the popup when the app locks.
- **Mini window:** `frontend/src/components/clavis/popup.tsx` (586 lines), 440 px wide; the footer is already tight (keycaps, Open entry, Open Clavis).
- **Settings screen:** `settings-view.tsx` (704 lines), card-per-topic layout.

## Risks
1. Reading the clipboard has crashed the app before. A Go `recover` cannot catch an access violation, so the reader needs tests on a real Windows runner.
2. `WriteText` always arms auto-clear. Restoring ordinary text needs a write that does not.
3. A restored password written without privacy formats would leak into Win+V and cloud sync.
4. `popup.tsx` and `settings-view.tsx` are large. New UI goes in new files.
5. Vault settings travel with backups and differ per vault, so the on/off switch must not live there.
