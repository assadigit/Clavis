//go:build windows

/**
 * CLAVIS — detached process spawn (update hand-off). The child keeps
 * running after this process exits (used for the .clavis-update.cmd
 * hand-off). The creation-flag SET lives in spawn_flags.go (shared, so
 * its test pins it on every host); this file owns the Windows-only
 * syscall wiring. The child's handle is released immediately — never
 * Wait() on it.
 */
package updater

import (
	"fmt"
	"os/exec"
	"syscall"
)

// SpawnDetached launches a command that keeps running after this process
// exits, with the pinned creation flags (DETACHED + new process group +
// breakaway + CREATE_NO_WINDOW — no console flash, spawn_flags.go).
func SpawnDetached(path string, args ...string) error {
	cmd := exec.Command(path, args...)
	cmd.SysProcAttr = &syscall.SysProcAttr{
		CreationFlags: spawnCreationFlags,
	}
	if err := cmd.Start(); err != nil {
		return fmt.Errorf("spawn %s: %w", path, err)
	}
	if cmd.Process != nil {
		_ = cmd.Process.Release()
	}
	return nil
}
