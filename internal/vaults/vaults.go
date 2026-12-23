/**
 * CLAVIS — the vault registry (the vault round, v1.23.0, DECISIONS §67 /
 * docs/specs/multi-vault.md).
 *
 * One Clavis install, many vaults. The data root (%APPDATA%\Clavis) keeps
 * ONLY the registry; each vault is vaults\<id>\ holding exactly today's
 * layout (clavis-data.json + backups\ + deletions.json + clavis.lock) —
 * the store itself is untouched (Finding 1: it already takes a folder).
 *
 * The registry (vaults.json) is a plain JSON array, device-local, never
 * exported, never backed up, never synced:
 *
 *   [ { "id": "…", "name": "Main", "createdAt": "…", "lastOpenedAt": "…" } ]
 *
 * The ACTIVE vault at boot = the entry with the newest lastOpenedAt (the
 * Obsidian rule — reopen the last vault). `path` is reserved for the
 * any-folder-on-disk v2 and is parsed but ignored in v1.
 *
 * SECURITY: a vault name is a user-chosen label, like a category name —
 * registry content is metadata, never secret; it never carries values.
 */
package vaults

import (
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"time"

	"clavis/internal/store"
)

// Vault is one registry entry (the spec's shape, verbatim).
type Vault struct {
	ID           string `json:"id"`
	Name         string `json:"name"`
	CreatedAt    string `json:"createdAt"`
	LastOpenedAt string `json:"lastOpenedAt"`
	// Path is RESERVED for the any-folder-on-disk v2 (Q3 = A): parsed,
	// preserved on round-trip, ignored by every v1 resolver.
	Path string `json:"path,omitempty"`
}

// RegistryFile is the registry's name in the data root.
const RegistryFile = "vaults.json"

// VaultsDir is the folder that holds one folder per vault.
const VaultsDir = "vaults"

// DefaultName is the name a migrated or freshly created first vault gets
// (the spec's "Main" — renamable).
const DefaultName = "Main"

// ErrCorruptRegistry is returned when vaults.json exists but cannot be
// parsed. The caller rebuilds by scanning vaults\ (never deletes folders).
var ErrCorruptRegistry = errors.New("the vault registry is damaged")

// Result is what Ensure resolves to: the folder the store should open and
// the registry it came from.
type Result struct {
	// Dir is the ACTIVE vault's folder (data root + vaults\<id>).
	Dir string
	// Registry is the full, valid registry after any migration/creation.
	Registry []Vault
	// ActiveID is the active vault's id.
	ActiveID string
	// Migrated reports that the one-time legacy migration ran this boot.
	Migrated bool
	// Created reports that a fresh install's first vault was created.
	Created bool
	// Rebuilt reports that the registry was rebuilt by scanning vaults\.
	Rebuilt bool
}

// NewID mints a vault id — the store's NewUUID shape (random, never
// user-typed, so a rename never moves files). A seam for tests.
var NewID = store.NewUUID

/* ------------------------- the registry file ------------------------- */

// RegistryPath is vaults.json's path inside the data root.
func RegistryPath(root string) string { return filepath.Join(root, RegistryFile) }

// VaultsRoot is the vaults\ folder inside the data root.
func VaultsRoot(root string) string { return filepath.Join(root, VaultsDir) }

// VaultDir is one vault's folder: root\vaults\<id>.
func VaultDir(root, id string) string { return filepath.Join(VaultsRoot(root), id) }

// ReadRegistry loads and defensively parses vaults.json. A missing file is
// an empty registry (fresh install or legacy layout); a damaged file is
// ErrCorruptRegistry (the caller rebuilds by scan — never deletes folders).
func ReadRegistry(root string) ([]Vault, error) {
	text, err := os.ReadFile(RegistryPath(root))
	if err != nil {
		if errors.Is(err, os.ErrNotExist) {
			return nil, nil
		}
		return nil, fmt.Errorf("cannot read the vault registry: %w", err)
	}
	return ParseRegistry(text)
}

// ParseRegistry is the defensive parse: wrong shape, non-array, empty ids
// or names, invalid timestamps — every damaged form is ErrCorruptRegistry
// rather than a half-loaded list. Entries with an empty LastOpenedAt keep
// a zero time (they can never win the newest-opened resolution; the write
// paths always stamp it).
func ParseRegistry(text []byte) ([]Vault, error) {
	var raw []map[string]any
	if err := json.Unmarshal(text, &raw); err != nil {
		return nil, ErrCorruptRegistry
	}
	out := make([]Vault, 0, len(raw))
	seen := map[string]bool{}
	for _, m := range raw {
		id, _ := m["id"].(string)
		name, _ := m["name"].(string)
		created, _ := m["createdAt"].(string)
		opened, _ := m["lastOpenedAt"].(string)
		path, _ := m["path"].(string)
		if strings.TrimSpace(id) == "" || strings.TrimSpace(name) == "" {
			return nil, ErrCorruptRegistry
		}
		if seen[id] {
			return nil, ErrCorruptRegistry
		}
		seen[id] = true
		if created != "" && !validISO(created) {
			return nil, ErrCorruptRegistry
		}
		if opened != "" && !validISO(opened) {
			return nil, ErrCorruptRegistry
		}
		out = append(out, Vault{
			ID: id, Name: name, CreatedAt: created, LastOpenedAt: opened,
			Path: path, // reserved for v2, round-trips untouched
		})
	}
	return out, nil
}

func validISO(s string) bool {
	_, err := time.Parse(time.RFC3339Nano, s)
	return err == nil
}

// WriteRegistry persists the registry atomically (tmp + rename — the
// store's own write discipline; the registry is small, but a half-written
// vaults.json must never exist).
func WriteRegistry(root string, reg []Vault) error {
	if reg == nil {
		reg = []Vault{}
	}
	jsonBytes, err := json.MarshalIndent(reg, "", "  ")
	if err != nil {
		return err
	}
	tmp := RegistryPath(root) + ".tmp"
	if err := os.WriteFile(tmp, append(jsonBytes, '\n'), 0o644); err != nil {
		return err
	}
	return os.Rename(tmp, RegistryPath(root))
}

/* ------------------------- active resolution ------------------------- */

// Active returns the vault with the newest lastOpenedAt (the Obsidian
// rule — reopen the last vault). Ties and never-opened vaults fall back to
// the newest createdAt, then the first entry; an empty registry returns "".
func Active(reg []Vault) string {
	if len(reg) == 0 {
		return ""
	}
	best := 0
	for i := 1; i < len(reg); i++ {
		bt, at := parseISO(reg[best].LastOpenedAt), parseISO(reg[i].LastOpenedAt)
		if at.After(bt) {
			best = i
			continue
		}
		if at.Equal(bt) {
			// Same lastOpenedAt (or both zero): the newer creation wins,
			// so a just-created vault becomes active.
			if parseISO(reg[i].CreatedAt).After(parseISO(reg[best].CreatedAt)) {
				best = i
			}
		}
	}
	return reg[best].ID
}

func parseISO(s string) time.Time {
	if t, err := time.Parse(time.RFC3339Nano, s); err == nil {
		return t
	}
	return time.Time{}
}

/* ------------------------- the scan rebuild ------------------------- */

// ScanRebuild rebuilds a registry by walking vaults\: any subfolder that
// holds a clavis-data.json is a vault; the name falls back to the id
// (renamable). Used when vaults.json is damaged — folders are NEVER
// deleted because the registry is broken (the spec's risk 2).
func ScanRebuild(root string, now time.Time) ([]Vault, error) {
	entries, err := os.ReadDir(VaultsRoot(root))
	if err != nil {
		if errors.Is(err, os.ErrNotExist) {
			return nil, nil
		}
		return nil, fmt.Errorf("cannot scan the vaults folder: %w", err)
	}
	reg := make([]Vault, 0, len(entries))
	for _, e := range entries {
		if !e.IsDir() {
			continue
		}
		id := e.Name()
		if _, err := os.Stat(filepath.Join(VaultDir(root, id), "clavis-data.json")); err != nil {
			continue // not a vault (no data file) — leave the folder alone
		}
		reg = append(reg, Vault{
			ID:           id,
			Name:         id, // fallback name, renamable
			CreatedAt:    store.NowISO(now),
			LastOpenedAt: store.NowISO(now),
		})
	}
	sort.Slice(reg, func(i, j int) bool { return reg[i].ID < reg[j].ID })
	return reg, nil
}

/* ------------------------- Ensure (the boot seam) ------------------------- */

// Ensure resolves the data root to the ACTIVE vault folder, migrating or
// creating as needed — the one seam main.go boots through (the spec's
// Migration section):
//
//  1. registry present → resolve by lastOpenedAt; a registry entry whose
//     folder vanished is skipped (the newest live entry wins).
//  2. registry absent + legacy root clavis-data.json → the one-time
//     byte-preserving migration (pre-migration backup FIRST, rollback on
//     any failure, registry written last).
//  3. registry absent + no legacy file (fresh install) → create
//     vaults\<newid>\ directly and register it as "Main" — the legacy root
//     layout is never written again.
//  4. registry damaged → rebuild by scanning vaults\ (folders never
//     deleted); an empty scan is the fresh-install case.
//
// The returned Result.Dir always exists on disk. Store.New(<Dir>) follows.
func Ensure(root string, now time.Time) (*Result, error) {
	reg, err := ReadRegistry(root)
	if err != nil {
		if !errors.Is(err, ErrCorruptRegistry) {
			return nil, err
		}
		/* Damaged registry: rebuild by scan. If the scan finds nothing and
		   a legacy root file exists, fall through to the migration (the
		   pre-v1.23.0 data is still there); otherwise a fresh vault. */
		reg, err = ScanRebuild(root, now)
		if err != nil {
			return nil, err
		}
		if len(reg) > 0 {
			if err := WriteRegistry(root, reg); err != nil {
				return nil, err
			}
			return resolve(root, reg, &Result{Rebuilt: true}), nil
		}
		reg = nil // empty scan → fresh install (or migration) below
	}

	if len(reg) > 0 {
		return resolve(root, reg, &Result{}), nil
	}

	/* No registry (or an empty one). Legacy root file → migrate it; else
	   create the first vault directly. */
	if legacyDataExists(root) {
		return MigrateLegacy(root, now)
	}
	return createFirst(root, now)
}

// resolve picks the active vault and guarantees its folder exists. A
// registry entry whose folder is gone is skipped — never an error (the
// folder may have been removed by hand); if EVERY folder is gone, the
// first entry's folder is recreated as an empty vault folder (the store
// writes the StarterVault into it).
func resolve(root string, reg []Vault, res *Result) *Result {
	active := Active(reg)
	res.Registry = reg
	// Skip entries whose folder no longer exists (newest-opened first).
	for _, v := range orderForResolution(reg, active) {
		if _, err := os.Stat(VaultDir(root, v.ID)); err == nil {
			res.ActiveID = v.ID
			res.Dir = VaultDir(root, v.ID)
			return res
		}
	}
	/* Nothing on disk: recreate the active entry's folder (or the first
	   entry's) — the store's StarterVault lands there; remove-from-list
	   already keeps files, so an empty folder only ever appears when the
	   user deleted it by hand. */
	id := active
	if id == "" {
		id = reg[0].ID
	}
	_ = os.MkdirAll(VaultDir(root, id), 0o755)
	res.ActiveID = id
	res.Dir = VaultDir(root, id)
	return res
}

// orderForResolution walks the registry best-first: the active entry, then
// the rest by newest lastOpenedAt.
func orderForResolution(reg []Vault, active string) []Vault {
	out := make([]Vault, len(reg))
	copy(out, reg)
	sort.SliceStable(out, func(i, j int) bool {
		if out[i].ID == active {
			return true
		}
		if out[j].ID == active {
			return false
		}
		return parseISO(out[i].LastOpenedAt).After(parseISO(out[j].LastOpenedAt))
	})
	return out
}

// createFirst is the fresh-install path: vaults\<newid>\ + registry "Main"
// (the legacy root layout is never written again).
func createFirst(root string, now time.Time) (*Result, error) {
	id := NewID()
	if err := os.MkdirAll(VaultDir(root, id), 0o755); err != nil {
		return nil, fmt.Errorf("cannot create the vault folder: %w", err)
	}
	stamp := store.NowISO(now)
	reg := []Vault{{ID: id, Name: DefaultName, CreatedAt: stamp, LastOpenedAt: stamp}}
	if err := WriteRegistry(root, reg); err != nil {
		return nil, err
	}
	return &Result{Dir: VaultDir(root, id), Registry: reg, ActiveID: id, Created: true}, nil
}

// legacyDataExists reports whether the pre-v1.23.0 root layout is present
// (clavis-data.json directly in the data root).
func legacyDataExists(root string) bool {
	_, err := os.Stat(filepath.Join(root, "clavis-data.json"))
	return err == nil
}
