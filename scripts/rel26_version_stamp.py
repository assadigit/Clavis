#!/usr/bin/env python3
"""RELEASE v1.58.0 (ON THE OWNER'S ORDER — their A at the S2 close: fly the
unreleased main as the next version) — the byte-safe version stamp for the
four in-repo places (the §64/§125/§130/§132/§141/§195/§212/§228 pattern).
The fifth place is the v1.58.0 git tag itself, pushed after CI is green on
the stamped main. This round flies the clipboard history (docs/specs/
clipboard-history.md, S1 + S2; DECISIONS §230–§231) — the Settings →
General switch (off by default, per PC, never the vault) and the mini
window's Ctrl+H list (newest first, preview + how long ago, Enter/click
copies, Esc/Backspace back, Clear all) — plus the RTL small round's two
Farsi fixes (DECISIONS §232: the switched-on toggle's knob and the back
arrow). The §228 addendum's sixth and seventh seats — scripts/
RELEASE_TITLE.md and scripts/RELEASE_NOTES.md — are REPLACED by this
flight (they ride in the tagged tree; a missed pair publishes the
previous round's title again). Nothing else rides."""
from pathlib import Path

STAMPS = [
    (Path("app.go"),
     b'const AppVersion = "1.57.0"\n',
     b'const AppVersion = "1.58.0"\n',
     "app.go AppVersion"),
    (Path("build/windows/installer/clavis.nsi"),
     b'!define VERSION "1.57.0"\n',
     b'!define VERSION "1.58.0"\n',
     "clavis.nsi VERSION"),
    (Path("build/winres/info.json"),
     b'"file_version": "1.57.0.0",\n',
     b'"file_version": "1.58.0.0",\n',
     "winres file_version"),
    (Path("build/winres/info.json"),
     b'"product_version": "1.57.0.0"\n',
     b'"product_version": "1.58.0.0"\n',
     "winres product_version"),
    (Path("frontend/src/lib/clavis/types.ts"),
     b'export const APP_VERSION = "1.57.0";\n',
     b'export const APP_VERSION = "1.58.0";\n',
     "types.ts APP_VERSION"),
]

for path, old, new, what in STAMPS:
    data = path.read_bytes()
    count = data.count(old)
    if count != 1:
        raise SystemExit(f"expected exactly one {what} 1.57.0 line in {path}, found {count}")
    patched = data.replace(old, new, 1)
    path.write_bytes(patched)
    check = path.read_bytes()
    assert check == patched and new in check and old not in check
    print(f"{path}: {what} 1.57.0 -> 1.58.0 (byte-safe, 1 replacement)")
