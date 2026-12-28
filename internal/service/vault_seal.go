/**
 * CLAVIS — the at-rest seal's service verbs (docs/specs/at-rest-vault-
 * encryption.md §4, S1). The SEAL CHOREOGRAPHY lives here, on the same
 * pattern as the lock (security_lock.go): the service owns the state, the
 * shell owns the dialogs.
 *
 *   vaultSeal {password | generate:true}
 *     → Go generates the envelope key + the recovery password in memory,
 *       builds the recovery file (CLAVIS-ENC1), holds a PENDING seal, and
 *       returns the password ONCE (generated case) + the recovery file
 *       content for the shell's save dialog. NOTHING touches the disk —
 *       a crash here leaves the plaintext vault exactly as it was.
 *   vaultSealCommit {recoveryFile}
 *     → only after the recovery file was saved: the saved content is
 *       re-read (round-trip: it must open with the pending password and
 *       yield the pending key) — then the one-way door: the envelope is
 *       written over clavis-data.json and every future write re-seals.
 *   vaultSealCancel
 *     → discards the pending state; the vault stays plaintext (retryable).
 *   vaultUnseal / vaultRecover / vaultRecoveryKeyExport
 *     → the store's own verbs (internal/store/vaultseal.go), surfaced.
 *
 * SECURITY: the envelope key and the recovery password live in the
 * pending state (RAM) only — never a log line, never a state field, and
 * the password crosses ONE response (the write-down screen), exactly the
 * Data tab's generated-password UX.
 */
package service

import (
	"bytes"
	"encoding/base64"
	"sync"

	"clavis/internal/backupcrypto"
	"clavis/internal/store"
	"clavis/internal/vaultcrypto"
)

// recoveryFileB64 carries a recovery file's bytes through the JSON
// payloads: the .cvx envelope is BINARY (GCM ciphertext), and a JSON
// string must never carry raw binary (a lossy UTF-8 decode would corrupt
// the tag) — base64 both ways, the only shape that round-trips.
func recoveryFileB64(file []byte) string {
	return base64.StdEncoding.EncodeToString(file)
}

func recoveryFileBytes(field string) ([]byte, error) {
	if field == "" {
		return nil, nil
	}
	return base64.StdEncoding.DecodeString(field)
}

// pendingSeal is the in-flight seal (RAM only — a crash or a cancel
// discards it and the plaintext vault never noticed).
type pendingSeal struct {
	mu       sync.Mutex
	key      []byte
	password string
}

// setPendingSeal arms a fresh pending seal (a retry REPLACES any pending
// state — the previous key was never used for anything).
func (s *Service) setPendingSeal(key []byte, password string) {
	s.seal.mu.Lock()
	defer s.seal.mu.Unlock()
	s.seal.key = key
	s.seal.password = password
}

// pendingSealSnapshot reads the pending state without consuming it.
func (s *Service) pendingSealSnapshot() (key []byte, password string, ok bool) {
	s.seal.mu.Lock()
	defer s.seal.mu.Unlock()
	if s.seal.key == nil {
		return nil, "", false
	}
	return s.seal.key, s.seal.password, true
}

// discardPendingSeal drops any pending state (cancel, abort, consume).
func (s *Service) discardPendingSeal() {
	s.seal.mu.Lock()
	defer s.seal.mu.Unlock()
	s.seal.key = nil
	s.seal.password = ""
}

// vaultSeal — step 1 of the choreography: prepare the key, the password
// and the recovery file, hold the pending seal, answer the password ONCE
// (the generated case) for the write-down screen. The vault is untouched
// (no disk write happens before the commit — the crash-between-steps
// case leaves the plaintext intact, pinned by test).
func (s *Service) vaultSeal(p map[string]any) map[string]any {
	if s.Store.Sealed() {
		return Fail("This vault is already sealed.", 400)
	}
	if s.Store.KeyLost() {
		return Fail(vaultcrypto.KeyLostMessage, 400)
	}
	if s.Store.ReadOnly() {
		return FailErr(store.ErrReadOnly)
	}
	vaultID := s.Store.ActiveVault().ID
	if vaultID == "" {
		return Fail("The vault's identity is not wired yet — reopen it and try again.", 400)
	}
	password := getStr(p, "password")
	generated := false
	if deref(getBool(p, "generate")) {
		pw, err := backupcrypto.GeneratePassword()
		if err != nil {
			return Fail("Could not generate a password.", 500)
		}
		password, generated = pw, true
	}
	if password == "" {
		return Fail("A recovery key needs a password — type one or ask Clavis to generate it.", 400)
	}
	key, err := vaultcrypto.NewEnvelopeKey()
	if err != nil {
		return Fail("Could not generate the vault's encryption key.", 500)
	}
	recovery, err := vaultcrypto.BuildRecoveryFile(vaultID, key, password)
	if err != nil {
		return Fail("Could not build the recovery key file.", 500)
	}
	s.setPendingSeal(key, password)
	out := map[string]any{
		"ok":           true,
		"recoveryFile": recoveryFileB64(recovery),
	}
	if generated {
		// The write-down screen's one and only crossing.
		out["password"] = password
		out["generated"] = true
	}
	return out
}

// vaultSealCommit — step 3, only after the recovery file was saved: the
// caller hands back the SAVED file's content and it must round-trip (it
// opens with the pending password and carries the pending key). Only
// then does the one-way door open. Every failure ABORTS: the pending
// state is discarded and the vault stays exactly as it was (retryable).
func (s *Service) vaultSealCommit(p map[string]any) map[string]any {
	key, password, ok := s.pendingSealSnapshot()
	if !ok {
		return Fail("No seal is pending. Start it with vaultSeal first.", 400)
	}
	abort := func(msg string, status int) map[string]any {
		s.discardPendingSeal()
		return Fail(msg, status)
	}
	file, err := recoveryFileBytes(getStr(p, "recoveryFile"))
	if err != nil || len(file) == 0 {
		return abort("The seal was aborted: no readable recovery key file was provided. Nothing changed.", 400)
	}
	rp, err := vaultcrypto.ReadRecoveryFile(file, password)
	if err != nil {
		return abort("The seal was aborted: that file is not the recovery key sealed with this password. Nothing changed.", 400)
	}
	if rp.VaultID != s.Store.ActiveVault().ID {
		return abort("The seal was aborted: this recovery key belongs to another vault. Nothing changed.", 400)
	}
	rpKey, err := rp.KeyBytes()
	if err != nil || !bytes.Equal(rpKey, key) {
		return abort("The seal was aborted: this recovery key does not match the seal in progress. Nothing changed.", 400)
	}
	if err := s.Store.SealVaultCommit(key); err != nil {
		s.discardPendingSeal()
		return FailErr(err)
	}
	s.discardPendingSeal()
	return s.done(map[string]any{"sealed": true})
}

// vaultSealCancel — the choreography's discard: the pending state dies
// and the vault stays plaintext (the seal is retryable at any time).
func (s *Service) vaultSealCancel() map[string]any {
	s.discardPendingSeal()
	return s.done(nil)
}

// vaultUnseal — the deliberate downgrade to a plaintext clavis-data.json
// (the S2 confirm dialog lives in the frontend; the owner's right).
func (s *Service) vaultUnseal() map[string]any {
	if err := s.Store.UnsealVault(); err != nil {
		return FailErr(err)
	}
	return s.done(nil)
}

// vaultRecover — the key-loss escape (also the deliberate re-key): open
// the recovery file with its password, prove it belongs to THIS vault,
// re-wrap the same envelope key with the local DPAPI. The store owns the
// walk and the wording.
func (s *Service) vaultRecover(p map[string]any) map[string]any {
	file, err := recoveryFileBytes(getStr(p, "recoveryFile"))
	password := getStr(p, "password")
	if err != nil || len(file) == 0 || password == "" {
		return Fail("The recovery flow needs the recovery key file and its password.", 400)
	}
	if err := s.Store.RecoverVault(file, password); err != nil {
		return FailErr(err)
	}
	return s.done(nil)
}

// vaultRecoveryKeyExport — a fresh recovery file for the OPEN sealed
// vault (rotate the password, print a spare). The password crosses the
// arguments only; the file content comes back in the response for the
// shell's save dialog.
func (s *Service) vaultRecoveryKeyExport(p map[string]any) map[string]any {
	password := getStr(p, "password")
	if password == "" {
		return Fail("A recovery key needs a password — type one or ask Clavis to generate it.", 400)
	}
	file, err := s.Store.RecoveryKeyExport(password)
	if err != nil {
		return FailErr(err)
	}
	return s.done(map[string]any{"recoveryFile": recoveryFileB64(file)})
}
