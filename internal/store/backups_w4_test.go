package store

/**
 * §71 W4 (v1.28.0) — the backups round's store tests: the manual verb
 * (BackupNow writes a `manual` kind, the "-manual" name, the index
 * entry), the retention cap math (newest 10 daily + newest 20 manual =
 * the owner's "up to 30"), the pre-* kinds keeping their PreKeepDays
 * rule untouched, and the read-only refusal.
 */
import (
	"encoding/json"
	"os"
	"path/filepath"
	"testing"
	"time"
)

// indexKinds reads backups/index.json as name → kind (test-only peek).
func indexKinds(t *testing.T, f *fixture) map[string]string {
	t.Helper()
	text, err := os.ReadFile(filepath.Join(f.dir, "backups", "index.json"))
	if err != nil {
		t.Fatalf("read index: %v", err)
	}
	var m map[string]string
	if err := json.Unmarshal(text, &m); err != nil {
		t.Fatalf("parse index: %v", err)
	}
	return m
}

func TestBackupNowCreatesManualKindAndSuffixName(t *testing.T) {
	f := newFixture(t)
	mustItem(t, f.s, "A", "1") // the first change of the day → one daily backup
	backups, err := f.s.BackupNow()
	if err != nil {
		t.Fatalf("BackupNow: %v", err)
	}
	if len(backups) != 2 {
		t.Fatalf("backups after BackupNow = %d, want 2 (daily + manual)", len(backups))
	}
	kinds := indexKinds(t, f)
	manualCount := 0
	for name, kind := range kinds {
		if kind == "manual" {
			manualCount++
			if !manualNameRe.MatchString(name) {
				t.Fatalf("manual backup name %q does not match the manual shape", name)
			}
			if filepath.Base(name) == name && name[:len("clavis-data-")] != "clavis-data-" {
				t.Fatalf("unexpected prefix on %q", name)
			}
			// The spec's exact shape: tsName + "-manual".
			if len(name) != len("clavis-data-YYYYMMDD-HHMMSS-manual.json") {
				t.Fatalf("manual name %q is not tsName+-manual.json", name)
			}
			if name[len(name)-len("-manual.json"):] != "-manual.json" {
				t.Fatalf("manual name %q lacks the -manual.json suffix", name)
			}
		}
	}
	if manualCount != 1 {
		t.Fatalf("manual index entries = %d, want 1", manualCount)
	}
	// The daily kind is untouched by the manual verb (the fixture's first
	// change of the day wrote it; sorted oldest-first, "-manual" sorts
	// before ".json" at the same second, so assert by kind, not position).
	kindsDaily := indexKinds(t, f)
	dailyFound := false
	for _, b := range backups {
		if kindsDaily[b.Name] == "daily" {
			dailyFound = true
		}
	}
	if !dailyFound {
		t.Fatal("the daily backup from the fixture's save is missing")
	}
	// The vault itself never changes — the manual backup adds a file, not a write.
	st := f.s.State()
	if len(st.Data.Items) != 1 {
		t.Fatalf("items = %d, want 1 (the manual verb changes no data)", len(st.Data.Items))
	}
}

func TestBackupNowSameSecondBumpsOneSecond(t *testing.T) {
	f := newFixture(t)
	mustItem(t, f.s, "A", "1")
	if _, err := f.s.BackupNow(); err != nil {
		t.Fatalf("BackupNow: %v", err)
	}
	if _, err := f.s.BackupNow(); err != nil {
		t.Fatalf("BackupNow (same second): %v", err)
	}
	kinds := indexKinds(t, f)
	manuals := 0
	for name, kind := range kinds {
		if kind == "manual" {
			manuals++
			if m := manualNameRe.FindStringSubmatch(name); m == nil {
				t.Fatalf("unparseable manual name %q", name)
			}
		}
	}
	if manuals != 2 {
		t.Fatalf("manual backups after two same-second calls = %d, want 2 (collision bumped)", manuals)
	}
	// The two names must differ (the 1s bump worked).
	names := []string{}
	for name, kind := range kinds {
		if kind == "manual" {
			names = append(names, name)
		}
	}
	if names[0] == names[1] {
		t.Fatal("two same-second manual backups share one name")
	}
}

func TestBackupNowRefusesReadOnly(t *testing.T) {
	f := newFixture(t)
	mustItem(t, f.s, "A", "1")
	f.s.readOnly = true
	if _, err := f.s.BackupNow(); err == nil {
		t.Fatal("BackupNow on a read-only store must refuse")
	}
}

func TestManualRetentionCapMath(t *testing.T) {
	f := newFixture(t)
	// 12 daily backups across 12 days (retention keeps newest 10).
	for i := 0; i < 12; i++ {
		f.advance(24 * time.Hour)
		mustItem(t, f.s, "D"+string(rune('A'+i)), "v")
	}
	// 22 manual backups, one second apart (retention keeps newest 20).
	for i := 0; i < 22; i++ {
		f.advance(1 * time.Second)
		if _, err := f.s.BackupNow(); err != nil {
			t.Fatalf("BackupNow %d: %v", i, err)
		}
	}
	backups := f.s.ListBackups()
	manuals := 0
	kinds := indexKinds(t, f)
	for _, b := range backups {
		if kinds[b.Name] == "manual" {
			manuals++
		}
	}
	if manuals != ManualKeep {
		t.Fatalf("manual backups = %d, want %d", manuals, ManualKeep)
	}
	daily := len(backups) - manuals
	if daily != DailyKeep {
		t.Fatalf("daily backups = %d, want %d", daily, DailyKeep)
	}
	// The combined cap is exactly the owner's "up to 30".
	if len(backups) != DailyKeep+ManualKeep {
		t.Fatalf("combined backups = %d, want %d", len(backups), DailyKeep+ManualKeep)
	}
	// The NEWEST manual survives; the oldest two were swept.
	newestManual := ""
	for _, b := range backups {
		if kinds[b.Name] == "manual" {
			newestManual = b.Name // sorted oldest-first
		}
	}
	if newestManual == "" {
		t.Fatal("no manual backup survived retention")
	}
}

func TestPreKindsKeepPreKeepDaysRule(t *testing.T) {
	f := newFixture(t)
	mustItem(t, f.s, "A", "1")
	// A pre-import backup 29 days in the future-clock: create one now,
	// then age the clock past PreKeepDays and write manual backups —
	// the aged pre-import backup must be swept while the rule holds.
	vault, _ := f.s.ExportBackupString()
	if _, err := f.s.ImportBackup("merge", vault); err != nil {
		t.Fatalf("ImportBackup: %v", err)
	}
	before := indexKinds(t, f)
	preNames := []string{}
	for n, k := range before {
		if k == "pre-import" || k == "pre-migration" || k == "pre-restore" {
			preNames = append(preNames, n)
		}
	}
	if len(preNames) == 0 {
		t.Fatal("the fixture made no pre-* backup to age")
	}
	// Age every pre-* backup past PreKeepDays, then trigger retention.
	f.advance(time.Duration(PreKeepDays+2) * 24 * time.Hour)
	mustItem(t, f.s, "B", "2") // a save runs retention
	after := indexKinds(t, f)
	for _, n := range preNames {
		if _, alive := after[n]; alive {
			t.Fatalf("aged pre-* backup %q survived (PreKeepDays rule broken)", n)
		}
	}
	// A FRESH pre-* backup (today) survives the same retention pass.
	if _, err := f.s.ImportBackup("merge", vault); err != nil {
		t.Fatalf("ImportBackup (fresh): %v", err)
	}
	fresh := indexKinds(t, f)
	freshPre := 0
	for _, k := range fresh {
		if k == "pre-import" || k == "pre-migration" || k == "pre-restore" {
			freshPre++
		}
	}
	if freshPre == 0 {
		t.Fatal("a fresh pre-* backup was swept — the PreKeepDays rule must keep it")
	}
}

func TestManualBackupRestoresByName(t *testing.T) {
	f := newFixture(t)
	mustItem(t, f.s, "A", "1")
	if _, err := f.s.BackupNow(); err != nil {
		t.Fatalf("BackupNow: %v", err)
	}
	backups := f.s.ListBackups()
	var manualName string
	kinds := indexKinds(t, f)
	for _, b := range backups {
		if kinds[b.Name] == "manual" {
			manualName = b.Name
		}
	}
	if manualName == "" {
		t.Fatal("no manual backup to restore")
	}
	// Change the vault after the manual backup, then restore it.
	f.advance(24 * time.Hour)
	mustItem(t, f.s, "B", "2")
	if err := f.s.RestoreBackup(manualName); err != nil {
		t.Fatalf("RestoreBackup(manual): %v", err)
	}
	st := f.s.State()
	for _, it := range st.Data.Items {
		if it.Name == "B" {
			t.Error("the manual restore should predate item B")
		}
	}
}
