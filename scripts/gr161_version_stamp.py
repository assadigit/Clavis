#!/usr/bin/env python3
"""The green-rebrand round §161's release (v1.36.0) — the byte-safe version
stamp for the four in-repo places (the §64/§66/§125/§130/§131/§132/§141
pattern: each patch touches ONLY the version bytes, tabs and everything
else untouched, verified by git diff + the release workflow's own guard).
The fifth place is the v1.36.0 git tag itself."""
from pathlib import Path

STAMPS = [
    (Path("app.go"),
     b'const AppVersion = "1.35.1"\n',
     b'const AppVersion = "1.36.0"\n',
     "app.go AppVersion"),
    (Path("build/windows/installer/clavis.nsi"),
     b'!define VERSION "1.35.1"\n',
     b'!define VERSION "1.36.0"\n',
     "clavis.nsi VERSION"),
    (Path("build/winres/info.json"),
     b'"file_version": "1.35.1.0",\n',
     b'"file_version": "1.36.0.0",\n',
     "winres file_version"),
    (Path("build/winres/info.json"),
     b'"product_version": "1.35.1.0"\n',
     b'"product_version": "1.36.0.0"\n',
     "winres product_version"),
    (Path("frontend/src/lib/clavis/types.ts"),
     b'export const APP_VERSION = "1.35.1";\n',
     b'export const APP_VERSION = "1.36.0";\n',
     "types.ts APP_VERSION"),
]

for path, old, new, label in STAMPS:
    data = path.read_bytes()
    if data.count(old) != 1:
        raise SystemExit(f"REFUSING: {label}: expected exactly one {old!r} in {path}")
    path.write_bytes(data.replace(old, new))
    print(f"stamped: {label}")
