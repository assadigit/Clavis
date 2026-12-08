#!/usr/bin/env python3
"""M6 (v1.23.0) — the byte-safe version stamp for app.go (the §63 pattern;
the ad51df3 lesson: the patch touches ONLY the AppVersion line, tabs and
file bytes elsewhere untouched, verified by git diff + gofmt)."""
from pathlib import Path

APP = Path("app.go")
OLD = b'const AppVersion = "1.22.0"\n'
NEW = b'const AppVersion = "1.23.0"\n'

data = APP.read_bytes()
count = data.count(OLD)
if count != 1:
    raise SystemExit(f"expected exactly one AppVersion 1.22.0 line, found {count}")
patched = data.replace(OLD, NEW, 1)
APP.write_bytes(patched)

# verify: only that line differs, and the file's tabs survive
check = APP.read_bytes()
assert check == patched and NEW in check and OLD not in check
print("app.go: AppVersion 1.22.0 -> 1.23.0 (byte-safe, 1 replacement)")
