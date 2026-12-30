/**
 * CLAVIS — export/import dialog glue (SPEC §5.8).
 *
 * The file BODIES are built by the pure store; this file only drives the
 * native save/open dialogs and writes the chosen paths.
 */
package main

import (
	"encoding/base64"
	"errors"
	"os"
	"path/filepath"
	"strings"
	"time"

	"clavis/internal/backupcrypto"
	"clavis/internal/service"
	"clavis/internal/store"
	"clavis/internal/system"
)

/* ------------------------- exports ------------------------- */

// ExportSave generates then saves one export through the Windows dialog.
func (c *Clavis) ExportSave(what, id string) map[string]any {
	var body, filename, filterName, pattern string
	switch what {
	case "backup":
		b, err := c.core.Store.ExportBackupString()
		if err != nil {
			return service.Fail("Could not build the backup.", 400)
		}
		body = b
		/* v1.23.0 (the vault round): the filename carries the active
		   vault's id — two vaults' exports never collide in a Downloads
		   folder; imports validate content, never filenames. */
		filename = store.BackupExportFilename(c.core.Store.ActiveVault().ID, time.Now())
		filterName, pattern = "Clavis backup", "*.json"
	case "item-md", "group-md":
		target, err := c.core.Store.ExportEntryMarkdown(store.EntryKind(kindOf(what)), id)
		if err != nil {
			return service.FailErr(err)
		}
		body, filename = target.Body, target.Filename
		filterName, pattern = "Markdown", "*.md"
	case "item-json", "group-json":
		target, err := c.core.Store.ExportEntryFragment(store.EntryKind(kindOf(what)), id)
		if err != nil {
			return service.FailErr(err)
		}
		body, filename = target.Body, target.Filename
		filterName, pattern = "Clavis partial backup", "*.json"
	case "item-txt", "group-txt":
		target, err := c.core.Store.ExportEntryText(store.EntryKind(kindOf(what)), id)
		if err != nil {
			return service.FailErr(err)
		}
		body, filename = target.Body, target.Filename
		filterName, pattern = "Text", "*.txt"
	default:
		return service.Fail("Unknown export type.", 400)
	}

	dlg := c.app.Dialog.SaveFile().
		SetFilename(filename).
		AddFilter(filterName, pattern).
		CanCreateDirectories(true)
	if c.manager != nil && c.manager.IsVisible() {
		dlg = dlg.AttachToWindow(c.manager)
	}
	path, _ := dlg.PromptForSingleSelection()
	if path == "" {
		return map[string]any{"ok": false, "canceled": true}
	}
	if err := os.WriteFile(path, []byte(body), 0o644); err != nil {
		return service.Fail("Clavis could not write the file.", 400)
	}
	return map[string]any{"ok": true, "savedPath": path}
}

/* ExportEncrypted — the security protocol's encrypted-backup export
 * (docs/specs/security-protocol.md, scope item 4): today's exact backup
 * JSON, sealed in the CLAVIS-ENC1 envelope under the password the
 * FRONTEND chose (the user's custom password, or the one Clavis
 * generated and showed once), written to the dialog's path with the
 * .cvx suffix. The password crosses through this binding's arguments
 * ONLY — never a log, never a toast, never an event payload — and the
 * generated one comes from the GenerateEncryptedPassword binding below,
 * so Clavis itself never persists a backup password anywhere.
 */
func (c *Clavis) ExportEncrypted(password string) map[string]any {
	if password == "" {
		return service.Fail("An encrypted backup needs a password.", 400)
	}
	body, err := c.core.Store.ExportBackupString()
	if err != nil {
		return service.Fail("Could not build the backup.", 400)
	}
	sealed, err := backupcrypto.Encrypt([]byte(body), password)
	if err != nil {
		return service.Fail("Could not encrypt the backup: "+err.Error(), 500)
	}
	filename := strings.TrimSuffix(
		store.BackupExportFilename(c.core.Store.ActiveVault().ID, time.Now()),
		".json") + ".cvx"
	dlg := c.app.Dialog.SaveFile().
		SetFilename(filename).
		AddFilter("Encrypted Clavis backup", "*.cvx").
		CanCreateDirectories(true)
	if c.manager != nil && c.manager.IsVisible() {
		dlg = dlg.AttachToWindow(c.manager)
	}
	path, _ := dlg.PromptForSingleSelection()
	if path == "" {
		return map[string]any{"ok": false, "canceled": true}
	}
	if !strings.HasSuffix(strings.ToLower(path), ".cvx") {
		path += ".cvx"
	}
	if err := os.WriteFile(path, sealed, 0o644); err != nil {
		return service.Fail("Clavis could not write the file.", 400)
	}
	return map[string]any{"ok": true, "savedPath": path}
}

/* GenerateEncryptedPassword — the "generate" choice's one-time
 * password (backupcrypto.GeneratePassword's binding): 20 characters of
 * crypto/rand over the safe alphabet, handed to the frontend to show
 * ONCE with its copy button. Clavis keeps no copy. */
func (c *Clavis) GenerateEncryptedPassword() map[string]any {
	pw, err := backupcrypto.GeneratePassword()
	if err != nil {
		return service.Fail("Could not generate a password.", 500)
	}
	return map[string]any{"ok": true, "password": pw}
}

/* DecryptEncryptedBackup — the import half: the frontend read a .cvx
 * file as BINARY and hands the bytes here as BASE64 (the §202 fix of
 * the shipped lossy f.text() read — DECISIONS §201's discipline: real
 * ciphertext never survives a text/JSON string crossing, so the raw
 * bytes are the only shape on this seam), the user typed its password,
 * and this binding answers the PLAINTEXT backup JSON inside (the
 * existing importBackupPreview / importBackup verbs then run unchanged).
 * The password crosses the same argument-only seam as ExportEncrypted's.
 * A wrong password answers the one GCM error; a non-encrypted file
 * answers its own marker so the frontend can fall back to the plaintext
 * path. */
func (c *Clavis) DecryptEncryptedBackup(contentB64, password string) map[string]any {
	raw, err := base64.StdEncoding.DecodeString(contentB64)
	if err != nil || len(raw) == 0 {
		return service.Fail("That file did not arrive as readable bytes.", 400)
	}
	plain, err := backupcrypto.Decrypt(raw, password)
	if err != nil {
		if errors.Is(err, backupcrypto.ErrNotEncrypted) {
			return map[string]any{"ok": false, "notEncrypted": true}
		}
		return service.Fail("That password did not open the backup.", 400)
	}
	return map[string]any{"ok": true, "json": string(plain)}
}

/* SaveVaultRecoveryFile — the at-rest seal choreography's save step
 * (docs/specs/at-rest-vault-encryption.md §4, S2; DECISIONS §201): the
 * frontend holds the recovery key file's bytes from vaultSeal's /
 * vaultRecoveryKeyExport's answer and hands them here as BASE64 — binary
 * never rides a JSON string — and this binding drives the Windows save
 * dialog and writes the DECODED bytes to the chosen path (.cvx). The
 * bytes cross arguments ONLY, never a log or an event; a user cancel
 * answers its own marker so the flow stays retryable. */
func (c *Clavis) SaveVaultRecoveryFile(contentB64 string) map[string]any {
	raw, err := base64.StdEncoding.DecodeString(contentB64)
	if err != nil || len(raw) == 0 {
		return service.Fail("The recovery key did not arrive as readable bytes.", 400)
	}
	dlg := c.app.Dialog.SaveFile().
		SetFilename("clavis-recovery-key.cvx").
		AddFilter("Clavis recovery key", "*.cvx").
		CanCreateDirectories(true)
	if c.manager != nil && c.manager.IsVisible() {
		dlg = dlg.AttachToWindow(c.manager)
	}
	path, _ := dlg.PromptForSingleSelection()
	if path == "" {
		return map[string]any{"ok": false, "canceled": true}
	}
	if !strings.HasSuffix(strings.ToLower(path), ".cvx") {
		path += ".cvx"
	}
	if err := os.WriteFile(path, raw, 0o644); err != nil {
		return service.Fail("Clavis could not write the file.", 400)
	}
	return map[string]any{"ok": true, "savedPath": path}
}

func kindOf(what string) string {
	if strings.HasPrefix(what, "item") {
		return string(store.KindItem)
	}
	return string(store.KindGroup)
}

// ExportAllMarkdown writes one .md per entry into a picked folder (§5.8B).
func (c *Clavis) ExportAllMarkdown() map[string]any {
	files, err := c.core.Store.ExportAllMarkdown()
	if err != nil {
		return service.FailErr(err)
	}
	if len(files) == 0 {
		return service.Fail("There is nothing to export yet.", 400)
	}
	dlg := c.app.Dialog.OpenFile().
		CanChooseDirectories(true).
		CanChooseFiles(false).
		CanCreateDirectories(true)
	if c.manager != nil && c.manager.IsVisible() {
		dlg = dlg.AttachToWindow(c.manager)
	}
	folder, _ := dlg.PromptForSingleSelection()
	if folder == "" {
		return map[string]any{"ok": false, "canceled": true}
	}
	written := 0
	for _, f := range files {
		if err := os.WriteFile(filepath.Join(folder, f.Filename), []byte(f.Body), 0o644); err == nil {
			written++
		}
	}
	if written == 0 {
		return service.Fail("Clavis could not write the files.", 400)
	}
	return map[string]any{"ok": true, "count": written, "folder": folder}
}

// ImportedFileDTO mirrors the frontend shape for picked import files.
type ImportedFileDTO struct {
	Name    string `json:"name"`
	Content string `json:"content"`
}

// Folder-import safety caps (UI-audit round 1 Phase 4, task 6): the folder
// import reads every matching file into memory at once; without a bound a
// giant folder could stall the app. Both limits are far above any sane
// credentials folder (one .md is a few KB).
const (
	importFolderMaxFiles = 200
	// The byte cap is the store's one number (internal/store/folderimport.go,
	// the batch folder import of the Markdown spec) so both imports agree.
	importFolderMaxBytes = store.ImportFolderMaxBytes
)

// PickImportFolder picks a folder and reads its .md/.txt files (§5.8).
func (c *Clavis) PickImportFolder() map[string]any {
	dlg := c.app.Dialog.OpenFile().
		CanChooseDirectories(true).
		CanChooseFiles(false)
	if c.manager != nil && c.manager.IsVisible() {
		dlg = dlg.AttachToWindow(c.manager)
	}
	folder, _ := dlg.PromptForSingleSelection()
	if folder == "" {
		return map[string]any{"ok": false, "canceled": true}
	}
	var files []ImportedFileDTO
	var totalBytes int64
	entries, err := os.ReadDir(folder)
	if err != nil {
		return service.Fail("Clavis could not read that folder.", 400)
	}
	for _, e := range entries {
		if e.IsDir() {
			continue
		}
		name := e.Name()
		lower := strings.ToLower(name)
		if !strings.HasSuffix(lower, ".md") && !strings.HasSuffix(lower, ".txt") {
			continue
		}
		if len(files) >= importFolderMaxFiles {
			return service.Fail("That folder has more than 200 importable files. Import a smaller folder in batches, or use a full JSON backup.", 400)
		}
		b, err := os.ReadFile(filepath.Join(folder, name))
		if err != nil {
			continue
		}
		totalBytes += int64(len(b))
		if totalBytes > importFolderMaxBytes {
			return service.Fail("That folder's files add up to more than 10 MB. Import a smaller folder in batches, or use a full JSON backup.", 400)
		}
		files = append(files, ImportedFileDTO{Name: name, Content: string(b)})
	}
	if len(files) == 0 {
		return service.Fail("No .md or .txt files were found in that folder.", 400)
	}
	return map[string]any{"ok": true, "files": files}
}

// OpenDataFolder opens %APPDATA%\Clavis in Explorer (§5.9).
func (c *Clavis) OpenDataFolder() map[string]any {
	if err := system.OpenFolder(c.core.Store.DataDir()); err != nil {
		return service.Fail("Clavis could not open the data folder.", 400)
	}
	return map[string]any{"ok": true}
}

// OpenURL opens an http(s) link in the user's default browser (§40). The
// scheme is validated here AND in the dispatch core; anything but http/https
// is refused (a secrets app never runs arbitrary schemes).
func (c *Clavis) OpenURL(rawURL string) map[string]any {
	u := strings.TrimSpace(rawURL)
	low := strings.ToLower(u)
	if !strings.HasPrefix(low, "http://") && !strings.HasPrefix(low, "https://") {
		return service.Fail("Only http and https links can be opened.", 400)
	}
	if err := system.OpenURL(u); err != nil {
		return service.Fail("Clavis could not open the link.", 400)
	}
	return map[string]any{"ok": true}
}
