> Agents: read AGENTS.md in the repo root first, and follow it for this whole task.

# At-rest vault encryption — spec (v1, awaiting build; the owner picked lane D)

**Owner's pick (2026-12-28, this round):** **D — the DPAPI-bound vault with a
password-bound recovery key** (the audit's recommendation,
docs/audits/2026-12-28-at-rest-vault-encryption.md). Zero daily friction — the
vault opens under the Windows account with no new password — and the one-time
recovery key makes a Windows reset / new PC / portable move a recoverable
event, not data loss. The evidence base and the rejected lanes (A DPAPI-only,
B password-bound, C status quo) are in the audit and DECISIONS §200.

## Goal

The live vault and its automatic backups stop being plaintext on disk, with
the mobile twin untouched: the payload stays the byte-exact
`clavis-data.json` (D3), the crossings (export/import) stay plaintext `.json`
(D7), and a lost machine is survivable through a recovery key the owner holds.

## The design

### 1. The envelope — `internal/vaultcrypto` (new module)

```
CLAVIS-VAULT1\n
{"v":1,"wrap":"dpapi","key":"<base64 DPAPI blob>","nonce":"<hex>"}\n
<AES-256-GCM ciphertext>
```

- **Payload** = today's exact `clavis-data.json` bytes (the store's own
  `marshalVault` output — byte-identical to a plaintext write of the same
  data; pinned by test).
- **Key** = 32 bytes crypto/rand, one per vault, generated at seal, NEVER
  written unwrapped anywhere.
- **DPAPI wrap** = `CryptProtectData` user scope (never LOCAL_MACHINE — other
  accounts must not read it). The blob rides the header base64.
  `golang.org/x/sys/windows` v0.49.0 is already a dependency — no new package.
- **Nonce** = fresh 96 bits per seal/write (every save re-seals; never reused,
  pinned).
- **AAD** = magic + the canonical header line (the CLAVIS-ENC1 discipline: a
  tampered/downgraded header fails the tag).
- **File name stays `clavis-data.json`.** Sealedness is detected by sniffing
  the magic at load; the folder contract (`clavis-data.json` + `backups\` +
  `deletions.json` + `clavis.lock`) and every backup name stay as today. The
  marker lives OUTSIDE the payload — the payload's `encryption:{enabled:false}`
  hook stays dormant forever (flipping it would force a lockstep mobile pair;
  the mobile hardcodes false at both normalize sites — the §116.2 strip class).
- `deletions.json` stays plain (ids + timestamps — content-free, the mobile's
  own D35 reasoning).

### 2. The wrapper seam (the §191 Windows lesson, built in)

`vaultcrypto` defines a `KeyWrap` interface (wrap/unwrap bytes). The real DPAPI
implementation lives behind a `GOOS=windows` build tag; host-side tests run a
fake. The pure envelope (seal/open/AAD/nonce) is table-tested everywhere;
the DPAPI pins run on windows-latest CI for real — the product platform owns
the platform-bound gates.

### 3. Store integration (the load/write paths)

- **Load:** read file → magic sniff → sealed: DPAPI-unwrap + GCM-open +
  `parseVault` (the byte-exact payload) → today's path (migration, read-only,
  tombstones). Plaintext files load exactly as today (old vaults, hand-edited
  files — zero change).
- **Unwrap failure (DPAPI) = the key-loss state**, never the corruption
  banner (the mobile's D21 rule): a distinct state — "this vault was sealed
  under a different Windows account/machine — use your recovery key" — with
  the envelope left in place for later attempts.
- **GCM tag failure with a working key = corruption** → today's §4.4 recovery
  walk, which now opens each sealed backup (unwrap + open + parse) and
  restores the first valid one; the broken snapshot keeps the envelope bytes.
- **Sealed writes:** the same atomic tmp+fsync+rename over `clavis-data.json`
  with a fresh nonce per write. `backupLocked` writes sealed snapshots with
  today's names/kinds/retention (a plaintext backup would defeat the purpose —
  mobile D35). `backups/index.json` stays plain.
- **Older-build refusal:** a build without vaultcrypto finding a sealed vault
  (or this build finding `v>1`) must REFUSE with "this vault was sealed by a
  newer Clavis — update to open it" — never the corrupt-recovery path (whose
  fresh-start fallback is data loss). The read-only lesson generalized.
- **Older PLAINTEXT vaults on a newer build:** unchanged.

### 4. The recovery key (the D lane's escape hatch)

- Format: a CLAVIS-ENC1 file (the existing, table-tested envelope) whose
  payload is `{"v":1,"vaultID":"<id>","key":"<base64 envelope key>"}` —
  password-bound, `.cvx` suffix, custom-or-generated password (the Data tab's
  exact UX: shown once, copy button, "store it now", never persisted).
- **Mandatory at seal time** — the one-way door does not open without the
  escape hatch on disk. Choreography (the service owns the state, the shell
  owns the dialogs):
  1. `vaultSeal(password | "generate")` — Go generates the key + the recovery
     password in memory, holds a pending-seal, returns the password ONCE
     (generated case) for the write-down screen.
  2. The shell saves the recovery file through the Windows save dialog
     (the `ExportSave` seam). A save failure aborts the seal.
  3. `vaultSealCommit` — only after (2): write the envelope over
     `clavis-data.json` (atomic) + seal every future write. A cancel anywhere
     discards the pending state; the vault stays plaintext (retryable).
  No plaintext pre-seal backup is written (it would defeat the purpose); the
  recovery file IS the safety net. If (3) crashes, the plaintext file is intact
  (retry); the recovery file alone is harmless.
- **Recovery (key loss / new PC):** at the key-loss screen or Settings →
  Security → "Open a sealed vault with a recovery key": pick the vault folder +
  the recovery file + its password → CLAVIS-ENC1-open → the vaultID must match
  (a clear "this key belongs to another vault" refusal otherwise) → GCM-open
  verifies the key → **re-wrap the SAME envelope key with the local DPAPI** →
  the vault opens sealed on this machine. The recovery password itself never
  becomes the vault's key.
- **Re-export** the recovery key anytime while the vault opens locally
  (rotate the password, print a spare).
- **Unseal** (deliberate): decrypt back to a plaintext `clavis-data.json`
  behind a confirm dialog — the owner's right to downgrade; the recovery file
  stays valid.

### 5. Opt-in per vault, the Security tab's third card

- Sealing is per vault (`vaults\<id>\`), opt-in: existing vaults stay
  plaintext until the owner seals them; the card shows the active vault's
  state ("Plaintext" + Seal CTA / "Sealed — this Windows account" + recovery
  re-export + unseal). New-vault creation may offer the choice (build's call,
  cosmetic).
- The vaults.json registry stays metadata-only and plain (no secrets, as
  today). The state envelope grows only `vaultSealed bool` (metadata,
  redaction-safe).
- **The lock stays independent** (audit §5.5): the app-lock verifier lives
  inside the sealed payload exactly as today; boot = transparent unseal, then
  the v1.53.0 boot-lock gate as-is. The seal and the lock never share a
  secret. While locked, the 423 refusals are unchanged (they sit above the
  store).

### 6. The mobile twin — zero changes (a hard invariant)

The mobile repo is untouched: the payload stays byte-exact `clavis-data.json`
(pinned: `ReadVaultBytes` from a sealed vault ≡ the plaintext write of the
same data), the export path keeps its plaintext branch (the phone reads only
plaintext `.json`; it has no CLAVIS-ENC1 support — audit §2), and the phone's
own envelope is its own lane. No lockstep release.

## Out of scope (this spec, deliberately)

- The mobile repo, in any shape (D3/D6/D7 verified by desktop-side pins only).
- Flipping the payload's `encryption` flag (stays `{enabled:false}` forever;
  sealedness lives in the envelope magic).
- Seal-all forced migration, per-vault locks, biometrics, key rotation
  schedules (a future `v:2` envelope owns those).
- The version stamp / release — §125: the owner orders the flight.

## Step-by-step plan (sessions per AGENTS §3; each ends green and pushed)

**S1 — the core:** `internal/vaultcrypto` (envelope + KeyWrap seam + DPAPI
behind the windows tag + the CLAVIS-ENC1 recovery payload) · store integration
(magic-sniff load, key-loss state, sealed writes/backups/recovery walk,
older-build refusal) · the service verbs (`vaultSeal`/`vaultSealCommit`/
`vaultUnseal`/`vaultRecover`/`vaultRecoveryKeyExport` + `vaultSealed` in the
state) · Go gates + windows-latest CI running the DPAPI pins.
**S2 — the owner flows:** the Security tab's third card (en+fa keys), the seal
flow's two screens (write-down + confirm), the recovery flow, the key-loss
screen, wrong-password shake, unseal confirm · FE pins · the full six-gate set.
**S3 — wrap-up:** the docs close (HANDOFF/CHANGELOG/DECISIONS), the
smoke-test checklist for the owner (seal → reboot → opens silently; the
recovery round-trip on the same machine simulating key loss by re-sealing
from the file; the phone round-trip: export from a sealed vault → phone import
→ byte-exact), release-readiness. The release itself waits for the owner's
order.

## Done criteria

- [ ] vaultcrypto table tests: round-trip, tampered ciphertext, tampered
      header (AAD), wrong wrap, nonce freshness across many writes, the
      recovery-payload round-trip — green host-side with the fake wrapper.
- [ ] windows-latest CI runs the real DPAPI pins (wrap/unwrap, sealed
      load+save, backup walk, key-loss state) — green (§191: the product
      platform owns the platform gates).
- [ ] The byte-exactness pin: a sealed vault's `ReadVaultBytes` ≡ the
      plaintext twin's — the D3 guarantee, test-pinned.
- [ ] The older-build refusal pin (a v>1 envelope + a sealed vault seen by a
      no-vaultcrypto loader shape) — never the recovery path.
- [ ] The seal choreography pins: no commit without the recovery file
      (abort cases), cancel discards, crash between (2) and (3) leaves the
      plaintext intact.
- [ ] The recovery pins: matching vaultID opens + re-seals locally; a
      foreign vaultID refuses by name; a wrong recovery password fails safe.
- [ ] FE pins: the third card's two states, the write-down screen's
      once-shown password, the recovery flow, the key-loss screen — and the
      full six frontend gates + the Go gates green on the final tree.
- [ ] No mobile-repo change (verified by diff at close; DECISIONS entry).
