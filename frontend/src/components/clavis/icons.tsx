/**
 * CLAVIS — icon helpers.
 * Sizes are token-derived (font-size tokens) so no px value is hard-coded.
 * Every icon is aria-hidden; states are always paired with a text label.
 */
"use client";

import type { CSSProperties } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Folder, Key, Layers, Type } from "lucide-react";
import { useLocale } from "@/lib/clavis/i18n";
import type { LucideIcon } from "lucide-react";
import { ICON_NAME_SET, ICON_LOOKUP } from "./editors/icon-pack";
import { BRAND_LOOKUP } from "./editors/brand-pack";
import { IRAN_LOOKUP } from "./editors/iran-pack";

export type IconSize = "sm" | "smPlus" | "md" | "lg" | "xl" | "xxl";

const SIZES: Record<IconSize, string> = {
  sm: "var(--text-md)",
  /* UX Round 6 (A1, the owner's ask): the copy affordance's glyph renders
     ~20 % larger than the old sm box (16px → 19.2px) — a token-derived
     step, never a hard-coded px (the token lint's own rule). */
  smPlus: "calc(var(--text-md) * 1.2)",
  md: "var(--text-lg)",
  lg: "var(--text-xl)",
  xl: "calc(var(--text-xl) * 3)",
  /* UX Round 17 D1 (the owner's "yes it's small, make it much bigger", at
     the round's close): the EDITOR PREVIEW seat's step — the one token the
     emoji tier reads too (--text-xxxl), so an icon picture and an emoji
     fill the 98px seat identically. The lock / key-loss screens keep xl. */
  xxl: "var(--text-xxxl)",
};

export interface IxProps {
  icon: LucideIcon;
  size?: IconSize;
  style?: CSSProperties;
  className?: string;
  /** U5/U8 (UX Round 2): lucide icons hardcode fill="none" on their <svg>,
   *  which beats any CSS fill inherited from the button — so an "active"
   *  star/pin rendered as an outline is the owner's very finding. Forwarding
   *  a fill prop passes it to the lucide element, whose Icon wrapper spreads
   *  rest props AFTER its defaults — the prop wins, currentColor still
   *  resolves, and the caller keeps the color on the button (the accent
   *  active state is unchanged). */
  fill?: string;
}

export function Ix({ icon: Icon, size = "md", style, className, fill }: IxProps) {
  return (
    <Icon
      aria-hidden
      className={className}
      /* Only pass the prop when set: an explicit fill={undefined} makes
         React DROP the attribute, which would strip even lucide's own
         fill="none" default — an attribute-less <svg> paints solid black
         in every browser. Absent prop → lucide's default survives. */
      {...(fill !== undefined ? { fill } : {})}
      style={{ width: SIZES[size], height: SIZES[size], flexShrink: 0, ...style }}
    />
  );
}

/** The BACK chevron, pointing the way the layout reads: ← in LTR, → in RTL.
 *  A back arrow drawn physically always points left — in the fa mirror it
 *  pointed away from where the user came from (the §120 RTL small round,
 *  DECISIONS §232). Reads the LIVE locale from the provider, so a Language
 *  flip turns every back seat the moment it lands. Every back arrow rides
 *  it: the drill-down header (popup.tsx), the clipboard-history header. */
export function BackChevron({ size = "sm", style }: { size?: IconSize; style?: CSSProperties }) {
  const { rtl } = useLocale();
  return <Ix icon={rtl ? ChevronRight : ChevronLeft} size={size} style={style} />;
}

/** Type icon: key = secret item, "T" = note/prompt item (U15, UX Round 2 —
 *  the owner asked for the T glyph over the old lines), stack = group,
 *  folder = category (v1.11.0 §51 — the palette's folder rows). */
export function EntryTypeIcon({
  kind,
  isSecret,
  size = "md",
  style,
}: {
  kind: "item" | "group" | "category";
  isSecret: boolean;
  size?: IconSize;
  style?: CSSProperties;
}) {
  if (kind === "category") return <Ix icon={Folder} size={size} style={style} />;
  if (kind === "group") return <Ix icon={Layers} size={size} style={style} />;
  if (isSecret) return <Ix icon={Key} size={size} style={style} />;
  return <Ix icon={Type} size={size} style={style} />;
}

/** U21 §3.16: resolve a stored iconName to its lucide component through the
 *  validation set — the ONLY gate (unknown names answer undefined, so the
 *  caller renders the next step in its chain). Shared by EntryTile and the
 *  member row's own tile. */
export function resolveIconGlyph(iconName?: string): LucideIcon | undefined {
  return iconName !== undefined && ICON_NAME_SET.has(iconName) ? ICON_LOOKUP.get(iconName) : undefined;
}

/** The Iran Icons division (the owner's 2027-01-01 order — the mobile
 *  round's pack, ported whole): a stored Iran pick is
 *  `iconName: "iran:<slug>"` — resolve the slug through IRAN_NAME_SET (the
 *  generated pack's own gate; an unknown slug answers undefined so the
 *  caller falls through to brand → lucide → emoji → the type glyph). */
export const IRAN_PREFIX = "iran:";

/** Strip the "iran:" namespace and return the slug IF it is a valid,
 *  renderable Iran pick (undefined otherwise — the chain's FIRST step). */
export function resolveIranSlug(iconName?: string): string | undefined {
  if (iconName === undefined || !iconName.startsWith(IRAN_PREFIX)) return undefined;
  const slug = iconName.slice(IRAN_PREFIX.length);
  return IRAN_LOOKUP.has(slug) ? slug : undefined;
}

/** The brand icon pack round (2026-12-24): a stored brand pick is
 *  `iconName: "brand:<slug>"` — resolve the slug through BRAND_NAME_SET (the
 *  generated pack's own gate; an unknown slug answers undefined so the
 *  caller falls through to lucide → emoji → the type glyph, exactly like a
 *  stray lucide name). */
export const BRAND_PREFIX = "brand:";

/** Strip the "brand:" namespace and return the slug IF it is a valid,
 *  renderable brand pick (undefined otherwise — the chain's first step). */
export function resolveBrandSlug(iconName?: string): string | undefined {
  if (iconName === undefined || !iconName.startsWith(BRAND_PREFIX)) return undefined;
  const slug = iconName.slice(BRAND_PREFIX.length);
  return BRAND_LOOKUP.has(slug) ? slug : undefined;
}

/** The brand glyph renderer (the spec's W2): the inline 24×24 <svg> with
 *  the pack's flat fill-path array, sized through the SAME token-derived
 *  SIZES map as Ix (no px — the token lint's rule). aria-hidden always:
 *  the entry's name is its accessible name. */
export function BrandGlyph({
  slug,
  size = "md",
  style,
}: {
  slug: string;
  size?: IconSize;
  style?: CSSProperties;
}) {
  const icon = BRAND_LOOKUP.get(slug);
  if (icon === undefined) return null;
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      className="clavis-brand-glyph"
      style={{ width: SIZES[size], height: SIZES[size], flexShrink: 0, ...style }}
    >
      {icon.paths.map((p, i) => (
        <path key={i} d={p.d} fill={"#" + p.fill} data-flip={p.flip ? "true" : undefined} />
      ))}
    </svg>
  );
}

/** The Iran glyph renderer (the pack's flat path array, the BrandGlyph
 *  recipe plus the two extensions the Iran sources needed): a path may
 *  carry a STROKE instead of a fill (stroke-drawn logos keep their scaled
 *  width) and an evenodd fill-rule (the cut-out marks — Maskan's chevron,
 *  Parsian's holes); the flip flag carries the theme the mark cannot read
 *  on ("true" = near-black → ink on dark, "paper" = near-white → ink on
 *  light — the CSS rules in globals.css). The raster fallback (the eight
 *  intricate emblems that ship their own designed app icons) renders an
 *  <img> from the public URL — it cannot take the flips (the recorded
 *  boundary, the mobile's §192). aria-hidden always: the entry's name is
 *  its accessible name. */
export function IranGlyph({
  slug,
  size = "md",
  style,
}: {
  slug: string;
  size?: IconSize;
  style?: CSSProperties;
}) {
  const icon = IRAN_LOOKUP.get(slug);
  if (icon === undefined) return null;
  if (icon.png !== undefined) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- a bundled static asset, not a remote image
      <img
        aria-hidden
        src={icon.png}
        alt=""
        className="clavis-iran-glyph"
        style={{ width: SIZES[size], height: SIZES[size], flexShrink: 0, objectFit: "contain", ...style }}
      />
    );
  }
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      className="clavis-iran-glyph"
      style={{ width: SIZES[size], height: SIZES[size], flexShrink: 0, ...style }}
    >
      {icon.paths.map((p, i) =>
        p.fill !== undefined ? (
          <path
            key={i}
            d={p.d}
            fill={"#" + p.fill}
            fillRule={p.fr === "evenodd" ? "evenodd" : undefined}
            data-flip={p.flip === true ? "true" : p.flip === "paper" ? "paper" : undefined}
          />
        ) : (
          <path
            key={i}
            d={p.d}
            fill="none"
            stroke={"#" + (p.stroke ?? "000000")}
            strokeWidth={p.sw ?? 1}
            data-flip={p.flip === true ? "true" : p.flip === "paper" ? "paper" : undefined}
          />
        ),
      )}
    </svg>
  );
}

/** The entry's kind — item, group, or (UX Round 17 D5) a folder: a
 *  Category now carries the same icon pair, so the chain resolves for it
 *  too and the fixed Folder glyph stays the fallback. */
export type EntryKind = "item" | "group" | "category";

/** The glyph chain WITHOUT the tile — iran → brand → lucide → emoji → the
 *  kind glyph — in one size step. EntryTile renders it inside its bordered
 *  square; the seats that draw a BARE mark (the tree's folder row, the
 *  sidebar's folder row — UX Round 17 D5) render it directly. `kind` picks
 *  the fallback glyph; `size` is the ladder step every branch rides (the
 *  same read for an emoji and an icon picture — D2's parity, one map). */
export function EntryGlyph({
  kind,
  isSecret,
  icon,
  iconName,
  size,
  emojiSize,
  style,
}: {
  kind: EntryKind;
  isSecret: boolean;
  icon?: string;
  iconName?: string;
  size: IconSize;
  /** Rides the currentColor glyphs (a lucide pick + the kind fallback) —
   *  the seat's own color, e.g. the tree's muted folder glyph. */
  style?: CSSProperties;
  /** The emoji's own step — defaults to `size`'s tile tier through the
   *  data attributes the CSS sizes (the emoji is TEXT, sized by the tile
   *  tier tokens, not by SIZES). */
  emojiSize?: "sm" | "lg" | "xl";
}) {
  const iranSlug = resolveIranSlug(iconName);
  const brandSlug = resolveBrandSlug(iconName);
  const glyph = resolveIconGlyph(iconName);
  const tier = emojiSize ?? "sm";
  if (iranSlug !== undefined) return <IranGlyph slug={iranSlug} size={size} />;
  if (brandSlug !== undefined) return <BrandGlyph slug={brandSlug} size={size} />;
  if (glyph) return <Ix icon={glyph} size={size} style={style} />;
  if (icon)
    return (
      <span className="clavis-icon-emoji" data-lg={tier === "lg" ? "true" : undefined} data-xl={tier === "xl" ? "true" : undefined}>
        {icon}
      </span>
    );
  return <EntryTypeIcon kind={kind} isSecret={isSecret} size={size} style={style} />;
}

/** Bitwarden-style icon tile: the entry type icon inside a bordered square.
 * §128 W5: a picked icon (the mobile's §88, one emoji per entry) renders
 * INSTEAD of the type glyph — the tile keeps its border square, only the
 * glyph swaps. Absent/empty → today's EntryTypeIcon, byte-for-byte.
 * UX Round 2 §3.16/U21: a curated lucide iconName renders AHEAD of the
 * emoji (iconName → icon → the type glyph); a name outside the curated
 * pack falls back through the same chain to the type glyph — old vaults
 * with stray names never break. */
export function EntryTile({
  kind,
  isSecret,
  icon,
  iconName,
  lg,
  xl,
  style,
  asButton,
}: {
  kind: EntryKind;
  isSecret: boolean;
  /** One emoji the owner picked (the §88 field); "" = no icon picked. */
  icon?: string;
  /** A curated lucide name (the U21 field); unknown names are ignored. */
  iconName?: string;
  lg?: boolean;
  /** UX Round 17 D1: the EDITOR PREVIEW tier — the owner's 98×98 seat
   *  (data-xl). The glyph rides the ladder's xl step (60px) and the emoji
   *  its matching --text-xxxl tier. */
  xl?: boolean;
  style?: CSSProperties;
  /** UX Round 15 (the owner's ask): the DETAIL heading's tile is the
   *  icon/emoji picker's trigger itself — the retired 34px Sticker button
   *  beside it died. Present → the SAME tile renders as a <button> (the
   *  tile's own look, plus cursor + the focusable ring); absent → the
   *  span every other seat renders, byte-identical. */
  asButton?: {
    onClick: () => void;
    ariaLabel: string;
    title: string;
    disabled?: boolean;
  };
}) {
  /* The validation set is the ONLY render gate — a stray name never
     renders (it renders the next step in the chain instead). The brand
     gate comes FIRST (the brand icon pack round): a valid "brand:<slug>"
     renders BrandGlyph inside the SAME bordered rounded-square tile. */
  /* UX Round 17 D2 (the parity fix): the lg tile's glyph rides the lg step
     (20px — the emoji lane's own size; it was md/16px); the new xl tile
     rides the xl step (60px); the plain tile keeps sm for both kinds. One
     SIZES read per seat, no CSS fork. */
  const step: IconSize = xl ? "xxl" : lg ? "lg" : "sm";
  const dataLg = { "data-lg": lg ? ("true" as const) : undefined };
  const dataXl = { "data-xl": xl ? ("true" as const) : undefined };
  const glyphChain = (
    <EntryGlyph
      kind={kind}
      isSecret={isSecret}
      icon={icon}
      iconName={iconName}
      size={step}
      emojiSize={xl ? "xl" : lg ? "lg" : "sm"}
    />
  );
  if (asButton) {
    return (
      <button
        type="button"
        className="clavis-icon-tile clavis-focusable"
        {...dataLg}
        {...dataXl}
        onClick={asButton.onClick}
        aria-label={asButton.ariaLabel}
        title={asButton.title}
        disabled={asButton.disabled}
        style={{ ...style, cursor: "pointer" }}
      >
        {glyphChain}
      </button>
    );
  }
  return (
    <span className="clavis-icon-tile" {...dataLg} {...dataXl} style={style}>
      {glyphChain}
    </span>
  );
}

/** Keycap-styled shortcut fragment (e.g. one per part of Ctrl+Shift+Space). */
export function ShortcutKeycaps({ shortcut }: { shortcut: string }) {
  const parts = shortcut.split("+").filter(Boolean);
  return (
    <span className="flex items-center flex-wrap" style={{ gap: "var(--space-1)" }}>
      {parts.map((p) => (
        <kbd key={p} className="clavis-keycap">
          {p}
        </kbd>
      ))}
    </span>
  );
}
