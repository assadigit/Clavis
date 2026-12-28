/**
 * CLAVIS — the host-test KeyWrap (the §191 Windows lesson's other half:
 * the pure envelope tests run on any platform against this fake; the real
 * DPAPI pins run on windows-latest CI). It simulates the DPAPI wrapper's
 * CONTRACT exactly: Kind() speaks the dpapi family, Wrap produces an
 * opaque blob, Unwrap recovers the key — and an instance of a DIFFERENT
 * machine never unwraps another's blob (each instance holds its own
 * random AES key, so two fakes model two Windows accounts the way a
 * wrapped-by-A / opened-by-B pair fails under real DPAPI).
 *
 * Production never touches this file's type: dpapi_windows.go carries the
 * real CryptProtectData path, and DefaultWrapper() hands the store the
 * platform's answer. Tests inject the fake through store.NewWithWrapper.
 */
package vaultcrypto

import (
	"crypto/rand"
	"errors"
	"fmt"
)

// fakeBlobMagic prefixes the fake wrap's blob (an internal marker the
// Unwrap side checks before any parsing).
const fakeBlobMagic = "FK1W"

// FakeWrap is the host-test KeyWrap.
type FakeWrap struct {
	key []byte // this "machine's" own 32-byte wrapping key
}

// NewFakeWrap mints a fresh fake machine.
func NewFakeWrap() (*FakeWrap, error) {
	key, err := NewEnvelopeKey()
	if err != nil {
		return nil, err
	}
	return &FakeWrap{key: key}, nil
}

// Kind speaks the dpapi family (the fake simulates DPAPI; the wrap-family
// check in Open stays honest).
func (f *FakeWrap) Kind() string { return WrapDPAPI }

// Wrap seals the key under this machine's wrapping key: "FK1W" + nonce +
// GCM ciphertext (opaque to every other machine).
func (f *FakeWrap) Wrap(key []byte) ([]byte, error) {
	if len(key) == 0 {
		return nil, errors.New("nothing to wrap")
	}
	gcm, err := gcmForKey(f.key)
	if err != nil {
		return nil, err
	}
	nonce := make([]byte, 12)
	if _, err := rand.Read(nonce); err != nil {
		return nil, fmt.Errorf("fake wrap nonce: %w", err)
	}
	ct := gcm.Seal(nil, nonce, key, []byte(fakeBlobMagic))
	blob := make([]byte, 0, len(fakeBlobMagic)+12+len(ct))
	blob = append(blob, fakeBlobMagic...)
	blob = append(blob, nonce...)
	blob = append(blob, ct...)
	return blob, nil
}

// Unwrap recovers the key; any failure — another machine's blob, a
// corrupted blob — is the unwrap error the envelope maps to ErrKeyLost.
func (f *FakeWrap) Unwrap(blob []byte) ([]byte, error) {
	if len(blob) < len(fakeBlobMagic)+12+16 {
		return nil, errors.New("the blob is too short")
	}
	if string(blob[:len(fakeBlobMagic)]) != fakeBlobMagic {
		return nil, errors.New("not this machine's blob")
	}
	nonce := blob[len(fakeBlobMagic) : len(fakeBlobMagic)+12]
	ct := blob[len(fakeBlobMagic)+12:]
	gcm, err := gcmForKey(f.key)
	if err != nil {
		return nil, err
	}
	key, err := gcm.Open(nil, nonce, ct, []byte(fakeBlobMagic))
	if err != nil {
		return nil, fmt.Errorf("the blob does not open on this machine: %w", err)
	}
	return key, nil
}
