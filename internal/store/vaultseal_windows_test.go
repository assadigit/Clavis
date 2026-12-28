//go:build windows

/**
 * CLAVIS — the REAL DPAPI store pins (windows-latest CI only; the host
 * runs the fake in vaultseal_test.go — the §191 discipline: the product
 * platform owns the platform-bound gates). store.New on Windows wires the
 * real CryptProtectData wrapper by default, so these exercise the
 * production path end to end: the sealed save/load walk, the sealed
 * backup walk, and the key-loss state (a corrupted wrap blob — the same
 * CryptUnprotectData failure a foreign account's blob produces).
 */
package store

import (
	"encoding/base64"
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"clavis/internal/vaultcrypto"
)

// newDPAPIFixture opens a store with the platform's real DPAPI wrapper.
func newDPAPIFixture(t *testing.T) *sealFixture {
	t.Helper()
	dir := t.TempDir()
	s, err := New(dir, "1.0.0") // DefaultWrapper() = the real DPAPI on Windows
	if err != nil {
		t.Fatalf("New: %v", err)
	}
	f := &sealFixture{s: s, dir: dir, w: vaultcrypto.DefaultWrapper(), now: time.Date(2026, 12, 28, 12, 0, 0, 0, time.UTC)}
	s.SetClock(f.clock)
	return f
}

// TestDPAPISealedSaveLoadWalk — the production path: seal with the real
// CryptProtectData, write, reopen: the vault opens sealed with the data
// intact.
func TestDPAPISealedSaveLoadWalk(t *testing.T) {
	f := newDPAPIFixture(t)
	if _, err := f.s.CreateItem(NewItem{Name: "GitHub token", Value: "ghp_dpapi", IsSecret: boolp(true)}); err != nil {
		t.Fatalf("CreateItem: %v", err)
	}
	twin, err := f.s.ReadVaultBytes()
	if err != nil {
		t.Fatalf("ReadVaultBytes: %v", err)
	}
	key, err := vaultcrypto.NewEnvelopeKey()
	if err != nil {
		t.Fatalf("NewEnvelopeKey: %v", err)
	}
	if err := f.s.SealVaultCommit(key); err != nil {
		t.Fatalf("SealVaultCommit with the real DPAPI: %v", err)
	}
	raw := f.rawFile(t)
	if !vaultcrypto.IsSealed(raw) {
		t.Fatal("the file must be the envelope")
	}
	// A write through the sealed branch, then a full reopen.
	if _, err := f.s.CreateItem(NewItem{Name: "API key", Value: "sk_dpapi", IsSecret: boolp(true)}); err != nil {
		t.Fatalf("CreateItem after seal: %v", err)
	}
	f.reopen(t, vaultcrypto.DefaultWrapper())
	if !f.s.Sealed() {
		t.Fatal("the reopened vault must be sealed-open")
	}
	if item := findItemByName(f.s, "GitHub token"); item == nil || item.Value != "ghp_dpapi" {
		t.Fatal("the reopened sealed vault lost its data")
	}
	// The reopened store writes again (the fresh seal state works).
	if _, err := f.s.CreateItem(NewItem{Name: "After reopen", Value: "v", IsSecret: boolp(true)}); err != nil {
		t.Fatalf("CreateItem after reopen: %v", err)
	}
	if payload, _, _, err := vaultcrypto.Open(vaultcrypto.DefaultWrapper(), f.rawFile(t)); err != nil || !strings.Contains(string(payload), "After reopen") {
		t.Fatalf("the post-reopen write must be a valid sealed payload: %v", err)
	}
	if sealed, err := f.s.ReadVaultBytes(); err != nil || !containsItem(sealed, "GitHub token") || !containsItem(sealed, "After reopen") {
		t.Fatalf("ReadVaultBytes from the real-DPAPI sealed vault must serve the payload: %v", err)
	}
	_ = twin
}

func containsItem(payload []byte, name string) bool {
	return strings.Contains(string(payload), name)
}

// TestDPAPISealedBackupWalk — the §4.4 walk under the real DPAPI: a
// corrupted GCM tag with a working key restores from the sealed backup.
func TestDPAPISealedBackupWalk(t *testing.T) {
	f := newDPAPIFixture(t)
	if _, err := f.s.CreateItem(NewItem{Name: "Kept", Value: "v", IsSecret: boolp(true)}); err != nil {
		t.Fatalf("CreateItem: %v", err)
	}
	key, err := vaultcrypto.NewEnvelopeKey()
	if err != nil {
		t.Fatalf("NewEnvelopeKey: %v", err)
	}
	if err := f.s.SealVaultCommit(key); err != nil {
		t.Fatalf("SealVaultCommit: %v", err)
	}
	f.advance(time.Second)
	if _, err := f.s.BackupNow(); err != nil {
		t.Fatalf("BackupNow: %v", err)
	}
	// Corrupt the live envelope's GCM tag and reopen.
	raw := f.rawFile(t)
	raw[len(raw)-1] ^= 0xFF
	if err := os.WriteFile(filepath.Join(f.dir, "clavis-data.json"), raw, 0o644); err != nil {
		t.Fatalf("write the corrupted file: %v", err)
	}
	f.reopen(t, vaultcrypto.DefaultWrapper())
	st := f.s.State()
	if st.RecoveredNotice == nil || !strings.Contains(*st.RecoveredNotice, "restored your latest automatic backup") {
		t.Fatalf("the walk must restore from the sealed backup, notice: %v", st.RecoveredNotice)
	}
	if findItemByName(f.s, "Kept") == nil {
		t.Fatal("the restored vault lost the backed-up item")
	}
	if !vaultcrypto.IsSealed(f.rawFile(t)) {
		t.Fatal("the restored vault must stay sealed")
	}
}

// TestDPAPIKeyLossState — the corrupted wrap blob (the CryptUnprotectData
// failure — the same code path a blob from another account or machine
// takes) lands in the key-loss state, never the corruption banner.
func TestDPAPIKeyLossState(t *testing.T) {
	f := newDPAPIFixture(t)
	if _, err := f.s.CreateItem(NewItem{Name: "Item", Value: "v", IsSecret: boolp(true)}); err != nil {
		t.Fatalf("CreateItem: %v", err)
	}
	key, err := vaultcrypto.NewEnvelopeKey()
	if err != nil {
		t.Fatalf("NewEnvelopeKey: %v", err)
	}
	if err := f.s.SealVaultCommit(key); err != nil {
		t.Fatalf("SealVaultCommit: %v", err)
	}
	// Corrupt the wrapped blob inside the header (still valid base64 —
	// the parse succeeds, CryptUnprotectData fails, the key-loss family).
	raw := f.rawFile(t)
	corrupted := corruptWrappedBlob(t, raw)
	if err := os.WriteFile(filepath.Join(f.dir, "clavis-data.json"), corrupted, 0o644); err != nil {
		t.Fatalf("write the corrupted envelope: %v", err)
	}
	f.reopen(t, vaultcrypto.DefaultWrapper())
	st := f.s.State()
	if !st.VaultKeyLost {
		t.Fatalf("a corrupted DPAPI blob must land in the key-loss state, got readOnly=%v reason=%v", st.ReadOnly, st.ReadOnlyReason)
	}
	if st.RecoveredNotice != nil || findBrokenSnapshot(t, f.dir) != "" {
		t.Fatal("key loss must never take the corruption path")
	}
	if _, err := f.s.CreateItem(NewItem{Name: "nope"}); err == nil {
		t.Fatal("a key-lost vault must refuse writes")
	}
}

// corruptWrappedBlob corrupts the header's wrapped-key blob at the BYTE
// level and rebuilds the file: decode the base64, flip a byte, re-encode
// (always valid base64, always different bytes) — CryptUnprotectData then
// fails on the corrupted blob, the exact failure a foreign machine's or
// account's blob produces. A base64-CHARACTER flip would not do: it can
// land outside the alphabet and the decode failure is the corruption
// family, not key loss.
func corruptWrappedBlob(t *testing.T, raw []byte) []byte {
	t.Helper()
	text := string(raw)
	line, body, ok := strings.Cut(strings.TrimPrefix(text, vaultcrypto.Magic+"\n"), "\n")
	if !ok {
		t.Fatal("the envelope has no header line")
	}
	var h struct {
		V     int    `json:"v"`
		Wrap  string `json:"wrap"`
		Key   string `json:"key"`
		Nonce string `json:"nonce"`
	}
	if err := json.Unmarshal([]byte(line), &h); err != nil {
		t.Fatalf("the header line is not parseable: %v", err)
	}
	blob, err := base64.StdEncoding.DecodeString(h.Key)
	if err != nil || len(blob) == 0 {
		t.Fatalf("the wrapped key is not base64: %v", err)
	}
	blob[0] ^= 0xFF
	corrupted := base64.StdEncoding.EncodeToString(blob)
	newLine := strings.Replace(line, h.Key, corrupted, 1)
	out := vaultcrypto.Magic + "\n" + newLine + "\n" + body
	return []byte(out)
}
