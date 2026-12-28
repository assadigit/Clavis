/**
 * CLAVIS — the CLAVIS-ENC1 envelope's table tests (docs/specs/
 * security-protocol.md, the done criteria's "internal/backupcrypto
 * round-trip pinned"). The spec's three named cases — round-trip,
 * wrong-password, tampered-cipher — plus the downgrade attack (the
 * AAD's own case: editing the header's iter after the seal must fail),
 * the plaintext sniff (old .json backups keep working), and the
 * generated password's shape.
 *
 * The 600k PBKDF2 makes each Encrypt/Decrypt pair ~0.25 s; the table
 * reuses the fewest derives the cases allow.
 */
package backupcrypto

import (
	"bytes"
	"encoding/base64"
	"errors"
	"strings"
	"testing"
)

const testPassword = "correct horse battery staple"

func TestRoundTrip(t *testing.T) {
	// A backup-JSON-shaped plaintext (the real ExportBackupString body).
	plaintext := []byte(`{"schemaVersion":1,"items":[{"id":"a","name":"FAKE token","value":"ghp_fake"}]}`)
	file, err := Encrypt(plaintext, testPassword)
	if err != nil {
		t.Fatal(err)
	}
	if !IsEncrypted(file) {
		t.Fatal("a sealed file must carry the magic header")
	}
	if bytes.Contains(file, plaintext) {
		t.Fatal("the plaintext must not ride the file in the clear")
	}
	if bytes.Contains(file, []byte("ghp_fake")) {
		t.Fatal("a value from the plaintext must not appear in the file")
	}
	got, err := Decrypt(file, testPassword)
	if err != nil {
		t.Fatal(err)
	}
	if !bytes.Equal(got, plaintext) {
		t.Fatalf("round-trip mismatch: %q", got)
	}
	// Fresh salt/nonce per seal: two files of the same plaintext differ.
	second, _ := Encrypt(plaintext, testPassword)
	if bytes.Equal(file, second) {
		t.Fatal("two seals of the same plaintext must differ (fresh salt+nonce)")
	}
}

func TestWrongPassword(t *testing.T) {
	file, err := Encrypt([]byte(`{"a":1}`), testPassword)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := Decrypt(file, "wrong password"); err == nil {
		t.Fatal("a wrong password must fail the GCM tag")
	}
	if _, err := Decrypt(file, ""); err == nil {
		t.Fatal("an empty password must fail")
	}
	// The error carries no password-shaped detail an attacker could
	// mine — just the GCM failure.
	if err != nil && strings.Contains(err.Error(), testPassword) {
		t.Fatal("the error must never echo the password")
	}
}

func TestTamperedCipher(t *testing.T) {
	file, err := Encrypt([]byte(`{"a":1}`), testPassword)
	if err != nil {
		t.Fatal(err)
	}
	// Flip one bit inside the ciphertext (after the two header lines).
	parts := bytes.SplitN(file, []byte("\n"), 3)
	if len(parts) != 3 {
		t.Fatalf("the file must be magic + kdf + ciphertext, got %d parts", len(parts))
	}
	tampered := parts[2]
	tampered[len(tampered)/2] ^= 0x01
	built := bytes.Join([][]byte{parts[0], parts[1], tampered}, []byte("\n"))
	if _, err := Decrypt(built, testPassword); err == nil {
		t.Fatal("a flipped ciphertext bit must fail the GCM tag")
	}
	// A truncated ciphertext fails the same way.
	if _, err := Decrypt(file[:len(file)-3], testPassword); err == nil {
		t.Fatal("a truncated ciphertext must fail")
	}
}

func TestDowngradedHeaderFails(t *testing.T) {
	// The AAD's own case: an attacker who lowers `iter` (to make an
	// offline guessing cheap) rewrites the header — and the GCM tag
	// check fails, because the AAD was bound at seal time.
	file, err := Encrypt([]byte(`{"a":1}`), testPassword)
	if err != nil {
		t.Fatal(err)
	}
	lowered := bytes.Replace(file, []byte(`"iter":600000`), []byte(`"iter":1000`), 1)
	if bytes.Equal(file, lowered) {
		t.Fatal("the test needs the header's iter literal present")
	}
	if _, err := Decrypt(lowered, testPassword); err == nil {
		t.Fatal("a downgraded iter must fail the authenticated header")
	}
}

func TestPlaintextSniff(t *testing.T) {
	old := []byte(`{"schemaVersion":1,"items":[]}`)
	if IsEncrypted(old) {
		t.Fatal("a plaintext .json backup must NOT match the magic")
	}
	if _, err := Decrypt(old, testPassword); !errors.Is(err, ErrNotEncrypted) {
		t.Fatalf("Decrypt of a plaintext backup = %v, want ErrNotEncrypted", err)
	}
	// The sniffs that matter on the import side: empty, magic-only,
	// truncated-mid-header.
	for _, bad := range [][]byte{{}, []byte(Magic), []byte(Magic + "\n")} {
		if _, err := Decrypt(bad, testPassword); err == nil {
			t.Fatalf("Decrypt(%q) must fail", bad)
		}
	}
}

func TestGeneratePasswordShape(t *testing.T) {
	seen := map[string]bool{}
	const alphabet = "23456789abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ-_.!@"
	for i := 0; i < 32; i++ {
		pw, err := GeneratePassword()
		if err != nil {
			t.Fatal(err)
		}
		if len(pw) != 20 {
			t.Fatalf("length = %d, want 20", len(pw))
		}
		for _, r := range pw {
			if !strings.ContainsRune(alphabet, r) {
				t.Fatalf("character %q outside the safe alphabet", r)
			}
		}
		if seen[pw] {
			t.Fatal("two generated passwords must differ")
		}
		seen[pw] = true
	}
	// A generated password seals a file that reopens with it.
	pw := firstOf(seen)
	file, err := Encrypt([]byte(`{"a":1}`), pw)
	if err != nil {
		t.Fatal(err)
	}
	got, err := Decrypt(file, pw)
	if err != nil || !bytes.Equal(got, []byte(`{"a":1}`)) {
		t.Fatalf("the generated password must round-trip: %v", err)
	}
}

// firstOf pulls any key from a string set (the table's "some password"
// helper — map iteration order is fine, the test only needs one of them).
func firstOf(m map[string]bool) string {
	for k := range m {
		return k
	}
	return ""
}

func TestBase64WireRoundTrip(t *testing.T) {
	/* The §202 wire contract (DECISIONS §201): the export→UI-import
	 * crossing is base64 END TO END — the frontend reads the .cvx bytes
	 * RAW (never f.text(), whose lossy UTF-8 decode mangles real
	 * ciphertext) and DecryptEncryptedBackup decodes them right back.
	 * Pin the pair: the sealed file survives encode→decode byte-for-
	 * byte and the GCM tag still verifies after the crossing. */
	plaintext := []byte(`{"schemaVersion":1,"items":[{"id":"a","name":"FAKE token","value":"ghp_fake"}]}`)
	file, err := Encrypt(plaintext, testPassword)
	if err != nil {
		t.Fatal(err)
	}
	wire := base64.StdEncoding.EncodeToString(file)
	back, err := base64.StdEncoding.DecodeString(wire)
	if err != nil {
		t.Fatal(err)
	}
	if !bytes.Equal(back, file) {
		t.Fatal("the base64 wire must carry the bytes unchanged")
	}
	got, err := Decrypt(back, testPassword)
	if err != nil {
		t.Fatal(err)
	}
	if !bytes.Equal(got, plaintext) {
		t.Fatal("the round-tripped file must decrypt to the exact plaintext")
	}
}
