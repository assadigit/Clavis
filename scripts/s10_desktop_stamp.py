#!/usr/bin/env python3
"""S10 desktop stamp: 1.30.3 -> 1.31.0 in the four file places (the fifth is the tag).
Byte-safe: exactly-once asserts; app.go edited as raw bytes so tabs survive."""
import pathlib

ROOT = pathlib.Path("/home/z/my-project/repos/Clavis")

def sub(path, pairs, binary=False):
    p = ROOT / path
    src = p.read_bytes() if binary else p.read_text()
    for old, new in pairs:
        o = old.encode() if binary else old
        n = new.encode() if binary else new
        cnt = src.count(o)
        assert cnt == 1, f"{path}: expected exactly 1 of {old!r}, found {cnt}"
        src = src.replace(o, n)
    (p.write_bytes if binary else p.write_text)(src)
    print(f"stamped {path}")

# app.go: bytes mode — the tab-expansion lesson (ad51df3)
sub("app.go", [('const AppVersion = "1.30.3"', 'const AppVersion = "1.31.0"')], binary=True)
sub("build/windows/installer/clavis.nsi", [('!define VERSION "1.30.3"', '!define VERSION "1.31.0"')])
sub("build/winres/info.json", [
    ('"file_version": "1.30.3.0"', '"file_version": "1.31.0.0"'),
    ('"product_version": "1.30.3.0"', '"product_version": "1.31.0.0"'),
])
sub("frontend/src/lib/clavis/types.ts", [('export const APP_VERSION = "1.30.3";', 'export const APP_VERSION = "1.31.0";')])
print("OK — all four places at 1.31.0")
