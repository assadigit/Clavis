#!/usr/bin/env python3
"""M2+M3 part 2: i18n keys, the login editor's picker, the login trigger,
the dark-flip CSS, the brand flip data in the generator + regen, harness
fake data. Run AFTER m23-splice-1.py."""

def edit(path, old, new, count=1):
    with open(path) as f:
        src = f.read()
    assert old in src, f"NOT FOUND in {path}: {old[:90]!r}"
    src = src.replace(old, new, count)
    with open(path, "w") as f:
        f.write(src)
    print(f"  edited {path}")

# ============ the dark-flip rule (globals.css) ============
edit("frontend/src/globals.css",
""".clavis-icon-emoji {
  font-size: var(--text-md);
  line-height: 1;
}""",
""".clavis-icon-emoji {
  font-size: var(--text-md);
  line-height: 1;
}

/* The brand icon pack round: near-black official brand marks (X, Steam,
   GitHub, Grok…) flip to the text color in the dark theme — the brands'
   own dark-mode white marks (every black-brand publishes them); the rest
   of every palette keeps its official colors in both themes. */
html.solid .clavis-brand-glyph path[data-flip="true"] {
  fill: var(--text);
}""")

# ============ i18n: catBrands en+fa ============
edit("frontend/src/lib/clavis/locales/en.ts",
"""    catSymbols: "Symbols",
  },""",
"""    catSymbols: "Symbols",
    catBrands: "Brands",
  },""")

edit("frontend/src/lib/clavis/locales/fa.ts",
"""    catSymbols: "نشانه‌ها",
  },""",
"""    catSymbols: "نشانه‌ها",
    catBrands: "برندها",
  },""")

# ============ the generator: emit the flip flag on near-dark fills ============
edit("frontend/scripts/generate-brand-pack.mjs",
"""/* --- emit --- */""",
"""/* The dark-theme flip list: official near-black marks (their brands'
   dark-mode white marks are equally official). Contrast < 2:1 against the
   dark tile #202733 (computed at curation time; the tile token is stable). */
const DARK_TILE = "202733";
const relLum = (hex) => {
  const f = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
  return 0.2126 * f(parseInt(hex.slice(0, 2), 16)) + 0.7152 * f(parseInt(hex.slice(2, 4), 16)) + 0.0722 * f(parseInt(hex.slice(4, 6), 16));
};
const needsFlip = (fill) => {
  const a = relLum(fill), b = relLum(DARK_TILE);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) < 2;
};
for (const e of entries) for (const p of e.paths) p.flip = needsFlip(p.fill);

/* --- emit --- */""")

edit("frontend/scripts/generate-brand-pack.mjs",
"""  const paths = e.paths.map((p) => `{ d: "${p.d}", fill: "${p.fill}" }`).join(", ");""",
"""  const paths = e.paths.map((p) => `{ d: "${p.d}", fill: "${p.fill}", flip: ${p.flip ? "true" : "false"} }`).join(", ");""")

edit("frontend/scripts/generate-brand-pack.mjs",
"""  "export interface BrandIcon {",
  '  slug: string;',
  "  label: string;",
  "  aliases: string[];",
  "  paths: { d: string; fill: string }[];",
  "}",
""",
"""  "export interface BrandIcon {",
  '  slug: string;',
  "  label: string;",
  "  aliases: string[];",
  "  paths: { d: string; fill: string; flip: boolean }[];",
  "}",
""")

# ============ the login editor: the trigger + the panel + the commit ============
edit("frontend/src/components/clavis/editors/login-editor.tsx",
"""import { useState } from "react";
import { KeyRound, Link2, Plus, Trash2 } from "lucide-react";
import { Btn, CategorySelect, FieldHint, FieldLabel, TextInput, Toggle } from "../ui-bits";""",
"""import { useState } from "react";
import { KeyRound, Link2, Plus, Trash2 } from "lucide-react";
import { Btn, CategorySelect, FieldHint, FieldLabel, TextInput, Toggle } from "../ui-bits";
import { EntryTile } from "../icons";
import { EntryIconPicker } from "./entry-icon-picker";""")

edit("frontend/src/components/clavis/editors/login-editor.tsx",
"""  const [sites, setSites] = useState<Site[]>([{ url: "" }]);
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);""",
"""  const [sites, setSites] = useState<Site[]>([{ url: "" }]);
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  /* The brand icon pack round: the login editor's own glyph draft — the
   *  unified picker's pick lands here and rides createItem (the headline
   *  goal: pick the Gmail icon for a Gmail login). */
  const [icon, setIcon] = useState("");
  const [iconName, setIconName] = useState("");
  const [iconPickerOpen, setIconPickerOpen] = useState(false);""")

edit("frontend/src/components/clavis/editors/login-editor.tsx",
"""        fields,
        visibility: "",
        icon: "",
        iconName: "",
        isSecret: true,""",
"""        fields,
        visibility: "",
        icon,
        iconName,
        isSecret: true,""")

edit("frontend/src/components/clavis/editors/login-editor.tsx",
"""        <div className="flex flex-col" style={{ gap: "var(--space-1)" }}>
          <FieldLabel htmlFor="clavis-login-name">{t.loginEditor.name}</FieldLabel>
          <TextInput
            id="clavis-login-name"
            value={name}
            disabled={readOnly || saving}
            dir="auto"
            autoFocus
            placeholder={t.loginEditor.namePlaceholder}
            onChange={(e) => setName(e.target.value)}
          />
        </div>""",
"""        <div className="flex flex-col" style={{ gap: "var(--space-1)" }}>
          <FieldLabel htmlFor="clavis-login-name">{t.loginEditor.name}</FieldLabel>
          <div className="flex items-center" style={{ gap: "var(--space-2)" }}>
            <TextInput
              id="clavis-login-name"
              value={name}
              disabled={readOnly || saving}
              dir="auto"
              autoFocus
              placeholder={t.loginEditor.namePlaceholder}
              style={{ flex: "1 1 auto", minWidth: 0 }}
              onChange={(e) => setName(e.target.value)}
            />
            {/* The brand icon pack round: the picker trigger in the Name
                row (the website rows' input + icon-button shape). The
                trigger IS the live preview — it renders the draft's CURRENT
                glyph (brand → lucide → emoji → the Key type glyph), so a
                picked Gmail shows in the form immediately. */}
            <button
              type="button"
              className="clavis-btn clavis-btn-ghost clavis-focusable clavis-btn-icon"
              onClick={() => setIconPickerOpen((v) => !v)}
              disabled={readOnly || saving}
              aria-label={t.editorFields.icon}
              title={t.editorFields.iconPickHint}
              style={{ padding: "var(--space-1)", flexShrink: 0 }}
            >
              <EntryTile kind="item" isSecret icon={icon} iconName={iconName} />
            </button>
          </div>
          {iconPickerOpen ? (
            <div className="flex flex-col" style={{ gap: "var(--space-2)" }}>
              <EntryIconPicker
                initialKind={iconName !== "" ? "icon" : "emoji"}
                seedBrands
                onPickEmoji={(emoji) => {
                  setIcon(emoji);
                  setIconName("");
                  setIconPickerOpen(false);
                }}
                onPickIcon={(name2) => {
                  setIconName(name2);
                  setIcon("");
                  setIconPickerOpen(false);
                }}
                onClear={() => {
                  setIcon("");
                  setIconName("");
                  setIconPickerOpen(false);
                }}
              />
            </div>
          ) : null}
        </div>""")

# ============ EntryIconPicker: the seedBrands prop (the login editor's seeding) ============
edit("frontend/src/components/clavis/editors/entry-icon-picker.tsx",
"""import { useState } from "react";
import { EmojiPanel } from "./emoji-picker";
import { IconPicker } from "./icon-picker";
import { useStrings } from "@/lib/clavis/i18n";""",
"""import { useState } from "react";
import { EmojiPanel } from "./emoji-picker";
import { IconPicker } from "./icon-picker";
import { useStrings } from "@/lib/clavis/i18n";

/* The brand icon pack round: when the login editor seeds the panel with
 *  NO glyph set, the Icon kind opens ON the Brands tab (the one-click path
 *  the owner described: New → Add Login → pick the Gmail icon). The
 *  item/group editors never pass it — their seeding stays today's. */""")

edit("frontend/src/components/clavis/editors/entry-icon-picker.tsx",
"""export function EntryIconPicker({
  initialKind,
  onPickEmoji,
  onPickIcon,
  onClear,
}: {
  /** Seeds the segmented choice from the entry's current glyph. */
  initialKind: EntryIconKind;
  /** A pick commits the emoji AND retires the icon name (the exclusivity
   * contract above); the caller owns closing the panel. */
  onPickEmoji: (emoji: string) => void;
  /** A pick commits the icon name AND retires the emoji. */
  onPickIcon: (name: string) => void;
  /** The one clear — removes both stored fields. */
  onClear: () => void;
}) {
  const t = useStrings();
  const [kind, setKind] = useState<EntryIconKind>(initialKind);""",
"""export function EntryIconPicker({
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
  const [kind, setKind] = useState<EntryIconKind>(initialKind);""")

edit("frontend/src/components/clavis/editors/entry-icon-picker.tsx",
"""      {kind === "emoji" ? (
        /* The emoji panel's own pick() calls onInsert then onClose — the
           caller's onPickEmoji commits and closes the whole panel, so the
           trailing onClose is a belt-and-suspenders no-op. */
        <EmojiPanel onInsert={onPickEmoji} onClose={() => undefined} embed />
      ) : (
        <IconPicker onPick={onPickIcon} embed />
      )}""",
"""      {kind === "emoji" ? (
        /* The emoji panel's own pick() calls onInsert then onClose — the
           caller's onPickEmoji commits and closes the whole panel, so the
           trailing onClose is a belt-and-suspenders no-op. */
        <EmojiPanel onInsert={onPickEmoji} onClose={() => undefined} embed />
      ) : (
        <IconPicker onPick={onPickIcon} embed initialTab={seedBrands ? 10 : undefined} />
      )}""")

# ============ the dev harness: FAKE brand-carrying entries ============
edit("frontend/src/dev-harness-entry.tsx",
"""      items: [
        fakeItem({
          id: "fake-item-1",""",
"""      items: [
        /* The brand icon pack round's harness data: three brand-carrying
           FAKE entries (a Gmail login, a Steam credential, an OpenAI note)
           so the AFTER captures prove the tile, the popup row and the
           member row render the brand pick. */
        fakeItem({
          id: "fake-item-brand-1",
          name: "FAKE Gmail login",
          valueLast4: "mAIL",
          categoryId: "c1",
          tags: ["google"],
          isSecret: true,
          useCount: 9,
          lastUsedAt: T0,
          iconName: "brand:gmail",
        }),
        fakeItem({
          id: "fake-item-brand-2",
          name: "FAKE Steam library",
          categoryId: "c1",
          tags: ["gaming"],
          isSecret: true,
          useCount: 2,
          iconName: "brand:steam",
        }),
        fakeItem({
          id: "fake-item-brand-3",
          name: "FAKE OpenAI notes",
          categoryId: "c2",
          tags: [],
          isSecret: false,
          useCount: 1,
          iconName: "brand:openai",
        }),
        fakeItem({
          id: "fake-item-1",""")

print("M2+M3 part 2 done")
