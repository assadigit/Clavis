/**
 * CLAVIS — the empty-state illustrations (the 2026-12-26 artist
 * commission; the Round 8 inline SVGs retire): each empty view renders
 * the brand illustration set's transparent PNG for the thing that is
 * empty — the vault for All, the clock for Recent, the star for
 * Favorites, the two keys for Shared, the folder for an open empty
 * folder, the bin for Trash, the magnifier for a queried no-results.
 *
 * The 2026-12-26 enlargement round (the owner's 2.5-3x directive —
 * DECISIONS §181): every list seat grows from the 96 px SVG footprint
 * to 264 px (2.75x, mid-range of the directive) and the welcome vault
 * from 128 to 352 px — so the set now serves the 1024 px masters
 * (empty-<name>-1024.png) instead of the 384 px renders: a 264 px seat
 * on a 2x-DPI screen asks 528 device px of the art, past the 384
 * renders' ceiling (the §179 "future large seat" clause, now fired).
 * The same round swaps in the artist's two corrected artworks — the
 * vault (the malformed lock/key rendering fixed) and the two-keys
 * glass composition (the premium glassy pass) — and adds a NEW seat:
 * the right detail panel's no-selection hero above "Nothing selected"
 * (replacing that panel's small Key glyph).
 *
 * The 2026-12-26 evening tune-down (DECISIONS §183): the owner found
 * the enlargement slightly too big — every seat walks back ~18%
 * (inside the 15-20% directive): the list seats 264 → 216 px, the
 * welcome vault 352 → 288 px, the right-panel hero 180 → 148 px. The
 * 1024 px masters stay: a 288 px seat at 2x DPI still asks 576 device
 * px of the art, past the 384 renders' ceiling.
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

/** The eight empty-state seats and their art — the UI-state → filename
 * mapping (the commission's inventory + the right-panel hero, one
 * name per PNG stem). */
export type EmptyIllustrationName =
  | "all" // the empty vault — the liveCount === 0 welcome (the corrected rendering)
  | "recent" // the unstarted clock
  | "favorites" // the unlit star
  | "shared" // the two keys apart (the premium glass pass)
  | "folder" // the waiting folder (the tree's open-folder empty)
  | "trash" // the resting bin
  | "search" // the honest magnifier (any queried no-results)
  | "nothing-selected"; // the right detail panel's no-selection hero

/** The shared frame: a square slot (default 216 — the 2026-12-26
 * evening tune-down's ~18% walk-back from the enlargement round's
 * 264 px, DECISIONS §183; 2.25x the Round 8 SVGs' 96 px footprint),
 * both theme variants mounted, object-fit: contain keeping the square
 * art whole. No background plate, no filter, no tint, no opacity —
 * the brief's rule: the material highlights must stay as drawn. */
export function EmptyIllustration({
  name,
  px = 216,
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
        src={`/illustrations/light/empty-${name}-1024.png`}
        alt=""
        aria-hidden="true"
        draggable={false}
        decoding="async"
      />
      <img
        className="clavis-empty-art-img clavis-empty-art-dark"
        src={`/illustrations/dark/empty-${name}-1024.png`}
        alt=""
        aria-hidden="true"
        draggable={false}
        decoding="async"
      />
    </span>
  );
}
