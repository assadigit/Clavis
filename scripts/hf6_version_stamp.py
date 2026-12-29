#!/usr/bin/env python3
"""RELEASE (v1.54.3, ON THE OWNER'S ORDER ONLY — §125) — the byte-safe
version stamp for the four in-repo places (the §64/§66/§125/§130/§131/
§132/§141/§195 pattern, the hf1/hf3/hf4/hf5 hotfix shape: each stamp
touches ONLY the version bytes, verified by git diff + the release
workflow's own guard). The fifth place is the v1.54.3 git tag itself.
This hotfix flies the §210 root-cause fix the v1.54.2 stack photograph
named: main() booted the vault controller with a NIL store (SetupVaults
ran before the real store was wired), the boot list panicked on it
inside the controller's mutex, net/http recovered the panic and the
goroutine died holding the lock — every vault verb dead-ended on every
real boot since v1.23.0. The fix passes the store through the parameter
+ the mutex windows can no longer be poisoned by a panic. Nothing else
rides."""
from pathlib import Path

STAMPS = [
    (Path("app.go"),
     b'const AppVersion = "1.54.2"\n',
     b'const AppVersion = "1.54.3"\n',
     "app.go AppVersion"),
    (Path("build/windows/installer/clavis.nsi"),
     b'!define VERSION "1.54.2"\n',
     b'!define VERSION "1.54.3"\n',
     "clavis.nsi VERSION"),
    (Path("build/winres/info.json"),
     b'"file_version": "1.54.2.0",\n',
     b'"file_version": "1.54.3.0",\n',
     "winres file_version"),
    (Path("build/winres/info.json"),
     b'"product_version": "1.54.2.0"\n',
     b'"product_version": "1.54.3.0"\n',
     "winres product_version"),
    (Path("frontend/src/lib/clavis/types.ts"),
     b'export const APP_VERSION = "1.54.2";\n',
     b'export const APP_VERSION = "1.54.3";\n',
     "types.ts APP_VERSION"),
]

for path, old, new, what in STAMPS:
    data = path.read_bytes()
    count = data.count(old)
    if count != 1:
        raise SystemExit(f"expected exactly one {what} 1.54.2 line in {path}, found {count}")
    patched = data.replace(old, new, 1)
    path.write_bytes(patched)
    check = path.read_bytes()
    assert check == patched and new in check and old not in check
    print(f"{path}: {what} 1.54.2 -> 1.54.3 (byte-safe, 1 replacement)")
