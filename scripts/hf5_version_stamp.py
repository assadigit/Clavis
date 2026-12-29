#!/usr/bin/env python3
"""RELEASE (v1.54.2, ON THE OWNER'S ORDER ONLY — §125) — the byte-safe
version stamp for the four in-repo places (the §64/§66/§125/§130/§131/
§132/§141/§195 pattern, the hf1/hf3/hf4 hotfix shape: each stamp touches
ONLY the version bytes, verified by git diff + the release workflow's
own guard). The fifth place is the v1.54.2 git tag itself. This hotfix
flies the stuck-verb photograph: the v1.54.1 report localized the create
hang to INSIDE the controller half (stuck with `last=` empty, twice,
deterministic) with every line of that path read and bounded — so the
stuck trace now dumps every goroutine stack into a Clavis-stacks.txt
sidecar beside Clavis.log (the next report names the exact blocked
line), and the controller half of create/switch answers an honest
refusal after 20 s instead of hanging the dialog's button forever
(resilience, not a fix — DECISIONS §209). Nothing else rides."""
from pathlib import Path

STAMPS = [
    (Path("app.go"),
     b'const AppVersion = "1.54.1"\n',
     b'const AppVersion = "1.54.2"\n',
     "app.go AppVersion"),
    (Path("build/windows/installer/clavis.nsi"),
     b'!define VERSION "1.54.1"\n',
     b'!define VERSION "1.54.2"\n',
     "clavis.nsi VERSION"),
    (Path("build/winres/info.json"),
     b'"file_version": "1.54.1.0",\n',
     b'"file_version": "1.54.2.0",\n',
     "winres file_version"),
    (Path("build/winres/info.json"),
     b'"product_version": "1.54.1.0"\n',
     b'"product_version": "1.54.2.0"\n',
     "winres product_version"),
    (Path("frontend/src/lib/clavis/types.ts"),
     b'export const APP_VERSION = "1.54.1";\n',
     b'export const APP_VERSION = "1.54.2";\n',
     "types.ts APP_VERSION"),
]

for path, old, new, what in STAMPS:
    data = path.read_bytes()
    count = data.count(old)
    if count != 1:
        raise SystemExit(f"expected exactly one {what} 1.54.1 line in {path}, found {count}")
    patched = data.replace(old, new, 1)
    path.write_bytes(patched)
    check = path.read_bytes()
    assert check == patched and new in check and old not in check
    print(f"{path}: {what} 1.54.1 -> 1.54.2 (byte-safe, 1 replacement)")
