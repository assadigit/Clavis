//go:build windows

/**
 * CLAVIS — the production KeyWrap: Windows DPAPI, USER scope (docs/specs/
 * at-rest-vault-encryption.md §1). CryptProtectData over the 32-byte
 * envelope key; the blob rides the envelope header base64. User scope is
 * deliberate — LOCAL_MACHINE would let every account on the box read the
 * vault, exactly the boundary the at-rest round exists to draw.
 *
 * golang.org/x/sys/windows v0.49.0 (already a dependency) exposes
 * CryptProtectData/CryptUnprotectData and the DataBlob type — no new
 * package. The real pins for this file run on windows-latest CI
 * (dpapi_windows_test.go); host-side tests run the fake.
 */
package vaultcrypto

import (
	"fmt"
	"unsafe"

	"golang.org/x/sys/windows"
)

// DPAPIWrap is the CryptProtectData-backed KeyWrap (user scope).
type DPAPIWrap struct{}

// compile-time seam check: DPAPIWrap is a KeyWrap.
var _ KeyWrap = DPAPIWrap{}

// Kind speaks the dpapi family (the one v1 knows).
func (DPAPIWrap) Kind() string { return WrapDPAPI }

// Wrap protects the key for this user on this machine (a fresh DPAPI blob
// every call — the blob is opaque and per-call, but the envelope key
// inside is the same; only the blob's bytes differ between wrappings).
func (DPAPIWrap) Wrap(key []byte) ([]byte, error) {
	if len(key) == 0 {
		return nil, fmt.Errorf("dpapi: nothing to wrap")
	}
	in := &windows.DataBlob{Data: &key[0], Size: uint32(len(key))}
	var out windows.DataBlob
	// Flags 0 = user scope (CRYPTPROTECT_LOCAL_MACHINE is deliberately never
	// set); no optional entropy, no prompt — a background-friendly seal.
	if err := windows.CryptProtectData(in, nil, nil, 0, nil, 0, &out); err != nil {
		return nil, fmt.Errorf("dpapi wrap: %w", err)
	}
	defer localFreeBlob(&out)
	return blobBytes(out), nil
}

// Unwrap recovers the key. A blob from another account, another machine,
// or a reset profile fails here — the key-loss family, the recovery key's
// moment (never the corruption banner).
func (DPAPIWrap) Unwrap(blob []byte) ([]byte, error) {
	if len(blob) == 0 {
		return nil, fmt.Errorf("dpapi: nothing to unwrap")
	}
	in := &windows.DataBlob{Data: &blob[0], Size: uint32(len(blob))}
	var out windows.DataBlob
	if err := windows.CryptUnprotectData(in, nil, nil, 0, nil, 0, &out); err != nil {
		return nil, fmt.Errorf("dpapi unwrap: %w", err)
	}
	defer localFreeBlob(&out)
	return blobBytes(out), nil
}

// blobBytes copies a DataBlob's bytes out of DPAPI-owned memory.
func blobBytes(b windows.DataBlob) []byte {
	if b.Data == nil || b.Size == 0 {
		return nil
	}
	out := make([]byte, b.Size)
	copy(out, unsafe.Slice(b.Data, b.Size))
	return out
}

// localFreeBlob releases the buffer DPAPI allocated (LocalFree).
func localFreeBlob(b *windows.DataBlob) {
	if b.Data == nil {
		return
	}
	_, _ = windows.LocalFree(windows.Handle(unsafe.Pointer(b.Data)))
	b.Data = nil
}

// DefaultWrapper answers the store's platform wrapper: the real DPAPI on
// Windows. (The !windows twin in defaultwrap_other.go returns nil — the
// no-vaultcrypto shape — host tests inject the fake.)
func DefaultWrapper() KeyWrap { return DPAPIWrap{} }
