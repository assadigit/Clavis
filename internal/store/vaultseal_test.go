/**
 * CLAVIS — the at-rest seal's store pins (docs/specs/at-rest-vault-
 * encryption.md, S1's done-criteria): the byte-exact payload contract
 * (ReadVaultBytes from a sealed vault ≡ the plaintext twin — the D3
 * mobile guarantee), sealed writes + sealed backups with today's names/
 * kinds/retention, nonce rotation across writes, the §4.4 recovery walk
 * opening sealed backups, the key-loss state (its own marker, never the
 * corruption banner) with the recovery round-trip, the older-build
 * refusal (v>1 and the no-vaultcrypto shape — never the auto-recovery
 * path), sealed-backup restores, and the deliberate unseal.
 *
 * Host-side, the fake wrapper stands in for DPAPI (the §191 discipline);
 * the real DPAPI pins live in vaultseal_windows_test.go (windows-latest CI).
 */
package store

import (
	"bytes"
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"testing"
	"time"

	"clavis/internal/vaultcrypto"
)

// sealFixture is the sealed-vault harness: a store opened with an
// injectable KeyWrap (the fake) and an advancing clock (backup names are
// timestamps — a frozen one would collide them).
type sealFixture struct {
	s   *Store
	dir string
	w   vaultcrypto.KeyWrap
	mu  sync.Mutex
	now time.Time
}

func newSealFixture(t *testing.T, w vaultcrypto.KeyWrap) *sealFixture {
	t.Helper()
	dir := t.TempDir()
	f := &sealFixture{dir: dir, w: w, now: time.Date(2026, 12, 28, 12, 0, 0, 0, time.UTC)}
	s, err := NewWithWrapper(dir, "1.0.0", w, f.clock)
	if err != nil {
		t.Fatalf("NewWithWrapper: %v", err)
	}
	f.s = s
	return f
}

func (f *sealFixture) clock() time.Time {
	f.mu.Lock()
	defer f.mu.Unlock()
	return f.now
}

func (f *sealFixture) advance(d time.Duration) {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.now = f.now.Add(d)
}

// reopen closes the current store and opens the folder again with w.
func (f *sealFixture) reopen(t *testing.T, w vaultcrypto.KeyWrap) {
	t.Helper()
	f.s.Close()
	s, err := NewWithWrapper(f.dir, "1.0.0", w, f.clock)
	if err != nil {
		t.Fatalf("reopen: %v", err)
	}
	f.s = s
}

// manualBackupOf picks the manual-kind backup out of a BackupNow result
// (the first change of the day also writes a daily backup).
func manualBackupOf(t *testing.T, backups []BackupInfo) BackupInfo {
	t.Helper()
	for _, b := range backups {
		if strings.HasSuffix(b.Name, "-manual.json") {
			return b
		}
	}
	t.Fatal("no manual backup was written")
	return BackupInfo{}
}

func (f *sealFixture) rawFile(t *testing.T) []byte {
	t.Helper()
	raw, err := os.ReadFile(filepath.Join(f.dir, "clavis-data.json"))
	if err != nil {
		t.Fatalf("read the data file: %v", err)
	}
	return raw
}

func (f *sealFixture) sealWithFreshKey(t *testing.T) []byte {
	t.Helper()
	key, err := vaultcrypto.NewEnvelopeKey()
	if err != nil {
		t.Fatalf("NewEnvelopeKey: %v", err)
	}
	if err := f.s.SealVaultCommit(key); err != nil {
		t.Fatalf("SealVaultCommit: %v", err)
	}
	return key
}

func mustFakeWrap(t *testing.T) *vaultcrypto.FakeWrap {
	t.Helper()
	w, err := vaultcrypto.NewFakeWrap()
	if err != nil {
		t.Fatalf("NewFakeWrap: %v", err)
	}
	return w
}

func mustSealCreateItem(t *testing.T, f *sealFixture, name, value string, isSecret *bool) {
	t.Helper()
	if _, err := f.s.CreateItem(NewItem{Name: name, Value: value, IsSecret: isSecret}); err != nil {
		t.Fatalf("CreateItem %q: %v", name, err)
	}
}

// headerNonce pulls the nonce field out of an envelope's header line.
func headerNonce(t *testing.T, raw []byte) string {
	t.Helper()
	line, _, ok := strings.Cut(strings.TrimPrefix(string(raw), vaultcrypto.Magic+"\n"), "\n")
	if !ok {
		t.Fatal("the file has no header line")
	}
	var h struct {
		Nonce string `json:"nonce"`
	}
	if err := json.Unmarshal([]byte(line), &h); err != nil || h.Nonce == "" {
		t.Fatalf("the header line is not parseable: %v", err)
	}
	return h.Nonce
}

// TestSealedVaultPayloadIsThePlaintextTwin — THE D3 pin: the sealed
// payload IS the byte-exact clavis-data.json. Three views of the same
// guarantee: the file's decrypted payload, ReadVaultBytes from the
// sealed store, and the unsealed rewrite all equal the plaintext twin.
func TestSealedVaultPayloadIsThePlaintextTwin(t *testing.T) {
	w := mustFakeWrap(t)
	f := newSealFixture(t, w)
	mustSealCreateItem(t, f, "GitHub token", "ghp_vault-twin", boolp(true))
	mustSealCreateItem(t, f, "API key", "sk-twin", boolp(true))
	twin, err := f.s.ReadVaultBytes()
	if err != nil {
		t.Fatalf("ReadVaultBytes: %v", err)
	}
	f.sealWithFreshKey(t)

	raw := f.rawFile(t)
	if !vaultcrypto.IsSealed(raw) {
		t.Fatal("the sealed store's file must sniff sealed")
	}
	payload, _, _, err := vaultcrypto.Open(w, raw)
	if err != nil {
		t.Fatalf("Open the sealed file: %v", err)
	}
	if !bytes.Equal(payload, twin) {
		t.Fatal("the sealed payload is not the plaintext twin's bytes")
	}
	sealedRead, err := f.s.ReadVaultBytes()
	if err != nil || !bytes.Equal(sealedRead, twin) {
		t.Fatalf("ReadVaultBytes from the sealed vault must be the twin: %v", err)
	}
	// The deliberate unseal writes the same bytes back as plaintext.
	if err := f.s.UnsealVault(); err != nil {
		t.Fatalf("UnsealVault: %v", err)
	}
	if vaultcrypto.IsSealed(f.rawFile(t)) {
		t.Fatal("an unsealed vault's file must not sniff sealed")
	}
	if !bytes.Equal(f.rawFile(t), twin) {
		t.Fatal("the unsealed file is not the plaintext twin's bytes")
	}
	if f.s.Sealed() {
		t.Fatal("UnsealVault must disarm the seal")
	}
}

// TestSealedWritesAndBackupsRotateTheNonce — every save re-seals with a
// FRESH nonce (reuse is the GCM catastrophe; pinned out), the wrapped
// blob stays stable, and the backups folder carries today's names with
// sealed content.
func TestSealedWritesAndBackupsRotateTheNonce(t *testing.T) {
	w := mustFakeWrap(t)
	f := newSealFixture(t, w)
	mustSealCreateItem(t, f, "First", "v1", boolp(true))
	f.sealWithFreshKey(t)
	nonce1 := headerNonce(t, f.rawFile(t))
	blob1 := headerField(t, f.rawFile(t), "key")

	mustSealCreateItem(t, f, "Second", "v2", boolp(true))
	nonce2 := headerNonce(t, f.rawFile(t))
	if nonce1 == nonce2 {
		t.Fatal("two writes reused the nonce — every save must draw a fresh one")
	}
	if blob1 != headerField(t, f.rawFile(t), "key") {
		t.Fatal("the wrapped key blob must stay stable across writes")
	}
	if _, _, _, err := vaultcrypto.Open(w, f.rawFile(t)); err != nil {
		t.Fatalf("the re-sealed write must still open: %v", err)
	}

	// BackupNow writes a sealed snapshot with today's naming/kind (the
	// first change of the day also wrote a daily backup — pre-seal
	// history, today's retention rules apply to it unchanged).
	f.advance(time.Second)
	backups, err := f.s.BackupNow()
	if err != nil {
		t.Fatalf("BackupNow: %v", err)
	}
	backupName := manualBackupOf(t, backups).Name
	backupRaw, err := os.ReadFile(filepath.Join(f.dir, "backups", backupName))
	if err != nil {
		t.Fatalf("read the backup: %v", err)
	}
	if !vaultcrypto.IsSealed(backupRaw) {
		t.Fatal("a sealed vault's backup must be sealed (a plaintext backup would defeat the purpose)")
	}
	if !strings.HasPrefix(backupName, "clavis-data-") || !strings.HasSuffix(backupName, "-manual.json") {
		t.Fatalf("the backup name must keep today's shape: %q", backupName)
	}
	// The sealed backup opens and carries the same payload.
	payload, _, _, err := vaultcrypto.Open(w, backupRaw)
	if err != nil {
		t.Fatalf("the sealed backup must open: %v", err)
	}
	if !strings.Contains(string(payload), `"Second"`) {
		t.Fatal("the sealed backup lost the vault's data")
	}
}

// headerField pulls one field out of an envelope's header line.
func headerField(t *testing.T, raw []byte, field string) string {
	t.Helper()
	line, _, ok := strings.Cut(strings.TrimPrefix(string(raw), vaultcrypto.Magic+"\n"), "\n")
	if !ok {
		t.Fatal("the file has no header line")
	}
	var h map[string]any
	if err := json.Unmarshal([]byte(line), &h); err != nil {
		t.Fatalf("the header line is not parseable: %v", err)
	}
	v, _ := h[field].(string)
	return v
}

// TestSealedCorruptionWalkOpensSealedBackups — a working key with a
// broken GCM tag IS corruption: today's §4.4 walk, now opening each
// sealed backup; the broken snapshot keeps the envelope bytes.
func TestSealedCorruptionWalkOpensSealedBackups(t *testing.T) {
	w := mustFakeWrap(t)
	f := newSealFixture(t, w)
	mustSealCreateItem(t, f, "Kept", "backup-me", boolp(true))
	f.sealWithFreshKey(t)
	f.advance(time.Second) // the manual backup must be the newest entry
	if _, err := f.s.BackupNow(); err != nil {
		t.Fatalf("BackupNow: %v", err)
	}
	// A write after the backup (the backup predates it).
	mustSealCreateItem(t, f, "Lost", "never-backed-up", boolp(true))

	// Corrupt the live envelope's GCM tag.
	raw := f.rawFile(t)
	raw[len(raw)-1] ^= 0xFF
	if err := os.WriteFile(filepath.Join(f.dir, "clavis-data.json"), raw, 0o644); err != nil {
		t.Fatalf("write the corrupted file: %v", err)
	}
	f.reopen(t, w)

	st := f.s.State()
	if st.RecoveredNotice == nil || !strings.Contains(*st.RecoveredNotice, "restored your latest automatic backup") {
		t.Fatalf("the walk must restore from the backup, notice: %v", st.RecoveredNotice)
	}
	if !vaultcrypto.IsSealed(f.rawFile(t)) {
		t.Fatal("the restored vault must be sealed (a corruption event never unseals)")
	}
	if payload, _, _, err := vaultcrypto.Open(w, f.rawFile(t)); err != nil {
		t.Fatalf("the restored vault must open: %v", err)
	} else if !strings.Contains(string(payload), `"Kept"`) {
		t.Fatal("the restored payload lost the backed-up item")
	}
	// The broken snapshot keeps the envelope bytes verbatim.
	broken := findBrokenSnapshot(t, f.dir)
	if broken == "" {
		t.Fatal("the damaged file snapshot is missing")
	}
	brokenRaw, err := os.ReadFile(filepath.Join(f.dir, broken))
	if err != nil {
		t.Fatalf("read the broken snapshot: %v", err)
	}
	if !vaultcrypto.IsSealed(brokenRaw) {
		t.Fatal("the broken snapshot must keep the envelope bytes")
	}
	// And the restored vault is writable (sealed).
	mustSealCreateItem(t, f, "After-recovery", "v3", boolp(true))
}

func findBrokenSnapshot(t *testing.T, dir string) string {
	t.Helper()
	entries, err := os.ReadDir(dir)
	if err != nil {
		t.Fatalf("read the vault folder: %v", err)
	}
	for _, e := range entries {
		if strings.HasPrefix(e.Name(), "clavis-data.broken-") {
			return e.Name()
		}
	}
	return ""
}

// TestKeyLossIsItsOwnState — the DPAPI unwrap failure (a vault sealed
// under another account/machine, simulated by a second fake): its own
// marker, NEVER the corruption banner; the envelope stays in place for
// the recovery key; mutations refuse; the recovery round-trip re-wraps
// the SAME key locally and the vault opens sealed.
func TestKeyLossIsItsOwnState(t *testing.T) {
	wA := mustFakeWrap(t)
	f := newSealFixture(t, wA)
	mustSealCreateItem(t, f, "GitHub token", "ghp_keyloss", boolp(true))
	key := f.sealWithFreshKey(t)
	before := f.rawFile(t)

	// Another machine: a second fake cannot unwrap wA's blob.
	wB := mustFakeWrap(t)
	f.reopen(t, wB)
	// The registry meta rides the STORE instance (RAM) — wire it on the
	// reopened store, the way the app layer does after every open.
	f.s.SetVaultMeta(VaultMeta{ID: "v-seal-1", Name: "Main"}, nil)
	st := f.s.State()
	if !st.VaultKeyLost {
		t.Fatal("the key-loss state must be marked")
	}
	if !st.VaultSealed {
		t.Fatal("the file is still a sealed envelope — the marker must say so")
	}
	if st.VaultKeyLost && st.KeyLostReason == nil {
		t.Fatal("the key-loss reason must ride the state")
	}
	if st.RecoveredNotice != nil {
		t.Fatalf("the key-loss state must NEVER be the corruption banner: %v", *st.RecoveredNotice)
	}
	if findBrokenSnapshot(t, f.dir) != "" {
		t.Fatal("the recovery walk must never run on key loss (no broken snapshot)")
	}
	if !bytes.Equal(f.rawFile(t), before) {
		t.Fatal("the envelope must stay in place byte-exact for the recovery key")
	}
	if !f.s.KeyLost() {
		t.Fatal("KeyLost() must answer the state")
	}
	// Mutations refuse with the key-loss message.
	if _, err := f.s.CreateItem(NewItem{Name: "nope", Value: "x"}); err == nil || !strings.Contains(err.Error(), "recovery key") {
		t.Fatalf("a mutation on a key-lost vault must refuse with the key-loss wording, got: %v", err)
	}

	// The recovery round-trip: the recovery file (built for the same
	// vaultID and the same envelope key) re-wraps locally.
	recovery, err := vaultcrypto.BuildRecoveryFile("v-seal-1", key, "paper-password")
	if err != nil {
		t.Fatalf("BuildRecoveryFile: %v", err)
	}
	if err := f.s.RecoverVault(recovery, "paper-password"); err != nil {
		t.Fatalf("RecoverVault: %v", err)
	}
	if !f.s.Sealed() || f.s.KeyLost() {
		t.Fatal("after recovery the vault must be sealed-open, not key-lost")
	}
	// The envelope now opens under the LOCAL wrapper's re-wrap.
	if _, _, _, err := vaultcrypto.Open(wB, f.rawFile(t)); err != nil {
		t.Fatalf("the re-wrapped envelope must open on this machine: %v", err)
	}
	if item := findItemByName(f.s, "GitHub token"); item == nil || item.Value != "ghp_keyloss" {
		t.Fatal("the recovered vault lost its data")
	}
}

func findItemByName(s *Store, name string) *Item {
	st := s.State()
	for i := range st.Data.Items {
		if st.Data.Items[i].Name == name {
			return &st.Data.Items[i]
		}
	}
	return nil
}

// TestRecoverVaultRefusals — a wrong password fails safe, a foreign
// vaultID refuses by name, and a recovery key from ANOTHER envelope
// (the right vault, a different key) does not open this vault.
func TestRecoverVaultRefusals(t *testing.T) {
	wA := mustFakeWrap(t)
	f := newSealFixture(t, wA)
	mustSealCreateItem(t, f, "Item", "v", boolp(true))
	key := f.sealWithFreshKey(t)
	f.s.SetVaultMeta(VaultMeta{ID: "v-seal-1", Name: "Main"}, nil)
	f.reopen(t, mustFakeWrap(t)) // a key-lost machine
	f.s.SetVaultMeta(VaultMeta{ID: "v-seal-1", Name: "Main"}, nil)

	recovery, err := vaultcrypto.BuildRecoveryFile("v-seal-1", key, "pw")
	if err != nil {
		t.Fatalf("BuildRecoveryFile: %v", err)
	}
	if err := f.s.RecoverVault(recovery, "wrong"); err == nil {
		t.Fatal("a wrong password must fail safe")
	}
	foreign, err := vaultcrypto.BuildRecoveryFile("another-vault", key, "pw")
	if err != nil {
		t.Fatalf("BuildRecoveryFile: %v", err)
	}
	err = f.s.RecoverVault(foreign, "pw")
	if err == nil || !strings.Contains(err.Error(), "another vault") {
		t.Fatalf("a foreign vaultID must refuse by name, got: %v", err)
	}
	// A recovery key minted for a DIFFERENT envelope key of this vault.
	otherKey, err := vaultcrypto.NewEnvelopeKey()
	if err != nil {
		t.Fatalf("NewEnvelopeKey: %v", err)
	}
	mismatched, err := vaultcrypto.BuildRecoveryFile("v-seal-1", otherKey, "pw")
	if err != nil {
		t.Fatalf("BuildRecoveryFile: %v", err)
	}
	err = f.s.RecoverVault(mismatched, "pw")
	if err == nil || !strings.Contains(err.Error(), "does not open this vault") {
		t.Fatalf("a foreign envelope key must refuse, got: %v", err)
	}
	// Nothing above changed the state: still key-lost, envelope in place.
	if !f.s.KeyLost() {
		t.Fatal("the refused recoveries must leave the key-loss state in place")
	}
	// The right one still works after all the refusals.
	if err := f.s.RecoverVault(recovery, "pw"); err != nil {
		t.Fatalf("RecoverVault after refusals: %v", err)
	}
}

// TestSealedVaultOlderBuildRefusal — the two older-build shapes (a v>1
// envelope; a v1 envelope seen by a no-vaultcrypto loader) both get the
// REFUSAL: read-only with the update-first message — never the corrupt
// recovery path (no broken snapshot, no notice, the file and the backups
// untouched).
func TestSealedVaultOlderBuildRefusal(t *testing.T) {
	for _, tc := range []struct {
		name   string
		mutate func(t *testing.T, dir string, raw []byte) []byte
	}{
		{"v2 header", func(t *testing.T, dir string, raw []byte) []byte {
			bumped := strings.Replace(string(raw), `"v":1`, `"v":2`, 1)
			if bumped == string(raw) {
				t.Fatal("the v bump did not apply")
			}
			return []byte(bumped)
		}},
		{"sealed v1", func(t *testing.T, dir string, raw []byte) []byte {
			return raw
		}},
	} {
		t.Run(tc.name, func(t *testing.T) {
			w := mustFakeWrap(t)
			f := newSealFixture(t, w)
			mustSealCreateItem(t, f, "Sealed item", "v", boolp(true))
			f.sealWithFreshKey(t)
			raw := f.rawFile(t)
			if _, err := f.s.BackupNow(); err != nil {
				t.Fatalf("BackupNow: %v", err)
			}
			mutated := tc.mutate(t, f.dir, raw)
			if err := os.WriteFile(filepath.Join(f.dir, "clavis-data.json"), mutated, 0o644); err != nil {
				t.Fatalf("write the mutated file: %v", err)
			}
			f.s.Close()

			// The no-vaultcrypto loader shape: nil wrapper (the host's
			// plain store.New default).
			s2, err := NewWithWrapper(f.dir, "1.0.0", nil, func() time.Time { return f.now })
			if err != nil {
				t.Fatalf("the refusal must open the store, not fail: %v", err)
			}
			defer s2.Close()
			st := s2.State()
			if !st.ReadOnly || st.ReadOnlyReason == nil || !strings.Contains(*st.ReadOnlyReason, "newer version of Clavis") {
				t.Fatalf("the older-build shape must refuse read-only, got reason %v (readOnly=%v)", st.ReadOnlyReason, st.ReadOnly)
			}
			if st.VaultKeyLost {
				t.Fatal("the refusal is not key loss")
			}
			if st.RecoveredNotice != nil {
				t.Fatalf("the refusal must never take the recovery path: %v", *st.RecoveredNotice)
			}
			if findBrokenSnapshot(t, f.dir) != "" {
				t.Fatal("the recovery walk never runs — no broken snapshot")
			}
			if !bytes.Equal(readFileTB(t, filepath.Join(f.dir, "clavis-data.json")), mutated) {
				t.Fatal("the refused vault's file must stay untouched")
			}
			if _, err := s2.CreateItem(NewItem{Name: "nope"}); err == nil {
				t.Fatal("a refused vault must refuse writes")
			}
		})
	}
}

func readFileTB(t *testing.T, path string) []byte {
	t.Helper()
	raw, err := os.ReadFile(path)
	if err != nil {
		t.Fatalf("read %s: %v", path, err)
	}
	return raw
}

// TestSealedVaultOlderBuildRefusalWithWrapper — the v>1 envelope refuses
// even WITH a wrapper (this build cannot speak v2), for the store path.
func TestSealedVaultOlderBuildRefusalWithWrapper(t *testing.T) {
	w := mustFakeWrap(t)
	f := newSealFixture(t, w)
	mustSealCreateItem(t, f, "Item", "v", boolp(true))
	f.sealWithFreshKey(t)
	bumped := strings.Replace(string(f.rawFile(t)), `"v":1`, `"v":2`, 1)
	if err := os.WriteFile(filepath.Join(f.dir, "clavis-data.json"), []byte(bumped), 0o644); err != nil {
		t.Fatalf("write the v2 file: %v", err)
	}
	f.reopen(t, w)
	st := f.s.State()
	if !st.ReadOnly || st.ReadOnlyReason == nil || !strings.Contains(*st.ReadOnlyReason, "newer version of Clavis") {
		t.Fatalf("a v>1 envelope must refuse read-only, got reason %v", st.ReadOnlyReason)
	}
	if st.RecoveredNotice != nil || findBrokenSnapshot(t, f.dir) != "" {
		t.Fatal("a v>1 refusal must never take the recovery path")
	}
}

// TestRestoreBackupOpensSealedBackups — the Data tab's restore reads a
// sealed backup through the envelope and keeps the vault sealed.
func TestRestoreBackupOpensSealedBackups(t *testing.T) {
	w := mustFakeWrap(t)
	f := newSealFixture(t, w)
	id := mustCreateSealed(t, f, "Restore me", "v")
	f.sealWithFreshKey(t)
	f.advance(time.Second)
	backups, err := f.s.BackupNow()
	if err != nil {
		t.Fatalf("BackupNow: %v", err)
	}
	backupName := manualBackupOf(t, backups).Name
	if _, err := f.s.DeleteEntry(KindItem, id); err != nil {
		t.Fatalf("DeleteEntry: %v", err)
	}
	if err := f.s.RestoreBackup(backupName); err != nil {
		t.Fatalf("RestoreBackup over a sealed vault: %v", err)
	}
	if findItemByName(f.s, "Restore me") == nil {
		t.Fatal("the sealed backup's item did not come back")
	}
	if !f.s.Sealed() || !vaultcrypto.IsSealed(f.rawFile(t)) {
		t.Fatal("a restore into a sealed vault must keep the seal")
	}
}

func mustCreateSealed(t *testing.T, f *sealFixture, name, value string) string {
	t.Helper()
	item, err := f.s.CreateItem(NewItem{Name: name, Value: value, IsSecret: boolp(true)})
	if err != nil {
		t.Fatalf("CreateItem: %v", err)
	}
	return item.ID
}

// TestResetAllDataKeepsTheSeal — a full reset rewrites the starter vault
// through the ordinary sealed write: a destructive reset never silently
// unseals the at-rest state.
func TestResetAllDataKeepsTheSeal(t *testing.T) {
	w := mustFakeWrap(t)
	f := newSealFixture(t, w)
	mustSealCreateItem(t, f, "Doomed", "v", boolp(true))
	f.sealWithFreshKey(t)
	if err := f.s.ResetAllData(false); err != nil {
		t.Fatalf("ResetAllData: %v", err)
	}
	if !f.s.Sealed() || !vaultcrypto.IsSealed(f.rawFile(t)) {
		t.Fatal("the reset vault must stay sealed")
	}
	if len(f.s.State().Data.Items) != 0 {
		t.Fatal("the reset must wipe the items")
	}
}

// TestSealRefusals — the verb's own guard rails.
func TestSealRefusals(t *testing.T) {
	w := mustFakeWrap(t)
	f := newSealFixture(t, w)
	mustSealCreateItem(t, f, "Item", "v", boolp(true))
	key := f.sealWithFreshKey(t)
	if err := f.s.SealVaultCommit(key); err == nil {
		t.Fatal("sealing an already-sealed vault must refuse")
	}
	short := key[:16]
	if err := f.s.SealVaultCommit(short); err == nil {
		t.Fatal("a short key must refuse")
	}
	if err := f.s.UnsealVault(); err != nil {
		t.Fatalf("UnsealVault: %v", err)
	}
	if err := f.s.UnsealVault(); err == nil {
		t.Fatal("unsealing a plaintext vault must refuse")
	}
	if _, err := f.s.RecoveryKeyExport("pw"); err == nil {
		t.Fatal("exporting a recovery key from a plaintext vault must refuse")
	}
}
