//go:build windows

/**
 * CLAVIS — the REAL DPAPI pins (windows-latest CI only; the host runs the
 * fake in vaultcrypto_test.go). CryptProtectData/CryptUnprotectData user
 * scope: the round-trip, the per-call blob freshness, the unwrap-failure
 * branch (a corrupted blob — the key-loss family's trigger), and the full
 * envelope path with the platform's own wrapper.
 */
package vaultcrypto

import (
	"bytes"
	"errors"
	"testing"
)

func TestDPAPIWrapUnwrapRoundTrip(t *testing.T) {
	w := DPAPIWrap{}
	if w.Kind() != WrapDPAPI {
		t.Fatalf("the production wrapper must speak %q", WrapDPAPI)
	}
	key, err := NewEnvelopeKey()
	if err != nil {
		t.Fatalf("NewEnvelopeKey: %v", err)
	}
	blob, err := w.Wrap(key)
	if err != nil {
		t.Fatalf("Wrap: %v", err)
	}
	out, err := w.Unwrap(blob)
	if err != nil {
		t.Fatalf("Unwrap: %v", err)
	}
	if !bytes.Equal(out, key) {
		t.Fatal("the DPAPI round-trip did not restore the key")
	}
	// DPAPI is randomized per call: two wrappings of the same key differ.
	again, err := w.Wrap(key)
	if err != nil {
		t.Fatalf("Wrap again: %v", err)
	}
	if bytes.Equal(again, blob) {
		t.Fatal("two DPAPI wrappings produced the identical blob — the per-call freshness is gone")
	}
}

func TestDPAPIUnwrapFailureIsKeyLossFamily(t *testing.T) {
	w := DPAPIWrap{}
	key, err := NewEnvelopeKey()
	if err != nil {
		t.Fatalf("NewEnvelopeKey: %v", err)
	}
	blob, err := w.Wrap(key)
	if err != nil {
		t.Fatalf("Wrap: %v", err)
	}
	// A corrupted blob fails the unwrap — the branch the store maps to the
	// key-loss state (never the corruption banner). A real cross-account
	// blob fails identically; CI cannot switch accounts, so the corrupted
	// blob stands in for the same code path.
	blob[len(blob)/2] ^= 0xFF
	if _, err := w.Unwrap(blob); err == nil {
		t.Fatal("a corrupted DPAPI blob must fail to unwrap")
	}
	// And through the envelope: the key-loss family, not corruption.
	file, err := Seal(WrapDPAPI, key, blob, []byte("payload"))
	if err != nil {
		t.Fatalf("Seal: %v", err)
	}
	if _, _, _, err := Open(w, file); !errors.Is(err, ErrKeyLost) {
		t.Fatalf("a corrupted wrap inside a sealed vault must answer ErrKeyLost, got %v", err)
	}
}

func TestDPAPIEnvelopeRoundTripRealWrapper(t *testing.T) {
	w := DefaultWrapper()
	if w == nil {
		t.Fatal("DefaultWrapper must hand the real DPAPI wrapper on Windows")
	}
	key, err := NewEnvelopeKey()
	if err != nil {
		t.Fatalf("NewEnvelopeKey: %v", err)
	}
	payload := []byte("{\n  \"schemaVersion\": 1,\n  \"encryption\": { \"enabled\": false }\n}\n")
	blob, err := w.Wrap(key)
	if err != nil {
		t.Fatalf("Wrap: %v", err)
	}
	file, err := Seal(WrapDPAPI, key, blob, payload)
	if err != nil {
		t.Fatalf("Seal: %v", err)
	}
	out, outKey, outBlob, err := Open(w, file)
	if err != nil {
		t.Fatalf("Open: %v", err)
	}
	if !bytes.Equal(out, payload) || !bytes.Equal(outKey, key) {
		t.Fatal("the real-DPAPI envelope round-trip did not restore the payload and key")
	}
	if re, err := w.Unwrap(outBlob); err != nil || !bytes.Equal(re, key) {
		t.Fatalf("the returned wrapped blob re-unwraps: %v", err)
	}
}
