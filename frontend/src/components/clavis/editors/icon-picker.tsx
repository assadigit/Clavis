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
        {ICON_CATEGORIES.map((c, i) => (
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
      )}
    </div>
  );
}
