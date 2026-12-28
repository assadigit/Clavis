/**
 * CLAVIS — the at-rest seal verbs (docs/specs/at-rest-vault-encryption.md,
 * S1). The service owns the seal CHOREOGRAPHY (the pending seal, the
 * recovery-file round-trip, the once-shown password — see internal/
 * service/vault_seal.go); this file owns the store's one-way doors:
 *
 *   SealVaultCommit(key)    — wrap the key with the local DPAPI, arm the
 *                               seal, write the envelope over
 *                               clavis-data.json. NO pre-seal backup (a
 *                               plaintext copy would defeat the purpose —
 *                               the recovery file IS the safety net).
 *   UnsealVault()            — the deliberate downgrade back to plaintext
 *                               (the recovery file stays valid).
 *   RecoverVault(file, pw)   — the key-loss escape: open the envelope
 *                               with the recovery key, re-wrap the SAME
 *                               envelope key with the LOCAL wrapper, write
 *                               the new envelope, open sealed.
 *   RecoveryKeyExport(pw)    — a fresh recovery file for the OPEN sealed
 *                               vault (rotate the password, print a spare).
 *
 * SECURITY: the envelope key crosses none of these APIs as a string, log
 * line, or state field — it lives in RAM and inside the envelope.
 */
package store

import (
	"errors"
	"fmt"
	"os"

	"clavis/internal/vaultcrypto"
)

// Sealed reports whether the live vault is sealed AND open locally (the
// store holds the envelope key — the recovery export and the unseal
// verbs need exactly this state).
func (s *Store) Sealed() bool {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.seal != nil
}

// KeyLost reports the key-loss state (a sealed vault whose envelope this
// machine's wrapper could not unwrap — its own state, never the
// corruption banner; the recovery key is the way in).
func (s *Store) KeyLost() bool {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.keyLost
}

// wrapKeyLocked wraps a key with the store's wrapper; a nil wrapper is
// the no-vaultcrypto shape — sealing cannot even start on it. Caller
// holds s.mu.
func (s *Store) wrapKeyLocked(key []byte) ([]byte, error) {
	if s.wrap == nil {
		return nil, fmt.Errorf("this build cannot seal vaults (no key wrapper): %w", vaultcrypto.ErrNewerBuild)
	}
	return s.wrap.Wrap(key)
}

// SealVaultCommit is the one-way door: wrap the given envelope key with
// the LOCAL wrapper (a fresh DPAPI blob), arm the seal state, and write
// the current data as the CLAVIS-VAULT1 envelope over clavis-data.json
// (atomic tmp+fsync+rename, fresh nonce — writeAtomicLocked's sealed
// branch). The vault key never touches the disk unwrapped, and NO
// plaintext pre-seal backup is written (it would defeat the purpose).
func (s *Store) SealVaultCommit(key []byte) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	if err := s.assertWritable(); err != nil {
		return err
	}
	if s.seal != nil {
		return errors.New("This vault is already sealed.")
	}
	if len(key) != vaultcrypto.EnvelopeKeyLen {
		return fmt.Errorf("the envelope key must be %d bytes", vaultcrypto.EnvelopeKeyLen)
	}
	wrapped, err := s.wrapKeyLocked(key)
	if err != nil {
		return err
	}
	s.seal = &sealState{key: key, wrapped: wrapped}
	s.sealedFile = true
	return s.writeAtomicLocked()
}

// UnsealVault is the owner's deliberate downgrade: the very same payload
// (the in-memory data — nothing changes in the vault itself) is rewritten
// as a plaintext clavis-data.json through the same atomic write. The
// recovery file stays valid (it carries the envelope key, which stays in
// RAM only from then on — until the next seal).
func (s *Store) UnsealVault() error {
	s.mu.Lock()
	defer s.mu.Unlock()
	if err := s.assertWritable(); err != nil {
		return err
	}
	if s.seal == nil {
		return errors.New("This vault is not sealed.")
	}
	s.seal = nil
	s.sealedFile = false
	return s.writeAtomicLocked()
}

// RecoverVault applies a recovery key to THIS vault folder: the recovery
// file is opened with its password, its vaultID must match this vault, the
// envelope's GCM tag proves the key belongs to this very file, and the
// SAME envelope key is re-wrapped with the LOCAL wrapper — the vault
// opens sealed on this machine. The recovery password itself never
// becomes the vault's key. Works from the key-loss state by design (the
// envelope was left in place for exactly this call); refused only for a
// read-only store (a newer Clavis's vault must be updated first, never
// re-keyed around its refusal).
func (s *Store) RecoverVault(recoveryFile []byte, password string) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.readOnly {
		if s.readOnlyReason != nil {
			return errors.New(*s.readOnlyReason)
		}
		return ErrReadOnly
	}
	rp, err := vaultcrypto.ReadRecoveryFile(recoveryFile, password)
	if err != nil {
		return errors.New("That password did not open the recovery key file.")
	}
	if rp.VaultID != s.vault.ID {
		return errors.New("This recovery key belongs to another vault.")
	}
	key, err := rp.KeyBytes()
	if err != nil {
		return errors.New("This recovery key file is malformed.")
	}
	raw, err := os.ReadFile(s.dataFile())
	if err != nil {
		return fmt.Errorf("cannot read the sealed vault: %w", err)
	}
	if !vaultcrypto.IsSealed(raw) {
		return errors.New("This vault is not sealed.")
	}
	payload, _, err := vaultcrypto.OpenWithKey(raw, key)
	if err != nil {
		return errors.New("This recovery key does not open this vault.")
	}
	parsed, ok := s.parseVault(string(payload))
	if !ok {
		return errors.New("This vault could not be read.")
	}
	// Re-wrap the SAME key with the LOCAL wrapper (a fresh DPAPI blob —
	// the old blob from the foreign machine is discarded).
	localWrapped, err := s.wrapKeyLocked(key)
	if err != nil {
		return err
	}
	s.seal = &sealState{key: key, wrapped: localWrapped}
	s.sealedFile = true
	s.keyLost = false
	s.keyLostReason = nil
	s.data = parsed
	// Write the re-wrapped envelope NOW: the file on disk still carries
	// the foreign machine's blob, and the whole point of recovery is that
	// this machine can open it from here on.
	if err := s.writeAtomicLocked(); err != nil {
		return err
	}
	return s.finishLoadLocked()
}

// RecoveryKeyExport builds a fresh recovery file (a new password of the
// caller's choosing — rotate it, print a spare) for the OPEN sealed
// vault. The vault's registry id rides the payload as the match key, and
// the envelope key never leaves this call's return value.
func (s *Store) RecoveryKeyExport(password string) ([]byte, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.seal == nil {
		return nil, errors.New("This vault is not sealed.")
	}
	if s.vault.ID == "" {
		return nil, errors.New("The vault's identity is not wired yet — reopen it and try again.")
	}
	return vaultcrypto.BuildRecoveryFile(s.vault.ID, s.seal.key, password)
}
