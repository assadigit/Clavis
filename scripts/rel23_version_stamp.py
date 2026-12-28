#!/usr/bin/env python3
"""RELEASE (v1.53.0) — the byte-safe version stamp for the four in-repo
places (the §64/§66/§125/§130/§131/§132/§141/§195 pattern, the rel22 shape:
each stamp touches ONLY the version bytes, verified by git diff + the
release workflow's own guard). The fifth place is the v1.53.0 git tag
itself. This release flies the two-lane build (DECISIONS §196 + §197) plus
the five-item follow-up (DECISIONS §198): the seven-step tray-stability
round (the ghost/double taskbar icon, the dead shortcut, the auto-close
panic family), the Security protocol (the 4th Settings tab, the app lock
with lock screens in both windows + idle re-lock, the CLAVIS-ENC1
encrypted backups with the .cvx suffix), the per-field emoji, the
one-field save-eligibility gate, the trash header's count-only line, and
the document preview's ~2-paragraph Read more."""
from pathlib import Path

STAMPS = [
    (Path("app.go"),
     b'const AppVersion = "1.52.0"\n',
     b'const AppVersion = "1.53.0"\n',
     "app.go AppVersion"),
    (Path("build/windows/installer/clavis.nsi"),
     b'!define VERSION "1.52.0"\n',
     b'!define VERSION "1.53.0"\n',
     "clavis.nsi VERSION"),
    (Path("build/winres/info.json"),
     b'"file_version": "1.52.0.0",\n',
     b'"file_version": "1.53.0.0",\n',
     "winres file_version"),
    (Path("build/winres/info.json"),
     b'"product_version": "1.52.0.0"\n',
     b'"product_version": "1.53.0.0"\n',
     "winres product_version"),
    (Path("frontend/src/lib/clavis/types.ts"),
     b'export const APP_VERSION = "1.52.0";\n',
     b'export const APP_VERSION = "1.53.0";\n',
     "types.ts APP_VERSION"),
]

for path, old, new, what in STAMPS:
    data = path.read_bytes()
    count = data.count(old)
    if count != 1:
        raise SystemExit(f"expected exactly one {what} 1.52.0 line in {path}, found {count}")
    patched = data.replace(old, new, 1)
    path.write_bytes(patched)
    check = path.read_bytes()
    assert check == patched and new in check and old not in check
    print(f"{path}: {what} 1.52.0 -> 1.53.0 (byte-safe, 1 replacement)")
