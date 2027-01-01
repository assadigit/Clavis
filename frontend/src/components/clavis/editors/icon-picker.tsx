/**
 * CLAVIS — the curated icon picker (UX Round 2 §3.16/U21, v1.32.0), the
 * EmojiPanel's twin: the same search box + category tabs + grid chrome
 * (the shared .clavis-emoji-* classes — one picker pattern, one visual
 * language), over the LOCAL curated pack instead of the lazy emoji
 * dataset — no chunk, no loading state; 140 names ride ~30 KB of icons
 * already in the lucide bundle (ISC, zero new dependencies).
 *
 * The icon NAMES (title/aria) are lucide's own export names — data, like
 * the emoji dataset's English names (the §120 GROUP_TABS precedent);
 * category labels come from the dictionary. The grid buttons pick a NAME
 * (the vault stores `iconName`); EntryTile resolves the render order
 * iconName → emoji → type glyph.
 */
"use client";

import { useMemo, useState } from "react";
import { BrandGlyph, IranGlyph, Ix } from "../icons";
import { useStrings } from "@/lib/clavis/i18n";
import { ICON_CATEGORIES, ICON_LOOKUP } from "./icon-pack";
import { BRAND_CATEGORIES, BRAND_LOOKUP } from "./brand-pack";
import { IRAN_CATEGORIES, IRAN_LOOKUP, iranSearch } from "./iran-pack";

/* The tab row composes the lucide categories + the ONE Brands tab + the
   Iran Icons division (LAST — the owner's 2027-01-01 order, the mobile
   round's twin; the tabs wrap, no chrome change). */
const ALL_CATEGORIES = [...ICON_CATEGORIES, ...BRAND_CATEGORIES, ...IRAN_CATEGORIES];

/** A grid row: lucide names carry no "brand:" prefix; the Brands tab's
 *  rows do (the pick commits the namespaced value verbatim). */
type GridName = string; // "LucideName" | "brand:slug" | "iran:slug"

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
      /* The Iran division (the owner's 2027-01-01 round): BOTH scripts at
       * once — iranSearch normalizes the Persian (Arabic ي/ك unify with
       * ی/ک, ZWNJ collapses), so «ملت» and "mellat" both find بانک ملت. */
      for (const s of iranSearch(query)) hits.push("iran:" + s);
      return hits;
    }
    const cat = ALL_CATEGORIES[tab];
    return cat?.icons.map((n) => (cat.id === "brands" ? "brand:" + n : cat.id === "iran" ? "iran:" + n : n)) ?? [];
  }, [search, tab]);


  return (
    <div className="clavis-emoji-panel" data-flip="false" data-embed={embed === true ? "true" : undefined} role="dialog" aria-label={t.iconPicker.pickerAria}>
      <input
        type="search"
        className="glass-input"
        aria-label={t.iconPicker.searchAria}
        placeholder={t.iconPicker.searchPlaceholder}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        style={{ fontSize: "var(--text-sm)", padding: "var(--space-1) var(--space-2)" }}
      />
      <div className="clavis-emoji-tabs" role="tablist" aria-label={t.iconPicker.categoriesAria}>
        {ALL_CATEGORIES.map((c, i) => (
          <button
            key={c.id}
            type="button"
            role="tab"
            aria-selected={tab === i}
            onClick={() => {
              setTab(i);
              setQuery("");
            }}
            className="clavis-emoji-tab"
            title={t.iconPicker[c.labelKey]}
          >
            {t.iconPicker[c.labelKey]}
          </button>
        ))}
      </div>
      {results.length === 0 ? (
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
            const iran = name.startsWith("iran:") ? IRAN_LOOKUP.get(name.slice(5)) : undefined;
            /* The Iran cells' accessible name is the pack's own labelFa —
             * «بانک ملت» — in every locale (the pack is FOR the Iranian
             * user; the mobile round's same rule). */
            const title = iran ? iran.labelFa : brand ? brand.label : name;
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
                {/* UX Round 17 D2 (the parity fix): the icon/brand/Iran
                    cells ride the lg step (20px) — the emoji lane's own
                    size in the shared .clavis-emoji-cell; they were md
                    (16px), a fifth smaller than the emoji beside them. */}
                {iran ? (
                  <IranGlyph slug={iran.slug} size="lg" />
                ) : brand ? (
                  <BrandGlyph slug={brand.slug} size="lg" />
                ) : (
                  <Ix icon={ICON_LOOKUP.get(name)!} size="lg" />
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
