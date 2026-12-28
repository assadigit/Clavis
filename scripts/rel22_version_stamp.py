#!/usr/bin/env python3
"""RELEASE (v1.52.0) — the byte-safe version stamp for the four in-repo
places (the §64/§66/§125/§130/§131/§132/§141 pattern, the hf3 shape: each
stamp touches ONLY the version bytes, verified by git diff + the release
workflow's own guard). The fifth place is the v1.52.0 git tag itself.
This release flies the eight-reports round's five fixes (DECISIONS §194):
the rich editors breathe, the dark corner wedges, the named copy feedback,
the Shared view's one-click Unshare, and the folders round (contents
view + clickable heading + the capped sidebar list)."""
from pathlib import Path

STAMPS = [
    (Path("app.go"),
     b'const AppVersion = "1.51.1"\n',
     b'const AppVersion = "1.52.0"\n',
     "app.go AppVersion"),
    (Path("build/windows/installer/clavis.nsi"),
     b'!define VERSION "1.51.1"\n',
     b'!define VERSION "1.52.0"\n',
     "clavis.nsi VERSION"),
    (Path("build/winres/info.json"),
     b'"file_version": "1.51.1.0",\n',
     b'"file_version": "1.52.0.0",\n',
     "winres file_version"),
    (Path("build/winres/info.json"),
     b'"product_version": "1.51.1.0"\n',
     b'"product_version": "1.52.0.0"\n',
     "winres product_version"),
    (Path("frontend/src/lib/clavis/types.ts"),
     b'export const APP_VERSION = "1.51.1";\n',
     b'export const APP_VERSION = "1.52.0";\n',
     "types.ts APP_VERSION"),
]

for path, old, new, what in STAMPS:
    data = path.read_bytes()
    count = data.count(old)
    if count != 1:
        raise SystemExit(f"expected exactly one {what} 1.51.1 line in {path}, found {count}")
    patched = data.replace(old, new, 1)
    path.write_bytes(patched)
    check = path.read_bytes()
    assert check == patched and new in check and old not in check
    print(f"{path}: {what} 1.51.1 -> 1.52.0 (byte-safe, 1 replacement)")
