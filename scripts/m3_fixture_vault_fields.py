#!/usr/bin/env python3
"""M3 — add the v1.23.0 vault fields (vault, vaults) to every ClavisState
test fixture and the dev harness. The fixtures all end with an
`osTransparency: <bool>,` line inside the state literal; the vault fields
insert right after it (the same place the Go State struct carries them).
"""
import re
import sys
from pathlib import Path

FILES = [
    "src/components/clavis/a11y.test.tsx",
    "src/components/clavis/entry-list/tree-view.test.tsx",
    "src/components/clavis/group-editor.test.tsx",
    "src/components/clavis/item-editor.test.tsx",
    "src/components/clavis/manage-items-modal.test.tsx",
    "src/components/clavis/manager.test.tsx",
    "src/components/clavis/popup-root.test.tsx",
    "src/components/clavis/popup.test.tsx",
    "src/components/clavis/settings-view.test.tsx",
    "src/components/clavis/shared-duplicates.test.tsx",
    "src/components/clavis/sidebar.test.tsx",
    "src/components/clavis/trash-view.test.tsx",
    "src/dev-harness-entry.tsx",
    "src/manager-entry.test.tsx",
]

# The FAKE harness vault (v1.23.0): the "Main" vault + a second "Notes"
# vault so the switcher, the create dialog and the manage modal all have
# real material; the harness's fake verbs switch between them.
HARNESS_BLOCK = """    osTransparency: true,
    vault: { id: "fake-vault-main", name: "Main" },
    vaults: [
      { id: "fake-vault-main", name: "Main" },
      { id: "fake-vault-notes", name: "Notes" },
    ],"""

TEST_BLOCK = """    osTransparency: true,
    vault: { id: "test-vault", name: "Main" },
    vaults: [{ id: "test-vault", name: "Main" }],"""

def main():
    for rel in FILES:
        p = Path(rel)
        s = p.read_text(encoding="utf-8")
        if "vault:" in s and "vaults:" in s:
            print(f"skip (already carries vault fields): {rel}")
            continue
        # Match the fixture's osTransparency line (true in every fixture).
        pat = re.compile(r"(\n(\s*)osTransparency: (true|false),)")
        m = pat.search(s)
        if not m:
            print(f"MISS: no osTransparency line in {rel}", file=sys.stderr)
            sys.exit(1)
        indent = m.group(2)
        block = HARNESS_BLOCK if rel.endswith("dev-harness-entry.tsx") else TEST_BLOCK
        # Replace from the osTransparency line through its newline with the
        # block that keeps the original line + the vault fields.
        s = pat.sub(lambda mm: "\n" + block, s, count=1)
        p.write_text(s, encoding="utf-8")
        print(f"patched: {rel}")

if __name__ == "__main__":
    main()
