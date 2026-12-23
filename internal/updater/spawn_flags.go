/**
 * CLAVIS — the Windows process-creation flags for the update hand-off,
 * declared once for BOTH build hosts so the flag set is test-pinned
 * everywhere (the spawn call itself stays in spawn_windows.go).
 *
 * UX Round 2 S4 (U13, the CMD flash): CREATE_NO_WINDOW joins the set.
 * cmd.exe is a console program — DETACHED_PROCESS alone did not stop the
 * owner from SEEING a console window ("searching for clavis.exe"), so the
 * no-window flag is now explicit. The full set (U13 spec §3.11):
 *
 *   DETACHED_PROCESS | CREATE_NEW_PROCESS_GROUP |
 *   CREATE_BREAKAWAY_FROM_JOB | CREATE_NO_WINDOW
 *
 * The hand-off survives Clavis quitting right after (breakaway + new
 * process group) and runs with no visible console.
 *
 * Windows-runtime honesty (the standing §143/§141 sandbox limit): the
 * flags are constants — their live effect (no console flash on the
 * owner's machine) is verified on the owner's machine at the release
 * session, not here; this file plus spawn_flags_test.go pin the SET.
 */
package updater

/* The individual CreateProcess flags (winbase.h). */
const (
	detachedProcess        uint32 = 0x00000008
	createNewProcessGrp    uint32 = 0x00000200
	createBreakawayFromJob uint32 = 0x01000000
	createNoWindow         uint32 = 0x08000000
)

/* spawnCreationFlags is the one flag set every detached hand-off spawn
 * uses. spawn_windows.go feeds it to SysProcAttr.CreationFlags. */
const spawnCreationFlags = detachedProcess |
	createNewProcessGrp |
	createBreakawayFromJob |
	createNoWindow
