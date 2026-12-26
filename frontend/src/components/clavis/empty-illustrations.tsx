/**
 * CLAVIS — the empty-state illustrations (the 2026-12-26 artist
 * commission; the Round 8 inline SVGs retire): each empty view renders
 * the brand illustration set's transparent PNG for the thing that is
 * empty — the vault for All, the clock for Recent, the star for
 * Favorites, the two keys for Shared, the folder for an open empty
 * folder, the bin for Trash, the magnifier for a queried no-results.
 *
 * The set lives in frontend/public/illustrations/{light,dark}/ as
 * empty-<name>-384.png (the pre-scaled 384 px renders — the seats
 * display at 96-160 CSS px, so 384 covers every Windows DPI without
 * decoding the 1024 px masters; the masters stay archived in
 * docs/assets/artist/ for any future large seat).
 *
 * THEME: the light/ or dark/ variant is chosen by the app's OWN theme
 * state — the html.solid class applyTheme() toggles (Settings →
 * Appearance → Dark mode) — never by sniffing a surface color. Both
 * imgs mount; globals.css shows exactly one, so a live theme flip
 * swaps the art instantly with no re-render plumbing here.
 *
 * DECORATIVE (the brief's a11y contract): no alt text, hidden from
 * screen readers — the muted hint line next to every seat already
 * carries the same words for everyone.
 */

/** The seven empty-state seats and their art — the UI-state → filename
 * mapping (the commission's inventory, one name per PNG stem). */
export type EmptyIllustrationName =
  | "all" // the empty vault — the liveCount === 0 welcome
  | "recent" // the unstarted clock
  | "favorites" // the unlit star
  | "shared" // the two keys apart
  | "folder" // the waiting folder (the tree's open-folder empty)
  | "trash" // the resting bin
  | "search"; // the honest magnifier (any queried no-results)

/** The shared frame: a square slot (default 96 — the exact footprint
 * the Round 8 SVGs sat in, so list spacing is untouched), both theme
 * variants mounted, object-fit: contain keeping the square art whole.
 * No background plate, no filter, no tint, no opacity — the brief's
 * rule: the material highlights must stay as drawn. */
export function EmptyIllustration({
  name,
  px = 96,
}: {
  name: EmptyIllustrationName;
  /** The CSS-px display size; the numeric style value keeps the token
   * lint's no-px-literal rule the Ix icon family also rides. */
  px?: number;
}) {
  return (
    <span className="clavis-empty-art" style={{ width: px, height: px, flexShrink: 0 }}>
      <img
        className="clavis-empty-art-img clavis-empty-art-light"
        src={`/illustrations/light/empty-${name}-384.png`}
        alt=""
        aria-hidden="true"
        draggable={false}
        decoding="async"
      />
      <img
        className="clavis-empty-art-img clavis-empty-art-dark"
        src={`/illustrations/dark/empty-${name}-384.png`}
        alt=""
        aria-hidden="true"
        draggable={false}
        decoding="async"
      />
    </span>
  );
}
