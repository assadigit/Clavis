/**
 * CLAVIS — the at-rest seal's service choreography pins (docs/specs/
 * at-rest-vault-encryption.md §4, S1): the vaultSeal/vaultSealCommit/
 * vaultSealCancel walk with the fake wrapper (host-side — the §191
 * discipline), the abort/cancel/crash cases, the recovery round-trip with
 * its refusals, and the unseal + recovery-key export verbs. The
 * once-shown generated password, the recovery-file round-trip proof at
 * commit, and the byte-exact payload are pinned on the way.
 */
package service

import (
	"bytes"
	"encoding/base64"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"clavis/internal/store"
	"clavis/internal/vaultcrypto"
)

func boolp(b bool) *bool { return &b }

// newSealService builds a service over a store with the fake wrapper.
func newSealService(t *testing.T) (*Service, *vaultcrypto.FakeWrap, string) {
	t.Helper()
	dir := t.TempDir()
	w, err := vaultcrypto.NewFakeWrap()
	if err != nil {
		t.Fatalf("NewFakeWrap: %v", err)
	}
	st, err := store.NewWithWrapper(dir, "test", w, func() time.Time {
		return time.Date(2026, 12, 28, 12, 0, 0, 0, time.UTC)
	})
	if err != nil {
		t.Fatalf("NewWithWrapper: %v", err)
	}
	st.SetVaultMeta(store.VaultMeta{ID: "v-svc-1", Name: "Main"}, nil)
	return &Service{Store: st}, w, dir
}

func sealServiceItem(t *testing.T, s *Service, name, value string) {
	t.Helper()
	if _, err := s.Store.CreateItem(store.NewItem{Name: name, Value: value, IsSecret: boolp(true)}); err != nil {
		t.Fatalf("CreateItem %q: %v", name, err)
	}
}

func dataFileOf(t *testing.T, dir string) []byte {
	t.Helper()
	raw, err := os.ReadFile(filepath.Join(dir, "clavis-data.json"))
	if err != nil {
		t.Fatalf("read the data file: %v", err)
	}
	return raw
}

// TestVaultSealChoreography — the full walk, including the crash pin: the
// vaultSeal step touches NOTHING on disk (a crash between the password
// screen and the commit leaves the plaintext intact), and the commit only
// opens the one-way door after the recovery file round-trips.
func TestVaultSealChoreography(t *testing.T) {
	s, w, dir := newSealService(t)
	sealServiceItem(t, s, "GitHub token", "ghp_choreo")
	twin, err := s.Store.ReadVaultBytes()
	if err != nil {
		t.Fatalf("ReadVaultBytes: %v", err)
	}
	plaintextBefore := dataFileOf(t, dir)

	res := dispatchJSON(t, s, "vaultSeal", `{"generate":true}`)
	if res["ok"] != true {
		t.Fatalf("vaultSeal failed: %v", res["error"])
	}
	password, _ := res["password"].(string)
	if len(password) != 20 {
		t.Fatalf("the generated password must be the 20-char shape, got %q", password)
	}
	if res["generated"] != true {
		t.Fatal("the generated case must flag itself")
	}
	recoveryFile, _ := res["recoveryFile"].(string)
	if recoveryFile == "" {
		t.Fatal("the recovery file content must ride the response (for the save dialog)")
	}
	// THE CRASH PIN: nothing touched the disk — the vault is still the
	// byte-identical plaintext it was before vaultSeal.
	if !bytes.Equal(plaintextBefore, dataFileOf(t, dir)) {
		t.Fatal("vaultSeal must not write anything — a crash here leaves the plaintext intact")
	}
	if vaultcrypto.IsSealed(dataFileOf(t, dir)) {
		t.Fatal("the vault must still be plaintext before the commit")
	}

	commit := dispatchJSON(t, s, "vaultSealCommit", `{"recoveryFile":"`+recoveryFile+`"}`)
	if commit["ok"] != true {
		t.Fatalf("vaultSealCommit failed: %v", commit["error"])
	}
	if commit["sealed"] != true {
		t.Fatal("the commit must answer sealed=true")
	}
	raw := dataFileOf(t, dir)
	if !vaultcrypto.IsSealed(raw) {
		t.Fatal("the committed vault's file must be the envelope")
	}
	if payload, _, _, err := vaultcrypto.Open(w, raw); err != nil || !bytes.Equal(payload, twin) {
		t.Fatalf("the sealed payload must be the plaintext twin: %v", err)
	}
	env := s.GetState()
	if !env.VaultSealed || env.VaultKeyLost {
		t.Fatalf("the state must carry vaultSealed=true, got %+v", env)
	}
	// The recovery file handed out at vaultSeal is real: it round-trips.
	fileBytes, err := base64.StdEncoding.DecodeString(recoveryFile)
	if err != nil {
		t.Fatalf("the recovery file field must be base64: %v", err)
	}
	if _, err := vaultcrypto.ReadRecoveryFile(fileBytes, password); err != nil {
		t.Fatalf("the choreography's recovery file must open with its password: %v", err)
	}
}

// TestVaultSealCommitAbortDiscards — a recovery file that does not
// round-trip ABORTS the seal and DISCARDS the pending state (a later
// commit finds nothing pending); the vault never left plaintext.
func TestVaultSealCommitAbortDiscards(t *testing.T) {
	s, _, dir := newSealService(t)
	sealServiceItem(t, s, "Item", "v")
	plaintextBefore := dataFileOf(t, dir)

	res := dispatchJSON(t, s, "vaultSeal", `{"password":"paper-pw"}`)
	if res["ok"] != true {
		t.Fatalf("vaultSeal failed: %v", res["error"])
	}
	if _, hasPW := res["password"]; hasPW {
		t.Fatal("the custom password must never be echoed back")
	}
	recoveryFile, _ := res["recoveryFile"].(string)

	// A tampered recovery file cannot round-trip: the commit aborts.
	tampered, err := base64.StdEncoding.DecodeString(recoveryFile)
	if err != nil {
		t.Fatalf("the recovery file field must be base64: %v", err)
	}
	tampered[len(tampered)-1] ^= 0xFF
	abort := dispatchJSON(t, s, "vaultSealCommit", `{"recoveryFile":"`+base64.StdEncoding.EncodeToString(tampered)+`"}`)
	if abort["ok"] != false || !strings.Contains(str(abort["error"]), "aborted") {
		t.Fatalf("a tampered recovery file must abort the seal: %v", abort["error"])
	}
	if !bytes.Equal(plaintextBefore, dataFileOf(t, dir)) {
		t.Fatal("the aborted seal must leave the vault untouched")
	}
	// The pending state is DISCARDED — a second commit finds nothing.
	again := dispatchJSON(t, s, "vaultSealCommit", `{"recoveryFile":"`+recoveryFile+`"}`)
	if again["ok"] != false || !strings.Contains(str(again["error"]), "No seal is pending") {
		t.Fatalf("a discarded pending must refuse a later commit: %v", again["error"])
	}
	if s.Store.Sealed() {
		t.Fatal("the aborted seal must leave the vault unsealed")
	}
}

// TestVaultSealCancelDiscards — the cancel verb drops the pending state
// (the vault stays plaintext and the seal is retryable).
func TestVaultSealCancelDiscards(t *testing.T) {
	s, _, dir := newSealService(t)
	sealServiceItem(t, s, "Item", "v")
	if res := dispatchJSON(t, s, "vaultSeal", `{"generate":true}`); res["ok"] != true {
		t.Fatalf("vaultSeal: %v", res["error"])
	}
	cancel := dispatchJSON(t, s, "vaultSealCancel", `{}`)
	if cancel["ok"] != true {
		t.Fatalf("vaultSealCancel failed: %v", cancel["error"])
	}
	if vaultcrypto.IsSealed(dataFileOf(t, dir)) {
		t.Fatal("a cancelled seal leaves the vault plaintext")
	}
	commit := dispatchJSON(t, s, "vaultSealCommit", `{"recoveryFile":"whatever"}`)
	if commit["ok"] != false || !strings.Contains(str(commit["error"]), "No seal is pending") {
		t.Fatalf("a cancelled seal must refuse the commit: %v", commit["error"])
	}
	// Retryable: a fresh vaultSeal walks again cleanly.
	if res := dispatchJSON(t, s, "vaultSeal", `{"generate":true}`); res["ok"] != true {
		t.Fatalf("the seal must be retryable after a cancel: %v", res["error"])
	}
}

// TestVaultSealRefusals — the verb's guard rails.
func TestVaultSealRefusals(t *testing.T) {
	s, _, _ := newSealService(t)
	if res := dispatchJSON(t, s, "vaultSeal", `{}`); res["ok"] != false {
		t.Fatal("a seal without a password must refuse")
	}
	if res := dispatchJSON(t, s, "vaultSealCommit", `{}`); res["ok"] != false {
		t.Fatal("a commit without a pending seal must refuse")
	}
	if res := dispatchJSON(t, s, "vaultUnseal", `{}`); res["ok"] != false {
		t.Fatal("unsealing a plaintext vault must refuse")
	}
	if res := dispatchJSON(t, s, "vaultRecoveryKeyExport", `{"password":"pw"}`); res["ok"] != false {
		t.Fatal("exporting a recovery key from a plaintext vault must refuse")
	}
	if res := dispatchJSON(t, s, "vaultRecover", `{"recoveryFile":"x","password":"pw"}`); res["ok"] != false {
		t.Fatal("recovering a plaintext vault must refuse")
	}
	if res := dispatchJSON(t, s, "vaultRecover", `{"recoveryFile":"x"}`); res["ok"] != false {
		t.Fatal("recovering without a password must refuse")
	}
}

// TestVaultUnsealAndRecoveryExportVerbs — the deliberate downgrade and the
// spare-key export.
func TestVaultUnsealAndRecoveryExportVerbs(t *testing.T) {
	s, _, dir := newSealService(t)
	sealServiceItem(t, s, "Item", "v")
	twin, _ := s.Store.ReadVaultBytes()

	res := dispatchJSON(t, s, "vaultSeal", `{"password":"first-pw"}`)
	recoveryFile, _ := res["recoveryFile"].(string)
	if commit := dispatchJSON(t, s, "vaultSealCommit", `{"recoveryFile":"`+recoveryFile+`"}`); commit["ok"] != true {
		t.Fatalf("commit: %v", commit["error"])
	}

	// Re-export with a NEW password (rotate / print a spare).
	export := dispatchJSON(t, s, "vaultRecoveryKeyExport", `{"password":"spare-pw"}`)
	if export["ok"] != true {
		t.Fatalf("vaultRecoveryKeyExport failed: %v", export["error"])
	}
	spare, _ := export["recoveryFile"].(string)
	spareBytes, err := base64.StdEncoding.DecodeString(spare)
	if err != nil {
		t.Fatalf("the exported spare must be base64: %v", err)
	}
	rp, err := vaultcrypto.ReadRecoveryFile(spareBytes, "spare-pw")
	if err != nil {
		t.Fatalf("the exported spare must round-trip: %v", err)
	}
	if rp.VaultID != "v-svc-1" {
		t.Fatalf("the spare must carry the vault's id: %q", rp.VaultID)
	}
	// And the spare's key opens the live envelope (OpenWithKey proves it).
	if _, _, err := vaultcrypto.OpenWithKey(dataFileOf(t, dir), mustKey(t, rp)); err != nil {
		t.Fatalf("the exported spare's key must open the live envelope: %v", err)
	}

	// The deliberate downgrade: plaintext, byte-exact.
	if res := dispatchJSON(t, s, "vaultUnseal", `{}`); res["ok"] != true {
		t.Fatalf("vaultUnseal failed: %v", res["error"])
	}
	if vaultcrypto.IsSealed(dataFileOf(t, dir)) {
		t.Fatal("the unsealed vault's file must be plaintext")
	}
	if !bytes.Equal(dataFileOf(t, dir), twin) {
		t.Fatal("the unsealed file must be the plaintext twin's bytes")
	}
	if s.GetState().VaultSealed {
		t.Fatal("the state must drop vaultSealed on unseal")
	}
}

func mustKey(t *testing.T, rp vaultcrypto.RecoveryPayload) []byte {
	t.Helper()
	key, err := rp.KeyBytes()
	if err != nil {
		t.Fatalf("KeyBytes: %v", err)
	}
	return key
}

// TestVaultRecoverVerb — the key-loss escape at the service seam: the
// vault sealed on machine A, reopened on machine B (the key-loss state),
// then recovered through the recovery file; the foreign vaultID and the
// wrong password refuse on the way.
func TestVaultRecoverVerb(t *testing.T) {
	s, _, dir := newSealService(t)
	sealServiceItem(t, s, "GitHub token", "ghp_recover")
	twin, _ := s.Store.ReadVaultBytes()

	res := dispatchJSON(t, s, "vaultSeal", `{"password":"paper-pw"}`)
	recoveryFile, _ := res["recoveryFile"].(string)
	if commit := dispatchJSON(t, s, "vaultSealCommit", `{"recoveryFile":"`+recoveryFile+`"}`); commit["ok"] != true {
		t.Fatalf("commit: %v", commit["error"])
	}

	// The wrong password fails safe.
	wrong := dispatchJSON(t, s, "vaultRecover", `{"recoveryFile":"`+recoveryFile+`","password":"nope"}`)
	if wrong["ok"] != false {
		t.Fatal("a wrong recovery password must fail safe")
	}
	// A recovery key minted for ANOTHER vault refuses by name.
	foreign, err := vaultcrypto.BuildRecoveryFile("another-vault", mustKey(t, mustRead(t, recoveryFile, "paper-pw")), "pw")
	if err != nil {
		t.Fatalf("BuildRecoveryFile: %v", err)
	}
	f := dispatchJSON(t, s, "vaultRecover", `{"recoveryFile":"`+base64.StdEncoding.EncodeToString(foreign)+`","password":"pw"}`)
	if f["ok"] != false || !strings.Contains(str(f["error"]), "another vault") {
		t.Fatalf("a foreign recovery key must refuse by name: %v", f["error"])
	}

	// Machine B: a fresh fake cannot unwrap machine A's blob.
	s.Store.Close()
	wB, err := vaultcrypto.NewFakeWrap()
	if err != nil {
		t.Fatalf("NewFakeWrap: %v", err)
	}
	st2, err := store.NewWithWrapper(dir, "test", wB, func() time.Time {
		return time.Date(2026, 12, 28, 12, 0, 0, 0, time.UTC)
	})
	if err != nil {
		t.Fatalf("reopen on machine B: %v", err)
	}
	st2.SetVaultMeta(store.VaultMeta{ID: "v-svc-1", Name: "Main"}, nil)
	s2 := &Service{Store: st2}
	if !s2.GetState().VaultKeyLost {
		t.Fatal("machine B must see the key-loss state")
	}

	// The recovery round-trip: the vault opens sealed on machine B.
	rec := dispatchJSON(t, s2, "vaultRecover", `{"recoveryFile":"`+recoveryFile+`","password":"paper-pw"}`)
	if rec["ok"] != true {
		t.Fatalf("vaultRecover failed: %v", rec["error"])
	}
	if !s2.GetState().VaultSealed || s2.GetState().VaultKeyLost {
		t.Fatal("after recovery the state must be sealed-open")
	}
	// The re-wrapped envelope opens under machine B's wrapper, and the
	// payload is still the byte-exact twin.
	if payload, _, _, err := vaultcrypto.Open(wB, dataFileOf(t, dir)); err != nil || !bytes.Equal(payload, twin) {
		t.Fatalf("the recovered envelope must open on machine B with the twin payload: %v", err)
	}
	if value, err := s2.Store.ItemValue(itemIdOf(t, s2, "GitHub token")); err != nil || value != "ghp_recover" {
		t.Fatalf("the recovered vault's data must be intact: %v", err)
	}
}

func mustRead(t *testing.T, fileB64, password string) vaultcrypto.RecoveryPayload {
	t.Helper()
	file, err := base64.StdEncoding.DecodeString(fileB64)
	if err != nil {
		t.Fatalf("the recovery file field must be base64: %v", err)
	}
	rp, err := vaultcrypto.ReadRecoveryFile(file, password)
	if err != nil {
		t.Fatalf("ReadRecoveryFile: %v", err)
	}
	return rp
}

func itemIdOf(t *testing.T, s *Service, name string) string {
	t.Helper()
	for _, it := range s.Store.State().Data.Items {
		if it.Name == name {
			return it.ID
		}
	}
	t.Fatalf("item %q not found", name)
	return ""
}

func str(v any) string {
	s, _ := v.(string)
	return s
}
