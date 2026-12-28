> Agents: read AGENTS.md in the repo root first, and follow it for this whole task.

# At-rest vault encryption — the decision round's audit (the §197 cut, opened)

The security spec (docs/specs/security-protocol.md, "Out of scope, deliberately")
and DECISIONS §197 left the live `clavis-data.json` and the automatic backups
plaintext, naming this round as the owner's separate decision. This audit is the
evidence base for that decision. **Nothing is built here — the owner picks the
lane first.**

## 1. What is plaintext today (the desktop census)

Every byte of the data set sits unencrypted under
`%APPDATA%\Clavis\vaults\<id>\` (per-vault since v1.23.0; the registry
`vaults.json` carries only metadata):

| Surface | Content | Protection today |
|---|---|---|
| `clavis-data.json` | the whole vault — names, values, notes, fields, documents | none (the v1.53.0 lock gates the APP, not the FILE) |
| `backups/clavis-data-*.json` | plaintext snapshots (10 daily + 30-day pre-* + 20 manual, `backups/index.json` kinds) | none |
| `clavis-data.broken-<stamp>` | the corrupt-file snapshot (§4.4 recovery) | none |
| `deletions.json` | tombstones (ids + timestamps only) | none — and content-free, fine |
| `clavis-data.json.tmp-*` | transient atomic-write temps, swept at open | none |

The v1.53.0 security round covered: the app lock (boot-locked, 423 refusals,
redacted verifier — a running-app boundary) and the CLAVIS-ENC1 `.cvx` encrypted
**exports** (a leaves-the-machine boundary). The at-rest file remains the open
gap: anyone with the disk content — an offline disk image, a stolen powered-off
laptop, another admin on the machine, a repair shop — reads every credential
with a text editor.

## 2. The dormant hook and the byte-exact contract

- The payload's `encryption: {enabled:false}` key (model.go:89–92, "the hook
  for a future master password, always off in v1") exists on BOTH twins and is
  **hardcoded false at every normalize build site** (desktop normalize.go:262;
  mobile normalize.ts:111 + :310).
- The mobile's D3 contract is byte-exact: the envelope's plaintext payload IS
  the desktop file. A desktop envelope whose SEALEDNESS is marked by flipping
  the payload's flag would be stripped by the mobile's normalize on re-save —
  the exact §116.2 iconName lockstrip class. **Any sealed build must mark
  sealedness OUTSIDE the payload** (the envelope's own magic/sidecar), keeping
  the payload byte-identical — or ship as a lockstep pair, the §59 fields
  precedent. The outside-the-payload route needs no mobile change.
- The crossing formats are unchanged in every option: the phone reads only
  plaintext `clavis-data.json` (no CLAVIS-ENC1 support exists in the mobile
  repo — verified by grep), and its export emits plaintext
  `clavis-backup-*.json`. Desktop export must keep its plaintext branch as the
  D7 sync path. No option below changes what crosses devices.

## 3. The mobile reference architecture (the proof of pattern)

The twin already solved at-rest (D6/D32/D34/D35): a 32-byte random envelope
key, wrapped by the OS keystore (expo-secure-store,
WHEN_UNLOCKED_THIS_DEVICE_ONLY), never stored unwrapped; AES-256-GCM over the
byte-exact payload, fresh 96-bit nonce per seal, AAD
`clavis-mobile-envelope|1|<schemaVersion>`; `vault/clavis-mobile-envelope`
`{format, envelopeVersion:1, appVersion, nonce, ciphertext}`; **sealed
backups** (same naming/kinds/retention — "a plaintext backup would defeat D6");
`deletions.json` stays plain; the corrupt-recovery walk is desktop-identical
behind the envelope; key loss (D21) is its own screen, never the corruption
banner, envelope left in place for later attempts.

What the desktop ports 1:1 from this: the envelope+wrapper split, sealed
backups, recovery-behind-the-envelope, the key-loss state. What differs: the
wrapper (DPAPI instead of the keystore) and the stakes (the desktop is the
PRIMARY copy; the phone's copy is only as fresh as the last manual export).

## 4. The options (the trade-offs the owner weighs)

**A — DPAPI-bound vault.** A random envelope key sealed with Windows DPAPI
(CryptProtectData, user scope — `x/sys/windows` v0.49.0 is already a
dependency; no new package). The mobile's pattern with a Windows wrapper.
- Format: the live file becomes an envelope (payload = today's byte-exact
  file); backups seal the same way; `deletions.json` plain.
- Daily UX: zero new secrets — the vault opens under the same Windows account
  with no password asked. Survives normal password CHANGES; the installed +
  portable pair share `%APPDATA%` on the SAME machine/user, so both editions
  keep working.
- Fatal weakness: DPAPI user-scope keys die on an admin/tool password RESET,
  a profile rebuild, or a vault moved to another PC (portable-on-two-machines).
  Key loss = the primary copy is gone unless a `.cvx` was exported beforehand —
  a manual proactive step AGENTS §0 says never to rely on.
- Mobile compat: untouched (payload byte-identical; crossings unchanged).

**B — password-bound vault.** The live vault + backups sealed with a
password-derived key (the CLAVIS-ENC1 family at home; PBKDF2 600k).
- Format: same envelope shape, password-bound; the strongest synergy candidate
  with the v1.53.0 lock (one secret unlocks app and file — a spec-level call).
- Daily UX: the boot password is already the lock's flow; nothing new to learn.
- Strength: machine-independent — the file opens on ANY machine with the
  password; the offline attack is bounded only by PBKDF2 600k × the password's
  strength (a user-chosen weak password is weaker than DPAPI's OS binding).
- Fatal weakness: a forgotten password = data gone. §197 already documents the
  lock's no-recovery stance ("delete or reset the vault"); that stance becomes
  catastrophic when the same secret IS the encryption.
- Mobile compat: untouched at the payload/crossing level (same as A).

**C — stay backup-encryption-only (the status quo).** The spec's original cut.
- Nothing changes: no format, no recovery, no mobile risk, zero build.
- The at-rest gap stays: the file and the automatic backups stay readable by
  anyone with the disk. The lock + `.cvx` remain the boundaries. Defensible if
  the threat model is "the machine is mine and I trust its login" — the phone's
  carried/lost/stolen profile was the reason D6 existed there.

**D — A + a password-bound recovery key (the hybrid).** Seal exactly like A
(zero daily friction, OS-bound), and the owner can export a one-time
password-protected RECOVERY KEY (the envelope key wrapped in a CLAVIS-ENC1-
style password envelope) — write-it-down escape for the Windows-reset / new-PC /
portable-move cases; re-seal on the new machine.
- Format: A's envelope + one more small format (the wrapped-key file), and the
  re-seal flows.
- Recovery: corrupt-recovery as today behind the envelope (mobile-proven);
  key-loss gets a real escape hatch instead of "hope for a .cvx".
- Mobile compat: untouched (same as A/B).
- Cost: the largest build — envelope + DPAPI + sealed backups + recovery-key
  export/import + re-seal + the key-loss screen. Multi-session per AGENTS §3.

## 5. The sub-decisions any sealed build must settle (spec-level, after the pick)

1. **Sealedness marker outside the payload** (envelope magic/sidecar) — the
   recommended route, no mobile change, no lockstep pair. Flipping the payload's
   `encryption.enabled` is the alternative and forces a lockstep release.
2. **Older-build refusal semantics:** an older Clavis finding an envelope file
   must NOT trigger the corrupt-file auto-recovery (that path restores from
   backups or starts FRESH — data loss); it needs a "sealed by a newer
   Clavis" refusal, the read-only lesson generalized.
3. **The automatic backups seal too** (mobile D35 — a plaintext backup folder
   defeats the purpose). Consequence for the owner's habit: "copy a daily
   backup straight into the phone" becomes "export → import" (the documented D7
   path either way).
4. **Per-vault opt-in vs seal-all:** sealing is per-vault
   (`vaults\<id>\`); opt-in (new vaults ask; existing vaults seal on first open
   — one-way) vs a seal-all migration. Recommend opt-in: reversible until the
   owner chooses per vault.
5. **The lock stays a lock:** keep the app-lock verifier inside the sealed
   payload as today — the seal and the lock remain independent layers
   (especially under B, where coupling one secret to both must be weighed
   explicitly).

## 6. Recommendation

**D.** A's zero-friction at-rest protection with a real recovery path for the
primary copy — the only option whose worst case (Windows reset / new PC) is a
recoverable event rather than data loss. A is the runner-up if the owner wants
the smaller build and accepts the proactive-`.cvx` discipline; B's one-secret
elegance is real but its forgotten-password failure mode is the worst of the
four for a primary copy; C stays the honest default until this round says
otherwise.
