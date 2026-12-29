#!/usr/bin/env python3
"""RELEASE (v1.54.4, ON THE OWNER'S ORDER ONLY — §125) — the byte-safe
version stamp for the four in-repo places (the §64/§66/§125/§130/§131/
§132/§141/§195 pattern, the hf1/hf3/hf4/hf5/hf6 hotfix shape: each stamp
touches ONLY the version bytes, verified by git diff + the release
workflow's own guard). The fifth place is the v1.54.4 git tag itself.
This hotfix flies the auto-close crash fix (the crash-fix spec):
realAccess{}.ReadText() passed GlobalSize's BYTE count to
WideCharToMultiByte as a UTF-16 UNIT count (a read of ~2× the block,
past its end — the access violation that closed the app; since v1.29.0)
and only 6 of the function's 8 arguments (uninitialized stack slots).
Even without the crash the read-back never matched the payload, so the
60 s auto-clear never cleared anything. The fix converts size/2 units,
passes all 8 arguments, cuts at the first NUL, and locks the OS thread
across every clipboard open→close. Plus the crash capture (Clavis-
crash.log). Nothing else rides."""
from pathlib import Path

STAMPS = [
    (Path("app.go"),
     b'const AppVersion = "1.54.3"\n',
     b'const AppVersion = "1.54.4"\n',
     "app.go AppVersion"),
    (Path("build/windows/installer/clavis.nsi"),
     b'!define VERSION "1.54.3"\n',
     b'!define VERSION "1.54.4"\n',
     "clavis.nsi VERSION"),
    (Path("build/winres/info.json"),
     b'"file_version": "1.54.3.0",\n',
     b'"file_version": "1.54.4.0",\n',
     "winres file_version"),
    (Path("build/winres/info.json"),
     b'"product_version": "1.54.3.0"\n',
     b'"product_version": "1.54.4.0"\n',
     "winres product_version"),
    (Path("frontend/src/lib/clavis/types.ts"),
     b'export const APP_VERSION = "1.54.3";\n',
     b'export const APP_VERSION = "1.54.4";\n',
     "types.ts APP_VERSION"),
]

for path, old, new, what in STAMPS:
    data = path.read_bytes()
    count = data.count(old)
    if count != 1:
        raise SystemExit(f"expected exactly one {what} 1.54.3 line in {path}, found {count}")
    patched = data.replace(old, new, 1)
    path.write_bytes(patched)
    check = path.read_bytes()
    assert check == patched and new in check and old not in check
    print(f"{path}: {what} 1.54.3 -> 1.54.4 (byte-safe, 1 replacement)")
