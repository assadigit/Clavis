#!/usr/bin/env python3
"""RELEASE (v1.56.0, ON THE OWNER'S ORDER ONLY — §125 satisfied by the
order "Release the desktop version if it's ready and everything
finished") — the byte-safe version stamp for the four in-repo places
(the §64/§66/§125/§130/§131/§132/§141/§195 pattern). The fifth place
is the v1.56.0 git tag itself. This round flies the ui-scale feature
(docs/specs/ui-scale.md, S1; DECISIONS §226): the "Interface size"
setting — Small 90% / Normal 100% / Large 110% — in Settings →
Appearance, applying instantly to the manager and the quick popup,
persisted per device (clavis.uiScale localStorage, the clavis.locale
rule), default Normal (today's look unchanged), zero Go changes. Nothing
else rides."""
from pathlib import Path

STAMPS = [
    (Path("app.go"),
     b'const AppVersion = "1.55.0"\n',
     b'const AppVersion = "1.56.0"\n',
     "app.go AppVersion"),
    (Path("build/windows/installer/clavis.nsi"),
     b'!define VERSION "1.55.0"\n',
     b'!define VERSION "1.56.0"\n',
     "clavis.nsi VERSION"),
    (Path("build/winres/info.json"),
     b'"file_version": "1.55.0.0",\n',
     b'"file_version": "1.56.0.0",\n',
     "winres file_version"),
    (Path("build/winres/info.json"),
     b'"product_version": "1.55.0.0"\n',
     b'"product_version": "1.56.0.0"\n',
     "winres product_version"),
    (Path("frontend/src/lib/clavis/types.ts"),
     b'export const APP_VERSION = "1.55.0";\n',
     b'export const APP_VERSION = "1.56.0";\n',
     "types.ts APP_VERSION"),
]

for path, old, new, what in STAMPS:
    data = path.read_bytes()
    count = data.count(old)
    if count != 1:
        raise SystemExit(f"expected exactly one {what} 1.55.0 line in {path}, found {count}")
    patched = data.replace(old, new, 1)
    path.write_bytes(patched)
    check = path.read_bytes()
    assert check == patched and new in check and old not in check
    print(f"{path}: {what} 1.55.0 -> 1.56.0 (byte-safe, 1 replacement)")
