#!/usr/bin/env python3
"""RELEASE (v1.54.0) — the byte-safe version stamp for the four in-repo
places (the §64/§66/§125/§130/§131/§132/§141/§195 pattern, the rel22/rel23
shape: each stamp touches ONLY the version bytes, verified by git diff + the
release workflow's own guard). The fifth place is the v1.54.0 git tag
itself. This release flies the at-rest vault encryption round
(DECISIONS §200–§204): the CLAVIS-VAULT1 envelope (internal/vaultcrypto —
AES-256-GCM under a DPAPI-wrapped key, a fresh nonce per write), the store
integration (the magic-sniff load, the three sealed states kept distinct —
key loss is never the corruption banner — sealed writes + sealed backups,
the older-build refusal), the service verbs (vaultSeal/Commit/Cancel,
vaultUnseal, vaultRecover, vaultRecoveryKeyExport) with the real-DPAPI pins
on windows-latest CI, the Security tab's third card ("Vault encryption") +
the seal choreography's two screens + the re-export + the unseal confirm +
the key-loss screen in both windows, the §202 .cvx binary-read fix, and the
§205 unseal-dialog copy fix (the re-seal rule said out loud). Nothing else
rides (DECISIONS §206)."""
from pathlib import Path

STAMPS = [
    (Path("app.go"),
     b'const AppVersion = "1.53.0"\n',
     b'const AppVersion = "1.54.0"\n',
     "app.go AppVersion"),
    (Path("build/windows/installer/clavis.nsi"),
     b'!define VERSION "1.53.0"\n',
     b'!define VERSION "1.54.0"\n',
     "clavis.nsi VERSION"),
    (Path("build/winres/info.json"),
     b'"file_version": "1.53.0.0",\n',
     b'"file_version": "1.54.0.0",\n',
     "winres file_version"),
    (Path("build/winres/info.json"),
     b'"product_version": "1.53.0.0"\n',
     b'"product_version": "1.54.0.0"\n',
     "winres product_version"),
    (Path("frontend/src/lib/clavis/types.ts"),
     b'export const APP_VERSION = "1.53.0";\n',
     b'export const APP_VERSION = "1.54.0";\n',
     "types.ts APP_VERSION"),
]

for path, old, new, what in STAMPS:
    data = path.read_bytes()
    count = data.count(old)
    if count != 1:
        raise SystemExit(f"expected exactly one {what} 1.53.0 line in {path}, found {count}")
    patched = data.replace(old, new, 1)
    path.write_bytes(patched)
    check = path.read_bytes()
    assert check == patched and new in check and old not in check
    print(f"{path}: {what} 1.53.0 -> 1.54.0 (byte-safe, 1 replacement)")
