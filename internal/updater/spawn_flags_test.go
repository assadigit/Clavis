/**
 * CLAVIS — the update hand-off's creation-flag set, pinned (UX Round 2 S4,
 * U13: "A Go test pins the flag set"). Runs on EVERY host (the constants
 * live in spawn_flags.go, shared with the windows-only spawn wiring) so
 * the local gate and CI's linux path enforce it too; the Windows runner
 * additionally type-checks spawn_windows.go against the same set.
 *
 * The pinned set: DETACHED_PROCESS | CREATE_NEW_PROCESS_GROUP |
 * CREATE_BREAKAWAY_FROM_JOB | CREATE_NO_WINDOW — the CMD-flash fix adds
 * the no-window flag while keeping the detach + breakaway semantics.
 */
package updater

import "testing"

func TestSpawnCreationFlagSet(t *testing.T) {
	/* The individual values (winbase.h) — a typo here would silently
	   change process semantics, so each is pinned. */
	if detachedProcess != 0x00000008 {
		t.Errorf("detachedProcess = %#x, want 0x00000008", detachedProcess)
	}
	if createNewProcessGrp != 0x00000200 {
		t.Errorf("createNewProcessGrp = %#x, want 0x00000200", createNewProcessGrp)
	}
	if createBreakawayFromJob != 0x01000000 {
		t.Errorf("createBreakawayFromJob = %#x, want 0x01000000", createBreakawayFromJob)
	}
	if createNoWindow != 0x08000000 {
		t.Errorf("createNoWindow = %#x, want 0x08000000 (CREATE_NO_WINDOW, the U13 CMD-flash fix)", createNoWindow)
	}

	/* The combined set: EXACTLY these four flags, nothing else. */
	const want = 0x00000008 | 0x00000200 | 0x01000000 | 0x08000000
	if spawnCreationFlags != want {
		t.Errorf("spawnCreationFlags = %#x, want %#x (DETACHED | NEW_GROUP | BREAKAWAY | NO_WINDOW)", spawnCreationFlags, want)
	}
	/* Each flag is present in the combination (belt and braces — a lost
	   bit would break detach or re-introduce the flash). */
	for name, flag := range map[string]uint32{
		"DETACHED_PROCESS":          detachedProcess,
		"CREATE_NEW_PROCESS_GROUP":  createNewProcessGrp,
		"CREATE_BREAKAWAY_FROM_JOB": createBreakawayFromJob,
		"CREATE_NO_WINDOW":          createNoWindow,
	} {
		if spawnCreationFlags&flag != flag {
			t.Errorf("spawnCreationFlags is missing %s (%#x)", name, flag)
		}
	}
}
