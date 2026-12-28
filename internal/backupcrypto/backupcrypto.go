/**
 * CLAVIS — the encrypted-backup envelope (docs/specs/security-protocol.md,
 * scope item 4): CLAVIS-ENC1, the password-protected backup file format.
 *
 * THE FORMAT (one deliberate, self-describing shape):
 *
 *	CLAVIS-ENC1\n
 *	{"kdf":"pbkdf2-sha256","iter":600000,"salt":"<hex>","nonce":"<hex>"}\n
 *	<AES-256-GCM ciphertext, raw bytes>
 *
 *   - Line 1 is the magic header a sniffer matches BEFORE any parsing
 *     (the import side branches on it; an old plaintext .json backup
 *     never matches, so both formats keep working side by side).
 *   - Line 2 is ONE JSON object: the KDF the key was derived with and
 *     the per-file salt + nonce. The salt and nonce are NOT secret —
 *     they only guarantee freshness (every file derives its own key
 *     from its own salt; the nonce is unique per encryption).
 *   - The rest of the file is AES-256-GCM's sealed bytes: the AAD is
 *     the header line + the KDF line, so a file that swaps its KDF
 *     parameters (a downgrade attack lowering `iter`) fails the GCM
 *     tag check — the envelope authenticates its own parameters.
 *
 * THE KEY: PBKDF2-HMAC-SHA256(password, salt, 600k iterations, 32
 * bytes) — the OWASP-recommended work factor for file encryption
 * (deliberately HEAVIER than the 210k of the interactive app-lock
 * verifier: a backup file is the thing that leaves the machine, so its
 * offline-guessing cost must be the higher one; DECISIONS's entry
 * records the pair and the reason).
 *
 * A stolen .cvx without the password is unusable in another instance —
 * the owner's ask, verbatim.
 */
package backupcrypto

import (
	"crypto/aes"
	"crypto/cipher"
	"crypto/pbkdf2"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"strings"
)

// Magic is the header line every CLAVIS-ENC1 file starts with.
const Magic = "CLAVIS-ENC1"

// BackupKDFIterations is the backup key's PBKDF2 work factor.
const BackupKDFIterations = 600_000

// ErrNotEncrypted names a payload without the magic header (the import
// side's branch signal — the caller falls back to the plaintext path).
var ErrNotEncrypted = errors.New("not a CLAVIS-ENC1 file")

// header is the KDF line's shape.
type header struct {
	KDF   string `json:"kdf"`
	Iter  int    `json:"iter"`
	Salt  string `json:"salt"`
	Nonce string `json:"nonce"`
}

// decryptBytes opens a GCM ciphertext with the key derived from
// (password, saltHex, iter); the AAD must reconstruct byte-for-byte —
// the parameters are authenticated, not just carried.
func decryptBytes(password string, h header, ciphertext []byte) ([]byte, error) {
	salt, err := hex.DecodeString(h.Salt)
	if err != nil {
		return nil, fmt.Errorf("bad salt: %w", err)
	}
	nonce, err := hex.DecodeString(h.Nonce)
	if err != nil {
		return nil, fmt.Errorf("bad nonce: %w", err)
	}
	key, err := pbkdf2.Key(sha256.New, password, salt, h.Iter, 32)
	if err != nil {
		return nil, fmt.Errorf("kdf: %w", err)
	}
	block, err := aes.NewCipher(key)
	if err != nil {
		return nil, err
	}
	gcm, err := cipher.NewGCM(block)
	if err != nil {
		return nil, err
	}
	if len(nonce) != gcm.NonceSize() {
		return nil, errors.New("bad nonce length")
	}
	aad := []byte(Magic + "\n" + kdfLine(h))
	return gcm.Open(nil, nonce, ciphertext, aad)
}

// kdfLine renders the header's canonical wire form (the AAD and the
// parser must agree byte-for-byte).
func kdfLine(h header) string {
	return fmt.Sprintf(`{"kdf":%q,"iter":%d,"salt":%q,"nonce":%q}`, h.KDF, h.Iter, h.Salt, h.Nonce)
}

// Encrypt seals today's backup JSON under the given password: a fresh
// 32-byte salt, a fresh GCM nonce, PBKDF2 at BackupKDFIterations.
func Encrypt(plaintext []byte, password string) ([]byte, error) {
	if password == "" {
		return nil, errors.New("an encrypted backup needs a password")
	}
	salt := make([]byte, 32)
	if _, err := rand.Read(salt); err != nil {
		return nil, fmt.Errorf("salt: %w", err)
	}
	nonce := make([]byte, 12)
	h := header{KDF: "pbkdf2-sha256", Iter: BackupKDFIterations, Salt: hex.EncodeToString(salt)}
	if _, err := rand.Read(nonce); err != nil {
		return nil, fmt.Errorf("nonce: %w", err)
	}
	h.Nonce = hex.EncodeToString(nonce)
	ciphertext, err := encryptBytes(password, h, plaintext)
	if err != nil {
		return nil, err
	}
	out := make([]byte, 0, len(Magic)+1+len(kdfLine(h))+1+len(ciphertext))
	out = append(out, Magic...)
	out = append(out, '\n')
	out = append(out, kdfLine(h)...)
	out = append(out, '\n')
	out = append(out, ciphertext...)
	return out, nil
}

// encryptBytes seals the plaintext with the key derived from
// (password, saltHex, iter); the AAD binds the whole header so the
// parameters are authenticated, not just carried.
func encryptBytes(password string, h header, plaintext []byte) ([]byte, error) {
	salt, err := hex.DecodeString(h.Salt)
	if err != nil {
		return nil, fmt.Errorf("bad salt: %w", err)
	}
	nonce, err := hex.DecodeString(h.Nonce)
	if err != nil {
		return nil, fmt.Errorf("bad nonce: %w", err)
	}
	key, err := pbkdf2.Key(sha256.New, password, salt, h.Iter, 32)
	if err != nil {
		return nil, fmt.Errorf("kdf: %w", err)
	}
	block, err := aes.NewCipher(key)
	if err != nil {
		return nil, err
	}
	gcm, err := cipher.NewGCM(block)
	if err != nil {
		return nil, err
	}
	if len(nonce) != gcm.NonceSize() {
		return nil, errors.New("bad nonce length")
	}
	aad := []byte(Magic + "\n" + kdfLine(h))
	return gcm.Seal(nil, nonce, plaintext, aad), nil
}

// parseHeader splits the magic + KDF line from the ciphertext bytes.
func parseHeader(file []byte) (*header, []byte, error) {
	s := string(file)
	if !strings.HasPrefix(s, Magic+"\n") {
		return nil, nil, ErrNotEncrypted
	}
	rest := s[len(Magic)+1:]
	line, body, ok := strings.Cut(rest, "\n")
	if !ok {
		return nil, nil, errors.New("truncated CLAVIS-ENC1 header")
	}
	var h header
	if err := json.Unmarshal([]byte(line), &h); err != nil {
		return nil, nil, fmt.Errorf("bad CLAVIS-ENC1 header: %w", err)
	}
	if h.KDF != "pbkdf2-sha256" || h.Iter <= 0 || h.Salt == "" || h.Nonce == "" {
		return nil, nil, errors.New("unsupported CLAVIS-ENC1 parameters")
	}
	return &h, []byte(body), nil
}

// Decrypt opens a CLAVIS-ENC1 file with the password. A wrong password,
// a tampered ciphertext, or a header whose parameters were edited after
// the seal (a downgrade) all fail the GCM tag — one error, no detail an
// attacker could mine.
func Decrypt(file []byte, password string) ([]byte, error) {
	h, rest, err := parseHeader(file)
	if err != nil {
		return nil, err
	}
	return decryptBytes(password, *h, rest)
}

// IsEncrypted sniffs the magic — the import side's branch (an old
// plaintext backup answers false and keeps its untouched path).
func IsEncrypted(file []byte) bool {
	return strings.HasPrefix(string(file), Magic+"\n")
}

/* GeneratePassword draws a 20-character password over the spec's safe
 * alphabet: unambiguous letters and digits (no 0/O/1/l/I) plus a little
 * punctuation a written-on-paper copy survives. crypto/rand, shown ONCE
 * by the UI with a copy button and the "store it now" warning — Clavis
 * itself never persists it (the file is sealed under it; there is
 * nothing to store).
 */
func GeneratePassword() (string, error) {
	const alphabet = "23456789abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ-_.!@"
	out := make([]byte, 20)
	buf := make([]byte, 20)
	if _, err := rand.Read(buf); err != nil {
		return "", fmt.Errorf("password: %w", err)
	}
	for i := range out {
		out[i] = alphabet[int(buf[i])%len(alphabet)]
	}
	return string(out), nil
}
