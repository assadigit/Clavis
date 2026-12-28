/**
 * CLAVIS — the at-rest vault envelope (docs/specs/at-rest-vault-encryption.md,
 * the owner's lane-D pick, DECISIONS §200). CLAVIS-VAULT1, the sealed form of
 * clavis-data.json.
 *
 * THE FORMAT (the mobile twin's D6/D32 envelope, the Windows wrapper):
 *
 *	CLAVIS-VAULT1\n
 *	{"v":1,"wrap":"dpapi","key":"<base64 wrapped-blob>","nonce":"<hex>"}\n
 *	<AES-256-GCM ciphertext, raw bytes>
 *
 *   - Line 1 is the magic a load sniffs BEFORE any parsing: sealedness is
 *     marked OUTSIDE the payload (the payload's dormant
 *     `encryption:{enabled:false}` hook stays false forever — the mobile
 *     hardcodes false at both normalize sites, so the payload stays the
 *     byte-exact clavis-data.json and no lockstep pair is ever needed).
 *   - Line 2 is ONE JSON object: the envelope version, the wrap family, the
 *     wrapped envelope key, and the GCM nonce. The wrapped blob and the
 *     nonce are not secret; the envelope key NEVER exists unwrapped on disk.
 *   - The rest is AES-256-GCM over the byte-exact payload. The AAD is the
 *     magic + the canonical header line — the CLAVIS-ENC1 discipline: a
 *     tampered or downgraded header fails the tag, so the file's parameters
 *     are signed by the file, not trusted from it.
 *
 * THE KEY: 32 bytes crypto/rand, one per vault, generated at seal time,
 * wrapped by the KeyWrap seam (DPAPI user scope on Windows — see
 * dpapi_windows.go). A FRESH 96-bit nonce is drawn per seal/write (every
 * save re-seals; reuse is pinned out by test). The wrapped blob itself is
 * stable across writes — only the nonce and ciphertext rotate.
 *
 * THE FAILURE FAMILIES (each its own state at the store, never conflated):
 *   ErrNewerBuild — v>1, an unknown wrap family, or no wrapper at all: a
 *     build that cannot speak this envelope REFUSES (never the corrupt-file
 *     auto-recovery path, whose fresh-start fallback is data loss).
 *   ErrKeyLost    — the wrapper failed to unwrap the key blob (DPAPI key
 *     loss: another account, a reset profile, another machine): the
 *     key-loss state, the recovery key's moment.
 *   ErrCorrupt    — a structurally broken envelope or a failed GCM tag
 *     with a working key: today's §4.4 damage walk, behind the envelope.
 */
package vaultcrypto

import (
	"crypto/aes"
	"crypto/cipher"
	"crypto/rand"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"strings"
)

// Magic is the header line every CLAVIS-VAULT1 file starts with. The file
// NAME stays clavis-data.json — sealedness is content-sniffed, never
// renamed (the folder contract and every backup name stay as today).
const Magic = "CLAVIS-VAULT1"

// EnvelopeVersion is the envelope format's own version (v1 today; a future
// v2 owns seal-all migrations, per-vault locks, key rotation schedules).
const EnvelopeVersion = 1

// WrapDPAPI names the one wrap family v1 speaks: Windows CryptProtectData,
// user scope. The host-test fake reports the same family (it simulates
// DPAPI); a file carrying any other family is a newer build's envelope.
const WrapDPAPI = "dpapi"

// EnvelopeKeyLen is the envelope key's byte length (AES-256).
const EnvelopeKeyLen = 32

// The state messages the store surfaces verbatim (each error's text).
const (
	NewerBuildMessage = "This vault was sealed by a newer version of Clavis. Update the app to open it."
	KeyLostMessage    = "This vault was sealed under a different Windows account or PC. Use your recovery key to open it."
	corruptMessage    = "This vault's sealed file is damaged."
)

var (
	// ErrNotSealed names a payload without the magic header (the load's
	// branch signal — the caller falls back to today's plaintext path).
	ErrNotSealed = errors.New("not a CLAVIS-VAULT1 vault")
	// ErrNewerBuild — the older-build refusal family (never auto-recovery).
	ErrNewerBuild = errors.New(NewerBuildMessage)
	// ErrKeyLost — the DPAPI unwrap failure (the recovery key's moment).
	ErrKeyLost = errors.New(KeyLostMessage)
	// ErrCorrupt — structural breakage or a failed GCM tag (§4.4's walk).
	ErrCorrupt = errors.New(corruptMessage)
)

// header is the envelope's parameter line.
type header struct {
	V     int    `json:"v"`
	Wrap  string `json:"wrap"`
	Key   string `json:"key"`   // base64 of the wrapped envelope key
	Nonce string `json:"nonce"` // hex of the GCM nonce
}

// KeyWrap is the wrapper seam (the §191 Windows lesson, built in): the real
// DPAPI implementation lives behind a GOOS=windows build tag; host-side
// tests run the fake (fakewrap.go); windows-latest CI runs the real pins.
// A nil KeyWrap is the no-vaultcrypto shape — a sealed vault meets the
// refusal, never the recovery path.
type KeyWrap interface {
	// Kind names the wrap family the implementation speaks ("dpapi").
	Kind() string
	// Wrap seals the envelope key for transport in the header.
	Wrap(key []byte) ([]byte, error)
	// Unwrap recovers the envelope key; a failure is key loss.
	Unwrap(blob []byte) ([]byte, error)
}

// IsSealed sniffs the magic — the load's branch (a plaintext vault file
// never matches and keeps today's path untouched).
func IsSealed(file []byte) bool {
	return strings.HasPrefix(string(file), Magic+"\n")
}

// headerLine renders the header's canonical wire form (the AAD and the
// parser must agree byte-for-byte).
func headerLine(h header) string {
	return fmt.Sprintf(`{"v":%d,"wrap":%q,"key":%q,"nonce":%q}`, h.V, h.Wrap, h.Key, h.Nonce)
}

// aadOf is the GCM additional-data block: the magic + the canonical
// header line, so the envelope authenticates its own parameters.
func aadOf(h header) []byte {
	return []byte(Magic + "\n" + headerLine(h))
}

// parseEnvelope splits the magic + header line from the ciphertext and
// checks the structural minimum (a v, a wrap family, a key, a nonce).
func parseEnvelope(file []byte) (*header, []byte, error) {
	s := string(file)
	if !strings.HasPrefix(s, Magic+"\n") {
		return nil, nil, ErrNotSealed
	}
	rest := s[len(Magic)+1:]
	line, body, ok := strings.Cut(rest, "\n")
	if !ok {
		return nil, nil, fmt.Errorf("%w: truncated header", ErrCorrupt)
	}
	var h header
	if err := json.Unmarshal([]byte(line), &h); err != nil {
		return nil, nil, fmt.Errorf("%w: bad header", ErrCorrupt)
	}
	if h.V <= 0 || h.Wrap == "" || h.Key == "" || h.Nonce == "" {
		return nil, nil, fmt.Errorf("%w: bad header parameters", ErrCorrupt)
	}
	return &h, []byte(body), nil
}

// gcmForKey builds the AES-256-GCM AEAD over a raw key.
func gcmForKey(key []byte) (cipher.AEAD, error) {
	if len(key) != EnvelopeKeyLen {
		return nil, fmt.Errorf("envelope key must be %d bytes", EnvelopeKeyLen)
	}
	block, err := aes.NewCipher(key)
	if err != nil {
		return nil, err
	}
	return cipher.NewGCM(block)
}

// Seal writes the envelope for (wrapKind, key, wrappedKey, payload) with a
// FRESH nonce — every save re-seals, and nonce reuse is pinned out by test.
// The wrappedKey is carried verbatim in the header (it is stable across
// writes; only the nonce and the ciphertext rotate).
func Seal(wrapKind string, key, wrappedKey, payload []byte) ([]byte, error) {
	if wrapKind != WrapDPAPI {
		return nil, fmt.Errorf("unsupported wrap kind %q", wrapKind)
	}
	if len(key) != EnvelopeKeyLen {
		return nil, fmt.Errorf("envelope key must be %d bytes", EnvelopeKeyLen)
	}
	if len(wrappedKey) == 0 {
		return nil, errors.New("the wrapped key blob is empty")
	}
	nonce := make([]byte, 12)
	if _, err := rand.Read(nonce); err != nil {
		return nil, fmt.Errorf("nonce: %w", err)
	}
	gcm, err := gcmForKey(key)
	if err != nil {
		return nil, err
	}
	h := header{
		V:     EnvelopeVersion,
		Wrap:  wrapKind,
		Key:   base64.StdEncoding.EncodeToString(wrappedKey),
		Nonce: hex.EncodeToString(nonce),
	}
	ciphertext := gcm.Seal(nil, nonce, payload, aadOf(h))
	out := make([]byte, 0, len(Magic)+1+len(headerLine(h))+1+len(ciphertext))
	out = append(out, Magic...)
	out = append(out, '\n')
	out = append(out, headerLine(h)...)
	out = append(out, '\n')
	out = append(out, ciphertext...)
	return out, nil
}

// Open unwraps and opens a sealed vault: the payload (the byte-exact
// clavis-data.json), the envelope key and the wrapped blob are returned so
// a live store can re-seal later writes without another unwrap.
//
// The failure families, in check order: v>1 or an unknown wrap family →
// ErrNewerBuild (the refusal, never auto-recovery); a nil wrapper →
// ErrNewerBuild (the no-vaultcrypto shape); an unwrap failure → ErrKeyLost
// (the key-loss state); a failed GCM tag → ErrCorrupt (today's §4.4 walk).
func Open(w KeyWrap, file []byte) (payload, key, wrappedKey []byte, err error) {
	h, body, err := parseEnvelope(file)
	if err != nil {
		return nil, nil, nil, err
	}
	if h.V > EnvelopeVersion {
		return nil, nil, nil, ErrNewerBuild
	}
	if h.Wrap != WrapDPAPI {
		return nil, nil, nil, fmt.Errorf("%w: wrap family %q", ErrNewerBuild, h.Wrap)
	}
	if w == nil {
		return nil, nil, nil, fmt.Errorf("%w: no key wrapper on this build", ErrNewerBuild)
	}
	wrapped, err := base64.StdEncoding.DecodeString(h.Key)
	if err != nil || len(wrapped) == 0 {
		return nil, nil, nil, fmt.Errorf("%w: bad wrapped key", ErrCorrupt)
	}
	key, err = w.Unwrap(wrapped)
	if err != nil {
		return nil, nil, nil, fmt.Errorf("%w: %v", ErrKeyLost, err)
	}
	payload, err = openWithHeader(h, body, key)
	if err != nil {
		// A working key with a broken tag: the key and blob ride back
		// with the error so the store's corruption walk keeps the seal
		// armed — a corruption event never silently unseals the vault.
		return nil, key, wrapped, err
	}
	return payload, key, wrapped, nil
}

// OpenWithKey opens an envelope with a KNOWN key — the recovery walk: the
// key came from a recovery file, so the GCM tag doubles as proof that the
// key belongs to this envelope (a foreign key fails the tag).
func OpenWithKey(file, key []byte) (payload, wrappedKey []byte, err error) {
	h, body, err := parseEnvelope(file)
	if err != nil {
		return nil, nil, err
	}
	if h.V > EnvelopeVersion {
		return nil, nil, ErrNewerBuild
	}
	if h.Wrap != WrapDPAPI {
		return nil, nil, fmt.Errorf("%w: wrap family %q", ErrNewerBuild, h.Wrap)
	}
	wrapped, err := base64.StdEncoding.DecodeString(h.Key)
	if err != nil || len(wrapped) == 0 {
		return nil, nil, fmt.Errorf("%w: bad wrapped key", ErrCorrupt)
	}
	payload, err = openWithHeader(h, body, key)
	if err != nil {
		return nil, nil, err
	}
	return payload, wrapped, nil
}

// openWithHeader runs the GCM open under the header's parameters and the
// header-bound AAD; a failure is the corruption family (a working key with
// a broken tag — the §4.4 damage walk's trigger).
func openWithHeader(h *header, body, key []byte) ([]byte, error) {
	gcm, err := gcmForKey(key)
	if err != nil {
		return nil, fmt.Errorf("%w: %v", ErrKeyLost, err)
	}
	nonce, err := hex.DecodeString(h.Nonce)
	if err != nil || len(nonce) != gcm.NonceSize() {
		return nil, fmt.Errorf("%w: bad nonce", ErrCorrupt)
	}
	plaintext, err := gcm.Open(nil, nonce, body, aadOf(*h))
	if err != nil {
		return nil, fmt.Errorf("%w: integrity check failed", ErrCorrupt)
	}
	return plaintext, nil
}

// NewEnvelopeKey draws a fresh 32-byte envelope key (one per vault,
// generated at seal, never written unwrapped anywhere).
func NewEnvelopeKey() ([]byte, error) {
	key := make([]byte, EnvelopeKeyLen)
	if _, err := rand.Read(key); err != nil {
		return nil, fmt.Errorf("envelope key: %w", err)
	}
	return key, nil
}
