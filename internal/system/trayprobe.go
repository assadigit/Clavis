/**
 * CLAVIS — the tray icon-health probe (UX Round 3 §3.11 U32,
 * "rebuild only when needed"). The broadcast path asks the platform
 * whether OUR icon is still live before rebuilding: a healthy icon
 * skips the churn (every avoidable destroy/create pair is another
 * orphan opportunity — the audit's mechanism 1), a missing one
 * rebuilds. The blind rebuild stays the --hidden boot fallback exactly
 * as today (§131's layer 2 — a belt-and-suspenders heal that must NOT
 * grow a probe: a probe that lies would re-open the hole it closes).
 *
 * The answer's three states carry the honesty rule: Present is the only
 * skip answer; Missing and Unknown both rebuild — Unknown is "the
 * platform cannot answer here" (a stub platform, an ambiguous window
 * set), and the failure direction is always the SAFE one: when in
 * doubt, rebuild (today's behavior).
 */
package system

// TrayProbe is the icon-health probe's answer.
type TrayProbe int

const (
	// TrayProbeUnknown: the platform cannot answer — rebuild.
	TrayProbeUnknown TrayProbe = iota
	// TrayProbePresent: the icon is live — skip the rebuild.
	TrayProbePresent
	// TrayProbeMissing: the registration is gone — rebuild.
	TrayProbeMissing
)

// ShouldRebuild is the decision the broadcast path applies: only a
// positively-present icon skips the rebuild.
func (p TrayProbe) ShouldRebuild() bool { return p != TrayProbePresent }

// String names the answer for the lifecycle log.
func (p TrayProbe) String() string {
	switch p {
	case TrayProbePresent:
		return "present"
	case TrayProbeMissing:
		return "missing"
	default:
		return "unknown"
	}
}
