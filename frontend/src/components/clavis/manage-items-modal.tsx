/**
 * CLAVIS — manage-items modal (SPEC §5.5): the dedicated, bigger screen for
 * curating a group's member items — drag reorder, move up/down, remove,
 * multi-add existing items, or create a new item right here. Opens from the
 * group editor's "Add item" button; every action applies immediately
 * through the store API (no draft state — same philosophy as the vault).
 */
"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { Check, Layers, Link2, Plus } from "lucide-react";
import type { CallFn } from "@/lib/clavis/client";
import { useStrings } from "@/lib/clavis/i18n";
import type { ClavisState, Group } from "@/lib/clavis/types";
import { groupMemberKeys, rowPreview, sharedCountMap, sharedItems } from "./derive";
import { EntryTypeIcon, Ix } from "./icons";
import { Btn, FieldHint, FieldLabel, Modal, SearchField } from "./ui-bits";
import { SortableMemberRow } from "./manage-items/sortable-member-row";
import { buildSearchEntries, searchEntries } from "@/lib/clavis/search";

export interface ManageItemsModalProps {
  group: Group;
  state: ClavisState;
  call: CallFn;
  readOnly: boolean;
  onClose: () => void;
  onCreateItemHere?: (groupId: string) => void;
}

export function ManageItemsModal(props: ManageItemsModalProps) {
  const { group, state, call, readOnly, onClose, onCreateItemHere } = props;
  const t = useStrings();
  const [addQuery, setAddQuery] = useState("");
  const [picked, setPicked] = useState<Set<string>>(new Set());

  const members = useMemo(() => groupMemberKeys(group, state.data), [group, state.data]);
  const memberIds = useMemo(() => members.map((m) => m.item.id), [members]);
  const shared = useMemo(() => sharedCountMap(state.data), [state.data]);

  /* v1.6.0 (DECISIONS §44): shared credentials not yet in this group — the
   *  define-once, add-to-each-project flow. One click adds the chip. */
  const sharedCandidates = useMemo(() => {
    const inGroup = new Set(memberIds);
    return sharedItems(state.data).filter((i) => !inGroup.has(i.id));
  }, [state.data, memberIds]);

  const candidates = useMemo(() => {
    const existing = new Set(memberIds);
    const entries = buildSearchEntries(state.data).filter((e) => e.kind === "item" && !existing.has(e.id));
    return searchEntries(addQuery, entries);
  }, [state.data, memberIds, addQuery]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  function onDragEnd(e: DragEndEvent) {
    if (readOnly) return;
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    const oldIndex = memberIds.indexOf(String(active.id));
    const newIndex = memberIds.indexOf(String(over.id));
    if (oldIndex < 0 || newIndex < 0) return;
    const next = arrayMove(memberIds, oldIndex, newIndex);
    void call("reorderGroupItems", { groupId: group.id, itemIds: next });
  }

  function moveMember(i: number, dir: -1 | 1) {
    if (readOnly) return;
    const j = i + dir;
    if (j < 0 || j >= memberIds.length) return;
    const next = arrayMove(memberIds, i, j);
    void call("reorderGroupItems", { groupId: group.id, itemIds: next });
  }

  function removeMember(itemId: string) {
    if (readOnly) return;
    void call("removeItemFromGroup", { groupId: group.id, itemId });
  }

  async function applyPicked() {
    if (readOnly || picked.size === 0) return;
    const res = await call("addItemsToGroup", { groupId: group.id, itemIds: [...picked] });
    if (res.ok) {
      toast.success(t.manageItems.addedNTo(picked.size, group.name));
      setPicked(new Set());
      setAddQuery("");
    }
  }

  /* One shared credential, one click — the quick-add chip (v1.6.0 §44). */
  async function addSharedNow(itemId: string, name: string) {
    if (readOnly) return;
    const res = await call("addItemsToGroup", { groupId: group.id, itemIds: [itemId] });
    if (res.ok) toast.success(t.manageItems.addedOneTo(name, group.name));
  }

  function createHere() {
    onClose();
    onCreateItemHere?.(group.id);
  }

  return (
    <Modal
      open
      onClose={onClose}
      width="min(720px, calc(100vw - var(--space-6)))"
      title={
        <span className="flex items-center" style={{ gap: "var(--space-2)" }}>
          <Ix icon={Layers} size="md" style={{ color: "var(--brand-foreground)" }} />
          {t.manageItems.title}
        </span>
      }
      footer={
        <>
          <span className="t-muted flex-1 truncate" style={{ fontSize: "var(--text-xs)" }} dir="auto">
            {t.manageItems.memberCount(members.length)} {t.manageItems.groupOrder}
          </span>
          <Btn variant="primary" label={t.manageItems.done} onClick={onClose} />
        </>
      }
    >
      {/* Keys typed in the modal must never reach the group editor behind it
          (the editor's Enter handler would save the group). */}
      <div className="flex flex-col" style={{ gap: "var(--space-4)" }} onKeyDown={(e) => e.stopPropagation()}>
        <div className="flex flex-col" style={{ gap: "var(--space-1)" }}>
          <span className="t-muted truncate" style={{ fontSize: "var(--text-sm)" }} dir="auto">
            Group “{group.name}”
          </span>
          <FieldLabel>{t.manageItems.currentItems}</FieldLabel>
          <FieldHint>{t.manageItems.dragHint}</FieldHint>
        </div>

        {members.length === 0 ? (
          <div
            className="clavis-members-box flex flex-col items-center"
            style={{ gap: "var(--space-2)", padding: "var(--space-4)", textAlign: "center" }}
          >
            <Ix icon={Layers} size="lg" style={{ color: "var(--brand-foreground)" }} />
            <span className="t-muted" style={{ fontSize: "var(--text-sm)" }}>
              {t.manageItems.noItems}
            </span>
          </div>
        ) : (
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
            <SortableContext items={memberIds} strategy={verticalListSortingStrategy}>
              <div className="clavis-members-box clavis-scroll flex flex-col" style={{ gap: "var(--space-2)", maxHeight: "none" }}>
                {members.map((m, i) => (
                  <SortableMemberRow
                    key={m.item.id}
                    itemId={m.item.id}
                    name={m.item.name}
                    isSecret={m.item.isSecret}
                    icon={m.item.icon}
                    valueKey={m.key}
                    preview={rowPreview(m.item)}
                    shared={shared.get(m.item.id) ?? 0}
                    disabled={readOnly}
                    isDraggingEnabled={!readOnly}
                    onMoveUp={() => moveMember(i, -1)}
                    onMoveDown={() => moveMember(i, 1)}
                    onRemove={() => removeMember(m.item.id)}
                    canMoveUp={i > 0}
                    canMoveDown={i < members.length - 1}
                  />
                ))}
              </div>
            </SortableContext>
          </DndContext>
        )}

        {!readOnly ? (
          <div className="flex flex-col" style={{ gap: "var(--space-2)" }}>
            {sharedCandidates.length > 0 ? (
              <div className="flex flex-col" style={{ gap: "var(--space-1)", minWidth: 0 }}>
                <FieldLabel>{t.manageItems.sharedHeader}</FieldLabel>
                <div className="flex flex-wrap" style={{ gap: "var(--space-2)", minWidth: 0 }}>
                  {sharedCandidates.map((i) => (
                    <button
                      key={i.id}
                      type="button"
                      className="glass-chip clavis-focusable inline-flex items-center"
                      style={{ gap: "var(--space-1)", padding: "calc(var(--space-1) / 2) var(--space-2)", fontSize: "var(--text-xs)", cursor: "pointer", color: "var(--brand-foreground)", maxWidth: "100%" }}
                      title={t.manageItems.addSharedAria(i.name)}
                      aria-label={t.manageItems.addSharedTitle(i.name)}
                      onClick={() => void addSharedNow(i.id, i.name)}
                    >
                      <Ix icon={Link2} size="sm" style={{ width: "var(--text-xs)", height: "var(--text-xs)", flexShrink: 0 }} />
                      <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{i.name}</span>
                      <Ix icon={Plus} size="sm" style={{ width: "var(--text-xs)", height: "var(--text-xs)", flexShrink: 0 }} />
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
            <FieldLabel>{t.manageItems.addItems}</FieldLabel>
            <div className="flex items-center" style={{ gap: "var(--space-2)" }}>
              {/* F-027 (UI-audit round 1 Phase 10): shared SearchField. */}
              <SearchField
                value={addQuery}
                onChange={(e) => setAddQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && picked.size > 0) {
                    e.preventDefault();
                    void applyPicked();
                  }
                }}
                placeholder={t.manageItems.searchPlaceholder}
                ariaLabel={t.manageItems.searchAria}
                autoFocus
              />
              <Btn
                variant="primary"
                label={picked.size > 0 ? t.manageItems.addN(picked.size) : t.manageItems.addItems}
                onClick={() => void applyPicked()}
                disabled={picked.size === 0}
              />
            </div>
            <div className="clavis-members-box clavis-scroll flex flex-col" style={{ gap: "var(--space-2)" }}>
              {candidates.map((c) => {
                const it = state.data.items.find((i) => i.id === c.id && !i.deletedAt);
                const on = picked.has(c.id);
                return (
                  <button
                    key={c.id}
                    type="button"
                    className="clavis-member-row clavis-focusable flex items-center"
                    style={{ gap: "var(--space-3)", padding: "var(--space-3)", cursor: "pointer", textAlign: "start" }}
                    aria-pressed={on}
                    aria-label={c.name}
                    onClick={() => {
                      setPicked((p) => {
                        const n = new Set(p);
                        if (n.has(c.id)) n.delete(c.id);
                        else n.add(c.id);
                        return n;
                      });
                    }}
                  >
                    <span
                      aria-hidden
                      style={{
                        width: "var(--text-xl)",
                        height: "var(--text-xl)",
                        borderRadius: "var(--radius-row)",
                        border: "1px solid var(--border-default)",
                        background: on ? "var(--brand-primary)" : "var(--surface-list)",
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        flexShrink: 0,
                      }}
                    >
                      {on ? (
                        <Ix icon={Check} size="sm" style={{ color: "var(--content-inverse)", width: "var(--text-sm)", height: "var(--text-sm)" }} />
                      ) : null}
                    </span>
                    {it?.icon ? (
                      <span className="clavis-icon-tile">
                        <span className="clavis-icon-emoji">{it.icon}</span>
                      </span>
                    ) : (
                      <EntryTypeIcon kind="item" isSecret={it?.isSecret ?? false} size="md" />
                    )}
                    <span className="flex min-w-0 flex-1 flex-col items-start" style={{ gap: "calc(var(--space-1) / 2)" }}>
                      <span className="truncate" style={{ fontSize: "var(--text-sm)", fontWeight: "var(--weight-medium)", maxWidth: "100%" }}>
                        {c.name}
                      </span>
                      <span className="t-value t-muted truncate" dir="auto" style={{ fontSize: "var(--text-xs)", maxWidth: "100%" }}>
                        {rowPreview({ isSecret: it?.isSecret ?? false, valueLast4: it?.valueLast4 })}
                      </span>
                    </span>
                  </button>
                );
              })}
              {candidates.length === 0 ? (
                <span
                  className="t-muted"
                  style={{ fontSize: "var(--text-sm)", padding: "var(--space-2) var(--space-3)", textAlign: "center" }}
                >
                  {addQuery.trim() === "" ? t.manageItems.everythingHere : t.nothing.found}
                </span>
              ) : null}
            </div>
            <Btn variant="ghost" icon={Plus} label={t.manageItems.createNewHere} onClick={createHere} />
          </div>
        ) : null}
      </div>
    </Modal>
  );
}
