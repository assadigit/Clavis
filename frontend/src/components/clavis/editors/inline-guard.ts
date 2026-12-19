/**
 * CLAVIS — the inline editors' dirty-leave guard seam (UX Round 3 S1,
 * U23; DECISIONS §149).
 *
 * The audit's §2 find: manager.tsx re-keys the inline editor on every
 * selection change (key={id-updatedAt}), so switching entries with a dirty
 * draft silently discarded the change — no guard at all (only the
 * full-modal editor's close and the vault switch asked). The same hole
 * swallowed a "New item" click and the row expand buttons.
 *
 * Lifting the draft into manager state would break that remount contract,
 * so the editors instead publish their edit-draft state through this
 * shared ref — fresh after every render, nulled on unmount (the "latest"
 * imperative-handle shape). The manager asks the ref before any
 * selection change that would discard a dirty inline draft, and answers
 * with Save / Discard / Stay — the §53 dirty-guard family's inline member.
 *
 * Only the INLINE, EDIT-mode editors register (a create form is one
 * deliberate Save action; the full-modal editor owns its own §53 close
 * guard and never mounts beside a registered sibling of the same item).
 */
import { useEffect, type RefObject } from "react";

export interface InlineEditGuard {
  dirty: boolean;
  /** The draft's display name, for the guard modal's body sentence. */
  name: string;
  /**
   * Runs the editor's own save() path. Resolves true only when the change
   * actually landed; false means the shared-item modal opened (the user
   * must finish the chain), the name was empty, or the call failed — the
   * caller then stays put (the draft is intact, the next click asks
   * again). Never resolves true while anything still needs the user.
   */
  save: () => Promise<boolean>;
}

/**
 * Publish `state` into `ref` while `active`, after every render; null when
 * inactive and on unmount. An effect without a dependency array is the
 * "latest ref" idiom — the cleanup nulls the seam exactly when the
 * publishing editor goes away, and no stale editor ever answers the
 * manager's question.
 */
export function useInlineEditGuard(
  ref: RefObject<InlineEditGuard | null> | undefined,
  active: boolean,
  state: InlineEditGuard,
) {
  useEffect(() => {
    if (!ref) return;
    if (!active) {
      ref.current = null;
      return;
    }
    ref.current = state;
    return () => {
      ref.current = null;
    };
  });
}
