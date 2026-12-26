/**
 * CLAVIS — the emoji picker of the rich-text document editor (v1.15.0,
 * DECISIONS §57). Full pack: all 1,914 emojis of Unicode 15.1 in their nine
 * CLDR groups, with live search over the English names and a recents row.
 *
 * The dataset is a lazy Vite chunk (~400 KB JSON, unicode-emoji-json, MIT)
 * that loads the first time the picker opens — the app is fully offline.
 *
 * Split in two (v1.15.0, after the harness round): the trigger rides in the
 * toolbar, the PANEL is rendered by RichTextEditor against the editor's own
 * container — anchoring it to the 28px trigger wrapper squeezed the panel
 * to a sliver. The grid swallows mousedown so the caret never leaves the
 * editor; the insert path in RichTextEditor restores the saved selection
 * before execCommand("insertText").
 */
"use client";

import { useEffect, useMemo, useState } from "react";
import { Smile, X } from "lucide-react";
import { Ix } from "../icons";
import { useStrings } from "@/lib/clavis/i18n";
import type { EmojiEntry, EmojiGroup } from "./emoji-types";

/** Short tab labels for the nine CLDR groups (dataset order). These are the
 *  DATASET'S own group names — data, not UI chrome — so they stay as-is in
 *  every locale, exactly like the English emoji names the search matches. */
const GROUP_TABS: { title: string; short: string }[] = [
  { title: "Smileys & Emotion", short: "Smileys" },
  { title: "People & Body", short: "People" },
  { title: "Animals & Nature", short: "Animals" },
  { title: "Food & Drink", short: "Food" },
  { title: "Travel & Places", short: "Travel" },
  { title: "Activities", short: "Activities" },
  { title: "Objects", short: "Objects" },
  { title: "Symbols", short: "Symbols" },
  { title: "Flags", short: "Flags" },
];

const RECENTS_KEY = "clavis.recentEmoji";
const RECENTS_MAX = 24;

/* One dataset load per page: the panel unmounts on close, but the 400 KB
   chunk is fetched exactly once (the in-flight/loaded promise is cached at
   module level — reopening shows the grid on the next frame).
 *
 * UX Round 15 (j.png — the owner's find, "some emojis are missing, instead
 * a weird rectangle appears"): the Unicode 15.1 dataset carries codepoints
 * the machine's emoji font may not have (older Segoe UI Emoji builds), and
 * those render as tofu boxes. The load passes every emoji through a canvas
 * glyph probe: measure each one's rendered width against a known-
 * unsupported baseline (a private-use codepoint no font carries); an
 * equal width means no glyph exists on THIS machine — filtered out. No
 * hardcoded list: the filter is honest per machine, and an empty-group
 * sweep keeps the tabs honest too. */
function supportsGlyph(ctx: CanvasRenderingContext2D, emoji: string, tofuWidth: number): boolean {
  return Math.abs(ctx.measureText(emoji).width - tofuWidth) > 0.5;
}

function filterUnsupported(groups: EmojiGroup[]): EmojiGroup[] {
  try {
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) return groups;
    /* The probe size is a JS number, not a CSS literal (the token lint
       owns px strings); 16px is the canvas probe's own convention. */
    const probeSize = 16;
    ctx.font = `${probeSize}px sans-serif`;
    const tofu = ctx.measureText("\uE000").width; /* PUA: no font carries it */
    if (tofu <= 0) return groups;
    return groups
      .map((g) => ({ ...g, emojis: g.emojis.filter((e) => supportsGlyph(ctx, e.emoji, tofu)) }))
      .filter((g) => g.emojis.length > 0);
  } catch {
    return groups; /* no canvas (tests, SSR): the dataset stands */
  }
}

let datasetPromise: Promise<EmojiGroup[]> | null = null;
function loadDataset(): Promise<EmojiGroup[]> {
  if (!datasetPromise) {
    datasetPromise = import("unicode-emoji-json/data-by-group.json")
      .then((m) => m.default as EmojiGroup[])
      .then(filterUnsupported);
  }
  return datasetPromise;
}

function loadRecents(): string[] {
  try {
    const raw = localStorage.getItem(RECENTS_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((e): e is string => typeof e === "string").slice(0, RECENTS_MAX);
  } catch {
    return [];
  }
}

function saveRecents(list: string[]): void {
  try {
    localStorage.setItem(RECENTS_KEY, JSON.stringify(list));
  } catch {
    /* storage unavailable (private mode) — recents just don't persist */
  }
}

/** The toolbar trigger. The panel itself is owned by RichTextEditor so it
 *  can span the editor's full width (see the file header). */
export function EmojiTrigger({ open, onToggle, disabled }: { open: boolean; onToggle: () => void; disabled?: boolean }) {
  const t = useStrings();
  return (
    <button
      type="button"
      disabled={disabled}
      title={t.emojiPicker.title}
      aria-label={t.emojiPicker.insertAria}
      aria-haspopup="true"
      aria-expanded={open}
      /* mousedown is swallowed so the editor's selection survives the click */
      onMouseDown={(e) => e.preventDefault()}
      onClick={onToggle}
      className="clavis-btn clavis-btn-ghost clavis-tool clavis-btn-bare"
    >
      <Ix icon={Smile} size="md" />
    </button>
  );
}

export function EmojiPanel({ onInsert, onClose, flip, embed }: { onInsert: (emoji: string) => void; onClose: () => void; flip?: boolean; embed?: boolean }) {
  const t = useStrings();
  const [groups, setGroups] = useState<EmojiGroup[] | null>(null);
  const [tab, setTab] = useState(0);
  const [query, setQuery] = useState("");
  const [recents, setRecents] = useState<string[]>([]);

  /* Recents load with the panel (localStorage is never touched on the
     closed path). */
  useEffect(() => {
    setRecents(loadRecents());
  }, []);

  /* The dataset loads once per page (module-level cache), on first open. */
  useEffect(() => {
    if (groups) return;
    let alive = true;
    void loadDataset().then((g) => {
      if (alive) setGroups(g);
    });
    return () => {
      alive = false;
    };
  }, [groups]);

  const search = query.trim().toLowerCase();
  const results: EmojiEntry[] = useMemo(() => {
    if (!groups) return [];
    if (search !== "") {
      const all: EmojiEntry[] = [];
      for (const g of groups) for (const e of g.emojis) all.push(e);
      return all.filter((e) => e.name.includes(search));
    }
    if (tab === -1) {
      /* Recents tab: map the stored characters back to their entries so the
         grid keeps names/labels. Unknown characters (dataset update) are
         skipped. */
      const byEmoji = new Map<string, EmojiEntry>();
      for (const g of groups) for (const e of g.emojis) byEmoji.set(e.emoji, e);
      return recents.map((r) => byEmoji.get(r)).filter((e): e is EmojiEntry => Boolean(e));
    }
    return groups[tab]?.emojis ?? [];
  }, [groups, search, tab, recents]);

  function pick(emoji: string) {
    onInsert(emoji);
    /* The recents write happens BEFORE the unmounting close() — a state
       updater would be dropped when the panel unmounts in the same batch
       (and side effects do not belong in updaters anyway). */
    const next = [emoji, ...recents.filter((e) => e !== emoji)].slice(0, RECENTS_MAX);
    saveRecents(next);
    setRecents(next);
    onClose();
  }

  return (
    <div className="clavis-emoji-panel" data-flip={flip === true ? "true" : "false"} data-embed={embed === true ? "true" : undefined} role="dialog" aria-label={t.emojiPicker.pickerAria}>
      <div className="flex items-center" style={{ gap: "var(--space-1)" }}>
        <input
          type="search"
          className="glass-input"
          aria-label={t.emojiPicker.searchAria}
          placeholder={t.emojiPicker.searchPlaceholder}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          style={{ fontSize: "var(--text-sm)", padding: "var(--space-1) var(--space-2)", minWidth: 0, flex: "1 1 auto" }}
        />
        {/* UX Round 15 (j.png — the owner's ask): the panel's close ✕.
            The EMBED seat hides its own (the entry picker's header ✕
            covers the whole unified panel). */}
        {embed ? null : (
          <button
            type="button"
            className="clavis-btn clavis-btn-ghost clavis-focusable clavis-btn-bare"
            aria-label={t.emojiPicker.close}
            title={t.emojiPicker.close}
            onClick={onClose}
            style={{ padding: "var(--space-1)", flexShrink: 0 }}
          >
            <Ix icon={X} size="sm" />
          </button>
        )}
      </div>
      {groups === null ? (
        <p className="t-muted" style={{ margin: 0, fontSize: "var(--text-sm)", padding: "var(--space-2)" }} role="status">
          {t.emojiPicker.loading}
        </p>
      ) : (
        <>
          <div className="clavis-emoji-tabs" role="tablist" aria-label={t.emojiPicker.categoriesAria}>
            {recents.length > 0 && search === "" ? (
              <button type="button" role="tab" aria-selected={tab === -1} onClick={() => setTab(-1)} className="clavis-emoji-tab">
                {t.emojiPicker.recent}
              </button>
            ) : null}
            {GROUP_TABS.map((g, i) => (
              <button
                key={g.title}
                type="button"
                role="tab"
                aria-selected={tab === i}
                onClick={() => setTab(i)}
                className="clavis-emoji-tab"
                title={g.title}
              >
                {g.short}
              </button>
            ))}
          </div>
          {results.length === 0 ? (
            <p className="t-muted" style={{ margin: 0, fontSize: "var(--text-sm)", padding: "var(--space-2)" }}>
              {search === "" ? t.emojiPicker.noRecent : t.emojiPicker.noMatch(query.trim())}
            </p>
          ) : (
            <div
              className="clavis-emoji-grid clavis-scroll"
              role="listbox"
              aria-label={search === "" ? (tab === -1 ? t.emojiPicker.recentAria : GROUP_TABS[tab]?.title) : t.emojiPicker.resultsAria}
              onMouseDown={(e) => e.preventDefault()}
            >
              {results.map((e) => (
                <button
                  key={e.slug}
                  type="button"
                  role="option"
                  aria-selected={false}
                  title={e.name}
                  aria-label={`${e.name} emoji`}
                  onClick={() => pick(e.emoji)}
                  className="clavis-emoji-cell"
                >
                  {e.emoji}
                </button>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
