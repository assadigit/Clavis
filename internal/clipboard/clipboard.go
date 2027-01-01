/**
 * CLAVIS — clipboard with privacy formats (SPEC §5.2, §6).
 *
 * WriteText writes CF_UNICODETEXT. When the payload contains a secret it
 * ALSO sets the Windows clipboard formats that keep tokens out of Win+V
 * clipboard history and cloud sync:
 *   - "ExcludeClipboardContentFromMonitorProcessing" (presence)
 *   - "CanIncludeInClipboardHistory"  = 0
 *   - "CanUploadToCloudClipboard"     = 0
 * The clipboard history round (docs/specs/clipboard-history.md, D3) adds
 * one more registered format to every SECRET write:
 *   - "ClavisNoHistory" — Clavis's own "do not record" mark. The history
 *     watcher skips anything carrying it, so a secret copied from Clavis
 *     is never recorded by Clavis itself. An ordinary (non-secret) copy
 *     carries no mark and is recorded like any other app's copy (D4).
 * SECURITY: the text is never logged.
 */
package clipboard

// WriteText puts text on the clipboard. excludeFromHistory marks the
// content so Windows does not retain or sync it. A successful write ALSO
// arms the 60 s auto-clear (autoclear.go — the mobile D19 rule); a failed
// write never arms (the clipboard was never ours).
func WriteText(text string, excludeFromHistory bool) bool {
	ok := writeText(text, excludeFromHistory)
	if ok {
		defaultAutoClear.Arm(text)
	}
	return ok
}

// RestoreText puts a clipboard-history entry back exactly as it was
// copied (docs/specs/clipboard-history.md, "Restoring"). A PRIVATE entry —
// its source app had asked Windows to keep it out of history and sync — is
// written like a secret copy: with the privacy formats and the 60 s
// auto-clear armed. Any other entry is written PLAINLY, with no privacy
// format, so it stays on the clipboard and in Windows' own history like
// any ordinary copy: a pending auto-clear is cancelled first and none is
// armed. Either way the ClavisNoHistory marker rides along (the writer
// adds it to every exclusion write), so the clipboard watcher never
// records Clavis's own restore as a new copy.
func RestoreText(text string, private bool) bool {
	if private {
		return WriteText(text, true)
	}
	defaultAutoClear.Disarm()
	return writeTextFlags(text, false, true)
}
