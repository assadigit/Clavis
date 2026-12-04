> Agents: read AGENTS.md in the repo root first, and follow it for this whole task.

# Audit — the tree view + drag-and-drop for the manager list column (v1.18.0)

Date: 2026-12-04. Owner ask (both apps, verbatim direction): "a tree like
structure for items and groups and folders. So it can appear like this in
the UI — Group / - item one / - item two … use can be able to open them in
tree-like." Answers on record: **Q1 = A** (the tree becomes the main
browsing view in both apps), **Q2 = A** (lockstep pair: this repo
v1.18.0 + the mobile's v0.15.0/versionCode 16), **Q3 = C** (full
drag-and-drop on both apps). Spec: `docs/specs/library-tree-drag-drop.md`.

## What the audit examined

The vault model (`internal/store/model.go`, `store.go`), the dispatch
surface (`internal/service/service.go`), the manager list column and its
helpers (`frontend/src/components/clavis/entry-list.tsx`,
`entry-list/entry-list-row.tsx`, `derive.ts`, `search.ts`), the sidebar's
existing category tree (`sidebar.tsx`), the existing drag-and-drop
implementation (`manage-items-modal.tsx` + `manage-items/sortable-member-row.tsx`),
the a11y/test infrastructure, and the release ritual (five version places,
`release.yml` guard).

## Findings

1. **The vault already encodes the whole tree — this is a presentation
   feature, not a format feature.** `Category.parentId` nests folders
   (v1.4.0, DECISIONS §41; ≤ 8 levels), `Item.categoryId` and
   `Group.categoryId` place entries in folders, and `Group.itemIds` holds
   ordered member references. Nothing new needs to be stored: **zero
   format change, `schemaVersion` stays 1, the D3 byte-compat contract is
   untouched** (the mobile's whole parity suite pins this file — no
   format-touching commit can land casually).
2. **Every mutation the tree needs already has a dispatch verb.** Item →
   folder: `updateItem` with `patch.categoryId` (`catPtrOf`: present string
   = replace, `""` = clear to uncategorized, absent = keep). Group →
   folder: `updateGroup` with the same patch key. Item → group:
   `addItemsToGroup {groupId, itemIds}` — the store **appends members not
   already present** (deduped server-side, `store.go` l.1310) and skips
   deleted items. Folder → folder: `setCategoryParent {id, parentId}` —
   the store **refuses self-parenting, unknown ids, parents inside the
   moved subtree (cycles), and results deeper than 8** with explicit
   `badRequest` messages the UI can toast verbatim. Folder creation with
   a parent: `createCategory {name, parentId}` (the sidebar already uses
   it). **No Go change, no new verb, no envelope change** — the tree reads
   only what the state snapshot already carries (ids, names, counts).
3. **The sidebar already renders half the ask.** `sidebar.tsx` draws the
   category tree (collapsible, `sortOrder`+name order, chevron disclosure
   buttons with `aria-expanded`, per-node "⋯" menu: New subcategory /
   Rename / Delete / pin). The manager's **middle column** — where items
   and groups live — is flat today: `buildSearchEntries` → view filter →
   `searchEntries` ranking → `EntryListRow` list. Folder rows never
   appear there (folders are searchable only in the popup, v1.11.0 §51).
   The gap is exactly: fold the entry list into the folder tree and let
   groups open to their members.
4. **Drag-and-drop is already in the house.** `@dnd-kit/core` +
   `sortable` + `utilities` are pinned dependencies (used by the
   Manage-items modal's member reorder: PointerSensor with a 4px
   activation distance, KeyboardSensor with `sortableKeyboardCoordinates`,
   grip-handle buttons carrying the listeners, `reorderGroupItems` on
   drop). The tree reuses the same library and the same grip pattern —
   **no new dependency** (AGENTS §4: reuse before creating).
5. **Ordering rules to mirror.** The flat list's empty-query order is
   `compareEntries` (pinned → useCount → lastUsedAt → name,
   `search.ts`). The sidebar's folder order is `(sortOrder, name)`. The
   mobile's drill rows use "subfolders first, then groups/items" — the
   parity convention for tree segment order. Decision (spec): per folder
   node, segments are **subfolders (`sortOrder`, name) → groups → items**,
   with the two entry segments ordered by `compareEntries`; group member
   children follow the group's own `itemIds` order (it is meaningful —
   `reorderGroupItems` exists precisely to change it).
6. **Selection/keyboard model.** `Selection` covers items and groups only
   (the detail column renders them); folder rows in the tree are
   expand/collapse rows (the sidebar's chevron-disclosure pattern), not
   detail-selectable. The list today is keyboard-first (tabIndex on the
   container, Up/Down move selection+focus). The tree needs the ARIA tree
   pattern: `role="tree"` / `role="treeitem"` / `role="group"`,
   `aria-expanded`, `aria-level`, Up/Down traversal over visible rows,
   Right/Left expand/collapse on folder rows, Enter selects. dnd-kit's
   KeyboardSensor drag (the modal's pattern) covers keyboard dragging;
   the axe gate (`a11y.test.tsx`) runs in CI on the real tree.
7. **Sizes and the god-module rule (§4).** `entry-list.tsx` is ~330 lines;
   naively adding the tree + DnD would push it past the ~400-line smell
   line. Decision: extract `entry-list/tree.ts` (pure derivation + drop
   resolution — the testable heart) and `entry-list/tree-view.tsx` (the
   render + DndContext), leaving `entry-list.tsx` the shell (search field,
   New menu, view switching). New code in new files, per the rules.
8. **Refusal rules are mostly server-side already.** Depth > 8, cycle /
   self-parenting, unknown ids — refused by `SetCategoryParent` with
   messages worth toasting verbatim. Client-side refusals the server never
   sees: document groups are not item drop targets (they hold one file,
   no members); groups can't nest in groups (no such field); folders can't
   join groups. No-op drops (item onto its current folder, item onto a
   group it's already in — the store dedupes silently) get an honest
   "nothing changed" toast so a drop is never a silent mystery.
9. **The read-only guard.** The state's `readOnly` flag already gates
   every editor surface; the tree's drag sensors switch off in read-only
   (the modal's `isDraggingEnabled` precedent).
10. **Release mechanics.** Five version places (`app.go` `AppVersion`,
    `clavis.nsi` `!define VERSION`, `winres/info.json` product/file
    version, `types.ts` `APP_VERSION`, the tag) with the `release.yml`
    guard checking all of them; Actions is unblocked since the repo went
    public (§60), so a pushed tag builds and publishes both artifacts.

## Risks / notes

- **jsdom cannot exercise a real pointer drag** — the modal's tests
  approach (keyboard-sensor driven interactions + pure logic tests) is the
  precedent; the real-browser harness (the dev harness) can be used for
  screenshots as previous sessions did, but the Windows smoke test stays
  the owner's.
- **The popup is untouched** — the quick palette keeps its drill model
  (§51); the tree is the Manager's browsing surface only.
- **Manual row reordering inside the tree is NOT drag-and-drop here** —
  segment order is derived (pinned/useCount/name for entries,
  `sortOrder`/name for folders, `itemIds` order for members, which the
  Manage-items modal already reorders). Drag-to-reorder would need new
  vault fields — a format change the D3 contract refuses for this slice.

## Verdict

All ingredients exist: the model stores the tree, the verbs mutate it,
the tree-render pattern, the DnD library, and the refusal guards. The
work is frontend-shaped: derive the visible tree rows, render them with
the ARIA tree pattern, wire dnd-kit draggables/droppables to the existing
verbs, and keep the flat-ranked search path exactly as today. No new
audit-blocking unknowns.
