/**
 * CLAVIS — the app-lock's PIN/password verifier (the security protocol,
 * docs/specs/security-protocol.md). Pure store-side helpers: derive the
 * PBKDF2-HMAC-SHA256 verifier, verify a candidate in constant time, and
 * strip the verifier from anything that must never carry it.
 *
 * The verifier's shape (the spec's numbers, one place):
 *   PBKDF2-HMAC-SHA256 · 32-byte crypto/rand salt · 210,000 iterations ·
 *   32-byte key, hex-encoded as "salt$hash" (both halves hex — the salt
 *   is not secret, but hex keeps the envelope unambiguous to parse).
 * A new salt is drawn per SET, so two identical PINs never share a
 * verifier, and a stolen vault cannot be pre-computed against.
 *
 * SECURITY: the verifier never crosses to the webview (service.redactState
 * drops it), never enters a log, and never rides a backup EXPORT's
 * settings block change (the export copies the vault verbatim — the
 * lock's own verifier travels with it, which is the intended behavior:
 * an imported backup of a locked vault asks for that vault's PIN).
 */
package store

import (
	"crypto/pbkdf2"
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/hex"
	"errors"
	"fmt"
	"strings"
)

// The verifier's KDF parameters (the spec's choices, DECISIONS's ledger).
const (
	// SecurityPinMinLen is the spec's floor: a PIN or password is at
	// least 4 characters.
	SecurityPinMinLen = 4
	// SecurityKdfIterations is PBKDF2's work factor (~0.1 s derive).
	SecurityKdfIterations = 210_000
	// SecurityKdfKeyLen is the derived verifier's byte length (SHA-256).
	SecurityKdfKeyLen = 32
	// SecurityIdleMaxMinutes is the idle re-lock ceiling (a sane UI
	// range: 0 = never, up to a workday).
	SecurityIdleMaxMinutes = 480
)

// ErrPinTooShort is the SET-side validation refusal (the VERIFY side
// never distinguishes — a short candidate is just wrong).
var ErrPinTooShort = fmt.Errorf("the PIN or password must be at least %d characters", SecurityPinMinLen)

// NewSecurityPinHash derives a fresh verifier for pin: a new 32-byte
// salt, PBKDF2-HMAC-SHA256 over SecurityKdfIterations, hex-encoded as
// "salt$hash". The pin itself is never stored, never logged, and never
// leaves this call.
func NewSecurityPinHash(pin string) (string, error) {
	if len([]rune(pin)) < SecurityPinMinLen {
		return "", ErrPinTooShort
	}
	salt := make([]byte, 32)
	if _, err := rand.Read(salt); err != nil {
		return "", fmt.Errorf("could not draw the salt: %w", err)
	}
	key, err := pbkdf2.Key(sha256.New, pin, salt, SecurityKdfIterations, SecurityKdfKeyLen)
	if err != nil {
		return "", fmt.Errorf("could not derive the verifier: %w", err)
	}
	return hex.EncodeToString(salt) + "$" + hex.EncodeToString(key), nil
}

// VerifySecurityPin checks a candidate against a stored verifier in
// CONSTANT TIME (crypto/subtle). The answer never distinguishes a wrong
// PIN from a malformed verifier — one boolean, no error detail an
// attacker could mine. An empty verifier (the lock never set) verifies
// nothing.
func VerifySecurityPin(pin, verifier string) bool {
	saltHex, hashHex, ok := strings.Cut(verifier, "$")
	if !ok || saltHex == "" || hashHex == "" {
		return false
	}
	salt, err := hex.DecodeString(saltHex)
	if err != nil {
		return false
	}
	want, err := hex.DecodeString(hashHex)
	if err != nil {
		return false
	}
	key, err := pbkdf2.Key(sha256.New, pin, salt, SecurityKdfIterations, len(want))
	if err != nil {
		return false
	}
	return subtle.ConstantTimeCompare(key, want) == 1
}

// ClampSecurityIdleMinutes bounds the idle re-lock window: < 0 → 0
// (never), above the ceiling → the ceiling (normalize-on-load and
// clamp-on-write, the column-widths' own pattern).
func ClampSecurityIdleMinutes(v int) int {
	if v < 0 {
		return 0
	}
	if v > SecurityIdleMaxMinutes {
		return SecurityIdleMaxMinutes
	}
	return v
}

// SettingsWithoutPinHash copies settings with the PIN verifier stripped —
// the redaction boundary's store-side half. Everything else passes
// through untouched (the lock's own enabled flag and idle window are
// metadata: the UI needs them to render the Security tab; the VERIFIER
// is the secret-class piece).
func SettingsWithoutPinHash(s Settings) Settings {
	s.SecurityPinHash = ""
	return s
}

// SecurityPinHashLen is a test-only seam: parse a verifier's hash half
// length without exposing the bytes (the pins use it to assert the
// envelope's shape, never its content).
func SecurityPinHashLen(verifier string) (int, error) {
	_, hashHex, ok := strings.Cut(verifier, "$")
	if !ok {
		return 0, errors.New("no hash half")
	}
	raw, err := hex.DecodeString(hashHex)
	if err != nil {
		return 0, err
	}
	return len(raw), nil
}

// SecurityPinSaltLen is SecurityPinHashLen's salt twin.
func SecurityPinSaltLen(verifier string) (int, error) {
	saltHex, _, ok := strings.Cut(verifier, "$")
	if !ok {
		return 0, errors.New("no salt half")
	}
	raw, err := hex.DecodeString(saltHex)
	if err != nil {
		return 0, err
	}
	return len(raw), nil
}
