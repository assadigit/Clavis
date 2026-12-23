#!/usr/bin/env python3
"""UX Round 4 S6 (v1.34.0) — the byte-safe version stamp for the four
in-repo places (the §64/§66/§125/§130/§131/§132/§141 pattern: each patch
touches ONLY the version bytes, tabs and everything else untouched,
verified by git diff + gofmt + the release workflow's own guard). The
fifth place is the v1.34.0 git tag itself."""
from pathlib import Path

STAMPS = [
    (Path("app.go"),
     b'const AppVersion = "1.33.0"\n',
     b'const AppVersion = "1.34.0"\n',
     "app.go AppVersion"),
    (Path("build/windows/installer/clavis.nsi"),
     b'!define VERSION "1.33.0"\n',
     b'!define VERSION "1.34.0"\n',
     "clavis.nsi VERSION"),
    (Path("build/winres/info.json"),
     b'"file_version": "1.33.0.0",\n',
     b'"file_version": "1.34.0.0",\n',
     "winres file_version"),
    (Path("build/winres/info.json"),
     b'"product_version": "1.33.0.0"\n',
     b'"product_version": "1.34.0.0"\n',
     "winres product_version"),
    (Path("frontend/src/lib/clavis/types.ts"),
     b'export const APP_VERSION = "1.33.0";\n',
     b'export const APP_VERSION = "1.34.0";\n',
     "types.ts APP_VERSION"),
]

for path, old, new, what in STAMPS:
    data = path.read_bytes()
    count = data.count(old)
    if count != 1:
        raise SystemExit(f"expected exactly one {what} 1.33.0 line in {path}, found {count}")
    patched = data.replace(old, new, 1)
    path.write_bytes(patched)
    check = path.read_bytes()
    assert check == patched and new in check and old not in check
    print(f"stamped {what} -> 1.34.0")
print("the S6 stamp complete — the fifth place is the v1.34.0 tag itself.")
