/**
 * CLAVIS — the FOLDER editor's body (UX Round 17 D5 — "folders carry icons
 * like every other kind": item, login, group, folder, subfolder).
 *
 * Until this round a folder's edit UI was the name-only CatModal. This
 * body gives it the same heading every entry editor has: the xl 98px
 * preview tile IS the picker's trigger (the owner's "at least 98×98 px"
 * seat — one seat, one size across every editor), the name field beside
 * it, and the unified Emoji|Icon panel in flow below. Create AND rename
 * both carry it: the sidebar owns the submission (createCategory with the
 * pair; renameCategory + setCategoryIcon on edit) and reads the pair
 * through `onIconChange` — this module owns only the presentation and the
 * pick's exclusivity (an emoji pick clears the curated name and vice
 * versa, the U53 contract every entry editor rides).
 *
 * The modal's footer (Cancel / Add|Rename) stays the sidebar's — the
 * body reports, it never submits.
 */
"use client";

import { useState } from "react";
import { EntryTile } from "./icons";
import { EntryIconPicker } from "./editors/entry-icon-picker";
import { FieldLabel, TextInput } from "./ui-bits";
import { useStrings } from "@/lib/clavis/i18n";

export function FolderEditorBody({
  name,
  onNameChange,
  nameAria,
  namePlaceholder,
  initialIcon = "",
  initialIconName = "",
  onIconChange,
  onNameEnter,
  readOnly = false,
}: {
  name: string;
  onNameChange: (next: string) => void;
  nameAria: string;
  namePlaceholder: string;
  /** The folder's current pair (rename mode); empty for a new folder. */
  initialIcon?: string;
  initialIconName?: string;
  /** Reports the pair on every change so the owner's submit reads it. */
  onIconChange: (icon: string, iconName: string) => void;
  /** Enter in the name field = the primary action (the modal's own rule). */
  onNameEnter: () => void;
  readOnly?: boolean;
}) {
  const t = useStrings();
  const [icon, setIcon] = useState(initialIcon);
  const [iconName, setIconName] = useState(initialIconName);
  const [pickerOpen, setPickerOpen] = useState(false);
  /* The pick is EXCLUSIVE (U53): an emoji retires the curated name and
     vice versa; the clear removes both (the tile falls back to the fixed
     Folder glyph). Every pick closes the panel — the editors' own beat. */
  const commit = (nextIcon: string, nextName: string) => {
    setIcon(nextIcon);
    setIconName(nextName);
    onIconChange(nextIcon, nextName);
  };
  return (
    /* The Modal shell's body carries no top padding (every modal's content
       provides its own); the 98px tile needs its air below the header —
       the inline editors' own 16px top step. */
    <div className="flex flex-col" style={{ gap: "var(--space-3)", paddingTop: "var(--space-4)" }}>
      <div className="flex items-center" style={{ gap: "var(--space-3)" }}>
        {/* The xl preview seat — the SAME tile the item/group/login editors
            ride (D1); clicking it opens the unified picker. */}
        <EntryTile
          kind="category"
          isSecret={false}
          icon={icon}
          iconName={iconName}
          xl
          asButton={
            readOnly
              ? undefined
              : {
                  onClick: () => setPickerOpen((v) => !v),
                  ariaLabel: t.editorFields.icon,
                  title: t.editorFields.iconPickHint,
                }
          }
        />
        <div className="flex flex-col" style={{ gap: "var(--space-1)", flex: "1 1 auto", minWidth: 0 }}>
          <FieldLabel htmlFor="clavis-folder-name">{nameAria}</FieldLabel>
          <TextInput
            id="clavis-folder-name"
            value={name}
            onChange={(e) => onNameChange(e.target.value)}
            placeholder={namePlaceholder}
            dir="auto"
            aria-label={nameAria}
            autoFocus
            onKeyDown={(e) => {
              if (e.key === "Enter" && name.trim() !== "") {
                e.preventDefault();
                onNameEnter();
              }
            }}
            style={{ width: "100%" }}
          />
        </div>
      </div>
      {pickerOpen ? (
        <EntryIconPicker
          initialKind={iconName !== "" ? "icon" : "emoji"}
          onPickEmoji={(emoji) => {
            commit(emoji, "");
            setPickerOpen(false);
          }}
          onPickIcon={(picked) => {
            commit("", picked);
            setPickerOpen(false);
          }}
          onClear={() => {
            commit("", "");
            setPickerOpen(false);
          }}
          onClose={() => setPickerOpen(false)}
        />
      ) : null}
    </div>
  );
}
