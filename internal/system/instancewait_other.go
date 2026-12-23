//go:build !windows

/**
 * CLAVIS — the §132 hand-over relay's non-Windows stub: the hand-over
 * itself only exists in the packaged Windows app (the single-instance
 * mutex is a Windows named mutex); other platforms never carry the flag,
 * and a stray flag must not wedge their boot.
 */
package system

import "time"

// WaitForInstanceExit is the Windows-only relay's no-op twin.
func WaitForInstanceExit(string, time.Duration) error {
	return nil
}
