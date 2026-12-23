> Agents: read AGENTS.md in the repo root first, and follow it for this whole task.

# Spec — the tree view + drag-and-drop in the manager list column (v1.18.0)

Audit: `docs/audits/2026-12-04-library-tree-drag-drop.md`.

## Goal

The manager's middle column becomes a **tree** (the owner's ask, answered
Q1=A / Q2=A / Q3=C on 2026-12-04): folders nest, groups open to their
member items, items sit under their folder — and everything can be
**dragged**: an item onto a folder or a group, a group onto a folder, a
folder onto another folder. Released as **v1.18.0**, the lockstep pair
with the mobile's v0.15.0 (versionCode 16) which mirrors the same tree in
its Library tab.

```
▾ Credentials
    ▾ Sedanama credentials          (group)
        - GitHub token               (item, member)
        - Backup codes
    - Personal email
▸ Work
    ▾ Servers
        - Prod SSH key
▾ Uncategorized
    - Quick note
```

## Scope

- **Tree views:** the "All" view and every category view (sidebar click)
  render as the tree. Search (any query), Recent, Pinned, Shared, Tags,
  Trash and Settings views keep today's flat ranked list — the tree is for
  browsing, search is for finding.
- **Tree shape:** per folder node — subfolders (`sortOrder`, then name) →
  groups → loose items (entry segments ordered by `compareEntries`:
  pinned → useCount → lastUsedAt → name); group nodes open to member items
  **in the group's own `itemIds` order**; an item appears under its folder
  and under every group referencing it (reference semantics — the owner's
  sketch). Live entries only. Root level ("All"): top folders → root
  groups → uncategorized items. A category view is rooted at that folder
  (shown as the first row, locked open).
- **Expand/collapse:** chevron disclosure button per folder/group row
  (sidebar pattern), row click/Enter toggles too; state is session-only,
  starts fully expanded; nothing is written to the vault.
- **Drag-and-drop (Q3=C, dnd-kit — the existing dependency):**
  - item → folder: `updateItem {patch: {categoryId: folderId}}`
  - item → group: `addItemsToGroup {groupId, itemIds: [id]}` — document
    groups are NOT drop targets; already-member drops are a no-op toast
  - group → folder: `updateGroup {patch: {categoryId: folderId}}`
  - folder → folder: `setCategoryParent {id, parentId}` — the store's own
    refusal messages (cycle / self / depth > 8 / unknown) toast verbatim
  - any → **root strip**: a "Move to top level" droppable rendered while a
    drag is active (and the empty list area below rows) —
    `categoryId: ""` / `parentId: null`
  - Invalid pairings (folder → group, group → group, item → item) are not
    droppable targets; read-only disables the sensors entirely.
- **Grip handles** on item/group/folder rows (the Manage-items modal's
  pattern) so drag never fights click-to-select.
- **Keyboard:** Up/Down traverse visible rows (selection + focus follows),
  Right/Left expand/collapse folder and group rows, Enter selects items /
  groups and toggles folders; dnd-kit's keyboard drag (Space on the grip,
  arrows to move, Space to drop) on the grip handles.
- **Toasts:** moves confirm ("Moved “X” to “Y”." / "Added “X” to “Y”."),
  no-ops explain ("“X” is already in “Y”." / nothing changed), refusals
  quote the store's message.

## Out of scope

- Drag-to-reorder inside segments (order is derived; manual ordering needs
  new vault fields — a format change D3 refuses for this slice).
- Auto-expanding a collapsed folder when a drag hovers it.
- The popup / quick palette (§51 drill model unchanged); the Shared /
  Tags / Recent / Pinned / Trash flat views; multi-select drag; dragging
  rows to the sidebar or between windows.
- Any vault-format, envelope, search-index, or Go change (the audit's
  finding: all verbs exist; the tree reads only snapshot data).
- Mobile-specific work (its own repo, its own spec mirrors this one).

## Decisions

1. The tree applies to All + category views only; a non-empty search
   query collapses the tree to today's ranked results, clearing it
   restores the tree (the query is the toggle).
2. Segment order mirrors the mobile's drill convention (subfolders →
   groups → items) for cross-app parity; entry segments keep the flat
   list's `compareEntries` order so the same rows keep their familiar
   ranking inside folders.
3. Folder rows expand/collapse (chevron + click + Enter); they never
   select into the detail column — the sidebar stays folder navigation,
   the tree is browsing.
4. dnd-kit (existing dep), grip-handle pattern (existing precedent),
   `PointerSensor` 4px activation + `KeyboardSensor`; drop resolution is
   a pure function (`resolveDrop(data, drag, target)`) returning
   `{verb, payload, toast}` / `{noop, toast}` / `{refuse, toast}` —
   testable without jsdom drag physics.
5. `entry-list/tree.ts` (pure derivation + resolution) +
   `entry-list/tree-view.tsx` (render + DndContext) +
   `entry-list/tree-row.tsx` (one row) — `entry-list.tsx` stays the
   shell; every file under the ~400-line rule.
6. ARIA tree pattern (`role="tree"`, `role="treeitem"`, `role="group"`,
   `aria-expanded`, `aria-level`, `aria-setsize`/`aria-posinset` on
   folder/group rows); the axe gate in CI covers it.
7. The root drop strip renders only while a drag is active (a labeled
   droppable row at the tree's foot: "Drop here to move to the top
   level"), plus the empty area below rows; no permanent chrome.
8. Read-only: sensors off, grips hidden — the tree stays browsable,
   editing is refused (the state banner already explains why).
9. Version v1.18.0 stamped in all five places + tag; release via the
   existing Actions workflow (billing unblocked since §60).

## Plan (milestones)

- **M1** — this document set: audit + spec + DECISIONS §61 + CHANGELOG.
- **M2** — `tree.ts`: `buildTreeRows` (visible-row derivation with the
  segment rules, depth, expand set, rooted category views) +
  `resolveDrop` (the five verb mappings + refusals + no-ops) +
  `entry-list/tree.test.ts` pinning both (nesting, segment order, member
  order, dedupe, root strip, cycle refusal mirrors, document-group
  refusal, no-op shapes).
- **M3** — `tree-view.tsx` + `tree-row.tsx` + wiring into
  `entry-list.tsx` / `manager.tsx` (EntryList gains `call`; the tree
  renders in All + category views; flat path untouched); keyboard
  traversal; component tests (`entry-list/tree-view.test.tsx`: render
  shape, expand/collapse, a11y tree roles, DnD end-to-end move via the
  keyboard sensor, read-only refusal).
- **M4** — gates green (tsc+vite, vitest, lint:tokens, check:contrast),
  version stamp (five places), tag `v1.18.0`, Actions watched green,
  artifacts verified, docs (SPEC §5.3 amendment, BUILD_LOG, HANDOFF,
  CHANGELOG, this spec's checklist).

## Done-criteria

- [x] All view renders the tree: nested folders (≤ 8 levels), groups with
      members in `itemIds` order, loose + uncategorized items in the
      segment order; category views root at the folder.
- [x] Folders and groups expand/collapse (chevron, click, Enter); state
      session-only, fully expanded at start.
- [x] Search flattens to today's ranked list exactly; clearing restores
      the tree; other sidebar views unchanged.
- [x] All five drag moves work through the existing verbs; refusals
      (document groups, cycles, depth, invalid pairings) toast the exact
      messages; no-ops explain themselves; read-only refuses edits.
- [x] Keyboard: Up/Down/Right/Left/Enter as specified; the axe gate,
      token lint and AA contrast pass.
- [x] Vitest: `tree.test.ts` + `tree-view.test.tsx` green with the rest
      of the suite; tsc + vite build clean.
- [x] v1.18.0 in all five places; the tag pushed; the Release workflow
      green; both artifacts published and verified (Clavis-Setup-1.18.0.exe
      7.5 MB + Clavis-Portable-1.18.0.exe 13.9 MB — the names the updater
      expects).
- [x] SPEC §5.3 amended (the list column is the tree), CHANGELOG,
      BUILD_LOG, HANDOFF updated; the mobile repo's follow-up (v0.15.0,
      versionCode 16) is named in HANDOFF as the lockstep pair.
