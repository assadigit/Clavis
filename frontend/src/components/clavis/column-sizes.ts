/**
 * CLAVIS — the manager's fluid column widths (UX Round 3 S3, U25).
 *
 * UX Round 13 (2026-12-24, the owner's e34.png report): the DEFAULTS
 * rebalance — "the sidebar is too narrow… alternate that space with
 * sidebar: sidebar has more width and central part less." The sidebar
 * grows 224 → 280 (folder names stop truncating), the list yields
 * 416 → 336, and the detail column gains the difference at the default
 * 1000×680 window (360 → 384 — where the rich toolbar's honest-floor
 * scrollbar lived; the toolbar itself compacted this round too, see
 * globals.css). The spec's original clamps stay the contract: the
 * sidebar 140–340 (max RAISED from 280 so the owner can drag the wider
 * sidebar they asked for), the list 240–560 (DECISIONS §172).
 *
 * The 800px window-min contract (main.go's MinWidth: the three-column
 * layout must always fit): the clamp arithmetic can never overflow it —
 * sidebar MAX 340 + list FLOOR 240 + detail floor 160 = 740 ≤ 800, and
 * the default fit leaves 24px of flex: 280 + 336 + 160 = 776 ≤ 800. The
 * detail column keeps flex:1 + minWidth (the --col-detail-min token) +
 * overflow hidden, and the list may flex-shrink toward its floor when
 * the fixed pair exceeds the window — never a horizontal scrollbar.
 */

/** The sidebar's clamp pair and the Round 13 rebalanced default (280px). */
export const SIDEBAR_WIDTH_MIN = 140;
export const SIDEBAR_WIDTH_MAX = 340;
export const SIDEBAR_WIDTH_DEFAULT = 280;

/** The entry list's clamp pair and the Round 13 rebalanced default (336px). */
export const LIST_WIDTH_MIN = 240;
export const LIST_WIDTH_MAX = 560;
export const LIST_WIDTH_DEFAULT = 336;

/** The detail column's floor. UX Round 15 (565656.png — the owner's ask):
 *  the old 160px floor let the sidebar+list clamps crush the detail into
 *  a broken render ("Pla…/Ri…" tabs, overlapping controls). The floor
 *  rises to 280px — the honest minimum for the doc editor's own rows —
 *  and the RESIZER maxes went DYNAMIC (manager.tsx): a drag stops when
 *  the detail would go below this floor, so no column can over-extend
 *  into another's ruin. The 800px window-min contract is the dynamic
 *  formula now: sidebar max = window - LIST_MIN - DETAIL_MIN (at 800:
 *  280 ≥ the sidebar's own floor), and the stored widths re-clamp at
 *  render (ux-round3-s3.test.tsx pins the new arithmetic). */
export const DETAIL_WIDTH_MIN = 280;

/** The keyboard's arrow step (the spec's ±8px — --space-2's value). */
export const COLUMN_KEY_STEP = 8;

/** Clamp a stored sidebar width into range; absent/zero/nonsense → the
 *  default (the settings field is omitempty — 0 means "never set"). */
export function normalizeSidebarWidth(v: number | undefined): number {
  if (typeof v !== "number" || !Number.isFinite(v) || v <= 0) return SIDEBAR_WIDTH_DEFAULT;
  return Math.max(SIDEBAR_WIDTH_MIN, Math.min(SIDEBAR_WIDTH_MAX, Math.round(v)));
}

/** Clamp a stored list width into range (the same shape). */
export function normalizeListWidth(v: number | undefined): number {
  if (typeof v !== "number" || !Number.isFinite(v) || v <= 0) return LIST_WIDTH_DEFAULT;
  return Math.max(LIST_WIDTH_MIN, Math.min(LIST_WIDTH_MAX, Math.round(v)));
}
