/**
 * CLAVIS — clipboard with privacy formats (SPEC §5.2, §6).
 *
 * WriteText writes CF_UNICODETEXT. When the payload contains a secret it
 * ALSO sets the Windows clipboard formats that keep tokens out of Win+V
 * clipboard history and cloud sync:
 *   - "ExcludeClipboardContentFromMonitorProcessing" (presence)
 *   - "CanIncludeInClipboardHistory"  = 0
 *   - "CanUploadToCloudClipboard"     = 0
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
