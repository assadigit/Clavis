package store

import (
	"testing"
	"time"
)

var bnNow = time.Date(2026, 12, 8, 11, 22, 33, 0, time.UTC)

func TestBackupExportFilenameCarriesVaultID(t *testing.T) {
	if got := BackupExportFilename("9f2c6ab4e1d34f7c", bnNow); got != "clavis-backup-20261208-112233-9f2c6ab4e1d34f7c.json" {
		t.Fatalf("filename = %q", got)
	}
	// A bare store keeps the pre-v1.23.0 shape.
	if got := BackupExportFilename("", bnNow); got != "clavis-backup-20261208-112233.json" {
		t.Fatalf("bare filename = %q", got)
	}
	// Two vaults never collide.
	a := BackupExportFilename("vault-a", bnNow)
	b := BackupExportFilename("vault-b", bnNow)
	if a == b {
		t.Fatal("two vault export filenames collide")
	}
}
