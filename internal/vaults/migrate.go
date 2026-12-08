/**
 * CLAVIS — the one-time legacy-root migration (the vault round, v1.23.0;
 * docs/specs/multi-vault.md "Migration"; AGENTS §6 applies in full).
 *
 * Trigger: vaults.json absent AND a legacy root clavis-data.json exists.
 *
 *  1. Pre-migration backup FIRST (the store's own convention): copy the
 *     root clavis-data.json into backups\ as a "pre-migration" kind entry
 *     in the LEGACY location, before any move.
 *  2. Create vaults\<newid>\; MOVE clavis-data.json, deletions.json and
 *     the whole backups\ folder into it (byte-identical — pinned by
 *     tests).
 *  3. Write vaults.json with one entry — name "Main" (renamable) —
 *     lastOpenedAt = now.
 *  4. Rollback: if any step fails, restore the moved files to the root,
 *     do NOT write the registry, and report the error — the caller boots
 *     on the legacy root (retried next launch). The pre-migration backup
 *     is the last-resort restore path, documented in the release notes.
 *
 * Idempotent by construction: a second boot sees vaults.json and never
 * re-migrates (Ensure's trigger).
 *
 * SECURITY: pure file moves — content is never read, parsed or logged.
 */
package vaults

import (
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"regexp"
	"sort"
	"time"

	"clavis/internal/store"
)

// MigrateLegacy moves the legacy root layout (clavis-data.json,
// deletions.json, backups\) into vaults\<newid>\ and registers it as
// "Main". See the file header for the ordering and rollback rules.
func MigrateLegacy(root string, now time.Time) (*Result, error) {
	id := NewID()
	dest := VaultDir(root, id)

	/* ---- Step 1: the pre-migration backup, in the LEGACY location,
	   BEFORE any move (the store's own convention — pre-* backups live
	   with the data they protect; the move carries them along). ---- */
	if err := preMigrationBackup(root, now); err != nil {
		return nil, fmt.Errorf("the pre-migration backup failed — nothing was moved: %w", err)
	}

	/* ---- Step 2: the moves, tracked for rollback. ---- */
	if err := os.MkdirAll(dest, 0o755); err != nil {
		return nil, fmt.Errorf("cannot create the vault folder: %w", err)
	}
	moved := []string{} // dest-side names that were moved, for rollback
	fail := func(err error) (*Result, error) {
		rollbackMigration(root, dest, moved)
		return nil, err
	}
	for _, name := range legacyFiles(root) {
		src := filepath.Join(root, name)
		dst := filepath.Join(dest, name)
		if err := os.Rename(src, dst); err != nil {
			return fail(fmt.Errorf("cannot move %s into the vault folder: %w", name, err))
		}
		moved = append(moved, name)
	}

	/* ---- Step 3: the registry, written LAST — its existence is the
	   migration's success marker (a retry next boot if we never get
	   here). ---- */
	stamp := store.NowISO(now)
	reg := []Vault{{ID: id, Name: DefaultName, CreatedAt: stamp, LastOpenedAt: stamp}}
	if err := WriteRegistry(root, reg); err != nil {
		return fail(fmt.Errorf("cannot write the vault registry: %w", err))
	}
	return &Result{Dir: dest, Registry: reg, ActiveID: id, Migrated: true}, nil
}

// legacyFiles lists the root-side files/folders the migration moves, in
// move order (data first — the one file that must survive). clavis.lock
// is NOT moved: it belongs to the running process's folder handle, and
// the new vault's store.New creates its own lock inside the new folder.
func legacyFiles(root string) []string {
	names := []string{}
	for _, name := range []string{"clavis-data.json", "deletions.json", "backups"} {
		if _, err := os.Stat(filepath.Join(root, name)); err == nil {
			names = append(names, name)
		}
	}
	/* Legacy tmp leftovers (clavis-data.json.tmp-*) are swept like the
	   store does, not moved — they belong to dead writers. */
	entries, err := os.ReadDir(root)
	if err == nil {
		tmps := []string{}
		for _, e := range entries {
			n := e.Name()
			if n == "clavis-data.json.tmp" || (len(n) > len("clavis-data.json.tmp") && n[:len("clavis-data.json.tmp")] == "clavis-data.json.tmp") || n == "deletions.json.tmp" || (len(n) > len("deletions.json.tmp") && n[:len("deletions.json.tmp")] == "deletions.json.tmp") {
				tmps = append(tmps, n)
			}
		}
		sort.Strings(tmps)
		for _, n := range tmps {
			_ = os.Remove(filepath.Join(root, n))
		}
	}
	return names
}

// preMigrationBackup copies the root clavis-data.json into root\backups\
// with the store's own name shape and a "pre-migration" index entry (the
// kind the retention sweep keeps for 30 days). Best-effort EXCEPT that a
// hard failure (cannot create the folder / cannot write the copy) aborts
// the migration before anything moves — a missing source file means
// "nothing to back up" (fresh install), which proceeds.
func preMigrationBackup(root string, now time.Time) error {
	dataPath := filepath.Join(root, "clavis-data.json")
	text, err := os.ReadFile(dataPath)
	if err != nil {
		if os.IsNotExist(err) {
			return nil // nothing to back up — Ensure would not call us
		}
		return err
	}
	bdir := filepath.Join(root, "backups")
	if err := os.MkdirAll(bdir, 0o755); err != nil {
		return err
	}
	/* The store's exact name shape (clavis-data-YYYYMMDD-HHMMSS.json) and
	   the same-second collision bump, so the pre-migration entry sorts and
	   retests exactly like the store's own. */
	name := now.Format("clavis-data-20060102-150405.json")
	for {
		if _, err := os.Stat(filepath.Join(bdir, name)); os.IsNotExist(err) {
			break
		}
		name = nextSecondName(name, now)
	}
	if err := os.WriteFile(filepath.Join(bdir, name), text, 0o644); err != nil {
		return err
	}
	return writeBackupIndexEntry(bdir, name)
}

// nextSecondName bumps a clavis-data-YYYYMMDD-HHMMSS.json name by one
// second (the store's collision rule, mirrored).
func nextSecondName(name string, now time.Time) string {
	m := backupNameRe.FindStringSubmatch(name)
	if m == nil {
		return name
	}
	t, err := time.Parse("20060102-150405", m[1]+"-"+m[2])
	if err != nil {
		return name
	}
	return t.Add(1 * time.Second).Format("clavis-data-20060102-150405.json")
}

// backupNameRe mirrors the store's own backup-name check (kept local so
// this package never imports the store's private regex machinery).
var backupNameRe = regexp.MustCompile(`^clavis-data-(\d{8})-(\d{6})\.json$`)

// writeBackupIndexEntry records kind "pre-migration" in backups\index.json
// (the store's own format: name → kind), preserving existing entries.
func writeBackupIndexEntry(bdir, name string) error {
	index := map[string]string{}
	text, err := os.ReadFile(filepath.Join(bdir, "index.json"))
	if err == nil {
		var parsed map[string]string
		if json.Unmarshal(text, &parsed) == nil && parsed != nil {
			index = parsed
		}
	}
	index[name] = "pre-migration"
	out, err := json.MarshalIndent(index, "", "  ")
	if err != nil {
		return err
	}
	return os.WriteFile(filepath.Join(bdir, "index.json"), append(out, '\n'), 0o644)
}

// rollbackMigration restores every moved item back to the root (reverse
// move order) and removes the now-empty vault folder. The registry was
// never written (it is written last), so a retried boot sees the legacy
// root again and re-runs the migration.
func rollbackMigration(root, dest string, moved []string) {
	for i := len(moved) - 1; i >= 0; i-- {
		name := moved[i]
		/* Best-effort: the caller surfaces the original failure; the
		   pre-migration backup is the documented last-resort restore. */
		_ = os.Rename(filepath.Join(dest, name), filepath.Join(root, name))
	}
	_ = os.Remove(dest) // only removes it when empty — never data
}
