/**
 * CLAVIS — item editor (SPEC §5.4, §5.6, §5.7).
 * Enter saves; Ctrl+Enter inserts a newline inside the value field.
 * Secret values are masked until revealed; reveal resets on item change.
 *
 * v1.12.0 (DECISIONS §53): two presentations of the one editor — the
 * inline detail-column form (default) and the full-modal editor opened by
 * its "Full editor" button. Same component, same logic, same fields.
 */
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  FileJson,
  FileText,
  Link2,
  Maximize2,
  MoreHorizontal,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import type { CallFn } from "@/lib/clavis/client";
import { downloadExport } from "@/lib/clavis/client";
import { autoKey } from "@/lib/clavis/dotenv";
import { messages } from "@/lib/clavis/messages";
import type { ClavisState, CustomField, Group, Item } from "@/lib/clavis/types";
import type { Selection } from "./app-types";
import { allTags, formatDateTime, groupsContaining } from "./derive";
import { EntryTile, Ix } from "./icons";
import { SharedDeleteModal, SharedEditModal } from "./shared-modals";
import { ValueField } from "./editors/value-field";
import { Btn, CategorySelect, FieldLabel, Menu, MenuItem, Modal, TagInput, TextArea, TextInput, Toggle } from "./ui-bits";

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
  };
}

export function ItemEditor(props: ItemEditorProps) {
  const { mode, state, call, readOnly, item, prefillName, forGroupId, groupContextId, onDone, onSelectEntry, deleteEntry, onCancelCreate, variant = "inline", onOpenFullEditor, onClose } = props;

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
      : { name: prefillName ?? "", key: "", value: "", note: "", categoryId: null, tags: [], isSecret: undefined, shared: false, pinned: false, fields: [], visibility: "masked" }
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
        setLoadError("This item could not be loaded. Please reopen it.");
      }
    });
    return () => {
      alive = false;
    };
    // The manager remounts this editor (key includes updatedAt) whenever the
    // item changes, so a per-item fetch effect is enough.
  }, [mode, item, call]);
  const [advanced, setAdvanced] = useState(variant === "modal");
  const [saving, setSaving] = useState(false);
  const [pendingSave, setPendingSave] = useState<{ patch: Record<string, unknown>; groups: Group[] } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  /* v1.12.0 (DECISIONS §53): the full editor's dirty-close guard. */
  const [confirmDiscard, setConfirmDiscard] = useState(false);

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

  const dirty = useMemo(() => {
    if (!item) return true;
    if (loadedValue === null || loadedFields === null) return false; // still loading: never offer Save
    const o = draftFromItem({ ...item, value: loadedValue }, loadedValue, loadedFields);
    return (
      o.name !== draft.name ||
      o.key !== draft.key ||
      o.value !== draft.value ||
      o.note !== draft.note ||
      o.categoryId !== draft.categoryId ||
      o.isSecret !== draft.isSecret ||
      o.shared !== draft.shared ||
      o.pinned !== draft.pinned ||
      o.tags.join("\u0000") !== draft.tags.join("\u0000") ||
      /* v1.17.0 §59: fields compare by sequence equality (order matters);
         visibility by level. */
      JSON.stringify(o.fields) !== JSON.stringify(draft.fields) ||
      o.visibility !== draft.visibility
    );
  }, [item, draft, loadedValue, loadedFields]);

  /* v1.12.0 (DECISIONS §53): every close path of the full editor (Esc,
   *  scrim, ×) funnels here — a dirty draft asks first, everything else
   *  closes. Stable identities keep the Esc stack correctly ordered when
   *  the shared-item modals stack above this editor. */
  const requestClose = useCallback(() => {
    if (variant !== "modal") return;
    if (dirty) setConfirmDiscard(true);
    else onClose?.();
  }, [variant, dirty, onClose]);
  const cancelDiscard = useCallback(() => setConfirmDiscard(false), []);

  const showKeyField = (mode === "edit" && usedIn.length >= 1) || advanced;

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

  async function save() {
    if (readOnly || saving) return;
    const name = draft.name.trim();
    if (name === "") {
      toast.error("Give the item a name first.");
      return;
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
        .map((f) => ({ name: f.name.trim(), value: f.value }))
        .filter((f) => f.name !== "" || f.value !== ""),
      visibility: draft.visibility === "masked" ? "" : draft.visibility,
    };

    if (mode === "create") {
      setSaving(true);
      const input = { ...base, isSecret: draft.isSecret };
      const res = await call("createItem", { input });
      if (res.ok && res.id) {
        if (forGroupId) {
          const r2 = await call("addItemsToGroup", { groupId: forGroupId, itemIds: [res.id] });
          if (r2.ok) {
            toast.success(`Added “${name}”.`);
            onDone({ kind: "item", id: res.id, groupContextId: forGroupId });
          }
        } else {
          toast.success(`Added “${name}”.`);
          onDone({ kind: "item", id: res.id });
        }
      }
      setSaving(false);
      return;
    }

    if (!item) return;
    const patch = { ...base, isSecret: draft.isSecret ?? false };
    if (usedIn.length >= 2) {
      /* Shared item: the modal decides where the edit lands (SPEC §5.6). */
      setPendingSave({ patch, groups: usedIn });
      return;
    }
    setSaving(true);
    const res = await call("updateItem", { id: item.id, patch });
    if (res.ok) toast.success(`Saved “${patch.name}”.`);
    setSaving(false);
  }

  async function updateEverywhere() {
    if (!item || !pendingSave) return;
    setSaving(true);
    const res = await call("updateItem", { id: item.id, patch: pendingSave.patch });
    if (res.ok) {
      toast.success(`Saved “${pendingSave.patch.name}”.`);
      setPendingSave(null);
    }
    setSaving(false);
  }

  async function onlyForGroup() {
    if (!item || !pendingSave || !groupContextId) return;
    setSaving(true);
    const res = await call("splitItemForGroup", { id: item.id, groupId: groupContextId, patch: pendingSave.patch });
    if (res.ok && res.id) {
      toast.success(`Saved a separate copy for “${currentGroup?.name ?? "this group"}”.`);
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
       privacy formats are applied when the item is a secret. */
    const res = await call("copy", { kind: "item", id: item.id });
    if (res.ok) {
      if (res.copied) {
        toast.success(messages.copied);
        if (res.containsSecret) {
          toast(messages.copiedSecretNote);
        }
      } else {
        toast.error(messages.copyFailed);
      }
    }
  }

  async function duplicate() {
    if (!item) return;
    const res = await call("duplicateItem", { id: item.id });
    if (res.ok && res.id) {
      toast.success(`Duplicated as “${item.name} (copy)”.`);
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
          {loadError ?? "Loading…"}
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
          <Ix icon={Link2} size="sm" style={{ width: "var(--text-xs)", height: "var(--text-xs)", color: "var(--color-accent-text)" }} />
          editing within “{currentGroup.name}”
        </span>
      ) : null}
      {forGroupId ? (
        <span className="glass-chip inline-flex items-center" style={{ gap: "var(--space-1)", padding: "calc(var(--space-1) / 2) var(--space-2)", fontSize: "var(--text-xs)" }}>
          <Ix icon={Link2} size="sm" style={{ width: "var(--text-xs)", height: "var(--text-xs)", color: "var(--color-accent-text)" }} />
          will be added to the group
        </span>
      ) : null}
      {mode === "edit" && item ? (
        <span className="t-muted" style={{ fontSize: "var(--text-xs)" }}>
          {effectiveSecret ? "Secret" : "Not secret"} · used {item.useCount}× · updated {formatDateTime(item.updatedAt)}
        </span>
      ) : null}
    </div>
  );

  /* v1.12.0: the form fields — one tree, two presentations. */
  const fields = (
    <>
      <div className="flex flex-col" style={{ gap: "var(--space-1)" }}>
        <FieldLabel htmlFor={`clavis-item-name${idSuffix}`}>Name</FieldLabel>
        <TextInput
          id={`clavis-item-name${idSuffix}`}
          value={draft.name}
          disabled={readOnly}
          dir="auto"
          autoFocus={mode === "create" || variant === "modal"}
          placeholder="GitHub token"
          onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))}
        />
      </div>

      <button
        type="button"
        className="clavis-btn clavis-btn-ghost self-start"
        onClick={() => setAdvanced((a) => !a)}
        aria-expanded={advanced}
        disabled={readOnly}
        style={{ padding: "calc(var(--space-1) / 2) var(--space-2)", marginTop: "calc(var(--space-1) * -1)" }}
      >
        <Ix icon={advanced ? ChevronDown : ChevronRight} size="sm" />
        Advanced
      </button>

      {showKeyField ? (
        <div className="flex flex-col" style={{ gap: "var(--space-1)" }}>
          <FieldLabel htmlFor={`clavis-item-key${idSuffix}`}>Key — used as NAME=value when the group is copied</FieldLabel>
          <TextInput
            id={`clavis-item-key${idSuffix}`}
            mono
            dir="auto"
            value={draft.key}
            disabled={readOnly}
            spellCheck={false}
            placeholder={autoKey(draft.name)}
            onChange={(e) => setDraft((d) => ({ ...d, key: e.target.value }))}
          />
        </div>
      ) : null}

      <ValueField
        isEdit={mode === "edit"}
        secret={effectiveSecret}
        value={draft.value}
        onChange={(e) => setDraft((d) => ({ ...d, value: e.target.value }))}
        disabled={readOnly}
        showLast4={showLast4}
        rows={variant === "modal" ? 12 : undefined}
        id={`clavis-item-value${idSuffix}`}
        visibility={draft.visibility === "masked" ? undefined : draft.visibility}
      />

      <div className="flex flex-col" style={{ gap: "var(--space-1)" }}>
        <FieldLabel>Category</FieldLabel>
        <CategorySelect
          categoryId={draft.categoryId}
          onChange={(id) => setDraft((d) => ({ ...d, categoryId: id }))}
          categories={state.data.categories}
          call={call}
          disabled={readOnly}
        />
      </div>

      <div className="flex flex-col" style={{ gap: "var(--space-1)" }}>
        <FieldLabel>Tags</FieldLabel>
        <TagInput
          value={draft.tags}
          onChange={(tags) => setDraft((d) => ({ ...d, tags }))}
          suggestions={allTags(state.data)}
          disabled={readOnly}
          id={`clavis-item-tags${idSuffix}`}
        />
      </div>

      <div className="flex flex-col" style={{ gap: "var(--space-1)" }}>
        <FieldLabel htmlFor={`clavis-item-note${idSuffix}`}>Note</FieldLabel>
        <TextArea
          id={`clavis-item-note${idSuffix}`}
          mono
          dir="auto"
          value={draft.note}
          disabled={readOnly}
          rows={3}
          aria-label="Note"
          placeholder="Optional note…"
          onChange={(e) => setDraft((d) => ({ ...d, note: e.target.value }))}
        />
      </div>

      {/* v1.17.0 (§59): the Custom fields section — name/value/remove rows
          plus "+ Add field" (order = array order; drag-to-reorder later).
          The VALUES arrive through the once-per-mount getValue read, never
          the state snapshot. */}
      <div className="flex flex-col" style={{ gap: "var(--space-2)" }}>
        <div className="flex items-baseline justify-between" style={{ gap: "var(--space-2)", flexWrap: "wrap" }}>
          <FieldLabel>Custom fields</FieldLabel>
          <span className="t-muted" style={{ fontSize: "var(--text-xs)" }}>
            Ride the group copy as FIELDNAME=value lines
          </span>
        </div>
        {draft.fields.length === 0 ? (
          <p className="t-muted" style={{ margin: 0, fontSize: "var(--text-sm)" }}>
            No custom fields yet — add pairs like City, PIN or Expiry.
          </p>
        ) : (
          draft.fields.map((f, i) => (
            <div key={i} className="flex items-center" style={{ gap: "var(--space-2)", flexWrap: "wrap" }}>
              <TextInput
                value={f.name}
                disabled={readOnly}
                dir="auto"
                placeholder="Name — e.g. City"
                aria-label={`Custom field ${i + 1} name`}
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
                mono
                value={f.value}
                disabled={readOnly}
                dir="auto"
                spellCheck={false}
                placeholder="Value"
                aria-label={`Custom field ${f.name || `#${i + 1}`} value`}
                style={{ flex: "2 1 calc(var(--space-6) * 6)", minWidth: 0 }}
                onChange={(e) =>
                  setDraft((d) => {
                    const fields = [...d.fields];
                    fields[i] = { ...fields[i], value: e.target.value };
                    return { ...d, fields };
                  })
                }
              />
              <button
                type="button"
                className="clavis-btn clavis-btn-ghost clavis-focusable"
                aria-label={`Remove custom field ${f.name || `#${i + 1}`}`}
                title="Remove this field"
                disabled={readOnly}
                style={{ padding: "var(--space-1)", flexShrink: 0 }}
                onClick={() =>
                  setDraft((d) => ({ ...d, fields: d.fields.filter((_, j) => j !== i) }))
                }
              >
                <Ix icon={X} size="sm" />
              </button>
            </div>
          ))
        )}
        <div>
          <Btn
            variant="glass"
            icon={Plus}
            label="Add field"
            disabled={readOnly}
            onClick={() => setDraft((d) => ({ ...d, fields: [...d.fields, { name: "", value: "" }] }))}
          />
        </div>
      </div>

      <div
        className="grid"
        style={{ gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: "var(--space-4) var(--space-6)" }}
      >
        <Toggle
          checked={effectiveSecret}
          onChange={(v) => setDraft((d) => ({ ...d, isSecret: v }))}
          label="Secret"
          note="Masked everywhere"
          disabled={readOnly}
        />
        <Toggle
          checked={draft.shared}
          onChange={(v) => setDraft((d) => ({ ...d, shared: v }))}
          label="Shared"
          note="Define once, add to any project"
          disabled={readOnly}
        />
        <Toggle
          checked={draft.pinned}
          onChange={(v) => setDraft((d) => ({ ...d, pinned: v }))}
          label="Pinned"
          note="Shows first"
          disabled={readOnly}
        />
      </div>

      {/* v1.17.0 (§59): the three-way visibility control — masked keeps
          today's rules, partial shows the gated last-4 hint, full shows the
          value in the open (the one envelope exception). showLast4 stays the
          master gate for hints; this never changes what is copied. */}
      <div className="flex flex-col" style={{ gap: "var(--space-1)" }}>
        <FieldLabel>Value visibility in the app</FieldLabel>
        <div
          role="radiogroup"
          aria-label="Value visibility in the app"
          className="flex flex-wrap"
          style={{ gap: "var(--space-2)" }}
        >
          {([
            { level: "masked", label: "Masked", note: "Today's rules (dots)" },
            { level: "partial", label: "Partial", note: "Dots + last 4" },
            { level: "full", label: "Full", note: "Shown in the open" },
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
              onClick={() => setDraft((d) => ({ ...d, visibility: opt.level }))}
            >
              {opt.label}
            </button>
          ))}
        </div>
        {draft.visibility !== "masked" ? (
          <span className="t-muted" style={{ fontSize: "var(--text-xs)" }}>
            {draft.visibility === "partial"
              ? "The last-4 hint shows in lists and the popup (when “Show last 4” is on in Settings)."
              : "The value shows as-is in lists, the popup and member rows — your explicit choice."}
          </span>
        ) : null}
      </div>

      {mode === "edit" && item && usedIn.length > 0 ? (
        <div className="flex flex-col" style={{ gap: "var(--space-1)" }}>
          <FieldLabel>Used in {usedIn.length} {usedIn.length === 1 ? "group" : "groups"}</FieldLabel>
          {usedIn.map((g) => (
            <button
              key={g.id}
              type="button"
              className="glass-row clavis-focusable flex items-center"
              style={{ gap: "var(--space-2)", padding: "var(--space-2) var(--space-3)", cursor: "pointer" }}
              onClick={() => onSelectEntry({ kind: "group", id: g.id })}
            >
              <Ix icon={Link2} size="sm" style={{ color: "var(--color-accent-text)" }} />
              <span className="flex-1 truncate" style={{ fontSize: "var(--text-sm)" }}>
                {g.name}
              </span>
              <span className="t-muted" style={{ fontSize: "var(--text-xs)", flexShrink: 0 }}>
                {g.itemIds.length} items
              </span>
            </button>
          ))}
        </div>
      ) : null}
    </>
  );

  /* The action bar (SPEC §5.4): Save/Saved left, Copy/Duplicate/⋯ right —
   *  and, inline in edit mode, the "Full editor" launch button (v1.12.0
   *  §53). In the modal the bar rides in the Modal shell's pinned footer. */
  const footerActions = (
    <>
      <div className="flex flex-wrap items-center" style={{ gap: "var(--space-2)" }}>
        {!readOnly ? (
          dirty ? (
            <Btn variant="primary" icon={Check} label={saving ? "Saving…" : "Save"} onClick={() => void save()} disabled={saving} />
          ) : (
            /* F-020 (UI-audit round 1 Phase 7): the save affordance exists
               from the start — a disabled "Saved" state when the form is
               clean, instead of empty space. Create mode is always dirty. */
            <Btn
              variant="primary"
              icon={Check}
              label="Saved"
              disabled
              ariaLabel="Saved — no changes yet"
              title="No changes yet"
            />
          )
        ) : null}
        {mode === "create" ? <Btn variant="ghost" label="Cancel" onClick={onCancelCreate} /> : null}
      </div>
      {mode === "edit" && item ? (
        <div className="flex flex-1 flex-wrap items-center justify-end" style={{ gap: "var(--space-2)" }}>
          {variant === "inline" && onOpenFullEditor ? (
            <Btn
              variant="glass"
              icon={Maximize2}
              label="Full editor"
              title="Open the full editor — every field, more room"
              onClick={onOpenFullEditor}
            />
          ) : null}
          <Btn variant="glass" icon={Copy} label="Copy" onClick={() => void copyItem()} title="Copy value" disabled={readOnly} />
          <Btn variant="glass" icon={Copy} label="Duplicate" onClick={() => void duplicate()} title="Duplicate item" disabled={readOnly} />
          <Menu triggerIcon={MoreHorizontal} triggerTitle="More actions" align="end" triggerVariant="glass" disabled={readOnly}>
            {/* UI-audit round 1 Phase 4 (F-017/F-003): the lossless JSON
                export sits above the lossy Markdown/TXT, with the plaintext
                warning Settings already shows. */}
            <MenuItem
              icon={FileJson}
              label="Export JSON (backup-safe)"
              hint="Contains your real value in plain text."
              onClick={() => downloadExport("item-json", item.id)}
            />
            <MenuItem icon={FileText} label="Export Markdown" onClick={() => downloadExport("item-md", item.id)} />
            <MenuItem icon={FileText} label="Export Text" onClick={() => downloadExport("item-txt", item.id)} />
            <div aria-hidden style={{ borderTop: "1px solid var(--glass-border)", margin: "var(--space-1) 0" }} />
            <MenuItem icon={Trash2} label="Delete item" danger onClick={onDeleteClick} disabled={readOnly} />
          </Menu>
        </div>
      ) : null}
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
          ariaLabel={`Edit item ${draft.name}`}
          title={
            <span className="flex min-w-0 items-center" style={{ gap: "var(--space-2)" }}>
              <EntryTile kind="item" isSecret={effectiveSecret} />
              <span className="truncate" dir="auto">
                {draft.name}
              </span>
            </span>
          }
          footer={footerActions}
        >
          <div className="flex flex-col" style={{ gap: "var(--space-4)" }} onKeyDown={handleKeyDown}>
            {contextChips}
            {fields}
          </div>
        </Modal>
        {sharedModals}
        <Modal
          open={confirmDiscard}
          onClose={cancelDiscard}
          title="Discard changes?"
          footer={
            <>
              <Btn variant="ghost" label="Keep editing" onClick={cancelDiscard} />
              <Btn
                variant="danger"
                label="Discard changes"
                onClick={() => {
                  setConfirmDiscard(false);
                  onClose?.();
                }}
              />
            </>
          }
        >
          <p className="t-muted" style={{ margin: 0, fontSize: "var(--text-sm)", lineHeight: "var(--leading-relaxed)" }}>
            “{item?.name}” has unsaved changes. Closing the editor discards them.
          </p>
        </Modal>
      </>
    );
  }

  return (
    <div
      className="clavis-scroll flex flex-col"
      style={{ gap: "var(--space-4)", overflowY: "auto", padding: "var(--space-4)", flex: 1, minHeight: 0 }}
      onKeyDown={handleKeyDown}
    >
      <header className="flex flex-col" style={{ gap: "var(--space-2)" }}>
        <div className="flex items-center" style={{ gap: "var(--space-3)" }}>
          <EntryTile kind="item" isSecret={effectiveSecret} lg />
          <h2 className="flex-1 truncate" style={{ margin: 0, fontSize: "var(--text-lg)", fontWeight: "var(--weight-semibold)" }} dir="auto">
            {mode === "create" ? "New item" : draft.name}
          </h2>
          {/* v1.12.0 (§53): the always-visible launch affordance — long
              values push the footer's "Full editor" button below the fold,
              so the header carries a quiet expand button too (same pattern
              as the member-row actions). */}
          {variant === "inline" && onOpenFullEditor && mode === "edit" ? (
            <button
              type="button"
              className="clavis-btn clavis-btn-ghost clavis-focusable"
              onClick={onOpenFullEditor}
              aria-label="Open the full editor"
              title="Open the full editor — every field, more room"
              style={{ padding: "var(--space-1)", flexShrink: 0 }}
            >
              <Ix icon={Maximize2} size="sm" />
            </button>
          ) : null}
        </div>
        {contextChips}
      </header>
      {fields}
      <footer
        className="flex flex-wrap items-center"
        style={{
          gap: "var(--space-2)",
          marginTop: "var(--space-1)",
          paddingTop: "var(--space-4)",
          borderTop: "1px solid var(--glass-border)",
        }}
      >
        {footerActions}
      </footer>
      {sharedModals}
    </div>
  );
}
