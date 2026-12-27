#!/usr/bin/env python3
"""HOTFIX (v1.51.1) — the byte-safe version stamp for the four in-repo
places (the §64/§66/§125/§130/§131/§132/§141/§125-r21 pattern: each patch
touches ONLY the version bytes, tabs and everything else untouched,
verified by git diff + the release workflow's own guard). The fifth place
is the v1.51.1 git tag itself. This hotfix flies the 455.png dark-hairline
fix (DECISIONS §192: the dark --divider steps down #2A3444 → #222C3A)."""
from pathlib import Path

STAMPS = [
    (Path("app.go"),
     b'const AppVersion = "1.51.0"\n',
     b'const AppVersion = "1.51.1"\n',
     "app.go AppVersion"),
    (Path("build/windows/installer/clavis.nsi"),
     b'!define VERSION "1.51.0"\n',
     b'!define VERSION "1.51.1"\n',
     "clavis.nsi VERSION"),
    (Path("build/winres/info.json"),
     b'"file_version": "1.51.0.0",\n',
     b'"file_version": "1.51.1.0",\n',
     "winres file_version"),
    (Path("build/winres/info.json"),
     b'"product_version": "1.51.0.0"\n',
     b'"product_version": "1.51.1.0"\n',
     "winres product_version"),
    (Path("frontend/src/lib/clavis/types.ts"),
     b'export const APP_VERSION = "1.51.0";\n',
     b'export const APP_VERSION = "1.51.1";\n',
     "types.ts APP_VERSION"),
]

for path, old, new, what in STAMPS:
    data = path.read_bytes()
    count = data.count(old)
    if count != 1:
        raise SystemExit(f"expected exactly one {what} 1.51.0 line in {path}, found {count}")
    patched = data.replace(old, new, 1)
    path.write_bytes(patched)
    check = path.read_bytes()
    assert check == patched and new in check and old not in check
    print(f"{path}: {what} 1.51.0 -> 1.51.1 (byte-safe, 1 replacement)")
