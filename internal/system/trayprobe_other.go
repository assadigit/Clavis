//go:build !windows

/**
 * CLAVIS — the icon-health probe's non-Windows twin (the autoclear /
 * traywatch stub pattern): no notification area, no answer — Unknown,
 * which the decision rule maps to "rebuild" (the callers compile
 * everywhere and keep today's behavior off Windows).
 */
package system

// ProbeTrayIcon is the non-Windows stub: always Unknown (rebuild).
func ProbeTrayIcon(traySeq uint32) TrayProbe { return TrayProbeUnknown }
