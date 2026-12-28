/**
 * CLAVIS — the CLAVIS-VAULT1 envelope's table tests (host-side, the fake
 * wrapper — the §191 discipline: the pure envelope runs everywhere; the
 * real DPAPI pins run on windows-latest CI). Pins the spec's done-criteria
 * list: round-trip, tampered ciphertext, tampered header (the AAD rule),
 * wrong wrap, nonce freshness, the newer-build refusal shapes, and the
 * recovery-payload round-trip.
 */
package vaultcrypto

import (
	"bytes"
	"encoding/json"
	"errors"
	"strings"
	"testing"

	"clavis/internal/backupcrypto"
)

// sealFixture wraps a fake machine and a fixed envelope key + payload.
func sealFixture(t *testing.T) (w *FakeWrap, key, payload []byte) {
	t.Helper()
	w, err := NewFakeWrap()
	if err != nil {
		t.Fatalf("NewFakeWrap: %v", err)
	}
	key, err = NewEnvelopeKey()
	if err != nil {
		t.Fatalf("NewEnvelopeKey: %v", err)
	}
	payload = []byte("{\n  \"schemaVersion\": 1,\n  \"items\": []\n}\n")
	return w, key, payload
}

// sealOnce seals the fixture's payload once (key wrapped by the machine).
func sealOnce(t *testing.T, w KeyWrap, key, payload []byte) []byte {
	t.Helper()
	blob, err := w.Wrap(key)
	if err != nil {
		t.Fatalf("Wrap: %v", err)
	}
	file, err := Seal(WrapDPAPI, key, blob, payload)
	if err != nil {
		t.Fatalf("Seal: %v", err)
	}
	return file
}

func TestSealOpenRoundTrip(t *testing.T) {
	w, key, payload := sealFixture(t)
	file := sealOnce(t, w, key, payload)
	if !IsSealed(file) {
		t.Fatal("a sealed file must sniff sealed")
	}
	out, outKey, outWrapped, err := Open(w, file)
	if err != nil {
		t.Fatalf("Open: %v", err)
	}
	if !bytes.Equal(out, payload) {
		t.Fatal("the opened payload is not byte-exact")
	}
	if !bytes.Equal(outKey, key) {
		t.Fatal("the returned envelope key does not match")
	}
	// The wrapped blob round-trips too — a live store re-seals later
	// writes with it, no second unwrap.
	if again, err := w.Unwrap(outWrapped); err != nil || !bytes.Equal(again, key) {
		t.Fatalf("the returned wrapped blob re-unwraps to the same key: %v", err)
	}
}

func TestOpenNotSealedKeepsTheBranchSignal(t *testing.T) {
	w, _, _ := sealFixture(t)
	plain := []byte("{\n  \"schemaVersion\": 1,\n  \"encryption\": { \"enabled\": false }\n}\n")
	if IsSealed(plain) {
		t.Fatal("a plaintext vault must not sniff sealed")
	}
	if _, _, _, err := Open(w, plain); !errors.Is(err, ErrNotSealed) {
		t.Fatalf("a plaintext vault must answer ErrNotSealed, got %v", err)
	}
}

func TestTamperedCiphertextFailsTheTag(t *testing.T) {
	w, key, payload := sealFixture(t)
	file := sealOnce(t, w, key, payload)
	// Flip a byte in the ciphertext tail (the GCM tag zone).
	file[len(file)-1] ^= 0xFF
	_, _, _, err := Open(w, file)
	if !errors.Is(err, ErrCorrupt) {
		t.Fatalf("a tampered ciphertext must answer ErrCorrupt, got %v", err)
	}
}

func TestTamperedHeaderFailsTheTag(t *testing.T) {
	w, key, payload := sealFixture(t)
	file := sealOnce(t, w, key, payload)
	// Rewrite the header line with a different nonce (still parses fine):
	// the AAD discipline must fail the GCM tag, not trust the new nonce.
	text := string(file)
	head, body, _ := strings.Cut(strings.TrimPrefix(text, Magic+"\n"), "\n")
	tampered := head
	// nonce hex is the last quoted field; change its first hex digit.
	if i := strings.LastIndex(tampered, `"`); i > 0 {
		old := tampered[i-1]
		if old == '0' {
			tampered = tampered[:i-1] + "1" + tampered[i:]
		} else {
			tampered = tampered[:i-1] + "0" + tampered[i:]
		}
	} else {
		t.Fatal("the header line has no quoted field to tamper")
	}
	if tampered == head {
		t.Fatal("the tamper did not change the header")
	}
	rebuilt := Magic + "\n" + tampered + "\n" + body
	_, _, _, err := Open(w, []byte(rebuilt))
	if !errors.Is(err, ErrCorrupt) {
		t.Fatalf("a tampered header must answer ErrCorrupt, got %v", err)
	}
}

func TestTruncatedHeaderIsCorrupt(t *testing.T) {
	w, key, _ := sealFixture(t)
	file := sealOnce(t, w, key, []byte("x"))
	_, _, _, err := Open(w, []byte(Magic+"\n")) // no header line at all
	if !errors.Is(err, ErrCorrupt) {
		t.Fatalf("a truncated header must answer ErrCorrupt, got %v", err)
	}
	_ = file
}

func TestWrongWrapIsKeyLoss(t *testing.T) {
	// fakeA seals ("this machine"); fakeB opens ("another machine") — the
	// DPAPI-loss simulation: the unwrap failure is ErrKeyLost, never the
	// corruption banner.
	a, key, payload := sealFixture(t)
	file := sealOnce(t, a, key, payload)
	b, err := NewFakeWrap()
	if err != nil {
		t.Fatalf("NewFakeWrap: %v", err)
	}
	_, _, _, err = Open(b, file)
	if !errors.Is(err, ErrKeyLost) {
		t.Fatalf("a foreign wrapper must answer ErrKeyLost, got %v", err)
	}
}

func TestNewerEnvelopeRefusesNeverRecovers(t *testing.T) {
	w, _, _ := sealFixture(t)
	// v:2 — a future build's envelope. The refusal fires before any
	// unwrap, so a structurally valid v2 header with junk fields is enough.
	v2 := Magic + "\n" + `{"v":2,"wrap":"dpapi","key":"AAA=","nonce":"00"}` + "\n" + "junk"
	if _, _, _, err := Open(w, []byte(v2)); !errors.Is(err, ErrNewerBuild) {
		t.Fatalf("a v>1 envelope must answer ErrNewerBuild, got %v", err)
	}
	// An unknown wrap family in a v1 envelope — a future build again.
	fam := Magic + "\n" + `{"v":1,"wrap":"scrypt","key":"AAA=","nonce":"00"}` + "\n" + "junk"
	if _, _, _, err := Open(w, []byte(fam)); !errors.Is(err, ErrNewerBuild) {
		t.Fatalf("an unknown wrap family must answer ErrNewerBuild, got %v", err)
	}
	// The no-vaultcrypto shape: a sealed vault seen with a nil wrapper.
	key, err := NewEnvelopeKey()
	if err != nil {
		t.Fatalf("NewEnvelopeKey: %v", err)
	}
	file := sealOnce(t, w, key, []byte("x"))
	if _, _, _, err := Open(nil, file); !errors.Is(err, ErrNewerBuild) {
		t.Fatalf("a nil wrapper over a sealed vault must answer ErrNewerBuild, got %v", err)
	}
}

func TestOpenWithKeyVerifiesAndReturnsTheBlob(t *testing.T) {
	w, key, payload := sealFixture(t)
	blob, err := w.Wrap(key)
	if err != nil {
		t.Fatalf("Wrap: %v", err)
	}
	file, err := Seal(WrapDPAPI, key, blob, payload)
	if err != nil {
		t.Fatalf("Seal: %v", err)
	}
	out, outBlob, err := OpenWithKey(file, key)
	if err != nil {
		t.Fatalf("OpenWithKey: %v", err)
	}
	if !bytes.Equal(out, payload) || !bytes.Equal(outBlob, blob) {
		t.Fatal("OpenWithKey must return the payload and the wrapped blob")
	}
	// A foreign key fails the GCM tag — the recovery walk's proof.
	other, err := NewEnvelopeKey()
	if err != nil {
		t.Fatalf("NewEnvelopeKey: %v", err)
	}
	if _, _, err := OpenWithKey(file, other); !errors.Is(err, ErrCorrupt) {
		t.Fatalf("a foreign key must fail the tag (ErrCorrupt), got %v", err)
	}
}

func TestNonceFreshnessAcrossManyWrites(t *testing.T) {
	w, key, payload := sealFixture(t)
	blob, err := w.Wrap(key)
	if err != nil {
		t.Fatalf("Wrap: %v", err)
	}
	const writes = 32
	nonces := map[string]bool{}
	var stableKey, stableWrap string
	for i := 0; i < writes; i++ {
		file, err := Seal(WrapDPAPI, key, blob, payload)
		if err != nil {
			t.Fatalf("Seal #%d: %v", i, err)
		}
		h, _, err := parseEnvelope(file)
		if err != nil {
			t.Fatalf("write #%d: %v", i, err)
		}
		if len(h.Nonce) != 24 { // 12 bytes as hex
			t.Fatalf("write #%d has a malformed nonce field", i)
		}
		nonces[h.Nonce] = true
		if stableKey == "" {
			stableKey, stableWrap = h.Key, h.Wrap
		} else if h.Key != stableKey || h.Wrap != stableWrap || h.V != EnvelopeVersion {
			// The wrapped blob never rotates across writes — only the
			// nonce (and the ciphertext behind it) does.
			t.Fatalf("write #%d changed more than the nonce", i)
		}
		// Every write re-opens (the freshness never breaks validity).
		if _, _, _, err := Open(w, file); err != nil {
			t.Fatalf("Open #%d: %v", i, err)
		}
	}
	if len(nonces) != writes {
		t.Fatalf("nonce reuse: %d distinct nonces over %d writes", len(nonces), writes)
	}
}

func TestSealRejectsBadShapes(t *testing.T) {
	w, key, payload := sealFixture(t)
	blob, err := w.Wrap(key)
	if err != nil {
		t.Fatalf("Wrap: %v", err)
	}
	if _, err := Seal("scrypt", key, blob, payload); err == nil {
		t.Fatal("an unknown wrap kind must refuse to seal")
	}
	if _, err := Seal(WrapDPAPI, key, nil, payload); err == nil {
		t.Fatal("an empty wrapped blob must refuse to seal")
	}
	short := key[:31]
	if _, err := Seal(WrapDPAPI, short, blob, payload); err == nil {
		t.Fatal("a short envelope key must refuse to seal")
	}
}

/* ------------------------- the recovery payload ------------------------- */

func TestRecoveryRoundTrip(t *testing.T) {
	key, err := NewEnvelopeKey()
	if err != nil {
		t.Fatalf("NewEnvelopeKey: %v", err)
	}
	file, err := BuildRecoveryFile("9f2c6ab4e1d34f7c", key, "correct horse battery")
	if err != nil {
		t.Fatalf("BuildRecoveryFile: %v", err)
	}
	rp, err := ReadRecoveryFile(file, "correct horse battery")
	if err != nil {
		t.Fatalf("ReadRecoveryFile: %v", err)
	}
	if rp.VaultID != "9f2c6ab4e1d34f7c" {
		t.Fatalf("the vaultID did not round-trip: %q", rp.VaultID)
	}
	outKey, err := rp.KeyBytes()
	if err != nil {
		t.Fatalf("KeyBytes: %v", err)
	}
	if !bytes.Equal(outKey, key) {
		t.Fatal("the envelope key did not round-trip")
	}
}

func TestRecoveryWrongPasswordFailsSafe(t *testing.T) {
	key, err := NewEnvelopeKey()
	if err != nil {
		t.Fatalf("NewEnvelopeKey: %v", err)
	}
	file, err := BuildRecoveryFile("vault", key, "right")
	if err != nil {
		t.Fatalf("BuildRecoveryFile: %v", err)
	}
	if _, err := ReadRecoveryFile(file, "wrong"); err == nil {
		t.Fatal("a wrong recovery password must fail safe")
	}
}

func TestRecoveryForeignPayloadRefuses(t *testing.T) {
	// A CLAVIS-ENC1 file whose inner payload is NOT a recovery record
	// (a .cvx backup export, say): the shape check refuses it by name.
	backup, err := backupcrypto.Encrypt([]byte(`{"schemaVersion":1,"items":[]}`), "pw")
	if err != nil {
		t.Fatalf("Encrypt: %v", err)
	}
	if _, err := ReadRecoveryFile(backup, "pw"); !errors.Is(err, ErrNotRecoveryKey) {
		t.Fatalf("a foreign payload must answer ErrNotRecoveryKey, got %v", err)
	}
	// A recovery key whose inner "key" is not valid base64 of a 32-byte key.
	badKey, err := json.Marshal(RecoveryPayload{V: RecoveryVersion, VaultID: "v", Key: "AAAA"})
	if err != nil {
		t.Fatalf("Marshal: %v", err)
	}
	enc, err := backupcrypto.Encrypt(badKey, "pw")
	if err != nil {
		t.Fatalf("Encrypt: %v", err)
	}
	if _, err := ReadRecoveryFile(enc, "pw"); !errors.Is(err, ErrNotRecoveryKey) {
		t.Fatalf("a malformed key must answer ErrNotRecoveryKey, got %v", err)
	}
}

func TestRecoveryTamperedFileFailsSafe(t *testing.T) {
	key, err := NewEnvelopeKey()
	if err != nil {
		t.Fatalf("NewEnvelopeKey: %v", err)
	}
	file, err := BuildRecoveryFile("vault", key, "pw")
	if err != nil {
		t.Fatalf("BuildRecoveryFile: %v", err)
	}
	file[len(file)-1] ^= 0xFF
	if _, err := ReadRecoveryFile(file, "pw"); err == nil {
		t.Fatal("a tampered recovery file must fail safe")
	}
}

func TestRecoveryBadInputs(t *testing.T) {
	key, err := NewEnvelopeKey()
	if err != nil {
		t.Fatalf("NewEnvelopeKey: %v", err)
	}
	if _, err := BuildRecoveryFile("vault", key, ""); err == nil {
		t.Fatal("an empty password must refuse to build")
	}
	short := key[:16]
	if _, err := BuildRecoveryFile("vault", short, "pw"); err == nil {
		t.Fatal("a short key must refuse to build")
	}
}
