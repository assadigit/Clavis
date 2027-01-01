/**
 * CLAVIS — safe clipboard reads for the clipboard history
 * (docs/specs/clipboard-history.md, S1 M2).
 *
 * The history watcher needs one consistent view of the clipboard: the
 * text, whether the source app marked it private, and whether it carries
 * Clavis's own ClavisNoHistory mark. ReadSnapshot reads all three inside
 * ONE open→close of the clipboard, so the flags and the text always
 * describe the same content. The decode itself is the fixed v1.54.4
 * reader (autoclear_windows.go), shared with the auto-clear's
 * verification read.
 *
 * "Safe" here means: a clipboard that cannot be opened (another app holds
 * it), holds no text, or holds a block larger than MaxSnapshotUnits
 * answers ok = false — the caller skips that copy. It never blocks for
 * longer than the open retry (~100 ms) and never converts a pointer it
 * did not get from Win32 itself.
 */
package clipboard

// MaxSnapshotUnits is the largest CF_UNICODETEXT block, in UTF-16 units,
// that ReadSnapshot decodes. The history keeps at most 100,000 characters
// (cliphistory.MaxTextRunes), which is at most 200,001 units (an astral
// character takes two), so nothing the history could keep is ever
// refused — only blocks it would skip anyway, now skipped without
// reading megabytes first.
const MaxSnapshotUnits = 2 * 1024 * 1024

// Snapshot is one consistent read of the clipboard.
type Snapshot struct {
	// Text is the CF_UNICODETEXT content, cut at the first NUL.
	Text string
	// Private: the source app asked Windows to keep this content out of
	// clipboard history and cloud sync — it set
	// ExcludeClipboardContentFromMonitorProcessing, or set
	// CanIncludeInClipboardHistory or CanUploadToCloudClipboard to 0.
	// It changes restoring only (the app shell writes such an entry back
	// with Clavis's privacy formats); it never stops the recording.
	Private bool
	// NoHistory: Clavis's own ClavisNoHistory mark is present — the
	// content is a Clavis write the history must not record (a secret
	// copy, or a history restore).
	NoHistory bool
}

// ReadText safely reads the clipboard's current text. ok is false when
// the clipboard cannot be opened or holds no text.
func ReadText() (string, bool) { return realAccess{}.ReadText() }

// ReadSnapshot reads the text and the privacy marks in one clipboard
// open. ok is false when the clipboard cannot be opened, holds no text,
// or the text is larger than MaxSnapshotUnits — skip that copy.
func ReadSnapshot() (Snapshot, bool) { return realAccess{}.readSnapshot() }
