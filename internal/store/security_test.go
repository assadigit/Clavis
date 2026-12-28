/**
 * CLAVIS — the security protocol's store-side pins (docs/specs/
 * security-protocol.md, the spec's own call-out under
 * settings_redact_test.go): the additive settings fields round-trip
 * through the vault (the model.go:107-132 omitempty pattern — pre-lock
 * vaults stay byte-identical), the verifier derives/verifies with the
 * spec's parameters, and the enabled+hash pair stays consistent.
 */
package store

import (
	"strings"
	"testing"
)

func intPtrStore(v int) *int { return &v }

func TestSecuritySettingsRoundTrip(t *testing.T) {
	f := newFixture(t)
	// Default OFF: no keys in the vault, the envelope reads disabled.
	if f.s.State().Data.Settings.SecurityLockEnabled {
		t.Fatal("the default lock must be OFF")
	}
	if data := readDataFile(t, f.dir); strings.Contains(data, "security") {
		t.Fatalf("a pre-lock vault must stay byte-identical (no security keys):\n%s", data)
	}
	hash, err := NewSecurityPinHash("round-trip-pin")
	if err != nil {
		t.Fatal(err)
	}
	if err := f.s.UpdateSettings(SettingsPatch{
		SecurityLockEnabled: boolp(true),
		SecurityPinHash:     &hash,
		SecurityIdleMinutes: intPtrStore(15),
	}); err != nil {
		t.Fatal(err)
	}
	st := f.s.State().Data.Settings
	if !st.SecurityLockEnabled || st.SecurityIdleMinutes != 15 {
		t.Fatalf("round-trip = %v/%d", st.SecurityLockEnabled, st.SecurityIdleMinutes)
	}
	if !VerifySecurityPin("round-trip-pin", st.SecurityPinHash) {
		t.Fatal("the stored verifier must verify the PIN")
	}
	// The data file carries the keys (the vault IS the lock's
	// persistence — the next boot reads them back).
	data := readDataFile(t, f.dir)
	for _, key := range []string{`"securityLockEnabled": true`, `"securityIdleMinutes": 15`} {
		if !strings.Contains(data, key) {
			t.Fatalf("the vault must carry %s:\n%s", key, data)
		}
	}
	// Reload (the next boot): everything back, clamped. Close the first
	// store first — the folder's exclusive lock is the production
	// single-instance rule.
	f.s.Close()
	f2, err := New(f.dir, "1.0.0")
	if err != nil {
		t.Fatal(err)
	}
	st2 := f2.State().Data.Settings
	if !st2.SecurityLockEnabled || st2.SecurityIdleMinutes != 15 || !VerifySecurityPin("round-trip-pin", st2.SecurityPinHash) {
		t.Fatalf("the re-opened vault lost the lock state: %v/%d", st2.SecurityLockEnabled, st2.SecurityIdleMinutes)
	}
	// DISABLE clears the verifier and the idle window (the re-enable
	// derives fresh — an old verifier can never resurrect).
	if err := f2.UpdateSettings(SettingsPatch{SecurityLockEnabled: boolp(false)}); err != nil {
		t.Fatal(err)
	}
	st3 := f2.State().Data.Settings
	if st3.SecurityLockEnabled || st3.SecurityPinHash != "" || st3.SecurityIdleMinutes != 0 {
		t.Fatalf("disable must clear the whole block: %+v", st3)
	}
}

func TestPinHashDerivationParameters(t *testing.T) {
	// The spec's parameters, pinned on the envelope's shape: 32-byte
	// salt, 32-byte derived key, hex halves joined by one $.
	hash, err := NewSecurityPinHash("parameters-pin")
	if err != nil {
		t.Fatal(err)
	}
	if saltLen, err := SecurityPinSaltLen(hash); err != nil || saltLen != 32 {
		t.Fatalf("salt length = %d (%v), want 32", saltLen, err)
	}
	if keyLen, err := SecurityPinHashLen(hash); err != nil || keyLen != 32 {
		t.Fatalf("key length = %d (%v), want 32", keyLen, err)
	}
	if n := strings.Count(hash, "$"); n != 1 {
		t.Fatalf("the verifier must carry exactly one $, got %d", n)
	}
	// Fresh salt per derive: two identical PINs never share a verifier.
	second, _ := NewSecurityPinHash("parameters-pin")
	if hash == second {
		t.Fatal("two derivations of the same PIN must not share a verifier")
	}
	// The short-PIN refusal (the spec's min-4).
	if _, err := NewSecurityPinHash("abc"); err != ErrPinTooShort {
		t.Fatalf("a short PIN must refuse with ErrPinTooShort, got %v", err)
	}
	// VerifySecurityPin's malformed-verifier discipline: never true, no
	// panic, no distinguishing error.
	for _, bad := range []string{"", "no-dollar", "$", "zz$", "$zz", "deadbeef$not-hex"} {
		if VerifySecurityPin("parameters-pin", bad) {
			t.Fatalf("malformed verifier %q must not verify", bad)
		}
	}
}

func TestSettingsWithoutPinHashStripsOnlyTheVerifier(t *testing.T) {
	f := newFixture(t)
	hash, _ := NewSecurityPinHash("strip-pin")
	if err := f.s.UpdateSettings(SettingsPatch{
		SecurityLockEnabled: boolp(true),
		SecurityPinHash:     &hash,
		SecurityIdleMinutes: intPtrStore(20),
	}); err != nil {
		t.Fatal(err)
	}
	orig := f.s.State().Data.Settings
	stripped := SettingsWithoutPinHash(orig)
	if stripped.SecurityPinHash != "" {
		t.Fatal("the stripper must empty the verifier")
	}
	// Everything else intact — the flag, the idle window, and a sample
	// of the pre-existing settings family.
	if !stripped.SecurityLockEnabled || stripped.SecurityIdleMinutes != 20 {
		t.Fatalf("the stripper must keep the lock's metadata: %+v", stripped)
	}
	if stripped.Shortcut != orig.Shortcut || stripped.ShowLast4 != orig.ShowLast4 || stripped.SolidMode != orig.SolidMode {
		t.Fatal("the stripper must not touch the pre-existing settings")
	}
	// The original is untouched (a copy, not a mutation).
	if orig.SecurityPinHash == "" {
		t.Fatal("the stripper must copy, not mutate the source")
	}
}
