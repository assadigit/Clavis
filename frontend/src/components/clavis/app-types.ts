/**
 * CLAVIS — app-level view state types shared between the components.
 */

export type ListFilter =
  | { view: "all" }
  | { view: "recent" }
  | { view: "pinned" }
  | { view: "shared" }
  | { view: "category"; categoryId: string }
  | { view: "tag"; tag: string }
  | { view: "trash" }
  | { view: "settings" };

export interface Selection {
  kind: "item" | "group";
  id: string;
  /** Set when the item editor was reached through this group (SPEC §5.6). */
  groupContextId?: string;
}

export interface Creating {
  kind: "item" | "group" | "login";
  /** Prefilled name (popup "Press Enter to create '<query>'"). */
  prefillName?: string;
  /** Item create form opened from a group editor: add to this group on save. */
  forGroupId?: string;
  /** v1.30.1 (§130): the item create form flipped to its full-screen
   *  presentation. The SAME ItemEditor instance swaps variant (the key is
   *  unchanged), so the draft survives the flip — the full editor is a
   *  zoom of the form the owner is already typing, not a second form. */
  fullscreen?: boolean;
}
