/**
 * CLAVIS — the recovery key (docs/specs/at-rest-vault-encryption.md §4, the
 * D lane's escape hatch). The recovery FILE is a CLAVIS-ENC1 envelope — the
 * existing, table-tested format from internal/backupcrypto — whose
 * password-bound payload is the at-rest layer's own escape record:
 *
 *	{"v":1,"vaultID":"<vault registry id>","key":"<base64 envelope key>"}
 *
 * The recovery password never becomes the vault's key: opening the .cvx
 * merely hands back the SAME envelope key, which the new machine re-wraps
 * with ITS DPAPI. A foreign vaultID refuses by name; the envelope's GCM tag
 * is the cryptographic proof the key belongs to THIS vault file.
 */
package vaultcrypto

import (
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"

	"clavis/internal/backupcrypto"
)

// RecoveryVersion is the recovery payload's own version.
const RecoveryVersion = 1

// ErrNotRecoveryKey names a decryptable file that is not a recovery key
// (the shape check failed — a .cvx backup export, say).
var ErrNotRecoveryKey = errors.New("this file is not a Clavis recovery key")

// RecoveryPayload is the JSON carried inside a recovery .cvx.
type RecoveryPayload struct {
	V       int    `json:"v"`
	VaultID string `json:"vaultID"`
	Key     string `json:"key"` // base64 of the envelope key
}

// BuildRecoveryFile seals (vaultID, envelope key) under the password — the
// CLAVIS-ENC1 envelope, custom-or-generated password, shown once by the
// UI, never persisted by Clavis.
func BuildRecoveryFile(vaultID string, key []byte, password string) ([]byte, error) {
	if password == "" {
		return nil, errors.New("a recovery key needs a password")
	}
	if len(key) != EnvelopeKeyLen {
		return nil, fmt.Errorf("envelope key must be %d bytes", EnvelopeKeyLen)
	}
	payload, err := json.Marshal(RecoveryPayload{
		V:       RecoveryVersion,
		VaultID: vaultID,
		Key:     base64.StdEncoding.EncodeToString(key),
	})
	if err != nil {
		return nil, err
	}
	return backupcrypto.Encrypt(payload, password)
}

// ReadRecoveryFile opens a recovery .cvx and validates its shape. A wrong
// password or a tampered file fails inside the CLAVIS-ENC1 envelope (one
// error, no detail an attacker could mine); a decryptable-but-foreign
// payload answers ErrNotRecoveryKey.
func ReadRecoveryFile(file []byte, password string) (RecoveryPayload, error) {
	plain, err := backupcrypto.Decrypt(file, password)
	if err != nil {
		return RecoveryPayload{}, err
	}
	var rp RecoveryPayload
	if err := json.Unmarshal(plain, &rp); err != nil {
		return RecoveryPayload{}, ErrNotRecoveryKey
	}
	if rp.V != RecoveryVersion || rp.VaultID == "" || rp.Key == "" {
		return RecoveryPayload{}, ErrNotRecoveryKey
	}
	if _, err := rp.KeyBytes(); err != nil {
		return RecoveryPayload{}, ErrNotRecoveryKey
	}
	return rp, nil
}

// KeyBytes decodes the payload's envelope key.
func (rp RecoveryPayload) KeyBytes() ([]byte, error) {
	key, err := base64.StdEncoding.DecodeString(rp.Key)
	if err != nil || len(key) != EnvelopeKeyLen {
		return nil, errors.New("the recovery key's envelope key is malformed")
	}
	return key, nil
}
