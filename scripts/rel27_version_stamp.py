#!/usr/bin/env python3
"""RELEASE v1.59.0 (ON THE OWNER'S ORDER — their A at the UX Round 17 close, 2027-01-02: "release
as v1.59.0 now") — the byte-safe version stamp for the
four in-repo places (the §64/§125/§130/§132/§141/§195/§212/§228 pattern).
The fifth place is the v1.59.0 git tag itself, pushed after CI is green on
the stamped main. This round flies UX Round 17's desktop
half (docs/specs/ux-round-17.md; DECISIONS §236–§240) — the 98×98 editor
icon box + the size ladder, the icon/emoji parity, the white-space trim
with the white paper transparent (the owner's order, both apps), the
Tapsi orphan resolved, pin = always-on-top in every sort mode with the
cap of five, and folders carrying icons. The §228 addendum's sixth and seventh seats — scripts/
RELEASE_TITLE.md and scripts/RELEASE_NOTES.md — are REPLACED by this
flight (they ride in the tagged tree; a missed pair publishes the
previous round's title again). Nothing else rides."""
from pathlib import Path

STAMPS = [
    (Path("app.go"),
     b'const AppVersion = "1.58.0"\n',
     b'const AppVersion = "1.59.0"\n',
     "app.go AppVersion"),
    (Path("build/windows/installer/clavis.nsi"),
     b'!define VERSION "1.58.0"\n',
     b'!define VERSION "1.59.0"\n',
     "clavis.nsi VERSION"),
    (Path("build/winres/info.json"),
     b'"file_version": "1.58.0.0",\n',
     b'"file_version": "1.59.0.0",\n',
     "winres file_version"),
    (Path("build/winres/info.json"),
     b'"product_version": "1.58.0.0"\n',
     b'"product_version": "1.59.0.0"\n',
     "winres product_version"),
    (Path("frontend/src/lib/clavis/types.ts"),
     b'export const APP_VERSION = "1.58.0";\n',
     b'export const APP_VERSION = "1.59.0";\n',
     "types.ts APP_VERSION"),
]

for path, old, new, what in STAMPS:
    data = path.read_bytes()
    count = data.count(old)
    if count != 1:
        raise SystemExit(f"expected exactly one {what} 1.58.0 line in {path}, found {count}")
    patched = data.replace(old, new, 1)
    path.write_bytes(patched)
    check = path.read_bytes()
    assert check == patched and new in check and old not in check
    print(f"{path}: {what} 1.58.0 -> 1.59.0 (byte-safe, 1 replacement)")
