/**
 * CLAVIS — the §132 build hand-over's U32 ordering, extracted pure so the
 * ORDER itself is pinnable (the spec: "the dying instance destroys its
 * tray BEFORE spawning the survivor … the survivor's first icon add is
 * the only live one").
 *
 * Why the order matters (the audit's mechanism 2): the §132 hand-over
 * window is two live processes, each with its own tray icon — the dying
 * instance's icon goes ghost until Explorer sweeps it, and a spawn that
 * lands while the old icon still lives is exactly the two-icon state the
 * owner photographed. Destroying the tray FIRST closes the window: by
 * the time the survivor's first icon add runs, the dying instance's
 * registration is already gone (its NIM_DELETE also clears whatever
 * Explorer still drew of it), so the survivor's icon is the only live
 * one.
 *
 * The failure path is load-bearing: if the spawn fails AFTER the destroy,
 * the dying instance would be left ICONLESS — an invisible app. The
 * restore step re-wires its tray before the fallback (the summon path)
 * continues.
 */
package system

// Handover runs the takeover's ordered steps:
//
//	destroyTray()            — always first
//	spawnSurvivor()          — the incoming build takes over
//	  on error: restoreTray() — the dying instance must not stay iconless
//	  then:   return the error (the caller falls back to the summon path)
//	quit()                   — only on a successful spawn
func Handover(destroyTray func(), spawnSurvivor func() error, restoreTray func(), quit func()) error {
	destroyTray()
	if err := spawnSurvivor(); err != nil {
		restoreTray()
		return err
	}
	quit()
	return nil
}
