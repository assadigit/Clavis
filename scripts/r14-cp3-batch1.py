#!/usr/bin/env python3
"""UX Round 14 CP3 batch build: A6 (New folder) + A7 (row context menu)
+ A10 (custom-fields wrapper) + A11 (chevron honesty sweep).
Every edit is anchor-asserted; a failed anchor aborts before writing."""
import re, sys

ROOT = "/home/z/my-project/repos/Clavis/frontend/src/components/clavis"

def edit(path, old, new, must=1):
    p = f"{ROOT}/{path}"
    s = open(p, encoding="utf-8").read()
    n = s.count(old)
    if n != must:
        print(f"ABORT {path}: anchor found {n}x (need {must}): {old[:70]!r}")
        sys.exit(1)
    open(p, "w", encoding="utf-8").write(s.replace(old, new))
    print(f"ok {path}: {old[:40]!r}")

# ---------- A10: the custom-fields bordered wrapper ----------
edit("item-editor.tsx",
"""      <div className="flex flex-col" style={{ gap: "var(--space-2)" }}>
        <div className="flex items-center justify-between" style={{ gap: "var(--space-2)", minHeight: "var(--text-xl)" }}>
          <FieldLabel>{t.editorFields.customFields}</FieldLabel>""",
"""      {/* UX Round 14 (A10, 10.png — the owner's ask): the whole custom-
          fields section wears the bordered wrapper the credentials box
          family speaks — ONE visual box (the label + Add field header row,
          the empty line, the field rows) with the inner padding from the
          space scale; always present, empty or not. */}
      <div
        className="flex flex-col"
        style={{ gap: "var(--space-2)", padding: "var(--space-3)", border: "1px solid var(--glass-border)", borderRadius: "var(--radius-row)" }}
      >
        <div className="flex items-center justify-between" style={{ gap: "var(--space-2)", minHeight: "var(--text-xl)" }}>
          <FieldLabel>{t.editorFields.customFields}</FieldLabel>""")

# ---------- A6: the New menu's fourth create ----------
# 1. the kind union widens (entry-list's prop + manager's router)
edit("entry-list.tsx",
'  onCreate: (kind: "item" | "group" | "login") => void;',
'  onCreate: (kind: "item" | "group" | "login" | "folder") => void;')

# 2. the menu order — New login / New item / New folder / New group
old_menu = """              <MenuItem
                icon={Key}
                label={
                  <span className="flex flex-col" style={{ lineHeight: "var(--leading-tight)" }}>
                    <span>{t.entryList.newItem}</span>
                    <span className="t-muted" style={{ fontSize: "var(--text-xs)" }}>
                      {t.entryList.newItemNote}
                    </span>
                  </span>
                }
                onClick={() => onCreate("item")}
              />"""
new_menu = old_menu  # the New item entry stays byte-identical (inserted below)
edit("entry-list.tsx", old_menu, new_menu)  # no-op anchor check

# insert the folder entry before the group entry
edit("entry-list.tsx",
"""              <MenuItem
                icon={Layers}""",
"""              {/* UX Round 14 (A6, the owner's ask): New folder — the list's
                  own create lane for folders (the catModal route; a
                  category view pre-seeds the parent, the sidebar's own
                  "New subcategory" semantics now reachable from the New
                  menu). The folder sits beside the group: both
                  containers. */}
              <MenuItem
                icon={FolderPlus}
                label={
                  <span className="flex flex-col" style={{ lineHeight: "var(--leading-tight)" }}>
                    <span>{t.entryList.newFolder}</span>
                    <span className="t-muted" style={{ fontSize: "var(--text-xs)" }}>
                      {t.entryList.newFolderNote}
                    </span>
                  </span>
                }
                onClick={() => onCreate("folder")}
              />
              <MenuItem
                icon={Layers}""")

# FolderPlus import
edit("entry-list.tsx",
"import { ArrowDownUp, Check, ChevronsDownUp, Key, Layers, ListX, LogIn, Plus, Upload } from \"lucide-react\";",
"import { ArrowDownUp, Check, ChevronsDownUp, FolderPlus, Key, Layers, ListX, LogIn, Plus, Upload } from \"lucide-react\";")

# 3. the manager routes "folder" to the category modal (the sidebar's catModal
#    state is LIFTED into the manager so both homes speak it)
edit("../manager.tsx",
'  function startCreating(kind: "item" | "group" | "login") {',
'''  /* UX Round 14 (A6): the New menu's fourth create — "folder" routes to
   *  the SAME category modal the sidebar's flows use (the state is lifted
   *  here so the list column can reach it). A category view pre-seeds the
   *  parent: the in-context subfolder create. */
  function startCreating(kind: "item" | "group" | "login" | "folder") {
    if (kind === "folder") {
      requestLeave(() => {
        setSelection(null);
        setCatModal({ mode: "add", parentId: filter.view === "category" ? filter.categoryId : null });
      });
      return;
    }''')
print("BATCH-PART-1 OK")

# ---------- A6 (cont): lift the catModal state into the manager ----------
# sidebar: the state becomes props (the manager owns it so the New menu reaches it)
edit("sidebar.tsx",
'  const [catModal, setCatModal] = useState<CatModal | null>(null);',
'  /* UX Round 14 (A6): the catModal state is LIFTED into the manager (the\n   *  New menu'"'"'s "New folder" routes here); the sidebar keeps its own flows\n   *  (the + beside CATEGORIES, the per-folder ⋯ verbs) through the props. */')
# find the Sidebar props interface: add the two props right after setFilter
edit("sidebar.tsx",
'''  setFilter: (f: ListFilter) => void;''',
'''  setFilter: (f: ListFilter) => void;
  /* UX Round 14 (A6): the lifted category-modal pair (the New menu route). */
  catModal: CatModal | null;
  setCatModal: React.Dispatch<React.SetStateAction<CatModal | null>>;''')
# export the CatModal shape
edit("sidebar.tsx",
'interface CatModal',
'export interface CatModal')
# destructure the new props
edit("sidebar.tsx",
'  setFilter,',
'  setFilter,\n  catModal,\n  setCatModal,')
# manager: own the state + pass it down
edit("../manager.tsx",
'  const [managingVaults, setManagingVaults] = useState(false);',
'''  const [managingVaults, setManagingVaults] = useState(false);
  /* UX Round 14 (A6): the category modal'"'"'s state — lifted from the sidebar
   *  so the New menu'"'"'s "New folder" create can route to the same modal. */
  const [catModal, setCatModal] = useState<CatModal | null>(null);''')
edit("../manager.tsx",
'''            setFilter={setFilter}
            onSwitchVault={requestVaultSwitch}''',
'''            setFilter={setFilter}
            catModal={catModal}
            setCatModal={setCatModal}
            onSwitchVault={requestVaultSwitch}''')
# manager import of the CatModal type — piggyback the existing Sidebar import
edit("../manager.tsx",
'import { Sidebar } from "./sidebar";',
'import { Sidebar, type CatModal } from "./sidebar";')
print("BATCH-PART-2 OK")
