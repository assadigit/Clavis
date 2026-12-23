/**
 * CLAVIS — the empty-state illustrations (Round 8, the owner's ask,
 * 2026-12-23): each empty view (trash, favorites, shared, recent, plain
 * nothing) renders a transparent-background line illustration of the
 * thing that is empty — an empty trash can for the trash, a bare star
 * for favorites — drawn as inline SVG in the theme's muted stroke so it
 * sits quietly in either theme with NO image assets and NO build step.
 * 96×96 viewBox, currentColor strokes at 1.5 weight: they read as the
 * app's own icon family at a larger scale (the lucide voice), never a
 * imported png with a baked white box.
 */
import type { ReactNode } from "react";

/** The shared frame: a centered 96px drawing area. */
function Frame({ children, label }: { children: ReactNode; label: string }) {
  return (
    <svg
      viewBox="0 0 96 96"
      width="96"
      height="96"
      role="img"
      aria-label={label}
      style={{ flexShrink: 0, color: "var(--text-muted)", opacity: 0.75 }}
    >
      {children}
    </svg>
  );
}

/** An empty trash can — the Trash view's own subject. */
export function EmptyTrashIllustration({ label }: { label: string }) {
  return (
    <Frame label={label}>
      {/* the can: body, lid, a hint of motion lines — "nothing inside" */}
      <g fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M30 36 L34 74 a3 3 0 0 0 3 3 h22 a3 3 0 0 0 3 -3 L66 36" />
        <path d="M26 36 h44" />
        <path d="M40 36 v34" />
        <path d="M52 36 v34" />
        <path d="M38 30 h20 l-2 -6 h-16 z" transform="translate(0 2)" />
        {/* the empty interior: one drifting spec, nothing else */}
        <circle cx="48" cy="52" r="1.2" fill="currentColor" stroke="none" opacity="0.6" />
        <path d="M70 24 c3 3 3 7 0 10" opacity="0.5" />
        <path d="M76 20 c5 5 5 11 0 16" opacity="0.3" />
      </g>
    </Frame>
  );
}

/** A bare star with no entries around it — the Favorites view's subject. */
export function EmptyFavoritesIllustration({ label }: { label: string }) {
  return (
    <Frame label={label}>
      <g fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M48 22 l7.5 15.5 17 2.5 -12.5 12 3 16.5 -15 -8 -15 8 3 -16.5 -12.5 -12 17 -2.5 z" />
        {/* two small distant sparks — the not-yet-starred entries */}
        <path d="M24 34 l0 6" opacity="0.5" />
        <path d="M21 37 l6 0" opacity="0.5" />
        <path d="M74 56 l0 6" opacity="0.5" />
        <path d="M71 59 l6 0" opacity="0.5" />
      </g>
    </Frame>
  );
}

/** Two keys apart — the Shared view's subject (nothing shared yet). */
export function EmptySharedIllustration({ label }: { label: string }) {
  return (
    <Frame label={label}>
      <g fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        {/* key 1: ring + stem, whole */}
        <circle cx="34" cy="36" r="9" />
        <path d="M40 42 L54 56" />
        <path d="M50 52 l5 5" />
        {/* key 2: dashed outline — the one not defined yet */}
        <circle cx="62" cy="62" r="9" strokeDasharray="3 4" opacity="0.6" />
      </g>
    </Frame>
  );
}

/** A clock face with no marks — the Recent view's "nothing used yet". */
export function EmptyRecentIllustration({ label }: { label: string }) {
  return (
    <Frame label={label}>
      <g fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="48" cy="48" r="20" />
        <path d="M48 48 L48 36" opacity="0.7" />
        <path d="M48 48 L58 54" opacity="0.7" />
        {/* the empty ring of history: no ticks to show */}
        <path d="M72 34 a24 24 0 0 1 0 28" opacity="0.3" />
      </g>
    </Frame>
  );
}

/** A magnifier over nothing — the generic nothing-found state. */
export function EmptySearchIllustration({ label }: { label: string }) {
  return (
    <Frame label={label}>
      <g fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="44" cy="42" r="16" />
        <path d="M55 53 L68 66" />
        {/* the empty result area: three fading lines, no hits */}
        <path d="M30 30 h8" opacity="0.25" />
        <path d="M28 44 h6" opacity="0.2" />
        <path d="M30 56 h7" opacity="0.15" />
      </g>
    </Frame>
  );
}
