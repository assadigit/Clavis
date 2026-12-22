/**
 * CLAVIS — icon helpers.
 * Sizes are token-derived (font-size tokens) so no px value is hard-coded.
 * Every icon is aria-hidden; states are always paired with a text label.
 */
"use client";

import type { CSSProperties } from "react";
import { Folder, Key, Layers, Type } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { ICON_NAME_SET, ICON_LOOKUP } from "./editors/icon-pack";

export type IconSize = "sm" | "smPlus" | "md" | "lg" | "xl";

const SIZES: Record<IconSize, string> = {
  sm: "var(--text-md)",
  /* UX Round 6 (A1, the owner's ask): the copy affordance's glyph renders
     ~20 % larger than the old sm box (16px → 19.2px) — a token-derived
     step, never a hard-coded px (the token lint's own rule). */
  smPlus: "calc(var(--text-md) * 1.2)",
  md: "var(--text-lg)",
  lg: "var(--text-xl)",
  xl: "calc(var(--text-xl) * 3)",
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
  style,
}: {
  kind: "item" | "group";
  isSecret: boolean;
  /** One emoji the owner picked (the §88 field); "" = no icon picked. */
  icon?: string;
  /** A curated lucide name (the U21 field); unknown names are ignored. */
  iconName?: string;
  lg?: boolean;
  style?: CSSProperties;
}) {
  /* The validation set is the ONLY render gate — a stray name never
     renders (it renders the next step in the chain instead). */
  const glyph = resolveIconGlyph(iconName);
  return (
    <span className="clavis-icon-tile" data-lg={lg ? "true" : undefined} style={style}>
      {glyph ? (
        <Ix icon={glyph} size={lg ? "md" : "sm"} />
      ) : icon ? (
        <span className="clavis-icon-emoji" data-lg={lg ? "true" : undefined}>
          {icon}
        </span>
      ) : (
        <EntryTypeIcon kind={kind} isSecret={isSecret} size={lg ? "md" : "sm"} />
      )}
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
