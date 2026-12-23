/**
 * CLAVIS — the exported backup's filename (the vault round, v1.23.0;
 * docs/specs/multi-vault.md "Backups/exports"): the date stamp plus the
 * ACTIVE vault's id, so two vaults' exports never collide in a Downloads
 * folder. An empty id (a bare store, pre-wiring) keeps the pre-v1.23.0
 * shape. Importers validate content, never filenames — old exports keep
 * working unchanged.
 */
package store

import "time"

// BackupExportFilename builds the exported backup filename:
// clavis-backup-YYYYMMDD-HHMMSS[-<vaultID>].json.
func BackupExportFilename(vaultID string, now time.Time) string {
	name := "clavis-backup-" + now.Format("20060102-150405")
	if vaultID != "" {
		name += "-" + vaultID
	}
	return name + ".json"
}
