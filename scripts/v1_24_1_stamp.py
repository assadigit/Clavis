#!/usr/bin/env python3
"""§69 / v1.24.1 (the govulncheck round) — the byte-safe stamps: go.mod's
toolchain 1.27.4 → 1.27.5 (the 5 Go stdlib advisories are fixed in 1.27.5;
CI's setup-go reads go-version-file, so the directive is the whole fix) and
the version 1.24.0 → 1.24.1 in the four in-repo places (the §64 pattern:
each patch touches ONLY its bytes, verified by git diff + gofmt)."""
from pathlib import Path

STAMPS = [
    (Path("go.mod"),
     b"go 1.27.4\n",
     b"go 1.27.5\n",
     "go.mod toolchain"),
    (Path("app.go"),
     b'const AppVersion = "1.24.0"\n',
     b'const AppVersion = "1.24.1"\n',
     "app.go AppVersion"),
    (Path("build/windows/installer/clavis.nsi"),
     b'!define VERSION "1.24.0"\n',
     b'!define VERSION "1.24.1"\n',
     "clavis.nsi VERSION"),
    (Path("build/winres/info.json"),
     b'"file_version": "1.24.0.0",\n',
     b'"file_version": "1.24.1.0",\n',
     "winres file_version"),
    (Path("build/winres/info.json"),
     b'"product_version": "1.24.0.0"\n',
     b'"product_version": "1.24.1.0"\n',
     "winres product_version"),
    (Path("frontend/src/lib/clavis/types.ts"),
     b'export const APP_VERSION = "1.24.0";\n',
     b'export const APP_VERSION = "1.24.1";\n',
     "types.ts APP_VERSION"),
]

for path, old, new, what in STAMPS:
    data = path.read_bytes()
    count = data.count(old)
    if count != 1:
        raise SystemExit(f"expected exactly one {what} line in {path}, found {count}")
    patched = data.replace(old, new, 1)
    path.write_bytes(patched)
    check = path.read_bytes()
    assert check == patched and new in check and old not in check
    print(f"{path}: {what} -> {new.decode().strip()} (byte-safe, 1 replacement)")
