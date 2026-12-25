/**
 * CLAVIS — the UNIFIED entry icon picker (UX Round 5 U53, the owner's
 * ask: "currently the icon/emoji pick has two different icons, I want
 * them to be unified, so first user picks whether they want emoji/icon
 * then pick it — showing constantly two separate icons for emoji and
 * icon list is redundant").
 *
 * ONE trigger opens ONE panel: the segmented "Emoji | Icon" choice rides
 * the panel's top (the .clavis-mode-group pair — the same shape the
 * document editors' Plain/Rich switch wears), then the chosen kind's own
 * chrome renders below (the search box + category tabs + grid, the shared
 * .clavis-emoji-* classes — one picker pattern, one visual language).
 *
 * The choice is PRESENTATION state local to the panel; it seeds from what
 * the entry already carries (a curated iconName → "icon", an emoji →
 * "emoji", else "emoji") so the panel opens on the kind the tile is
 * showing. Switching kind never touches the draft — only a PICK or the
 * clear does.
 *
 * The two stores are MUTUALLY EXCLUSIVE by construction (U53's model, the
 * one lead glyph): EntryTile renders iconName → emoji → type glyph, so a
 * pick of either kind clears the other field — picking an emoji over an
 * existing icon visibly swaps the tile (before U53 the emoji landed
 * invisibly behind the winning iconName). The clear removes BOTH (the
 * tile falls back to the type glyph). Every pick closes the panel — the
 * emoji panel's own beat, now the icon kind's too.
 */
"use client";

import { useState } from "react";
import { EmojiPanel } from "./emoji-picker";
import { IconPicker } from "./icon-picker";
import { useStrings } from "@/lib/clavis/i18n";

/* The brand icon pack round: when the login editor seeds the panel with
 *  NO glyph set, the Icon kind opens ON the Brands tab (the one-click path
 *  the owner described: New → Add Login → pick the Gmail icon). The
 *  item/group editors never pass it — their seeding stays today's. */

/** The two kinds the unified panel switches between. */
export type EntryIconKind = "emoji" | "icon";

/** UX Round 5 (U53): the one trigger — the editors' headers carry THIS
 * glyph where the Smile + Shapes pair used to sit. The aria/title ride
 * the caller's props (the editors own their strings and their disabled
 * state); children is the glyph (Sticker in both editors today). */
export function EntryIconPickerTrigger({
  onClick,
  ariaLabel,
  title,
  disabled,
  children,
}: {
  onClick: () => void;
  ariaLabel: string;
  title: string;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      /* UX Round 14 (A2, 2.png — the avatar twins): the trigger joins the
         clavis-btn-icon family — a SQUARE rounded-border box (the 6px icon
         tier), never the generic button's rectangle — at the space-2
         padding tier it lands ~34px beside the lg tile's 48: the pair
         reads "big identity, small edit pencil". The aria/title contract
         is verbatim; the S8 ring-clearance margin rides on. */
      className="clavis-btn clavis-btn-ghost clavis-focusable clavis-btn-icon"
      onClick={onClick}
      aria-label={ariaLabel}
      title={title}
      disabled={disabled}
      /* S8 (the visual pass): the title's full-width focus ring keeps its
         3px clearance on each side — the constant --space-1 margin rides
         the trigger itself now (the retired Smile button's own rule,
         state-constant across the title's display and edit shapes). */
      style={{ padding: "var(--space-2)", flexShrink: 0, marginInlineEnd: "var(--space-1)" }}
    >
      {children}
    </button>
  );
}

export function EntryIconPicker({
  initialKind,
  seedBrands = false,
  onPickEmoji,
  onPickIcon,
  onClear,
}: {
  /** Seeds the segmented choice from the entry's current glyph. */
  initialKind: EntryIconKind;
  /** The brand icon pack round: seed the icon kind on the Brands tab
   *  (the login editor's no-glyph default; the item/group editors keep
   *  today's first-tab seeding). */
  seedBrands?: boolean;
  /** A pick commits the emoji AND retires the icon name (the exclusivity
   * contract above); the caller owns closing the panel. */
  onPickEmoji: (emoji: string) => void;
  /** A pick commits the icon name AND retires the emoji. */
  onPickIcon: (name: string) => void;
  /** The one clear — removes both stored fields. */
  onClear: () => void;
}) {
  const t = useStrings();
  const [kind, setKind] = useState<EntryIconKind>(initialKind);
  return (
    <div className="flex flex-col" style={{ gap: "var(--space-2)" }}>
      {/* The U53 choice row — the document editors' own segmented shape
          (clavis-mode-group + the U55 hairline), a radiogroup for the
          keyboard/screen-reader path. Presentation state only: switching
          never touches the draft. */}
      <div className="clavis-mode-group" role="radiogroup" aria-label={t.editorFields.iconKindAria}>
        <button
          type="button"
          role="radio"
          aria-checked={kind === "emoji"}
          onClick={() => setKind("emoji")}
          className="clavis-btn clavis-btn-ghost clavis-mode"
        >
          <span className="clavis-btn-label">{t.emojiPicker.title}</span>
        </button>
        <button
          type="button"
          role="radio"
          aria-checked={kind === "icon"}
          onClick={() => setKind("icon")}
          className="clavis-btn clavis-btn-ghost clavis-mode"
        >
          <span className="clavis-btn-label">{t.iconPicker.title}</span>
        </button>
      </div>
      {kind === "emoji" ? (
        /* The emoji panel's own pick() calls onInsert then onClose — the
           caller's onPickEmoji commits and closes the whole panel, so the
           trailing onClose is a belt-and-suspenders no-op. */
        <EmojiPanel onInsert={onPickEmoji} onClose={() => undefined} embed />
      ) : (
        <IconPicker onPick={onPickIcon} embed initialTab={seedBrands ? 10 : undefined} />
      )}
      <button
        type="button"
        className="clavis-btn clavis-btn-ghost clavis-focusable"
        onClick={onClear}
        style={{ alignSelf: "flex-start", padding: "var(--space-1) var(--space-2)" }}
      >
        <span aria-hidden>✕</span>
        {t.iconPicker.clear}
      </button>
    </div>
  );
}
