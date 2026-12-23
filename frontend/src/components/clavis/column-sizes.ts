/**
 * CLAVIS — the manager's fluid column widths (UX Round 3 S3, U25).
 *
 * The spec's clamps (audit §4 / spec §3.4): the sidebar 140–280px, the
 * entry list 240–560px. The DEFAULTS are TODAY's rendered widths — the
 * token math the columns have always worn: the sidebar's
 * calc(var(--space-6) * 7) = 224px and the list's
 * calc(var(--space-6) * 13) = 416px (--space-6 = 32px). The planning
 * docs' "168/312" glossed those calcs with a 24px space-6; the normative
 * words are "defaults exactly today's" and F-009 itself settled the list
 * at 416 ("320px made even 20-char names truncate at the default 1000px
 * window") — so 224/416 they are (recorded in DECISIONS §151).
 *
 * The 800px window-min contract (main.go's MinWidth: the three-column
 * layout must always fit): the clamp arithmetic can never overflow it —
 * sidebar MAX 280 + list FLOOR 240 + detail floor 160 = 680 ≤ 800, and
 * the default fit is exact: 224 + 416 + 160 = 800. The detail column
 * keeps flex:1 + minWidth (the --col-detail-min token) + overflow
 * hidden, and the list may flex-shrink toward its floor when the fixed
 * pair exceeds the window — never a horizontal scrollbar.
 */

/** The sidebar's clamp pair and today's rendered default (224px). */
export const SIDEBAR_WIDTH_MIN = 140;
export const SIDEBAR_WIDTH_MAX = 280;
export const SIDEBAR_WIDTH_DEFAULT = 224; /* calc(var(--space-6) * 7) */

/** The entry list's clamp pair and today's rendered default (416px). */
export const LIST_WIDTH_MIN = 240;
export const LIST_WIDTH_MAX = 560;
export const LIST_WIDTH_DEFAULT = 416; /* calc(var(--space-6) * 13) */

/** The detail column's floor — today's detail width at the 800px window
 *  min (the --col-detail-min token's value; the arithmetic pin rides
 *  ux-round3-s3.test.tsx). */
export const DETAIL_WIDTH_MIN = 160;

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
