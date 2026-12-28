//go:build !windows

/**
 * CLAVIS — the non-Windows default wrapper: nil. Production is Windows
 * (the app ships as a Windows tray app); a nil wrapper over a sealed
 * vault is the no-vaultcrypto shape — the older-build REFUSAL, never the
 * auto-recovery path. Host-side tests inject the fake (NewFakeWrap)
 * through store.NewWithWrapper; the real DPAPI pins run on windows-latest
 * CI behind dpapi_windows.go's build tag.
 */
package vaultcrypto

// DefaultWrapper returns nil on a non-Windows host.
func DefaultWrapper() KeyWrap { return nil }
