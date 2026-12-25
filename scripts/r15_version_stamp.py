#!/usr/bin/env python3
"""§176 (v1.46.0) — the byte-safe version stamp for the four in-repo places
(the §64/§66/§125 pattern, r14_version_stamp.py's shape: each patch touches
ONLY the version bytes, verified by git diff). The fifth place is the vX.Y.Z
git tag itself."""
from pathlib import Path

STAMPS = [
    # (file, old bytes, new bytes, what)
    (Path("app.go"),
     b'const AppVersion = "1.45.0"\n',
     b'const AppVersion = "1.46.0"\n',
     "app.go AppVersion"),
    (Path("build/windows/installer/clavis.nsi"),
     b'!define VERSION "1.45.0"\n',
     b'!define VERSION "1.46.0"\n',
     "clavis.nsi VERSION"),
    (Path("build/winres/info.json"),
     b'"file_version": "1.45.0.0",\n',
     b'"file_version": "1.46.0.0",\n',
     "winres file_version"),
    (Path("build/winres/info.json"),
     b'"product_version": "1.45.0.0"\n',
     b'"product_version": "1.46.0.0"\n',
     "winres product_version"),
    (Path("frontend/src/lib/clavis/types.ts"),
     b'export const APP_VERSION = "1.45.0";\n',
     b'export const APP_VERSION = "1.46.0";\n',
     "types.ts APP_VERSION"),
]


def main() -> None:
    for path, old, new, what in STAMPS:
        data = path.read_bytes()
        if data.count(old) != 1:
            raise SystemExit(f"STAMP REFUSED: {what}: expected exactly one {old!r}, found {data.count(old)}")
        path.write_bytes(data.replace(old, new))
        print(f"stamped: {what} -> {new.decode().strip()}")
    print("all four places stamped 1.46.0 (the tag is the fifth)")


if __name__ == "__main__":
    main()
