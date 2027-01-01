/**
 * CLAVIS — group editor (SPEC §5.5): fields plus the member well (a
 * compact summary of the group's items). All member management — drag
 * reorder, add, remove — happens in the dedicated Manage items modal.
 * v1.13.0 (DECISIONS §55): member rows can pop an item straight into the
 * full-modal editor (onOpenFullEditor, carrying this group's context).
 *
 * S7 (2026-12-17, MASTER-SPEC "Document" + the sidebar quick-edit
 * direction): the sidebar title adopts editors/inline-title.tsx (the
 * item sidebar's own click-to-edit — one model across the detail column;
 * the visible Name input stays: there is no group full editor), the
 * document group's footer Copy is retired (genuinely identical to the
 * panel's prominent "Copy document" — both the backend "copy" verb with
 * kind:group), and the export menu's orange plaintext hint is removed
 * (text-only). DECISIONS §139.
 */
"use client";

import { useCallback, useMemo, useState } from "react";
import { toast } from "sonner";
import { Check, ClipboardPaste, Copy, FileJson, FileText, FilePlus2, KeyRound, Layers, MoreHorizontal, Plus, Star, Trash2 } from "lucide-react";
import type { CallFn } from "@/lib/clavis/client";
import { downloadExport } from "@/lib/clavis/client";
import { parseCredentialBlock } from "@/lib/clavis/dotenv";
import { useStrings } from "@/lib/clavis/i18n";
import type { ClavisState, Group } from "@/lib/clavis/types";
import { isDocumentGroup } from "@/lib/clavis/types";
import type { Selection } from "./app-types";
import { allTags, formatDateTime, formatSavedStamp, groupMemberKeys, sharedCountMap } from "./derive";
import { DocumentPanel } from "./group-editor/document-panel";
import { EntryIconPicker } from "./editors/entry-icon-picker";
import { useInlineEditGuard, type InlineEditGuard } from "./editors/inline-guard";
import { InlineTitle } from "./editors/inline-title";
import { GroupMemberRow } from "./group-editor/group-member-row";
import { QuickAddForm } from "./group-editor/quick-add-form";
import { ManualCopyModal } from "./manual-copy-modal";
import { EntryTile, Ix } from "./icons";
import { pinWouldRefuse } from "./entry-list/tree";
import { Btn, CategorySelect, FieldHint, FieldLabel, Menu, MenuItem, Modal, TagInput, TextArea, TextInput } from "./ui-bits";

export interface GroupEditorProps {
  mode: "create" | "edit";
  state: ClavisState;
  call: CallFn;
  readOnly: boolean;
  group?: Group;
  onDone: (sel: Selection) => void;
  onSelectEntry: (sel: Selection) => void;
  deleteEntry: (kind: "item" | "group", id: string) => void;
  onManageItems?: () => void;
  /** v1.13.0 (§55): pop a member into the full-modal editor — called with
   *  the item's selection INCLUDING this group's context (SPEC §5.6). */
  onOpenFullEditor?: (sel: Selection) => void;
  /** v1.14.0 (§56): open this document group's content in the full-modal
   *  document editor — called with the group's id and the inline draft the
   *  document panel is holding (null = fetch the stored document). */
  onOpenDocumentEditor?: (groupId: string, initialText: string | null) => void;
  onCancelCreate: () => void;
  /** UX Round 3 S1 (U23, DECISIONS §149): the manager's dirty-leave guard
   *  seam — the EDIT-mode editor publishes {dirty, name, save} through
   *  this ref so a selection change asks instead of silently discarding
   *  (the item editor's own rule, mirrored). */
  leaveGuardRef?: React.RefObject<InlineEditGuard | null>;
}

interface GroupDraft {
  name: string;
  categoryId: string | null;
  tags: string[];
  pinned: boolean;
  /** §128 W5: the picked emoji (the mobile's §88) — "" = none picked. */
  icon: string;
  /** UX Round 2 §3.16/U21: the curated lucide name — "" = none picked. */
  iconName: string;
}

function draftFromGroup(group: Group): GroupDraft {
  return { name: group.name, categoryId: group.categoryId, tags: group.tags, pinned: group.pinned, icon: group.icon ?? "", iconName: group.iconName ?? "" };
}

export function GroupEditor(props: GroupEditorProps) {
  const { mode, state, call, readOnly, group, onDone, onSelectEntry, deleteEntry, onManageItems, onOpenDocumentEditor, onCancelCreate, leaveGuardRef } = props;

  const t = useStrings();

  const [draft, setDraft] = useState<GroupDraft>(() =>
    group
      ? draftFromGroup(group)
      : { name: "", categoryId: null, tags: [], pinned: false, icon: "", iconName: "" }
  );
  const [saving, setSaving] = useState(false);
  /* Create mode: the two storage modes (v1.5.0 §40). "items" is the classic
     group of named credentials (with the optional whole-.env paste);
     "document" stores ONE pasted file verbatim. */
  const [createMode, setCreateMode] = useState<"items" | "document">("items");
  /* "items" create mode: paste a whole project's credentials as KEY=value
     lines and Clavis builds the group AND every member item in one shot. */
  const [envText, setEnvText] = useState("");
  /* "document" create mode: the whole pasted file, stored byte-exact —
     deliberately NEVER trimmed, parsed or re-formatted. */
  const [docText, setDocText] = useState("");
  /* UX Round 11: the create-time secret flag died with the Secret toggle —
     new document groups store isSecret: false and copies ride the normal
     clipboard. */

  /* The manager remounts this editor with a fresh key whenever the group or
     its updatedAt changes, so the draft resets by remounting. */

  const members = useMemo(() => (group ? groupMemberKeys(group, state.data) : []), [group, state.data]);
  const shared = useMemo(() => sharedCountMap(state.data), [state.data]);

  /* U23 (UX Round 3 S1): the draft-vs-stored comparison, extracted from
     today's dirty memo so the discrete-change gate can ask it about a
     PROPOSED draft before the confirm fires. */
  const draftIsDirty = useCallback(
    (d: GroupDraft): boolean => {
      if (!group) return true;
      const o = draftFromGroup(group);
      return (
        o.name !== d.name ||
        o.categoryId !== d.categoryId ||
        o.pinned !== d.pinned ||
        o.icon !== d.icon ||
        o.iconName !== d.iconName ||
        o.tags.join("\u0000") !== d.tags.join("\u0000")
      );
    },
    [group],
  );

  const dirty = useMemo(() => draftIsDirty(draft), [draftIsDirty, draft]);

  /* Live parse of the pasted block (v1.6.0 §45): the TOLERANT parser —
     exactly what the store will create (classic KEY=value, spaced KEY = value,
     "Name: value" and markdown bullets all count), with the preview keys
     deduped like the store dedupes them. */
  const envPreview = useMemo(() => {
    if (mode !== "create" || createMode !== "items") return null;
    const { creds, bad } = parseCredentialBlock(envText);
    return { creds, bad };
  }, [mode, createMode, envText]);

  /* Live size preview of the pasted document (byte-exact storage, so the
     preview counts exactly what will be saved). */
  const docPreview = useMemo(() => {
    if (mode !== "create" || createMode !== "document") return null;
    return {
      chars: docText.length,
      lines: docText === "" ? 0 : docText.split("\n").length,
    };
  }, [mode, createMode, docText]);

  /* Payload for the manual-copy fallback dialog (only set when the platform
     copy failed and the exact text has been fetched). */
  const [manualText, setManualText] = useState<string | null>(null);
  /* Round 10 (xff.png): the header CTA's copied beat — the same ✓
     rhythm the row copy carries (1600ms, the U59 cadence), so the blue
     button answers the click with a visible success read. */
  const [copiedDoc, setCopiedDoc] = useState(false);
  /* §128 W5 planted the emoji panel's open state; UX Round 5 (U53)
     collapsed the two pickers into ONE unified panel — this is its open
     state (the Emoji|Icon choice lives inside the panel itself). */
  const [iconPickerOpen, setIconPickerOpen] = useState(false);
  /* U23 (UX Round 3 S1): the discrete-change save-confirm — the snapshot
     holds the draft EXACTLY as it was before the discrete change, so
     Cancel reverts exactly that change (never the whole draft). */
  const [confirmSave, setConfirmSave] = useState<GroupDraft | null>(null);

  /* U23 (UX Round 3 S1): the DISCRETE-change save-confirm gate — the
     group editor's own trigger map (the emoji pick/clear, the icon
     pick/clear, the folder select, tag add/remove, the pin toggle); text
     typing NEVER passes through it (Enter + the pinned lg Save own that
     path). EDIT mode only (a create form is one deliberate Save action)
     and only when the change actually moved a field AND the resulting
     draft is dirty. Cancel reverts EXACTLY the discrete change; Save
     runs the same save() path. */
  function applyDiscrete(apply: (d: GroupDraft) => GroupDraft) {
    const prev = draft;
    const next = apply(prev);
    setDraft(next);
    if (mode !== "edit" || readOnly) return;
    /* "The control changed something" is prev vs next — picking the SAME
       emoji again or clicking the already-active folder asks nothing —
       and "worth asking" is next vs stored (the draft memo's own rule,
       draftIsDirty). Both cheap; tags join as the memo does. */
    const changed =
      prev.name !== next.name ||
      prev.categoryId !== next.categoryId ||
      prev.pinned !== next.pinned ||
      prev.icon !== next.icon ||
      prev.iconName !== next.iconName ||
      prev.tags.join("\u0000") !== next.tags.join("\u0000");
    if (changed && draftIsDirty(next)) setConfirmSave(prev);
  }
  function cancelDiscrete() {
    if (confirmSave) setDraft(confirmSave);
    setConfirmSave(null);
  }

  /* U23: the manager's dirty-leave guard reads this editor through the
     shared ref — fresh after every render, nulled on unmount; edit mode
     only (the group editor is always the inline presentation). */
  useInlineEditGuard(leaveGuardRef, mode === "edit", {
    dirty,
    name: draft.name.trim() !== "" ? draft.name : (group?.name ?? draft.name),
    save: () => save(),
  });

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key !== "Enter") return;
    const tag = (e.target as HTMLElement).tagName;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (tag === "BUTTON" || tag === "A" || tag === "KBD" || tag === "TEXTAREA") return;
    e.preventDefault();
    void save();
  }

  /* U23 (UX Round 3 S1): save() reports whether the change LANDED — the
     manager's dirty-leave guard switches the pending selection only on
     true (the item editor's own contract, mirrored; the group editor has
     no shared-item chain, so the edit path lands or fails, nothing in
     between). */
  async function save(): Promise<boolean> {
    if (readOnly || saving) return false;
    const name = draft.name.trim();
    if (name === "") {
      toast.error(t.groupEditor.nameRequired);
      return false;
    }
    setSaving(true);
    if (mode === "create") {
      /* MODE 1 — whole document: the text goes to the store VERBATIM (no
         trim — byte-exact is the contract, §40). */
      if (createMode === "document") {
        if (docText === "") {
          setSaving(false);
          toast.error(t.doc.emptyWarning);
          return false;
        }
        const res = await call("createGroupFromDoc", {
          input: { name, categoryId: draft.categoryId, tags: draft.tags, pinned: draft.pinned, icon: draft.icon, iconName: draft.iconName, isSecret: false, text: docText },
        });
        setSaving(false);
        if (res.ok && res.id) {
          toast.success(t.doc.created(name));
          onDone({ kind: "group", id: res.id });
          return true;
        }
        return false;
      }
      /* MODE 2 — items: with a pasted credentials block, group + all member
         items in one shot; otherwise an empty group to fill one-by-one. The
         gate is the TOLERANT parse (v1.6.0 §45) — the old strict KEY=value
         gate silently threw away "GitHub token: ghp_…" style pastes and
         created an empty group. */
      const text = envText.trim();
      const credsFound = envPreview ? envPreview.creds.length : 0;
      if (text !== "" && credsFound === 0) {
        /* Pasted text that parses to ZERO credentials must never be silently
           discarded into an empty group — make the user fix or clear it. */
        setSaving(false);
        toast.error(t.groupEditor.envNoCredsBlocked);
        return false;
      }
      let landed = false;
      if (text !== "" && credsFound > 0) {
        const res = await call("createGroupFromEnv", {
          input: { name, categoryId: draft.categoryId, tags: draft.tags, pinned: draft.pinned, icon: draft.icon, iconName: draft.iconName, text },
        });
        if (res.ok && res.id) {
          toast.success(t.groupEditor.groupAddedWithCreds(name, credsFound));
          onDone({ kind: "group", id: res.id });
          landed = true;
        }
      } else {
        const res = await call("createGroup", { input: { name, categoryId: draft.categoryId, tags: draft.tags, pinned: draft.pinned, icon: draft.icon, iconName: draft.iconName } });
        if (res.ok && res.id) {
          toast.success(t.groupEditor.groupAdded(name));
          onDone({ kind: "group", id: res.id });
          landed = true;
        }
      }
      setSaving(false);
      return landed;
    }
    if (group) {
      const res = await call("updateGroup", { id: group.id, patch: { name, categoryId: draft.categoryId, tags: draft.tags, pinned: draft.pinned, icon: draft.icon, iconName: draft.iconName } });
      if (res.ok) toast.success(t.editorToasts.saved(name));
      setSaving(false);
      return res.ok;
    }
    setSaving(false);
    return false;
  }

  async function copyGroup() {
    if (!group) return;
    /* Backend-side copy: the payload (verbatim document for document
       groups, KEY=value block otherwise) never enters the webview on the
       success path, and the §5.2 privacy formats are applied whenever the
       payload contains a secret. */
    const res = await call("copy", { kind: "group", id: group.id });
    if (res.ok) {
      if (res.copied) {
        /* §129 R1b: one voice — the note replaces the label on a secret
           copy (the mobile QuickSheet's pattern); a plain copy keeps its
           line-counted label. HOTFIX U59 (2026-12-22): 1600ms — the
           copied-feedback rhythm, not the 4000ms default. */
        toast.success(
          res.containsSecret
            ? t.copy.copiedSecretNote
            : res.lineCount != null
              ? t.copy.copiedLines(res.lineCount)
              : t.copy.copied,
          { duration: 1600 }
        );
      } else {
        /* Fallback: the platform blocked the copy — fetch the exact payload
           (getGroupCopyText) and show it pre-selected for a manual Ctrl+C. */
        const fb = await call("getGroupCopyText", { id: group.id });
        if (fb.ok && typeof fb.text === "string") setManualText(fb.text);
        else toast.error(t.copy.failed);
      }
    }
  }

  /* UX Round 5 (U52, the owner's ask): the document copy, lifted out of
     the document panel — the HEADER's corner button calls it now. The
     verb, the privacy seam and the fallback are the panel's retired big
     button's own bytes: backend-side copy (the §5.2 privacy formats when
     the document is secret; rich documents are stripped to plain text),
     and a failed platform copy falls back to the fetched document in the
     manual-copy modal (this editor's own manualText seam). */
  async function copyDocument() {
    if (!group) return;
    const res = await call("copy", { kind: "group", id: group.id });
    if (res.ok && res.copied) {
      setCopiedDoc(true);
      setTimeout(() => setCopiedDoc(false), 1600);
      /* §129 R1b: one voice — the note replaces the label on a secret
         copy; a plain copy keeps its entry label (the panel's shape).
         HOTFIX U59 (2026-12-22): 1600ms — the copied-feedback rhythm. */
      toast.success(
        res.containsSecret
          ? t.copy.copiedSecretNote
          : res.lineCount != null
            ? t.copy.copiedEntryLines(group.name, res.lineCount)
            : t.copy.copiedEntry(group.name),
        { duration: 1600 }
      );
      return;
    }
    const doc = await call("getGroupDocument", { id: group.id });
    if (doc.ok && typeof doc.document === "string") {
      setManualText(doc.document);
    } else {
      toast.error(t.copy.failed);
    }
  }

  async function copyGroupMarkdown() {
    if (!group) return;
    /* "Copy all as markdown" (§40 nice-to-have): the Clavis-markdown export
       (front-matter + NAME=value block) — or the verbatim document itself
       for document groups — written by the backend. */
    const res = await call("copyGroupMarkdown", { id: group.id });
    if (res.ok) {
      if (res.copied) {
        /* §129 R1b: markdown exports always carry real values (the
           backend's own verdict), so the voice is always the note.
           HOTFIX U59 (2026-12-22): 1600ms — the copied-feedback rhythm. */
        toast.success(t.copy.copiedSecretNote, { duration: 1600 });
      } else {
        const fb = await call("getGroupCopyText", { id: group.id });
        if (fb.ok && typeof fb.text === "string") setManualText(fb.text);
        else toast.error(t.copy.failed);
      }
    }
  }

  return (
    <div
      className="clavis-scroll flex flex-col"
      /* U30 (UX Round 3 S1): the root's bottom padding is 0 — the sticky
         footer (below) carries its own, so the PINNED and the at-rest
         shapes are one shape (the item editor's own rule, mirrored). */
      style={{ gap: "var(--space-4)", overflowY: "auto", padding: "var(--space-4) var(--space-4) 0", flex: 1, minHeight: 0 }}
      onKeyDown={handleKeyDown}
    >
      <header className="flex items-center" style={{ gap: "var(--space-3)" }}>
        {/* UX Round 15 (the owner's ask, mirrored from the item editor's
            heading): the tile IS the picker's trigger — the retired 34px
            Sticker trigger died; the panel below opens on the tile's
            click, same hint words on its title. */}
        {/* UX Round 17 D1: the xl 98px preview seat (the item editor's
            own tier — one seat, one size across every editor). */}
        <EntryTile
          kind="group"
          isSecret={false}
          icon={draft.icon}
          iconName={draft.iconName}
          xl
          asButton={
            readOnly
              ? undefined
              : {
                  onClick: () => setIconPickerOpen((v) => !v),
                  ariaLabel: t.editorFields.icon,
                  title: t.editorFields.iconPickHint,
                }
          }
        />
        {/* S7 (the S6-scoped decision the last session left here): the
            group/document sidebar title adopts editors/inline-title.tsx —
            the SAME click-to-edit affordance the item sidebar has (one
            interaction model across the whole detail column). Enter and an
            outside click commit into this form's ONE draft (draft.name —
            the same field the Name input below writes; the form's own Save
            owns persistence, nothing auto-saves); Escape is the only
            revert; an empty name is refused with the group editor's own
            nameRequired toast. The visible Name input STAYS — unlike the
            item editor there is no group full editor, so this input is the
            discoverable, keyboard-first name path; the title supplements
            it. Create mode renders today's static "New group" heading
            (byte-identical markup). DECISIONS §139. */}
        <InlineTitle
          value={mode === "create" ? t.groupEditor.newGroup : draft.name}
          editable={mode === "edit" && !readOnly}
          onCommit={(next) => setDraft((d) => ({ ...d, name: next }))}
          renameHint={t.common.rename}
          requiredError={t.groupEditor.nameRequired}
        />
        {/* UX Round 6 (A4, the owner's ask): the document panel's stats
            ride the HEADING line as dim trailing metadata — smaller than
            the title (--text-xs), lighter weight, reduced opacity (the
            U49 whisper family), ONE line with ellipsis, never a wrap.
            The span sits OUTSIDE the title's accessible name (no aria
            linkage to the h2 — the axe gate's own rule) and yields its
            width before the title truncates. The stats glass-row in the
            document panel dies with this re-home. */}
        {mode === "edit" && group && isDocumentGroup(group) ? (
          <span
            className="clavis-title-meta"
            dir="auto"
            title={t.doc.stats(group.docChars ?? 0)}
          >
            {t.doc.stats(group.docChars ?? 0)}
          </span>
        ) : null}
        {/* UX Round 5 (U52 + U56, the owner's asks): the header's RIGHT
            corner carries the document copy — relocated from the panel's
            middle, a compact glass shape (the retired panel button was the
            big primary CTA) — with the Favorites star beside it (the
            retired "Add to favorites" toggle's verb as one glyph, the
            row-list star's own shape). The title's content basis pushes
            this cluster to the row's end ("Item heading [buttons]"). */}
        {mode === "edit" && group && isDocumentGroup(group) ? (
          /* Round 10 (xff.png, the owner's ask): the header's copy IS the
             CTA family — brand-blue fill, WHITE glyph (the icon outline
             white on blue), the icon-only box grown to the main tile's
             own 32px size so the header's actions read as big and
             prominent as the tile itself (easier clicking). The
             copied-✓ beat keeps its success-green read; U52's verb and
             the §5.2 privacy seam are untouched. */
          <Btn
            variant="glass"
            icon={copiedDoc ? Check : Copy}
            onClick={() => void copyDocument()}
            disabled={readOnly}
            title={t.docPanel.copyPlainTitle}
            ariaLabel={t.docPanel.copyEntire}
            /* UX Round 11: the icon family shape rides the class too — the
               CTA box keeps its 34px square by construction. */
            className="clavis-btn-icon"
            style={{
              padding: "var(--space-2)",
              minHeight: 0,
              fontSize: "var(--text-xs)",
              flexShrink: 0,
              marginInlineStart: "var(--space-1)",
              background: "var(--color-primary)",
              borderColor: "var(--text-on-primary)",
              color: copiedDoc ? "var(--color-success-text)" : "var(--text-on-primary)",
            }}
          />
        ) : null}
        <button
          type="button"
          className="clavis-btn clavis-btn-ghost clavis-focusable clavis-btn-bare"
          role="switch"
          aria-checked={draft.pinned}
          aria-label={draft.pinned ? t.listRow.favoriteOff(draft.name) : t.listRow.favoriteOn(draft.name)}
          title={draft.pinned ? t.listRow.unfavoriteTitle : t.listRow.favoriteTitle}
          disabled={readOnly}
          onClick={() => {
            /* UX Round 17 D4: the cap — the item editor's own guard. */
            if (!draft.pinned && pinWouldRefuse(state.data, "group", draft.categoryId ?? null)) {
              toast.error(t.listRow.pinCapToast);
              return;
            }
            applyDiscrete((d) => ({ ...d, pinned: !d.pinned }));
          }}
          style={{
            /* Round 10 (xff.png): the header's star grows to the copy
               CTA's own 32px box — the header's action icons match the
               main tile's size (the fff parity ask rides THIS seat). */
            padding: "var(--space-2)",
            flexShrink: 0,
            color: draft.pinned ? "var(--color-active-icon)" : "var(--text-muted)",
          }}
        >
          <Ix icon={Star} size="smPlus" fill={draft.pinned ? "var(--color-active-icon)" : undefined} />
        </button>
      </header>
      {/* UX Round 5 (U53): the ONE picker panel in flow under the header —
          the Emoji|Icon choice rides its top; a pick (or the clear) commits
          through the same applyDiscrete gate and closes it. The pick is
          EXCLUSIVE: an emoji retires the icon name and vice versa (the
          entry carries ONE lead glyph — EntryTile's order). */}
      {iconPickerOpen ? (
        <EntryIconPicker
          initialKind={draft.iconName !== "" ? "icon" : "emoji"}
          onPickEmoji={(emoji) => {
            applyDiscrete((d) => ({ ...d, icon: emoji, iconName: "" }));
            setIconPickerOpen(false);
          }}
          onPickIcon={(name) => {
            applyDiscrete((d) => ({ ...d, iconName: name, icon: "" }));
            setIconPickerOpen(false);
          }}
          onClear={() => {
            applyDiscrete((d) => ({ ...d, icon: "", iconName: "" }));
            setIconPickerOpen(false);
          }}
        />
      ) : null}
      {mode === "edit" && group ? (
        <span className="t-muted" style={{ fontSize: "var(--text-xs)" }}>
          {t.groupEditor.metaLine(formatDateTime(group.updatedAt))}
        </span>
      ) : null}

      <div className="flex flex-col" style={{ gap: "var(--space-1)" }}>
        <FieldLabel htmlFor="clavis-group-name">{t.editorFields.name}</FieldLabel>
        <TextInput
          id="clavis-group-name"
          value={draft.name}
          disabled={readOnly}
          dir="auto"
          autoFocus={mode === "create"}
          placeholder={t.groupEditor.namePlaceholder}
          onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))}
        />
      </div>

      {/* UX Round 5 (U54, the owner's ask — "[folders] [tags] same row"):
          the Folder and Tags cells share ONE flex-wrap row, exactly the
          item editor's own U47 shape (its 44.png find: this editor kept
          the stacked two-row layout). Each cell stacks its own label above
          its control; the cells carry the U47 token min-widths and the row
          WRAPS to stacked below the floor (the detail column is
          user-resizable). The discrete-save triggers (category select, tag
          add/remove) are unchanged. */}
      <div className="flex flex-wrap" style={{ gap: "var(--space-2)" }}>
        <div className="flex flex-col" style={{ gap: "var(--space-1)", flex: "0 1 calc(var(--space-6) * 3.5)", minWidth: "calc(var(--space-6) * 3)" }}>
          <FieldLabel>{t.editorFields.category}</FieldLabel>
          <CategorySelect
            categoryId={draft.categoryId}
            onChange={(id) => applyDiscrete((d) => ({ ...d, categoryId: id }))}
            categories={state.data.categories}
            call={call}
            disabled={readOnly}
          />
        </div>
        <div className="flex flex-col" style={{ gap: "var(--space-1)", flex: "1 1 0%", minWidth: "calc(var(--space-6) * 4)" }}>
          <FieldLabel>{t.editorFields.tags}</FieldLabel>
          <TagInput
            value={draft.tags}
            onChange={(tags) => applyDiscrete((d) => ({ ...d, tags }))}
            suggestions={allTags(state.data)}
            disabled={readOnly}
            id="clavis-group-tags"
          />
        </div>
      </div>

      {mode === "edit" && group && isDocumentGroup(group) ? (
        /* MODE 1 — whole-document group: one prominent Copy button, stats,
           secret toggle and the re-paste editor. No member list. */
        <DocumentPanel
          group={group}
          call={call}
          readOnly={readOnly}
          onOpenFullEditor={
            onOpenDocumentEditor ? (text) => onOpenDocumentEditor(group.id, text) : undefined
          }
        />
      ) : mode === "edit" && group ? (
        <section className="flex flex-col" style={{ gap: "var(--space-2)" }} aria-label={t.groupEditor.membersAria}>
          <div className="flex items-center justify-between" style={{ gap: "var(--space-2)", minHeight: "var(--text-xl)" }}>
            <FieldLabel>{t.groupEditor.members}</FieldLabel>
            {!readOnly ? (
              <Btn
                variant="primary"
                icon={Plus}
                label={t.groupEditor.addItem}
                onClick={() => onManageItems?.()}
                ariaLabel={t.groupEditor.addItemNote}
              />
            ) : null}
          </div>
          {/* MODE 2 — the always-visible Name + Value + Add form (§40):
              adding an item happens HERE, inside the open group, through the
              atomic createItemInGroup action — it can never create a group. */}
          {!readOnly ? <QuickAddForm groupId={group.id} call={call} readOnly={readOnly} /> : null}
          <FieldHint>{t.groupEditor.copyOrderHint}</FieldHint>

          {members.length === 0 ? (
            <div className="clavis-members-box flex flex-col items-center" style={{ gap: "var(--space-2)", padding: "var(--space-4)", textAlign: "center" }}>
              <Ix icon={Layers} size="lg" style={{ color: "var(--brand-foreground)" }} />
              <span className="t-muted" style={{ fontSize: "var(--text-sm)" }}>
                {t.groupEditor.noItems}
              </span>
            </div>
          ) : (
            <div className="clavis-members-box clavis-scroll flex flex-col" style={{ gap: "var(--space-2)" }}>
              {members.map((m) => (
                <GroupMemberRow
                  key={m.item.id}
                  item={m.item}
                  valueKey={m.key}
                  sharedCount={shared.get(m.item.id) ?? 0}
                  call={call}
                  readOnly={readOnly}
                  onSelect={() => onSelectEntry({ kind: "item", id: m.item.id, groupContextId: group.id })}
                  onDelete={() => deleteEntry("item", m.item.id)}
                />
              ))}
            </div>
          )}
        </section>
      ) : (
        <section className="flex flex-col" style={{ gap: "var(--space-2)" }} aria-label={t.groupEditor.membersAria}>
          {/* The two storage modes (§40) — chosen here, at creation. */}
          <FieldLabel>{t.groupEditor.storageTitle}</FieldLabel>
          <div className="flex flex-wrap" style={{ gap: "var(--space-2)" }} role="radiogroup" aria-label={t.groupEditor.storageAria}>
            <button
              type="button"
              role="radio"
              aria-checked={createMode === "items"}
              className="clavis-focusable glass-row"
              onClick={() => setCreateMode("items")}
              data-selected={createMode === "items" ? "true" : "false"}
              style={{ flex: "1 1 calc(var(--space-6) * 6)", display: "flex", gap: "var(--space-2)", alignItems: "flex-start", padding: "var(--space-3)", cursor: "pointer", textAlign: "start" }}
            >
              <Ix icon={KeyRound} size="md" style={{ color: createMode === "items" ? "var(--brand-foreground)" : "var(--text-muted)", flexShrink: 0, marginTop: 2 }} />
              <span className="flex flex-col" style={{ gap: "calc(var(--space-1) / 2)", minWidth: 0 }}>
                <span style={{ fontSize: "var(--text-sm)", fontWeight: "var(--weight-semibold)" }}>{t.groupEditor.modeItems}</span>
                <span className="t-muted" style={{ fontSize: "var(--text-xs)" }}>
                  {t.groupEditor.modeItemsNote}
                </span>
              </span>
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={createMode === "document"}
              className="clavis-focusable glass-row"
              onClick={() => setCreateMode("document")}
              data-selected={createMode === "document" ? "true" : "false"}
              style={{ flex: "1 1 calc(var(--space-6) * 6)", display: "flex", gap: "var(--space-2)", alignItems: "flex-start", padding: "var(--space-3)", cursor: "pointer", textAlign: "start" }}
            >
              <Ix icon={FilePlus2} size="md" style={{ color: createMode === "document" ? "var(--brand-foreground)" : "var(--text-muted)", flexShrink: 0, marginTop: 2 }} />
              <span className="flex flex-col" style={{ gap: "calc(var(--space-1) / 2)", minWidth: 0 }}>
                <span style={{ fontSize: "var(--text-sm)", fontWeight: "var(--weight-semibold)" }}>{t.groupEditor.modeDocument}</span>
                <span className="t-muted" style={{ fontSize: "var(--text-xs)" }}>
                  {t.groupEditor.modeDocumentNote}
                </span>
              </span>
            </button>
          </div>

          {createMode === "items" ? (
            <>
              <FieldLabel>{t.groupEditor.envPasteLabel}</FieldLabel>
              <TextArea
                value={envText}
                onChange={(e) => setEnvText(e.target.value)}
                disabled={readOnly}
                font="mono"
                rows={6}
                id="clavis-group-env"
                placeholder={t.groupEditor.envPastePlaceholder}
                aria-label={t.groupEditor.envPasteAria}
                spellCheck={false}
                dir="auto"
                style={{ fontSize: "var(--text-sm)" }}
              />
              <FieldHint>
                {t.groupEditor.envHintLead} <span className="t-mono">{t.groupEditor.envHintMono1}</span>{t.groupEditor.envHintMid} <span className="t-mono">{t.groupEditor.envHintMono2}</span>{t.groupEditor.envHintOr} <span className="t-mono">{t.groupEditor.envHintMono3}</span> {t.groupEditor.envHintTail} <span className="t-mono">#</span> {t.groupEditor.envHintComments}
              </FieldHint>
              {envPreview && envText.trim() !== "" ? (
                <div className="glass-row flex flex-wrap items-center" style={{ gap: "calc(var(--space-1) / 2)", padding: "var(--space-2) var(--space-3)", border: "1px solid var(--border-default)" }} aria-live="polite">
                  <Ix icon={Layers} size="sm" style={{ color: "var(--brand-foreground)" }} />
                  {envPreview.creds.length === 0 ? (
                    <span className="t-warning" style={{ fontSize: "var(--text-xs)" }}>
                      {t.groupEditor.envNoCreds}
                    </span>
                  ) : (
                    <span className="flex flex-wrap items-center" style={{ gap: "calc(var(--space-1) / 2)", minWidth: 0 }}>
                      <span style={{ fontSize: "var(--text-xs)", fontWeight: "var(--weight-medium)" }}>
                        {t.groupEditor.envCredsCount(envPreview.creds.length)}
                      </span>
                      {envPreview.creds.map((c) => (
                        <span key={c.key} className="t-mono glass-chip" title={`${c.name} → ${c.key}`} style={{ fontSize: "var(--text-xs)", padding: "calc(var(--space-1) / 2) var(--space-2)", maxWidth: "calc(var(--space-6) * 6)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                          {c.key}
                        </span>
                      ))}
                      {envPreview.bad > 0 ? (
                        <span className="t-warning" style={{ fontSize: "var(--text-xs)" }}>
                          {t.groupEditor.envBadLines(envPreview.bad)}
                        </span>
                      ) : null}
                    </span>
                  )}
                </div>
              ) : null}
              <FieldHint>{t.groupEditor.envLaterHint}</FieldHint>
            </>
          ) : (
            <>
              <FieldLabel htmlFor="clavis-group-doc">{t.groupEditor.docPasteLabel}</FieldLabel>
              <TextArea
                value={docText}
                onChange={(e) => setDocText(e.target.value)}
                disabled={readOnly}
                font="value"
                rows={12}
                id="clavis-group-doc"
                placeholder={t.groupEditor.docPastePlaceholder}
                aria-label={t.groupEditor.docPasteAria}
                spellCheck={false}
                dir="auto"
                style={{ fontSize: "var(--text-sm)" }}
                /* UX Round 11: the content editors' faint-blue frame. */
                className="clavis-editor-frame"
              />
              <FieldHint>{t.groupEditor.docPasteHint}</FieldHint>
              {docPreview ? (
                <div className="glass-row flex flex-wrap items-center" style={{ gap: "var(--space-2)", padding: "var(--space-2) var(--space-3)", border: "1px solid var(--glass-border)" }} aria-live="polite">
                  <Ix icon={FilePlus2} size="sm" style={{ color: "var(--brand-foreground)" }} />
                  <span style={{ fontSize: "var(--text-xs)", fontWeight: "var(--weight-medium)" }}>
                    {t.doc.stats(docPreview.chars)}
                  </span>
                </div>
              ) : null}
              {/* UX Round 11 (the owner's ask): the create-time Secret
                  toggle DIES — new groups store isSecret: false; the
                  clipboard-history exclusion is gone (Go side too). */}
            </>
          )}
        </section>
      )}

      {/* §129 R2: one non-wrapping row — the copy trigger goes icon-only
          (its title carries the words); `.clavis-btn`'s --btn-min-h keeps
          every button on one line. U30 (UX Round 3 S1): the footer PINS
          (sticky, bottom of the detail column) and the Save CTA gets the
          lg treatment — the big green button stays on screen for the
          whole form; the quiet "Saved" line rides the same pinned row;
          the pinned bar rides the panel surface + hairline, spanning the
          column edge-to-edge (logical properties per §120, no z-index —
          the same dropdown-clearance rule as the item editor's bar). */}
      <footer
        className="flex flex-nowrap items-center"
        style={{
          gap: "var(--space-2)",
          position: "sticky",
          bottom: "0",
          marginInline: "calc(-1 * var(--space-4))",
          paddingInline: "var(--space-4)",
          paddingTop: "var(--space-3)",
          paddingBottom: "var(--space-3)",
          borderTop: "1px solid var(--border-default)",
          background: "var(--glass-bg)",
        }}
      >
        <div className="flex flex-nowrap items-center" style={{ gap: "var(--space-2)", flex: "1 1 auto", minWidth: 0 }}>
          {!readOnly ? (
            dirty ? (
              <Btn
                variant="success"
                size="lg"
                style={{ flex: "1 1 auto", maxWidth: "calc(var(--space-6) * 9)" }}
                icon={mode === "create" && createMode === "document" ? FilePlus2 : mode === "create" ? ClipboardPaste : Check}
                label={
                  saving
                    ? t.common.saving
                    : mode === "create" && createMode === "document"
                      ? t.groupEditor.createGroupWithDoc
                      : mode === "create" && envPreview && envPreview.creds.length > 0
                        ? t.groupEditor.createGroupWithCreds(envPreview.creds.length)
                        : mode === "create"
                          ? t.groupEditor.createGroup
                          : t.common.save
                }
                onClick={() => void save()}
                disabled={saving}
              />
            ) : (
              /* S8 (the visual pass): the quiet Saved, mirroring S6's
                 item-editor shape — the clean form speaks a small muted
                 status line instead of F-020's large permanently-disabled
                 primary button (the master-spec's "avoid a large
                 permanent Saved button if equivalent quiet feedback is
                 possible"; the S6 round reshaped the item editor, this
                 sibling editor kept the old shape — the S8 VLM sweep's
                 find). F-020's slot is kept (visible from first paint),
                 the Save button takes the slot the moment the draft is
                 dirty, and the save toast still fires on every save. */
              <span
                className="t-muted flex items-center"
                role="status"
                style={{ gap: "var(--space-1)", fontSize: "var(--text-2xs)" }}
              >
                <Ix icon={Check} size="sm" style={{ width: "var(--text-sm)", height: "var(--text-sm)" }} />
                {/* UX Round 5 (U57): the group editor's quiet Saved line
                    carries the same stamp — the group's own updatedAt, the
                    item editor's new shape. */}
                {t.common.savedAt(formatSavedStamp(group?.updatedAt ?? ""))}
              </span>
            )
          ) : null}
          {mode === "create" ? <Btn variant="ghost" label={t.common.cancel} onClick={onCancelCreate} /> : null}
        </div>
        {mode === "edit" && group ? (
          <div className="flex flex-1 flex-nowrap items-center justify-end" style={{ gap: "var(--space-2)" }}>
            {/* S7 (MASTER-SPEC "Document": remove redundant copy controls
                only where genuinely identical): for a DOCUMENT group the
                footer's glass Copy and the document panel's prominent
                "Copy document" are the SAME action — both call the backend
                "copy" verb with {kind:"group", id} (the §5.2 privacy
                formats, the same payload). The panel's labeled primary
                button is the one prominent copy; the footer's icon-only
                duplicate is retired for document groups. Regular groups
                keep their footer Copy — it is their only copy. */}
            {!isDocumentGroup(group) ? (
              <Btn
                variant="glass"
                icon={Copy}
                onClick={() => void copyGroup()}
                title={t.groupEditor.copyGroupTitle}
                disabled={readOnly}
                /* UX Round 11: the bordered icon-only family is the rounded
                   square shape (clavis-btn-icon + the equal space-2 padding,
                   the ⋯ trigger's own box beside it). */
                className="clavis-btn-icon"
                style={{ padding: "var(--space-2)" }}
              />
            ) : null}
            <Menu triggerIcon={MoreHorizontal} triggerTitle={t.editorFields.moreActions} align="end" triggerVariant="glass" triggerClassName="clavis-btn-icon" triggerStyle={{ padding: "var(--space-2)" }} disabled={readOnly}>
              {/* "Copy all as markdown" (§40): the whole group as one markdown
                  document on the clipboard. */}
              <MenuItem icon={Copy} label={t.group.copyAllMarkdown} onClick={() => void copyGroupMarkdown()} />
              {/* UI-audit round 1 Phase 4 (F-017/F-003): lossless JSON export
                  first. S7 (MASTER-SPEC "Overflow menu and custom fields"):
                  the orange "Contains your real value in plain text." hint
                  is REMOVED — text-only cleanup, no replacement warning
                  (Settings keeps its own export warning); the export verbs
                  themselves are untouched. */}
              <MenuItem
                icon={FileJson}
                label={t.editorFields.exportJson}
                onClick={() => downloadExport("group-json", group.id)}
              />
              <MenuItem icon={FileText} label={t.editorFields.exportMarkdown} onClick={() => downloadExport("group-md", group.id)} />
              <MenuItem icon={FileText} label={t.editorFields.exportText} onClick={() => downloadExport("group-txt", group.id)} />
              <div aria-hidden style={{ borderTop: "1px solid var(--border-default)", margin: "var(--space-1) 0" }} />
              <MenuItem
                icon={Trash2}
                label={t.groupEditor.deleteGroup}
                danger
                onClick={() => deleteEntry("group", group.id)}
              />
            </Menu>
          </div>
        ) : null}
      </footer>

      <ManualCopyModal
        open={manualText !== null}
        title={t.manualCopy.withName(draft.name)}
        text={manualText ?? ""}
        onClose={() => setManualText(null)}
      />
      {/* U23 (UX Round 3 S1): the DISCRETE-change save-confirm — compact,
          Save primary / Cancel ghost. Cancel (and Esc, and the scrim — the
          modal's own close paths land here too) reverts EXACTLY the
          discrete change the snapshot holds; Save closes the confirm and
          runs the same save() path. The item editor's own shape, mirrored. */}
      <Modal
        open={confirmSave !== null}
        onClose={cancelDiscrete}
        title={t.saveConfirm.title}
        width="min(400px, calc(100vw - var(--space-6)))"
        footer={
          <>
            <Btn variant="ghost" label={t.common.cancel} onClick={cancelDiscrete} />
            <Btn
              variant="primary"
              label={t.common.save}
              disabled={saving}
              onClick={() => {
                setConfirmSave(null);
                void save();
              }}
            />
          </>
        }
      >
        <p className="t-muted" style={{ margin: 0, fontSize: "var(--text-sm)", lineHeight: "var(--leading-relaxed)" }}>
          {t.saveConfirm.body(draft.name.trim() !== "" ? draft.name : (group?.name ?? draft.name))}
        </p>
      </Modal>
    </div>
  );
}
