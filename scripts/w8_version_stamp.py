#!/usr/bin/env python3
"""§131 (v1.30.2) — the byte-safe version stamp for the four in-repo places
(the §64/§66/§125/§130 pattern, modeled on scripts/w7_version_stamp.py:
each patch touches ONLY the version bytes, tabs and everything else
untouched, verified by git diff + gofmt). The fifth place is the v1.30.2
git tag itself."""
from pathlib import Path

STAMPS = [
    # (file, old bytes, new bytes, what)
    (Path("app.go"),
     b'const AppVersion = "1.30.1"\n',
     b'const AppVersion = "1.30.2"\n',
     "app.go AppVersion"),
    (Path("build/windows/installer/clavis.nsi"),
     b'!define VERSION "1.30.1"\n',
     b'!define VERSION "1.30.2"\n',
     "clavis.nsi VERSION"),
    (Path("build/winres/info.json"),
     b'"file_version": "1.30.1.0",\n',
     b'"file_version": "1.30.2.0",\n',
     "winres file_version"),
    (Path("build/winres/info.json"),
     b'"product_version": "1.30.1.0"\n',
     b'"product_version": "1.30.2.0"\n',
     "winres product_version"),
    (Path("frontend/src/lib/clavis/types.ts"),
     b'export const APP_VERSION = "1.30.1";\n',
     b'export const APP_VERSION = "1.30.2";\n',
     "types.ts APP_VERSION"),
]

for path, old, new, what in STAMPS:
    data = path.read_bytes()
    count = data.count(old)
    if count != 1:
        raise SystemExit(f"expected exactly one {what} 1.30.1 line in {path}, found {count}")
    patched = data.replace(old, new, 1)
    path.write_bytes(patched)
    check = path.read_bytes()
    assert check == patched and new in check and old not in check
    print(f"stamped {what} -> 1.30.2")
print("the §131 stamp complete (the fifth place is the v1.30.2 tag).")
