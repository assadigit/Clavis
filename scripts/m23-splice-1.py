#!/usr/bin/env python3
"""M2+M3 splice: BrandGlyph + the brand: gate at all three render sites,
the Brands tab, the login editor's picker. Applies surgical edits."""
import re, sys

def edit(path, old, new, count=1):
    with open(path) as f:
        src = f.read()
    assert old in src, f"NOT FOUND in {path}: {old[:80]!r}"
    src = src.replace(old, new, count)
    with open(path, "w") as f:
        f.write(src)
    print(f"  edited {path}")

# ============ M2: icons.tsx — BrandGlyph + resolveBrandIcon + EntryTile gate ============
edit("frontend/src/components/clavis/icons.tsx",
'''import { ICON_NAME_SET, ICON_LOOKUP } from "./editors/icon-pack";''',
'''import { ICON_NAME_SET, ICON_LOOKUP } from "./editors/icon-pack";
import { BRAND_LOOKUP } from "./editors/brand-pack";''')

edit("frontend/src/components/clavis/icons.tsx",
'''/** U21 §3.16: resolve a stored iconName to its lucide component through the
 *  validation set — the ONLY gate (unknown names answer undefined, so the
 *  caller renders the next step in its chain). Shared by EntryTile and the
 *  member row's own tile. */
export function resolveIconGlyph(iconName?: string): LucideIcon | undefined {
  return iconName !== undefined && ICON_NAME_SET.has(iconName) ? ICON_LOOKUP.get(iconName) : undefined;
}''',
'''/** U21 §3.16: resolve a stored iconName to its lucide component through the
 *  validation set — the ONLY gate (unknown names answer undefined, so the
 *  caller renders the next step in its chain). Shared by EntryTile and the
 *  member row's own tile. */
export function resolveIconGlyph(iconName?: string): LucideIcon | undefined {
  return iconName !== undefined && ICON_NAME_SET.has(iconName) ? ICON_LOOKUP.get(iconName) : undefined;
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
}''')

# The flip data: the generator must emit it. First fix EntryTile:
edit("frontend/src/components/clavis/icons.tsx",
'''  /* The validation set is the ONLY render gate — a stray name never
     renders (it renders the next step in the chain instead). */
  const glyph = resolveIconGlyph(iconName);
  return (
    <span className="clavis-icon-tile" data-lg={lg ? "true" : undefined} style={style}>
      {glyph ? (
        <Ix icon={glyph} size={lg ? "md" : "sm"} />
      ) : icon ? (''',
'''  /* The validation set is the ONLY render gate — a stray name never
     renders (it renders the next step in the chain instead). The brand
     gate comes FIRST (the brand icon pack round): a valid "brand:<slug>"
     renders BrandGlyph inside the SAME bordered rounded-square tile. */
  const brandSlug = resolveBrandSlug(iconName);
  const glyph = resolveIconGlyph(iconName);
  return (
    <span className="clavis-icon-tile" data-lg={lg ? "true" : undefined} style={style}>
      {brandSlug !== undefined ? (
        <BrandGlyph slug={brandSlug} size={lg ? "md" : "sm"} />
      ) : glyph ? (
        <Ix icon={glyph} size={lg ? "md" : "sm"} />
      ) : icon ? (''')

# ============ M2: popup rows inline chain ============
edit("frontend/src/components/clavis/popup/rows.tsx",
'''import { EntryTypeIcon, Ix, resolveIconGlyph } from "../icons";''',
'''import { BrandGlyph, EntryTypeIcon, Ix, resolveBrandSlug, resolveIconGlyph } from "../icons";''')

edit("frontend/src/components/clavis/popup/rows.tsx",
'''        {/* UX Round 2 §3.16/U21: EntryTile's order (iconName → emoji → type
            glyph) in the popup's own markup (its rows keep sm glyphs). */}
        {resolveIconGlyph(row.iconName) ? (''',
'''        {/* UX Round 2 §3.16/U21: EntryTile's order (iconName → emoji → type
            glyph) in the popup's own markup (its rows keep sm glyphs). The
            brand gate rides FIRST (the brand icon pack round) — all three
            render sites change together or the round fails its acceptance. */}
        {resolveBrandSlug(row.iconName) !== undefined ? (
          <BrandGlyph slug={resolveBrandSlug(row.iconName)!} size="sm" />
        ) : resolveIconGlyph(row.iconName) ? (''')

# ============ M2: group member row inline chain ============
edit("frontend/src/components/clavis/group-editor/group-member-row.tsx",
'''import { EntryTypeIcon, Ix, resolveIconGlyph } from "../icons";''',
'''import { BrandGlyph, EntryTypeIcon, Ix, resolveBrandSlug, resolveIconGlyph } from "../icons";''')

edit("frontend/src/components/clavis/group-editor/group-member-row.tsx",
'''        {/* UX Round 2 §3.16/U21: the member row's lead glyph rides the same
            order as EntryTile (iconName → emoji → type glyph), kept in this
            file's own markup because its glyph sizes are the dense list's
            (md), one step above the tile rows'. */}
        {resolveIconGlyph(item.iconName) ? (''',
'''        {/* UX Round 2 §3.16/U21: the member row's lead glyph rides the same
            order as EntryTile (brand → iconName → emoji → type glyph; the
            brand gate FIRST — the brand icon pack round's third site),
            kept in this file's own markup because its glyph sizes are the
            dense list's (md), one step above the tile rows'. */}
        {resolveBrandSlug(item.iconName) !== undefined ? (
          <BrandGlyph slug={resolveBrandSlug(item.iconName)!} size="md" />
        ) : resolveIconGlyph(item.iconName) ? (''')

# ============ M3: the Brands tab in the Icon grid ============
edit("frontend/src/components/clavis/editors/icon-picker.tsx",
'''import { useMemo, useState } from "react";
import { Ix } from "../icons";
import { useStrings } from "@/lib/clavis/i18n";
import { ICON_CATEGORIES, ICON_LOOKUP } from "./icon-pack";

export function IconPicker({ onPick, embed }: { onPick: (name: string) => void; embed?: boolean }) {
  const t = useStrings();
  const [tab, setTab] = useState(0);
  const [query, setQuery] = useState("");

  /* Search spans the whole pack (the emoji panel's own rule); a category
     tab is the browse view. */
  const search = query.trim().toLowerCase();
  const results: string[] = useMemo(() => {
    if (search !== "") {
      const all: string[] = [];
      for (const c of ICON_CATEGORIES) for (const n of c.icons) all.push(n);
      return all.filter((n) => n.toLowerCase().includes(search));
    }
    return ICON_CATEGORIES[tab]?.icons ?? [];
  }, [search, tab]);''',
'''import { useMemo, useState } from "react";
import { BrandGlyph, Ix } from "../icons";
import { useStrings } from "@/lib/clavis/i18n";
import { ICON_CATEGORIES, ICON_LOOKUP } from "./icon-pack";
import { BRAND_CATEGORIES, BRAND_LOOKUP } from "./brand-pack";

/* The tab row composes the lucide categories + the ONE Brands tab (LAST —
   the spec's W3; the tabs wrap, no chrome change). */
const ALL_CATEGORIES = [...ICON_CATEGORIES, ...BRAND_CATEGORIES];

/** A grid row: lucide names carry no "brand:" prefix; the Brands tab's
 *  rows do (the pick commits the namespaced value verbatim). */
type GridName = string; // "LucideName" | "brand:slug"

export function IconPicker({ onPick, embed, initialTab }: { onPick: (name: string) => void; embed?: boolean; initialTab?: number }) {
  const t = useStrings();
  const [tab, setTab] = useState(initialTab ?? 0);
  const [query, setQuery] = useState("");

  /* Search spans BOTH packs (the emoji panel's own rule); a brand matches
   *  on its label AND its aliases (chatgpt finds OpenAI, google mail finds
   *  Gmail — the manifest carries the full alias table). A category tab is
   *  the browse view. */
  const search = query.trim().toLowerCase();
  const results: GridName[] = useMemo(() => {
    if (search !== "") {
      const all: GridName[] = [];
      for (const c of ICON_CATEGORIES) for (const n of c.icons) all.push(n);
      const hits = all.filter((n) => n.toLowerCase().includes(search));
      for (const c of BRAND_CATEGORIES) {
        for (const s of c.icons) {
          const b = BRAND_LOOKUP.get(s);
          if (!b) continue;
          const hay = [b.label.toLowerCase(), ...b.aliases];
          if (hay.some((term) => term.includes(search) || search.includes(term.replace(/ /g, "")))) hits.push("brand:" + s);
        }
      }
      return hits;
    }
    return ALL_CATEGORIES[tab]?.icons.map((n) => (ALL_CATEGORIES[tab].id === "brands" ? "brand:" + n : n)) ?? [];
  }, [search, tab]);

  const isBrandTab = ALL_CATEGORIES[tab]?.id === "brands";''')

edit("frontend/src/components/clavis/editors/icon-picker.tsx",
'''      <div className="clavis-emoji-tabs" role="tablist" aria-label={t.iconPicker.categoriesAria}>
        {ICON_CATEGORIES.map((c, i) => (''',
'''      <div className="clavis-emoji-tabs" role="tablist" aria-label={t.iconPicker.categoriesAria}>
        {ALL_CATEGORIES.map((c, i) => (''')

edit("frontend/src/components/clavis/editors/icon-picker.tsx",
'''      {results.length === 0 ? (
        <p className="t-muted" style={{ margin: 0, fontSize: "var(--text-sm)", padding: "var(--space-2)" }}>
          {t.iconPicker.noMatch(query.trim())}
        </p>
      ) : (
        <div
          className="clavis-emoji-grid clavis-scroll"
          role="listbox"
          aria-label={search === "" ? t.iconPicker[ICON_CATEGORIES[tab].labelKey] : t.iconPicker.resultsAria}
        >
          {results.map((name) => (
            <button
              key={name}
              type="button"
              role="option"
              aria-selected={false}
              title={name}
              aria-label={`${name} icon`}
              onClick={() => onPick(name)}
              className="clavis-emoji-cell"
            >
              <Ix icon={ICON_LOOKUP.get(name)!} size="md" />
            </button>
          ))}
        </div>
      )}''',
'''      {results.length === 0 ? (
        <p className="t-muted" style={{ margin: 0, fontSize: "var(--text-sm)", padding: "var(--space-2)" }}>
          {t.iconPicker.noMatch(query.trim())}
        </p>
      ) : (
        <div
          className="clavis-emoji-grid clavis-scroll"
          role="listbox"
          aria-label={search === "" ? t.iconPicker[ALL_CATEGORIES[tab].labelKey] : t.iconPicker.resultsAria}
        >
          {results.map((name) => {
            const brand = name.startsWith("brand:") ? BRAND_LOOKUP.get(name.slice(6)) : undefined;
            const title = brand ? brand.label : name;
            return (
              <button
                key={name}
                type="button"
                role="option"
                aria-selected={false}
                title={title}
                aria-label={`${title} icon`}
                onClick={() => onPick(name)}
                className="clavis-emoji-cell"
              >
                {brand ? (
                  <BrandGlyph slug={brand.slug} size="md" />
                ) : (
                  <Ix icon={ICON_LOOKUP.get(name)!} size="md" />
                )}
              </button>
            );
          })}
        </div>
      )}''')

print("M2+M3 part 1 done")
