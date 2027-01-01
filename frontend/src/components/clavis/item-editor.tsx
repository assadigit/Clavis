/**
 * CLAVIS — item editor (SPEC §5.4, §5.6, §5.7).
 * Enter saves; Ctrl+Enter inserts a newline inside the value field.
 * Secret values are masked until revealed; reveal resets on item change.
 *
 * v1.12.0 (DECISIONS §53): two presentations of the one editor — the
 * inline detail-column form (default) and the full-modal editor opened by
 * its "Full editor" button. Same component, same logic, same fields.
 *
 * S7 (2026-12-17, MASTER-SPEC "Overflow menu and custom fields" + the
 * Credential subsection): the inline EDIT form's separate Name row is
 * retired (the S6 click-to-edit title owns the name — one affordance, one
 * draft field; create + modal keep the input), the export menu's orange
 * "Contains your real value in plain text." hint is removed (text-only),
 * and the custom-fields section compacts (header-row Add field, "No
 * custom fields" one-liner, verbose hint lines gone). DECISIONS §139.
 *
 * UX Round 3 S1 (U22, DECISIONS §149): the Advanced disclosure and the Key
 * input are REMOVED completely — the field was a display/export convenience
 * only (group copies and exports auto-derive an empty key from the item's
 * name — store.go:2068/2223, exchange.AutoKey), so nothing user-facing
 * regresses. The VAULT keeps the `key` field forever: draftFromItem still
 * loads it and every save() patch still carries it byte-identically, so
 * existing keys keep riding group copies and exports exactly as before —
 * only the editing UI is gone. The U31 note disclosure (modal variant)
 * and the U30 big pinned Save live here too.
 */
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  CopyPlus,
  FileJson,
  FileText,
  Link2,
  MoreHorizontal,
  Pencil,
  Plus,
  Star,
  StickyNote,
  Trash2,
  X,
  Smile,
} from "lucide-react";
import type { CallFn } from "@/lib/clavis/client";
import { downloadExport } from "@/lib/clavis/client";
import { useStrings } from "@/lib/clavis/i18n";
import type { ClavisState, CustomField, Group, Item } from "@/lib/clavis/types";
import type { Selection } from "./app-types";
import { allTags, formatDateTime, formatSavedStamp, groupsContaining } from "./derive";
import { EntryTile, Ix } from "./icons";
import { pinWouldRefuse } from "./entry-list/tree";
import { SharedDeleteModal, SharedEditModal } from "./shared-modals";
import { ValueField } from "./editors/value-field";
import { NoteField } from "./editors/note-field";
import { EntryIconPicker } from "./editors/entry-icon-picker";
import { InlineTitle } from "./editors/inline-title";
import { CopyTextButton } from "./editors/copy-text-button";
import { useInlineEditGuard, type InlineEditGuard } from "./editors/inline-guard";
import { htmlFromRichDoc, richToPlain } from "./editors/rich-text";
import { Btn, CategorySelect, FieldLabel, Menu, MenuItem, Modal, TagInput, TextInput, Toggle } from "./ui-bits";

/** The three-way per-item visibility control's levels (v1.17.0 §59):
 *  "masked" is this form's name for the vault's absent/default level. */
type VisibilityLevel = "masked" | "partial" | "full";

interface ItemDraft {
  name: string;
  key: string;
  value: string;
  note: string;
  categoryId: string | null;
  tags: string[];
  isSecret: boolean | undefined;
  /** v1.6.0 (DECISIONS §44): a shared credential — defined once, added to
   *  any number of project groups via Manage items. */
  shared: boolean;
  pinned: boolean;
  /** v1.17.0 (§59): the custom fields — name+value pairs from the
   *  getValue on-demand read (their values never ride the state snapshot). */
  fields: CustomField[];
  /** v1.17.0 (§59): the per-item visibility level ("masked" = absent). */
  visibility: VisibilityLevel;
  /** §128 W5: the picked emoji (the mobile's §88) — "" = none picked. */
  icon: string;
  /** UX Round 2 §3.16/U21: the curated lucide name — "" = none picked
   *  (renders ahead of the emoji; unknown names fall back). */
  iconName: string;
}

export interface ItemEditorProps {
  mode: "create" | "edit";
  state: ClavisState;
  call: CallFn;
  readOnly: boolean;
  item?: Item;
  prefillName?: string;
  /** Create form opened from a group editor: add to this group on save. */
  forGroupId?: string;
  /** Reached through this group (shared-item modal gets the split option). */
  groupContextId?: string;
  onDone: (sel: Selection) => void;
  onSelectEntry: (sel: Selection) => void;
  deleteEntry: (kind: "item" | "group", id: string) => void;
  onCancelCreate: () => void;
  /** v1.12.0 (DECISIONS §53): the presentation — the inline detail-column
   *  editor (default) or the full-modal editor. */
  variant?: "inline" | "modal";
  /** UX Round 3 S1 (U23, DECISIONS §149): the manager's dirty-leave guard
   *  seam — the inline EDIT editor publishes {dirty, name, save} through
   *  this ref so a selection change asks instead of silently discarding
   *  (the remount key makes lifting the draft impractical). */
  leaveGuardRef?: React.RefObject<InlineEditGuard | null>;
  /** Inline, edit mode: opens the full-modal editor for this item. */
  onOpenFullEditor?: () => void;
  /** Modal variant: close — guarded when the draft is dirty. */
  onClose?: () => void;
}

function draftFromItem(item: Item, value: string, fields: CustomField[]): ItemDraft {
  return {
    name: item.name,
    key: item.key,
    value,
    note: item.note,
    categoryId: item.categoryId,
    tags: item.tags,
    isSecret: item.isSecret,
    shared: item.shared === true,
    pinned: item.pinned,
    fields,
    visibility: item.visibility === "partial" || item.visibility === "full" ? item.visibility : "masked",
    icon: item.icon ?? "",
    iconName: item.iconName ?? "",
  };
}

/* U23 (UX Round 3 S1): did a discrete control change anything? The gate
   fires only when the pick/toggle/select actually moved a field — picking
   the SAME emoji again or clicking the already-active folder/radio asks
   nothing (there is no change to confirm). String equality is cheap;
   fields join as today's memo does. */
function itemDraftChanged(a: ItemDraft, b: ItemDraft): boolean {
  return (
    a.name !== b.name ||
    a.key !== b.key ||
    a.value !== b.value ||
    a.note !== b.note ||
    a.categoryId !== b.categoryId ||
    a.isSecret !== b.isSecret ||
    a.shared !== b.shared ||
    a.pinned !== b.pinned ||
    a.tags.join("\u0000") !== b.tags.join("\u0000") ||
    a.visibility !== b.visibility ||
    a.icon !== b.icon ||
    a.iconName !== b.iconName ||
    JSON.stringify(a.fields) !== JSON.stringify(b.fields)
  );
}

export function ItemEditor(props: ItemEditorProps) {
  const { mode, state, call, readOnly, item, prefillName, forGroupId, groupContextId, onDone, onSelectEntry, deleteEntry, onCancelCreate, variant = "inline", onOpenFullEditor, onClose, leaveGuardRef } = props;

  const t = useStrings();

  /* The state snapshot is redacted (values AND field values stripped), so
     the edit form fetches exactly this item's value + fields on mount — one
     "getValue" round-trip, nothing else ever holds them (v1.17.0 §59: the
     fetch grew to carry the fields; their values never ride the state). */
  const [loadedValue, setLoadedValue] = useState<string | null>(mode === "edit" ? null : "");
  const [loadedFields, setLoadedFields] = useState<CustomField[] | null>(mode === "edit" ? null : []);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [draft, setDraft] = useState<ItemDraft>(() =>
    item
      ? draftFromItem(item, "", [])
      /* Round 8: a new item defaults SECRET — copies stay out of clipboard
         history by default (the owner's ask; the toggle is gone from the
         form, so the default IS the policy). */
      : { name: prefillName ?? "", key: "", value: "", note: "", categoryId: null, tags: [], isSecret: true, shared: false, pinned: false, fields: [], visibility: "masked", icon: "", iconName: "" }
  );

  useEffect(() => {
    if (mode !== "edit" || !item) return;
    let alive = true;
    void call("getValue", { id: item.id }).then((res) => {
      if (!alive) return;
      if (res.ok && typeof res.value === "string") {
        const fields = Array.isArray(res.fields) ? res.fields : [];
        setLoadedValue(res.value);
        setLoadedFields(fields);
        setDraft((d) => ({ ...d, value: res.value as string, fields }));
      } else {
        setLoadError(t.editorFields.loadFailed);
      }
    });
    return () => {
      alive = false;
    };
    // The manager remounts this editor (key includes updatedAt) whenever the
    // item changes, so a per-item fetch effect is enough.
  }, [mode, item, call]);
  const [saving, setSaving] = useState(false);
  const [pendingSave, setPendingSave] = useState<{ patch: Record<string, unknown>; groups: Group[] } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  /* v1.12.0 (DECISIONS §53): the full editor's dirty-close guard. */
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  /* §128 W5: the header tile's emoji picker (the rich-text editor's panel,
     reused at the entry level — pick sets the draft, None clears it). */
  const [iconPickerOpen, setIconPickerOpen] = useState(false);
  /* The custom-fields round (the owner's ask): the per-field emoji
   *  picker — ONE row's panel at a time (the row's index; null = closed),
   *  the entry tile picker's own one-at-a-time rule. */
  const [fieldIconPicker, setFieldIconPicker] = useState<number | null>(null);
  /* U21: the curated icon pack's panel — one picker open at a time (the
     two triggers toggle each other, mirroring the emoji pair's behavior). */
  /* S6 (MASTER-SPEC "Credential"): the three-way visibility control is
     rarely used — it rides behind a compact disclosure whose collapsed
     row names the current mode. Collapsed by default on every mount. */
  const [visOpen, setVisOpen] = useState(false);
  /* U31 (UX Round 3 S1): the full editor's optional Note rides behind its
     own collapsed disclosure (the S6 pattern) — collapsed by default on
     every mount, remembering nothing across opens; the inline variant
     keeps its compact always-on editor and never reads this state. */
  /* U1 (UX Round 2, S1): the value field's rich→plain strip guard — the
     document panel's own confirm shape (a lossy flip is never silent). */
  const [valueStripConfirm, setValueStripConfirm] = useState(false);
  /* UX Round 4 S3 (U40): the note's rich-plain strip guard — the value
     field's own confirm shape, for the note's editor. */
  const [noteStripConfirm, setNoteStripConfirm] = useState(false);
  /* UX Round 14 (A5, the owner's ask): the heading's note INDICATOR and
     the note disclosure's pill (A4) are the same open/closed contract —
     this override is the bridge. Null = uncontrolled (NoteField's own
     A4 default: content starts expanded, empty starts collapsed); any
     click — the pill's toggle or the indicator's open — sets it, so the
     indicator opens the note section in place (a live affordance). */
  const [noteOpenOverride, setNoteOpenOverride] = useState<boolean | null>(null);
  /* U23 (UX Round 3 S1): the discrete-change save-confirm — the snapshot
     holds the draft EXACTLY as it was before the discrete change, so
     Cancel reverts exactly that change (never the whole draft). Null =
     no confirm open. */
  const [confirmSave, setConfirmSave] = useState<ItemDraft | null>(null);

  /* The manager remounts this editor with a fresh key whenever the item or
     its updatedAt changes, so the draft/reveal state resets by remounting
     (SPEC §5.4: revealed state resets when the selection changes). */

  const showLast4 = state.data.settings.showLast4;
  const usedIn = useMemo(() => (item ? groupsContaining(state.data, item.id) : []), [state.data, item]);
  const currentGroup = groupContextId ? state.data.groups.find((g) => g.id === groupContextId) ?? null : null;
  const inCredentials =
    draft.categoryId != null &&
    (state.data.categories.find((c) => c.id === draft.categoryId)?.name ?? "") === "Credentials";
  const effectiveSecret = draft.isSecret ?? inCredentials;

  /* U23 (UX Round 3 S1): the draft-vs-stored comparison, extracted from
     today's byte-exact dirty memo so the discrete-change gate can ask it
     about a PROPOSED draft before the confirm fires. */
  const draftIsDirty = useCallback(
    (d: ItemDraft): boolean => {
      if (!item) return true;
      if (loadedValue === null || loadedFields === null) return false; // still loading: never offer Save
      const o = draftFromItem({ ...item, value: loadedValue }, loadedValue, loadedFields);
      return (
        o.name !== d.name ||
        o.key !== d.key ||
        o.value !== d.value ||
        o.note !== d.note ||
        o.categoryId !== d.categoryId ||
        o.isSecret !== d.isSecret ||
        o.shared !== d.shared ||
        o.pinned !== d.pinned ||
        o.tags.join("\u0000") !== d.tags.join("\u0000") ||
        /* v1.17.0 §59: fields compare by sequence equality (order matters);
           visibility by level. */
        JSON.stringify(o.fields) !== JSON.stringify(d.fields) ||
        o.visibility !== d.visibility ||
        o.icon !== d.icon ||
        o.iconName !== (d.iconName ?? "")
      );
    },
    [item, loadedValue, loadedFields],
  );

  const dirty = useMemo(() => draftIsDirty(draft), [draftIsDirty, draft]);

  /* v1.12.0 (DECISIONS §53): every close path of the full editor (Esc,
   *  scrim, ×) funnels here — a dirty draft asks first, everything else
   *  closes. Stable identities keep the Esc stack correctly ordered when
   *  the shared-item modals stack above this editor. */
  const requestClose = useCallback(() => {
    if (variant !== "modal") return;
    /* v1.30.1 (§130): the CREATE modal's ×/Esc/scrim EXITS the full-screen
     *  presentation back to the inline form — the draft rides the same
     *  instance (the variant flip keeps every hook's state), so nothing
     *  is discarded and no confirm is needed. Only the EDIT modal's close
     *  can discard a dirty draft. */
    if (mode === "create") {
      onClose?.();
      return;
    }
    if (dirty) setConfirmDiscard(true);
    else onClose?.();
  }, [variant, mode, dirty, onClose]);
  const cancelDiscard = useCallback(() => setConfirmDiscard(false), []);

  /* U23 (UX Round 3 S1): the DISCRETE-change save-confirm gate. Every
     non-typing control that edits the draft routes through this ONE gate
     (the trigger map: the emoji pick/clear, the icon pick/clear, the
     Secret/Shared/Pinned toggles, the folder select, the visibility
     radios, tag add/remove). Text typing NEVER passes through it — Enter
     and the pinned lg Save own that path. The confirm fires only in the
     INLINE + EDIT presentation (the modal's shell footer already pins
     Save; a create form is one deliberate Save action) and only when
     the change actually moved a field AND the resulting draft is dirty
     (reverting a toggle back to the stored state asks nothing — there is
     nothing to save). Cancel reverts EXACTLY the discrete change (the
     snapshot, keeping any earlier typing); Save runs the same save()
     path — the shared-item modal chain still stacks on top of it. */
  function applyDiscrete(apply: (d: ItemDraft) => ItemDraft) {
    const prev = draft;
    const next = apply(prev);
    setDraft(next);
    if (variant !== "inline" || mode !== "edit" || readOnly) return;
    if (draftIsDirty(next) && itemDraftChanged(prev, next)) setConfirmSave(prev);
  }
  function cancelDiscrete() {
    if (confirmSave) setDraft(confirmSave);
    setConfirmSave(null);
  }

  /* U23: the manager's dirty-leave guard reads this editor through the
     shared ref — fresh after every render, nulled on unmount; edit-mode
     inline only (create forms and the modal presentation never register). */
  useInlineEditGuard(leaveGuardRef, variant === "inline" && mode === "edit", {
    dirty,
    name: draft.name.trim() !== "" ? draft.name : (item?.name ?? draft.name),
    save: () => save(),
  });

  function insertNewline(ta: HTMLTextAreaElement) {
    const start = ta.selectionStart ?? ta.value.length;
    const end = ta.selectionEnd ?? start;
    const next = ta.value.slice(0, start) + "\n" + ta.value.slice(end);
    setDraft((d) => ({ ...d, value: next }));
    requestAnimationFrame(() => {
      ta.selectionStart = ta.selectionEnd = start + 1;
    });
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key !== "Enter") return;
    const tag = (e.target as HTMLElement).tagName;
    if (e.ctrlKey || e.metaKey) {
      if (e.target instanceof HTMLTextAreaElement) {
        e.preventDefault();
        insertNewline(e.target);
      }
      return;
    }
    if (e.shiftKey || e.altKey) return; /* Shift+Enter = newline in textareas */
    if (tag === "BUTTON" || tag === "A" || tag === "KBD") return; /* let buttons activate */
    e.preventDefault();
    void save();
  }

  /* U23 (UX Round 3 S1): save() now reports whether the change LANDED —
   *  the manager's dirty-leave guard needs to know (true = the pending
   *  selection switch may proceed; false = the shared-item modal opened
   *  (the user must finish the chain), the name was empty, or the call
   *  failed — stay put, the draft is intact). */
  async function save(): Promise<boolean> {
    if (readOnly || saving) return false;
    const name = draft.name.trim();
    /* The custom-fields round (the owner's ask): ONE custom field with
     * content makes the item save-eligible — nothing in the main value
     * box (or even the heading) is required. The backend derives the
     * fallback heading from the first field's name; the same rule rides
     * here so the toast only fires for a genuinely empty draft. */
    const hasFieldContent = draft.fields.some((f) => f.name.trim() !== "" || f.value !== "");
    if (name === "" && !hasFieldContent) {
      toast.error(t.editorFields.nameRequired);
      return false;
    }
    const base = {
      name,
      key: draft.key.trim(),
      value: draft.value,
      note: draft.note,
      categoryId: draft.categoryId,
      tags: draft.tags,
      shared: draft.shared,
      pinned: draft.pinned,
      /* v1.17.0 §59: fully-empty rows never reach the vault (the backend
         re-cleans defensively); visibility "" = masked = the absent key. */
      fields: draft.fields
        .map((f) => ({ name: f.name.trim(), value: f.value, icon: f.icon ?? "" }))
        .filter((f) => f.name !== "" || f.value !== ""),
      visibility: draft.visibility === "masked" ? "" : draft.visibility,
      /* §128 W5: the picked emoji rides the create input / update patch
         (the backend keeps "" = clear, absent = keep, §88 verbatim). */
      icon: draft.icon,
      /* UX Round 2 §3.16/U21: the curated lucide name — the same
         ""-clears / absent-keeps convention (§88's own rule). */
      iconName: draft.iconName,
    };

    if (mode === "create") {
      setSaving(true);
      const input = { ...base, isSecret: draft.isSecret };
      const res = await call("createItem", { input });
      let landed = false;
      if (res.ok && res.id) {
        if (forGroupId) {
          const r2 = await call("addItemsToGroup", { groupId: forGroupId, itemIds: [res.id] });
          if (r2.ok) {
            toast.success(t.editorToasts.added(name));
            onDone({ kind: "item", id: res.id, groupContextId: forGroupId });
            landed = true;
          }
        } else {
          toast.success(t.editorToasts.added(name));
          onDone({ kind: "item", id: res.id });
          landed = true;
        }
      }
      setSaving(false);
      return landed;
    }

    if (!item) return false;
    const patch = { ...base, isSecret: draft.isSecret ?? false };
    if (usedIn.length >= 2) {
      /* Shared item: the modal decides where the edit lands (SPEC §5.6) —
         the chain needs the user, so the leave guard must NOT switch yet. */
      setPendingSave({ patch, groups: usedIn });
      return false;
    }
    setSaving(true);
    const res = await call("updateItem", { id: item.id, patch });
    if (res.ok) toast.success(t.editorToasts.saved(patch.name));
    setSaving(false);
    return res.ok;
  }

  async function updateEverywhere() {
    if (!item || !pendingSave) return;
    setSaving(true);
    const res = await call("updateItem", { id: item.id, patch: pendingSave.patch });
    if (res.ok) {
      toast.success(t.editorToasts.saved(String(pendingSave.patch.name)));
      setPendingSave(null);
    }
    setSaving(false);
  }

  async function onlyForGroup() {
    if (!item || !pendingSave || !groupContextId) return;
    setSaving(true);
    const res = await call("splitItemForGroup", { id: item.id, groupId: groupContextId, patch: pendingSave.patch });
    if (res.ok && res.id) {
      toast.success(t.editorFields.separateCopySaved(currentGroup?.name ?? t.editorFields.separateCopyFallback));
      setPendingSave(null);
      onSelectEntry({ kind: "item", id: res.id, groupContextId });
    }
    setSaving(false);
  }

  function onDeleteClick() {
    if (!item) return;
    if (usedIn.length >= 2) setConfirmDelete(true);
    else deleteEntry("item", item.id);
  }

  async function copyItem() {
    if (!item) return;
    /* Backend-side copy: the value never enters the webview, and the §5.2
       privacy formats are applied when the item is a secret. §129 R1b: the
       one-voice rule — a secret copy speaks the privacy note alone (the
       mobile QuickSheet's pattern), never a "Copied" + note stack. */
    const res = await call("copy", { kind: "item", id: item.id });
    if (res.ok) {
      if (res.copied) {
        /* HOTFIX U59 (2026-12-22, DECISIONS §160): 1600ms — the
           copied-feedback rhythm (the popup's beat), not the 4000ms
           manager default. */
        toast.success(res.containsSecret ? t.copy.copiedSecretNote : t.copy.copied, { duration: 1600 });
      } else {
        toast.error(t.copy.failed);
      }
    }
  }

  async function duplicate() {
    if (!item) return;
    const res = await call("duplicateItem", { id: item.id });
    if (res.ok && res.id) {
      toast.success(t.editorFields.duplicatedAs(item.name));
      onDone({ kind: "item", id: res.id });
    }
  }

  if (mode === "edit" && loadedValue === null) {
    return (
      <div
        className="clavis-scroll flex flex-col items-center justify-center"
        style={{ flex: 1, gap: "var(--space-2)", padding: "var(--space-5)", textAlign: "center" }}
        role="status"
      >
        <p className={loadError ? "t-danger" : "t-muted"} style={{ margin: 0, fontSize: "var(--text-sm)" }}>
          {loadError ?? t.common.loading}
        </p>
      </div>
    );
  }

  /* v1.12.0: the inline and full editors can be mounted at the same time
   *  (the modal opens over the detail column) — the field ids carry the
   *  variant so labels never point at the other editor's inputs. */
  const idSuffix = variant === "modal" ? "-full" : "";

  /* v1.12.0 (DECISIONS §53): two presentations of the one editor — the
   *  chips + meta line, the fields and the action bar are shared trees;
   *  only the container differs (the detail column vs the Modal shell). */
  const contextChips = (
    <div className="flex flex-wrap items-center" style={{ gap: "var(--space-2)" }}>
      {currentGroup ? (
        <span className="glass-chip inline-flex items-center" style={{ gap: "var(--space-1)", padding: "calc(var(--space-1) / 2) var(--space-2)", fontSize: "var(--text-xs)" }}>
          <Ix icon={Link2} size="sm" style={{ width: "var(--text-xs)", height: "var(--text-xs)", color: "var(--brand-foreground)" }} />
          {t.editorFields.editingWithin(currentGroup.name)}
        </span>
      ) : null}
      {forGroupId ? (
        <span className="glass-chip inline-flex items-center" style={{ gap: "var(--space-1)", padding: "calc(var(--space-1) / 2) var(--space-2)", fontSize: "var(--text-xs)" }}>
          <Ix icon={Link2} size="sm" style={{ width: "var(--text-xs)", height: "var(--text-xs)", color: "var(--color-accent-text)" }} />
          {t.editorFields.willBeAdded}
        </span>
      ) : null}
      {mode === "edit" && item ? (
        <span className="t-muted" style={{ fontSize: "var(--text-xs)" }}>
          {t.editorFields.metaLine(formatDateTime(item.updatedAt))}
        </span>
      ) : null}
      {/* UX Round 14 (A5, the owner's ask): the note-bearing indicator on
          the heading's meta line — the sticky-note glyph (the accent's
          own icon color) + the word, the meta line's LAST segment with
          the · separator it already speaks. A LIVE affordance: clicking
          it opens the note editor below (A4's disclosure, in place); it
          renders only when the note carries text (a blank note is no
          note — the vault's own truth). Rows stay compact (§151's
          one-fact rule): this is the DETAIL heading's signal alone. */}
      {mode === "edit" && draft.note !== "" ? (
        <span className="inline-flex items-center" style={{ gap: "var(--space-1)" }}>
          <span aria-hidden className="t-muted" style={{ fontSize: "var(--text-xs)" }}>
            ·
          </span>
          <button
            type="button"
            className="clavis-btn clavis-btn-ghost clavis-focusable"
            aria-label={t.editorFields.noteIndicatorTitle}
            title={t.editorFields.noteIndicatorTitle}
            onClick={() => setNoteOpenOverride(true)}
            style={{ padding: "calc(var(--space-1) / 2) var(--space-1)", fontSize: "var(--text-xs)", color: "var(--text-muted)", flexShrink: 0 }}
          >
            <Ix icon={StickyNote} size="sm" style={{ width: "var(--text-xs)", height: "var(--text-xs)", color: "var(--color-active-icon)" }} />
            {t.editorFields.noteIndicator}
          </button>
        </span>
      ) : null}
    </div>
  );

  /* S7 (MASTER-SPEC "Credential": reduce vertical overhead; the S6
          VLM's heading + Name-input duplication note): the INLINE EDIT form
          drops its separate Name row — the click-to-edit title owns the
          name there (same draft field, same Save path). The CREATE form
          keeps the input (its title is the static "New item" heading) and
          the MODAL keeps it byte-identical (the spec's "Keep separate Name
          input in full editor"). DECISIONS §139. */
  const showNameField = mode === "create" || variant === "modal";
  const fields = (
    <>
      {/* S7: the Name input rides only the create form and the full-modal
          editor — see showNameField above. */}
      {showNameField ? (
        <div className="flex flex-col" style={{ gap: "var(--space-1)" }}>
          <FieldLabel htmlFor={`clavis-item-name${idSuffix}`}>{t.editorFields.name}</FieldLabel>
          <TextInput
            id={`clavis-item-name${idSuffix}`}
            value={draft.name}
            disabled={readOnly}
            dir="auto"
            autoFocus={mode === "create" || variant === "modal"}
            placeholder={t.editorFields.namePlaceholder}
            onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))}
          />
        </div>
      ) : null}

      {/* U1 (UX Round 2, S1): the value rides the same Plain/Rich toggle the
          note has (the §57 sentinel lives in the stored string); the strip
          guard is this editor's own modal, below. */}
      <ValueField
        isEdit={mode === "edit"}
        secret={effectiveSecret}
        value={draft.value}
        onChange={(e) => setDraft((d) => ({ ...d, value: e.target.value }))}
        onValueChange={(next) => setDraft((d) => ({ ...d, value: next }))}
        onStripRequest={() => setValueStripConfirm(true)}
        disabled={readOnly}
        showLast4={showLast4}
        rows={variant === "modal" ? 14 : undefined}
        id={`clavis-item-value${idSuffix}`}
        visibility={draft.visibility === "masked" ? undefined : draft.visibility}
      />

      {/* UX Round 4 S3 (U47): Folder and Tags share ONE row — the Folder
          cell (38%) beside the Tags cell (62%), each cell stacking its own
          label above its control ("same row" = the two CONTROLS on one
          line). The cells carry token-based min-widths and the row WRAPS
          to stacked below the floor (the detail column is user-resizable,
          U25). The discrete-save triggers (category select, tag
          add/remove) are unchanged — the U23 confirm modal still guards
          them. */}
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
            id={`clavis-item-tags${idSuffix}`}
          />
        </div>
      </div>

      {/* v1.30.1 (§130): the NOTE rides the rich-text editor (the document
          editor's WYSIWYG — bold/italic/underline/strike, alignment, lists,
          emoji, undo/redo/clear) instead of a bare 3-row textarea. The
          stored form keeps the vault's convention: an unformatted note is
          byte-exact plain text; formatting opts into the
          <!--clavis-rich--> sentinel + sanitized HTML (editors/rich-text.ts,
          the noteToEditorHtml / noteFromEditorHtml boundary). Rows stay
          compact inline; the modal's are taller, like the value field's.
          U31 (UX Round 3 S1): in the MODAL the whole field rides behind a
          collapsed disclosure — "Note · Optional" + chevron, the S6
          visibility pattern; a note that HAS content previews one muted
          truncated line (dir=auto) on the collapsed row so existing notes
          never disappear. The toggle stays ENABLED in read-only (it reveals
          content — the editor inside is disabled exactly as today); the
          INLINE variant keeps its compact 4-row editor unchanged. */}
      {/* UX Round 4 S3 (U40): the note rides its own NoteField now —
          plain by default (a bare TextArea, NO toolbar) with the compact
          mode switch on the label line ("Note · Optional" in the modal
          variant); engaging Rich swaps in the RichTextEditor WITH its
          toolbar; an existing rich note opens rich (the S57 sentinel).
          The strip guard rides the caller's confirm modal below. (S4's
          brace fix: this comment shipped UNBRACED in S3 — a bare
          slash-star comment at JSX child position renders as literal
          TEXT, and the S4 capture's VLM read caught the source comment
          painting in the editor; braced now, the way every sibling
          comment here already was.) */}
      <NoteField
        value={draft.note}
        onChange={(next) => setDraft((d) => ({ ...d, note: next }))}
        onStripRequest={() => setNoteStripConfirm(true)}
        disabled={readOnly}
        variant={variant === "modal" ? "modal" : "inline"}
        id={`clavis-item-note${idSuffix}`}
        open={noteOpenOverride ?? undefined}
        onOpenChange={setNoteOpenOverride}
      />

      {/* v1.17.0 (§59): the Custom fields section — name/value/remove rows
          (order = array order; drag-to-reorder later). The VALUES arrive
          through the once-per-mount getValue read, never the state
          snapshot. S7 (MASTER-SPEC "Overflow menu and custom fields"): the
          section compacts — the header row carries the Add field action
          (the Members header's own pattern, always reachable), the verbose
          FIELDNAME=value hint line and the "add pairs like…" empty
          paragraph are retired, and the empty state is ONE muted
          "No custom fields" line. Add/edit/remove and the group-copy/
          export behavior (fields ride as FIELDNAME=value lines) are
          untouched — only the default view's text changed. */}
      {/* UX Round 14 (A10, 10.png — the owner's ask): the whole custom-
          fields section wears the bordered wrapper the credentials box
          family speaks — ONE visual box (the label + Add field header row,
          the empty line, the field rows) with the inner padding from the
          space scale; always present, empty or not. */}
      <div
        className="flex flex-col"
        style={{ gap: "var(--space-2)", padding: "var(--space-3)", border: "1px solid var(--glass-border)", borderRadius: "var(--radius-row)" }}
      >
        <div className="flex items-center justify-between" style={{ gap: "var(--space-2)", minHeight: "var(--text-xl)" }}>
          <FieldLabel>{t.editorFields.customFields}</FieldLabel>
          <Btn
            variant="glass"
            icon={Plus}
            label={t.editorFields.addField}
            disabled={readOnly}
            onClick={() => setDraft((d) => ({ ...d, fields: [...d.fields, { name: "", value: "", icon: "" }] }))}
          />
        </div>
        {draft.fields.length === 0 ? (
          <p className="t-muted" style={{ margin: 0, fontSize: "var(--text-sm)" }}>
            {t.editorFields.customFieldsNone}
          </p>
        ) : (
          draft.fields.map((f, i) => (
            <div key={i} className="flex flex-col" style={{ gap: "var(--space-2)" }}>
            <div className="flex items-center" style={{ gap: "var(--space-2)", flexWrap: "wrap" }}>
              {/* The custom-fields round (the owner's ask): the per-field
                  emoji trigger — a telephone field can wear 📞. The §88
                  shapes: absent/"" = the quiet Smile glyph, a pick writes
                  the row's icon, the clear returns it to "". One panel
                  at a time; the pick is emoji-kind only (a curated icon
                  name has no per-field seat — the row is a text input,
                  not a tile). */}
              <button
                type="button"
                className="clavis-btn clavis-btn-ghost clavis-focusable clavis-btn-bare"
                aria-label={t.editorFields.fieldIconAria(f.name || `#${i + 1}`)}
                title={t.editorFields.fieldIconTitle}
                disabled={readOnly}
                style={{ padding: "var(--space-1)", flexShrink: 0, fontSize: "var(--text-md)", lineHeight: 1, minWidth: "calc(var(--space-1) * 9)" }}
                onClick={() => setFieldIconPicker((v) => (v === i ? null : i))}
              >
                {f.icon ? f.icon : <Ix icon={Smile} size="sm" />}
              </button>
              <TextInput
                value={f.name}
                disabled={readOnly}
                dir="auto"
                placeholder={t.editorFields.fieldNamePlaceholder}
                aria-label={t.editorFields.fieldAriaName(i + 1)}
                style={{ flex: "1 1 calc(var(--space-6) * 4)", minWidth: 0 }}
                onChange={(e) =>
                  setDraft((d) => {
                    const fields = [...d.fields];
                    fields[i] = { ...fields[i], name: e.target.value };
                    return { ...d, fields };
                  })
                }
              />
              <TextInput
                font="value"
                value={f.value}
                disabled={readOnly}
                dir="auto"
                spellCheck={false}
                placeholder={t.editorFields.fieldValuePlaceholder}
                aria-label={t.editorFields.fieldAriaValue(f.name || `#${i + 1}`)}
                style={{ flex: "2 1 calc(var(--space-6) * 6)", minWidth: 0 }}
                onChange={(e) =>
                  setDraft((d) => {
                    const fields = [...d.fields];
                    fields[i] = { ...fields[i], value: e.target.value };
                    return { ...d, fields };
                  })
                }
              />
              {/* UX Round 4 S4 (U46): the field's OWN copy button — the
                  owner's use case exactly: ten postal codes as ten fields
                  copy INDIVIDUALLY from the editor. It copies the CURRENT
                  DRAFT value through the Go CopyText verb (the §5.2 privacy
                  formats apply when the item is secret — the entry copy's own
                  verdict), the row-copy ✓ beat answers, and an empty field
                  disables the button (muted, titled). */}
              <CopyTextButton
                call={call}
                text={f.value}
                secret={effectiveSecret}
                label={t.editorFields.copyFieldValueAria(f.name || `#${i + 1}`)}
                copiedLabel={t.editorFields.copiedFieldValueAria(f.name || `#${i + 1}`)}
                title={t.editorFields.copyFieldValueAria(f.name || `#${i + 1}`)}
                disabled={readOnly}
              />
              <button
                type="button"
                className="clavis-btn clavis-btn-ghost clavis-focusable clavis-btn-bare"
                aria-label={t.editorFields.removeField(f.name || `#${i + 1}`)}
                title={t.editorFields.removeThisField}
                disabled={readOnly}
                style={{ padding: "var(--space-1)", flexShrink: 0 }}
                onClick={() =>
                  setDraft((d) => ({ ...d, fields: d.fields.filter((_, j) => j !== i) }))
                }
              >
                <Ix icon={X} size="sm" />
              </button>
            </div>
              {fieldIconPicker === i ? (
                <EntryIconPicker
                  initialKind="emoji"
                  onPickEmoji={(emoji) => {
                    setDraft((d) => {
                      const fields = [...d.fields];
                      fields[i] = { ...fields[i], icon: emoji };
                      return { ...d, fields };
                    });
                    setFieldIconPicker(null);
                  }}
                  onPickIcon={() => {
                    /* The per-field glyph is the EMOJI kind only — the
                     * emoji tab is the whole pick (a curated icon name
                     * has no per-field seat; the row is a text input). */
                  }}
                  onClear={() => {
                    setDraft((d) => {
                      const fields = [...d.fields];
                      fields[i] = { ...fields[i], icon: "" };
                      return { ...d, fields };
                    });
                    setFieldIconPicker(null);
                  }}
                  onClose={() => setFieldIconPicker(null)}
                />
              ) : null}
            </div>
          ))
        )}
      </div>

      <div
        className="grid"
        style={{ gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: "var(--space-4) var(--space-6)" }}
      >
        {/* Round 8 (the owner's ask): the Secret toggle DIES from the form —
            the behavior stays: every copy rides the §5.2 privacy formats
            whenever the payload IS a secret, and a created item defaults
            secret (the vault's own rule). The user never sees the switch;
            the clipboard history stays clean by default. The vault value
            (read from the item) keeps its own truth for copies. */}
        <Toggle
          checked={draft.shared}
          onChange={(v) => applyDiscrete((d) => ({ ...d, shared: v }))}
          label={t.editorFields.shared}
          note={t.editorFields.sharedNote}
          disabled={readOnly}
        />
      </div>

      {/* v1.17.0 (§59): the three-way visibility control — masked keeps
          today's rules, partial shows the gated last-4 hint, full shows
          the value in the open (the one envelope exception). showLast4
          stays the master gate for hints; this never changes what is
          copied. S6 (MASTER-SPEC "Credential"): the control is rarely
          used, so it rides behind a compact disclosure — the collapsed
          row names the current mode; expanding shows the full three-state
          segmented control. It is a three-state setting, never a binary
          toggle, and selecting a mode updates the same draft setting —
          never Secret, never the clipboard; the persistence path (the
          save patch's visibility) is untouched. */}
      <div className="flex flex-col" style={{ gap: "var(--space-1)" }}>
        <button
          type="button"
          className="clavis-btn clavis-btn-bare clavis-focusable self-start"
          onClick={() => setVisOpen((v) => !v)}
          aria-expanded={visOpen}
          disabled={readOnly}
          /* UX Round 15 (the owner's ask): the base .clavis-btn's
             weight-medium read BOLD next to the panel's regular text —
             the disclosure drops to regular (the mode word beside it
             rides the same row). */
          style={{ padding: "calc(var(--space-1) / 2) var(--space-2)", fontWeight: "var(--weight-regular)" }}
        >
          {/* Round 9 (the owner's ask): the visibility disclosure drops its
              border box — the bare affordance family, like the note's. */}
          <Ix icon={visOpen ? ChevronDown : ChevronRight} size="sm" />
          {t.editorFields.visibility}
          <span aria-hidden>·</span>
          <span className="t-text" style={{ fontWeight: "var(--weight-regular)" }}>
            {draft.visibility === "partial"
              ? t.editorFields.visibilityPartial
              : draft.visibility === "full"
                ? t.editorFields.visibilityFull
                : t.editorFields.visibilityMasked}
          </span>
        </button>
        {visOpen ? (
          <>
            <div
              role="radiogroup"
              aria-label={t.editorFields.visibility}
              className="flex flex-wrap"
              style={{ gap: "var(--space-2)" }}
            >
              {([
                { level: "masked", label: t.editorFields.visibilityMasked, note: t.editorFields.visibilityMaskedNote },
                { level: "partial", label: t.editorFields.visibilityPartial, note: t.editorFields.visibilityPartialNote },
                { level: "full", label: t.editorFields.visibilityFull, note: t.editorFields.visibilityFullNote },
              ] as const).map((opt) => (
                <button
                  key={opt.level}
                  type="button"
                  role="radio"
                  aria-checked={draft.visibility === opt.level}
                  className={`clavis-btn clavis-focusable ${draft.visibility === opt.level ? "clavis-btn-primary" : "clavis-btn-glass"}`}
                  disabled={readOnly}
                  title={opt.note}
                  style={{
                    padding: "var(--space-1) var(--space-3)",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "var(--space-1)",
                    cursor: "pointer",
                    flex: "1 1 auto",
                    justifyContent: "center",
                    minWidth: "calc(var(--space-6) * 4)",
                  }}
                  onClick={() => {
                    if (draft.visibility !== opt.level) applyDiscrete((d) => ({ ...d, visibility: opt.level }));
                  }}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            {draft.visibility !== "masked" ? (
              <span className="t-muted" style={{ fontSize: "var(--text-xs)" }}>
                {draft.visibility === "partial"
                  ? t.editorFields.visibilityHintPartial
                  : t.editorFields.visibilityHintFull}
              </span>
            ) : null}
          </>
        ) : null}
      </div>

      {mode === "edit" && item && usedIn.length > 0 ? (
        <div className="flex flex-col" style={{ gap: "var(--space-1)" }}>
          <FieldLabel>{t.editorFields.usedIn(usedIn.length)}</FieldLabel>
          {usedIn.map((g) => (
            <button
              key={g.id}
              type="button"
              className="glass-row clavis-focusable flex items-center"
              style={{ gap: "var(--space-2)", padding: "var(--space-2) var(--space-3)", cursor: "pointer" }}
              onClick={() => onSelectEntry({ kind: "group", id: g.id })}
            >
              <Ix icon={Link2} size="sm" style={{ color: "var(--brand-foreground)" }} />
              <span className="flex-1 truncate" style={{ fontSize: "var(--text-sm)" }}>
                {g.name}
              </span>
              <span className="t-muted" style={{ fontSize: "var(--text-xs)", flexShrink: 0 }}>
                {t.editorFields.memberItems(g.itemIds.length)}
              </span>
            </button>
          ))}
        </div>
      ) : null}
    </>
  );

  /* The action bar (SPEC §5.4): Save/Saved left, Copy/Duplicate/⋯ right.
   *  v1.12.0 §53: the "Full editor" launch inline in edit mode; v1.30.1
   *  (§130): the launch rides the CREATE form too — single new items get
   *  the same full-screen option existing items have (the owner's ask).
   *  In the modal the bar rides in the Modal shell's pinned footer.
   *  §129 R2: one non-wrapping row — the right clusters ride icon-only
   *  buttons (titles/aria carry the words); "Full editor" keeps its one
   *  label; `.clavis-btn`'s --btn-min-h keeps every button on one line.
   *  S6 (MASTER-SPEC "Credential"): ONE prominent Copy — the clipboard
   *  copy is the only button carrying the Copy glyph (primary, the row
   *  treatment's prominence). The audit found NO identical pair — the
   *  duplicate-item action is a vault copy, not a clipboard copy, so it
   *  is NOT removed; the first VLM pass still read the side-by-side
   *  copy-family glyphs as "two copy buttons", so the duplicate moved
   *  behind the ⋯ overflow (a rare action among rare actions — the S5
   *  philosophy), keeping its behavior and its tooltip words
   *  (DECISIONS §138). §161 (2026-12-22, the owner's ask): the icon-only
   *  copy rides the OUTLINE treatment ("glass", styled like "Full
   *  editor") so Save is the row's ONE filled button — the S6 primary-blue
   *  fill is superseded. */
  const editItemActions = mode === "edit" && item ? (
    <>
      {/* UX Round 15 (the owner's ghj.png report): the cluster reads
          [Copy][Pen][⋯] at the heading's right end. The Copy keeps the
          pale --shadow-action elevation — the ONE shadowed button left in
          the app (the owner's drawn square); the ⋯ trigger went flat with
          the round's shadow sweep. */}
      <Btn variant="glass" icon={Copy} onClick={() => void copyItem()} title={t.editorFields.copyTitle} disabled={readOnly} className="clavis-btn-icon clavis-action-shadow" style={{ padding: "var(--space-2)", minWidth: "var(--btn-min-h)", minHeight: "var(--btn-min-h)" }} />
      {/* UX Round 15: the fullscreen-edit launch is the icon-only Pen —
          the retired labeled "Fullscreen edit" pill (the owner's ask:
          "change the button from full-screen edit to an icon like Pen").
          Same verb, same title words; the footer's own launch retired —
          ONE launch, ONE home (the heading). */}
      {variant === "inline" && onOpenFullEditor ? (
        <Btn
          variant="glass"
          icon={Pencil}
          onClick={onOpenFullEditor}
          title={t.editorFields.fullEditorTitle}
          ariaLabel={t.editorFields.fullEditorTitle}
          className="clavis-btn-icon"
          style={{ padding: "var(--space-2)", minWidth: "var(--btn-min-h)", minHeight: "var(--btn-min-h)" }}
        />
      ) : null}
      <Menu triggerIcon={MoreHorizontal} triggerTitle={t.editorFields.moreActions} align="end" triggerVariant="glass" triggerClassName="clavis-btn-icon" triggerStyle={{ padding: "var(--space-2)", minWidth: "var(--btn-min-h)", minHeight: "var(--btn-min-h)" }} disabled={readOnly}>
        <MenuItem
          icon={CopyPlus}
          label={t.editorFields.duplicateTitle}
          onClick={() => void duplicate()}
        />
        {/* UI-audit round 1 Phase 4 (F-017/F-003): the lossless JSON
            export sits above the lossy Markdown/TXT. S7 (MASTER-SPEC
            "Overflow menu and custom fields"): the orange "Contains your
            real value in plain text." hint is REMOVED — text-only cleanup,
            no replacement warning (Settings keeps its own export warning);
            the export verbs themselves are untouched. */}
        <MenuItem
          icon={FileJson}
          label={t.editorFields.exportJson}
          onClick={() => downloadExport("item-json", item.id)}
        />
        <MenuItem icon={FileText} label={t.editorFields.exportMarkdown} onClick={() => downloadExport("item-md", item.id)} />
        <MenuItem icon={FileText} label={t.editorFields.exportText} onClick={() => downloadExport("item-txt", item.id)} />
        <div aria-hidden style={{ borderTop: "1px solid var(--border-default)", margin: "var(--space-1) 0" }} />
        <MenuItem icon={Trash2} label={t.editorFields.deleteItem} danger onClick={onDeleteClick} disabled={readOnly} />
      </Menu>
    </>
  ) : variant === "inline" && onOpenFullEditor ? (
    /* The CREATE form's heading carries the Pen alone (no Copy/⋯ — there
       is nothing to copy, duplicate, export or delete yet). */
    <Btn
      variant="glass"
      icon={Pencil}
      onClick={onOpenFullEditor}
      title={t.editorFields.fullEditorTitle}
      ariaLabel={t.editorFields.fullEditorTitle}
      className="clavis-btn-icon"
      style={{ padding: "var(--space-2)", minWidth: "var(--btn-min-h)", minHeight: "var(--btn-min-h)" }}
    />
  ) : null;
  /* §161 (2026-12-22, the owner's ask) supersedes U30's INLINE shape: in
   *  the item detail panel's bottom bar the Save CTA sits at the shared
   *  button height (36px via --btn-min-h, level with "Full editor"),
   *  ~140px wide (--btn-save-w), left-aligned and never stretched. The
   *  MODAL editor's Save keeps the lg treatment (44px), as do the group
   *  and document editors. The quiet "Saved" line keeps its slot on the
   *  same row. The cluster itself grows only INLINE: the modal shell's
   *  footer is right-aligned and stays byte-today. */
  /* UX Round 14 (A8, 8.png — the owner's ask: "the '...' option… must be
   *  relocated to top heading not bottom"): editItemActions (Copy + ⋯)
   *  LEFT the sticky footer — it renders at the detail heading's top row
   *  now, both variants. The footer keeps ONLY Save/Saved (inline at the
   *  shared 36px height per §161, modal at lg) + the create form's Cancel
   *  + the inline Full editor launch. */
  const saveStyle = variant === "inline" ? { width: "var(--btn-save-w)" } : undefined;
  const footerLeftStyle =
    variant === "inline" ? { gap: "var(--space-2)", flex: "1 1 auto", minWidth: 0 } : { gap: "var(--space-2)" };
  const footerActions = (
    <>
      <div className="flex flex-nowrap items-center" style={footerLeftStyle}>
        {!readOnly ? (
          dirty ? (
            <Btn variant="success" icon={Check} label={saving ? t.common.saving : t.common.save} onClick={() => void save()} disabled={saving} size={variant === "inline" ? undefined : "lg"} style={saveStyle} />
          ) : (
            /* S6 (MASTER-SPEC "Detail sidebar"): quiet, unobtrusive save
               feedback — the clean form speaks a small muted line instead
               of a large permanent disabled "Saved" button (F-020's slot
               is kept, its volume turned down; the save toast still fires
               on every successful save, and the Save button takes over
               the moment the draft is dirty). */
            <span
              className="t-muted flex items-center"
              role="status"
              style={{ gap: "var(--space-1)", fontSize: "var(--text-2xs)" }}
            >
              <Ix icon={Check} size="sm" style={{ width: "var(--text-sm)", height: "var(--text-sm)" }} />
              {/* UX Round 5 (U57, the owner's ask): the clean form speaks
                  WHEN it was last saved — "Saved 4:02 AM, Thu, Aug 2026"
                  (the item's own updatedAt; a save re-keys this editor so
                  the stamp is always the fresh one). */}
              {t.common.savedAt(formatSavedStamp(item?.updatedAt ?? ""))}
            </span>
          )
        ) : null}
        {mode === "create" ? <Btn variant="ghost" label={t.common.cancel} onClick={onCancelCreate} /> : null}
      </div>
      {/* UX Round 15 (the owner's ghj.png report): the footer's own
          "Full editor" launch RETIRES — the heading's icon-only Pen is the
          ONE launch affordance (one verb, one home; the labeled footer
          button was the second seat of the same action, the same "two
          copy buttons" smell the round removes). The footer keeps only
          Save/Saved (inline, §161's 36px rhythm) + the create form's
          Cancel; the MODAL shell's pinned footer keeps its own right-side
          gap handling below. */}
    </>
  );

  /* The shared-item modals (SPEC §5.6) render identically in both
     presentations — each is its own overlay and stacks above whatever
     container is open. */
  const sharedModals = (
    <>
      <SharedEditModal
        open={pendingSave !== null}
        groups={pendingSave?.groups ?? usedIn}
        currentGroupName={currentGroup?.name ?? null}
        saving={saving}
        onCancel={() => setPendingSave(null)}
        onUpdateEverywhere={() => void updateEverywhere()}
        onOnlyForGroup={() => void onlyForGroup()}
      />
      <SharedDeleteModal
        open={confirmDelete}
        name={item?.name ?? ""}
        groups={usedIn}
        saving={saving}
        onCancel={() => setConfirmDelete(false)}
        onDeleteEverywhere={() => {
          setConfirmDelete(false);
          if (item) deleteEntry("item", item.id);
        }}
      />
      {/* U1 (UX Round 2, S1): the value's rich→plain strip guard — the
          document editor's own confirm shape (§57): Remove formatting is
          the only lossy path, so it is the only one that asks. */}
      <Modal
        open={valueStripConfirm}
        onClose={() => setValueStripConfirm(false)}
        title={t.valueField.stripTitle}
        footer={
          <>
            <Btn variant="ghost" label={t.valueField.stripKeep} onClick={() => setValueStripConfirm(false)} />
            <Btn
              variant="danger"
              label={t.valueField.stripConfirm}
              onClick={() => {
                setDraft((d) => ({ ...d, value: richToPlain(htmlFromRichDoc(d.value)) }));
                setValueStripConfirm(false);
              }}
            />
          </>
        }
      >
        <p className="t-muted" style={{ margin: 0, fontSize: "var(--text-sm)", lineHeight: "var(--leading-relaxed)" }}>
          {t.valueField.stripBody(draft.name)}
        </p>
      </Modal>
      {/* UX Round 4 S3 (U40): the NOTE's rich-plain strip guard — the
          value field's own confirm shape (U1): the note's only lossy path
          asks, exactly like the value's. */}
      <Modal
        open={noteStripConfirm}
        onClose={() => setNoteStripConfirm(false)}
        title={t.valueField.stripTitle}
        footer={
          <>
            <Btn variant="ghost" label={t.valueField.stripKeep} onClick={() => setNoteStripConfirm(false)} />
            <Btn
              variant="danger"
              label={t.valueField.stripConfirm}
              onClick={() => {
                setDraft((d) => ({ ...d, note: richToPlain(htmlFromRichDoc(d.note)) }));
                setNoteStripConfirm(false);
              }}
            />
          </>
        }
      >
        <p className="t-muted" style={{ margin: 0, fontSize: "var(--text-sm)", lineHeight: "var(--leading-relaxed)" }}>
          {t.valueField.stripBody(draft.name)}
        </p>
      </Modal>
      {/* U23 (UX Round 3 S1): the DISCRETE-change save-confirm — compact,
          Save primary / Cancel ghost. Cancel (and Esc, and the scrim — the
          modal's own close paths land here too) reverts EXACTLY the
          discrete change the snapshot holds; Save closes the confirm and
          runs the same save() path — the shared-item modal chain (above)
          still stacks on top when the item is used in 2+ groups. */}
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
          {t.saveConfirm.body(draft.name.trim() !== "" ? draft.name : (item?.name ?? draft.name))}
        </p>
      </Modal>
    </>
  );

  /* v1.12.0 (DECISIONS §53): the full-modal editor — the complete form in
   *  the app's Modal shell (900px, scrollable body, pinned action bar),
   *  with the dirty-close guard stacked on top. */
  if (variant === "modal") {
    return (
      <>
        <Modal
          open
          onClose={requestClose}
          width="min(900px, calc(100vw - var(--space-6)))"
          /* v1.30.1 (§130): the create modal speaks the create labels — the
             typed name once there is one, the "New item" heading until
             then (the inline form's h2 does the same). */
          ariaLabel={mode === "create" ? t.editorFields.newItem : t.editorFields.editItem(draft.name)}
          title={
            <span className="flex min-w-0 items-center" style={{ gap: "var(--space-2)" }}>
              {/* UX Round 15 (the owner's ask): the tile IS the picker
                  trigger — click the avatar to open the emoji/icon picker
                  (the retired Sticker trigger died; the same hint words
                  ride the tile's title). */}
              {/* UX Round 17 D1: one seat, one size — the modal's title
                  tile joins the inline heading's xl tier (it sat at the
                  plain 32px tile beside a 48px sibling). */}
              <EntryTile
                kind="item"
                isSecret={effectiveSecret}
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
              <span className="truncate" dir="auto">
                {mode === "create" ? (draft.name.trim() === "" ? t.editorFields.newItem : draft.name) : draft.name}
              </span>
              {/* UX Round 14 (A8): the modal's own heading seat — the same
                  Copy + ⋯ cluster the inline heading carries, at the title
                  row's end (before the shell's close ×). UX Round 15: the
                  U48 name-copy twin that sat here DIED (the owner's "two
                  copy buttons" — one copy affordance, the cluster's own). */}
              {editItemActions}
            </span>
          }
          footer={footerActions}
        >
          <div className="flex flex-col" style={{ gap: "var(--space-4)" }} onKeyDown={handleKeyDown}>
            <div className="flex items-center" style={{ gap: "var(--space-2)" }}>
              {/* UX Round 15 (the owner's ask): the picker's trigger is the
                  TITLE ROW's avatar tile now — the retired 34px Sticker
                  trigger died. This row keeps the OPEN panel (when the
                  tile was clicked) and the Favorites star. */}
              {iconPickerOpen ? (
                <div className="flex flex-1 flex-col" style={{ gap: "var(--space-2)" }}>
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
                    onClose={() => setIconPickerOpen(false)}
                  />
                </div>
              ) : null}
              {/* UX Round 5 (U56, the owner's ask): the Favorites star rides
                  the header's right corner — the retired "Add to favorites"
                  toggle's verb, one glyph. The row-list star's own shape:
                  role=switch, the pastel filled star when pinned, the
                  outline when not. */}
              <button
                type="button"
                className="clavis-btn clavis-btn-ghost clavis-focusable clavis-btn-bare"
                role="switch"
                aria-checked={draft.pinned}
                aria-label={draft.pinned ? t.listRow.favoriteOff(draft.name) : t.listRow.favoriteOn(draft.name)}
                title={draft.pinned ? t.listRow.unfavoriteTitle : t.listRow.favoriteTitle}
                disabled={readOnly}
                onClick={() => applyDiscrete((d) => ({ ...d, pinned: !d.pinned }))}
                style={{
                  padding: "var(--space-1)",
                  flexShrink: 0,
                  color: draft.pinned ? "var(--color-active-icon)" : "var(--text-muted)",
                }}
              >
                <Ix icon={Star} size="sm" fill={draft.pinned ? "var(--color-active-icon)" : undefined} />
              </button>
            </div>
            {contextChips}
            {fields}
          </div>
        </Modal>
        {sharedModals}
        <Modal
          open={confirmDiscard}
          onClose={cancelDiscard}
          title={t.editorDirty.title}
          footer={
            <>
              <Btn variant="ghost" label={t.editorDirty.keepEditing} onClick={cancelDiscard} />
              <Btn
                variant="danger"
                label={t.editorDirty.discard}
                onClick={() => {
                  setConfirmDiscard(false);
                  onClose?.();
                }}
              />
            </>
          }
        >
          <p className="t-muted" style={{ margin: 0, fontSize: "var(--text-sm)", lineHeight: "var(--leading-relaxed)" }}>
            {t.editorDirty.body(item?.name ?? "")}
          </p>
        </Modal>
      </>
    );
  }

  return (
    <div
      className="clavis-scroll flex flex-col"
      /* U30 (UX Round 3 S1): the root's bottom padding is 0 — the sticky
         footer (below) carries its own, so the PINNED and the at-rest
         shapes are one shape. */
      style={{ gap: "var(--space-4)", overflowY: "auto", padding: "var(--space-4) var(--space-4) 0", flex: 1, minHeight: 0 }}
      onKeyDown={handleKeyDown}
    >
      <header className="flex flex-col" style={{ gap: "var(--space-2)" }}>
        <div className="flex items-center" style={{ gap: "var(--space-3)" }}>
          {/* UX Round 15 (the owner's ask: "if user clicked on avatar, they
              can reach and access to emoji/icon picker"): the tile IS the
              picker's trigger — the retired 34px Sticker trigger died.
              The strong border keeps A2's prominence step; the round-14
              action elevation went flat with the shadow sweep. UX Round 17
              D1 (the owner's "at least 98×98 px"): the seat grew from the
              48px lg tile to the xl tier — the icon ladder's 60px step and
              the emoji's matching --text-xxxl tier fill it identically. */}
          <EntryTile
            kind="item"
            isSecret={effectiveSecret}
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
          {/* S6 (MASTER-SPEC "Detail sidebar: quick-view/quick-edit"): the
              displayed title is click-to-edit — a quiet button in the same
              box (Enter commits into the draft, Escape cancels, an outside
              click commits — an edit is never silently lost; see
              editors/inline-title.tsx). Edit mode + read-write only: the
              create form keeps its static "New item" heading (the Name
              input owns creation), and the modal presentation keeps its
              own shell title + the separate Name input below (byte-preserved
              — the inline edit supplements it, never replaces it). */}
          <InlineTitle
            value={mode === "create" ? t.editorFields.newItem : draft.name}
            editable={mode === "edit" && !readOnly}
            onCommit={(next) => setDraft((d) => ({ ...d, name: next }))}
            renameHint={t.common.rename}
            requiredError={t.editorFields.nameRequired}
          />
          {/* UX Round 15 (ghj.png — the owner's ask): the U48 heading
              name-copy DIED — the row's ONE copy affordance is the
              cluster's value Copy at the right end (the owner drew its
              square). The v1.12.0 labeled "Fullscreen edit" launch died
              with it: the cluster's icon-only Pen (inside editItemActions)
              is the one launch. */}
          {/* UX Round 5 (U56, the owner's ask): the Favorites star at the
              header's RIGHT corner — the retired "Add to favorites" toggle's
              verb as one glyph (the row-list star's own shape: role=switch,
              the pastel filled star when pinned). The title's content basis
              (U48) pushes this cluster to the row's end. */}
          <button
            type="button"
            className="clavis-btn clavis-btn-ghost clavis-focusable clavis-btn-bare"
            role="switch"
            aria-checked={draft.pinned}
            aria-label={draft.pinned ? t.listRow.favoriteOff(draft.name) : t.listRow.favoriteOn(draft.name)}
            title={draft.pinned ? t.listRow.unfavoriteTitle : t.listRow.favoriteTitle}
            disabled={readOnly}
            onClick={() => {
              /* UX Round 17 D4: the cap — a sixth pin at the draft's level
                 is refused at the seat with the house sentence (never at
                 load); unpinning never refuses. */
              if (!draft.pinned && pinWouldRefuse(state.data, "item", draft.categoryId ?? null)) {
                toast.error(t.listRow.pinCapToast);
                return;
              }
              applyDiscrete((d) => ({ ...d, pinned: !d.pinned }));
            }}
            style={{
              padding: "var(--space-1)",
              flexShrink: 0,
              color: draft.pinned ? "var(--color-active-icon)" : "var(--text-muted)",
            }}
          >
            <Ix icon={Star} size="sm" fill={draft.pinned ? "var(--color-active-icon)" : undefined} />
          </button>
          {/* UX Round 14 (A8, 8.png — the owner's ask): the Copy + ⋯ cluster
              renders at the heading's TOP ROW now (the footer keeps only
              Save/Full editor/Saved). The actions own the row's right
              end — the top-right seat the owner drew. */}
          {editItemActions}
        </div>
        {contextChips}
      </header>
      {/* UX Round 5 (U53): the ONE picker panel in flow under the header —
          the Emoji|Icon choice rides its top; a pick (or the clear) commits
          through the same applyDiscrete gate and closes it. */}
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
      {fields}
      {/* §129 R2: the footer rides ONE non-wrapping row — a wrapped second
          baseline in the narrow detail column is what this round removes. */}
      {/* U30 (UX Round 3 S1): the footer PINS (sticky, bottom of the
          detail column) — the big Save stays on screen for the WHOLE form,
          not only at its end; the scroll hunt dies (spec §3.9). The pinned
          row rides the panel surface (--glass-bg, the aside's own) with
          the hairline top border, spanning the column edge-to-edge (the
          negative inline margins cancel the root's side padding; logical
          properties per §120). NO z-index on the bar: the fields'
          dropdowns (TagInput/CategorySelect z-60, Menu z-100) must keep
          painting above it, and a positive z-index beats the sticky's
          auto in the same stacking context. The quiet "Saved" line rides
          the same pinned row (footerActions). */}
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
          borderTop: "1px solid var(--glass-border)",
          background: "var(--glass-bg)",
        }}
      >
        {footerActions}
      </footer>
      {sharedModals}
    </div>
  );
}
