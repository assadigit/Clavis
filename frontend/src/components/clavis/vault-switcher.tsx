/**
 * CLAVIS — the vault switcher (the vault round, v1.23.0; DECISIONS §67 /
 * docs/specs/multi-vault.md): the sidebar's FIRST row (the Obsidian
 * vault-profile position) — the active vault's name + a chevron; the
 * dropdown (the §58 portaled menu) lists every vault (the active one
 * carries the "Active" chip + aria-current), then New vault… and Manage
 * vaults… .
 *
 * Keyboard: Enter/Space opens, arrows walk, Enter switches, Esc closes
 * (the house menu contract, kept here because the dropdown is a custom
 * listbox-style menu, not the Menu component's trigger pattern — the
 * trigger is a full-width row, not an icon button).
 *
 * The create dialog (the create-category modal pattern): name input
 * (placeholder "e.g. Notes"), Create/Cancel. Renames and the manage
 * modal live in vault-manage-modal.tsx (M4); this file owns the row, the
 * dropdown and the create flow.
 *
 * Switching guards dirty editors FIRST (the §53 pattern) through the
 * askDiscard prop the sidebar passes down — by the time switchVault
 * runs, the user has confirmed.
 */
"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { ChevronDown, Layers, Plus, Settings2 } from "lucide-react";
import { currentStrings, useStrings } from "@/lib/clavis/i18n";
import type { VaultMeta } from "@/lib/clavis/types";
import { Btn, Modal, TextInput } from "./ui-bits";
import { Ix } from "./icons";
import { createPortal } from "react-dom";

export interface VaultSwitcherProps {
  /** The active vault (State.vault). */
  active: VaultMeta;
  /** The registry list (State.vaults). */
  vaults: VaultMeta[];
  /** Switch to a vault (the parent runs the dirty-guard first). */
  onSwitch: (id: string, name: string) => Promise<void>;
  /** Runs the createVault verb; true on success (the dialog closes only
   *  then — the harness round's find #3: without this thread the dialog
   *  “succeeded” while nothing was created, so the prop is required
   *  here, not optional). */
  onCreate: (name: string) => Promise<boolean>;
  /** Open the Manage vaults modal (manager-owned state). */
  onManage: () => void;
  /** Read-only mode hides create (a vault write), not switching. */
  readOnly: boolean;
  /** The vault-scoped data folder (the manage modal shows it; the create
   *  dialog's hint rides the same string). */
  dataDir: string;
}

export function VaultSwitcher({ active, vaults, onSwitch, onCreate, onManage, readOnly }: VaultSwitcherProps) {
  const t = useStrings();
  const [open, setOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const rowRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const [focusIdx, setFocusIdx] = useState(0);

  /* The open menu's item list: the vaults (registry order), then the two
     actions. focusIdx walks it with ArrowUp/Down. */
  const items: Array<{ kind: "vault"; v: VaultMeta } | { kind: "new" } | { kind: "manage" }> = [
    ...vaults.map((v) => ({ kind: "vault" as const, v })),
    { kind: "new" as const },
    { kind: "manage" as const },
  ];

  useEffect(() => {
    if (open) {
      setFocusIdx(Math.max(0, vaults.findIndex((v) => v.id === active.id)));
      /* The menu itself takes focus (tabIndex -1, programmatic only) so
         the arrow keys land in it; Esc returns focus to the row. */
      menuRef.current?.focus();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  /* Outside-click + Esc close (the §58 contract; scroll-close too). */
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (menuRef.current?.contains(target) || rowRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        setOpen(false);
        rowRef.current?.focus();
      }
    };
    const onMove = () => setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    document.addEventListener("scroll", onMove, true);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("scroll", onMove, true);
    };
  }, [open]);

  function choose(item: (typeof items)[number]) {
    setOpen(false);
    rowRef.current?.focus();
    if (item.kind === "vault") {
      if (item.v.id !== active.id) void onSwitch(item.v.id, item.v.name);
    } else if (item.kind === "new") {
      if (!readOnly) setCreateOpen(true);
    } else {
      onManage();
    }
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Enter" || e.key === " " || e.key === "ArrowDown") {
      e.preventDefault();
      setOpen((o) => !o);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setOpen(true);
    }
  }

  function onMenuKeyDown(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setFocusIdx((i) => (i + 1) % items.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setFocusIdx((i) => (i - 1 + items.length) % items.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      choose(items[focusIdx] ?? items[0]);
    } else if (e.key === "Escape") {
      e.preventDefault();
      setOpen(false);
      rowRef.current?.focus();
    }
  }

  return (
    <>
      <button
        ref={rowRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={t.vault.switcherAria}
        title={t.vault.switcherAria}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={onKeyDown}
        className="glass-row clavis-focusable flex w-full items-center"
        style={{
          gap: "var(--space-2)",
          padding: "var(--space-2) var(--space-3)",
          cursor: "pointer",
          textAlign: "start",
        }}
        data-testid="vault-switcher-row"
      >
        <Ix icon={Layers} size="sm" style={{ color: "var(--brand-foreground)", flexShrink: 0 }} />
        <span
          className="flex-1 truncate"
          dir="auto"
          style={{ fontSize: "var(--text-sm)", fontWeight: "var(--weight-medium)" }}
        >
          {active.name}
        </span>
        <Ix icon={ChevronDown} size="sm" style={{ color: "var(--text-muted)", flexShrink: 0 }} />
      </button>

      {open
        ? createPortal(
            <div
              ref={menuRef}
              role="menu"
              aria-label={t.vault.switcherAria}
              tabIndex={-1}
              onKeyDown={onMenuKeyDown}
              className="clavis-menu clavis-pop-in"
              data-testid="vault-switcher-menu"
              style={{
                position: "fixed",
                top: (rowRef.current?.getBoundingClientRect().bottom ?? 0) + 8,
                left: rowRef.current?.getBoundingClientRect().left ?? 0,
                width: rowRef.current?.getBoundingClientRect().width ?? 200,
                zIndex: 100,
              }}
            >
              {items.map((item, i) => {
                if (item.kind === "vault") {
                  const isActive = item.v.id === active.id;
                  return (
                    <button
                      key={item.v.id}
                      type="button"
                      role="menuitem"
                      aria-current={isActive ? "true" : undefined}
                      data-selected={i === focusIdx ? "true" : undefined}
                      className="clavis-menu-item"
                      onClick={() => choose(item)}
                      onMouseEnter={() => setFocusIdx(i)}
                    >
                      <Ix icon={Layers} size="sm" style={{ color: isActive ? "var(--brand-foreground)" : "var(--text-muted)" }} />
                      <span dir="auto" className="flex-1 truncate" style={{ display: "block" }}>
                        {item.v.name}
                      </span>
                      {isActive ? (
                        <span
                          className="glass-chip"
                          aria-label={t.vault.activeChip}
                          style={{
                            fontSize: "var(--text-xs)",
                            padding: "0 var(--space-2)",
                            flexShrink: 0,
                            color: "var(--brand-foreground)",
                          }}
                          data-testid="vault-active-chip"
                        >
                          {t.vault.activeChip}
                        </span>
                      ) : null}
                    </button>
                  );
                }
                if (item.kind === "new") {
                  return (
                    <button
                      key="new"
                      type="button"
                      role="menuitem"
                      disabled={readOnly}
                      data-selected={i === focusIdx ? "true" : undefined}
                      className="clavis-menu-item"
                      onClick={() => choose(item)}
                      onMouseEnter={() => setFocusIdx(i)}
                    >
                      <Ix icon={Plus} size="sm" style={{ color: "var(--text-muted)" }} />
                      <span style={{ display: "block" }}>{t.vault.new}</span>
                    </button>
                  );
                }
                return (
                  <button
                    key="manage"
                    type="button"
                    role="menuitem"
                    data-selected={i === focusIdx ? "true" : undefined}
                    className="clavis-menu-item"
                    onClick={() => choose(item)}
                    onMouseEnter={() => setFocusIdx(i)}
                  >
                    <Ix icon={Settings2} size="sm" style={{ color: "var(--text-muted)" }} />
                    <span style={{ display: "block" }}>{t.vault.manage}</span>
                  </button>
                );
              })}
            </div>,
            document.body,
          )
        : null}

      <VaultCreateDialog open={createOpen} onClose={() => setCreateOpen(false)} onCreate={onCreate} />
    </>
  );
}

/** How long the create dialog waits for the verb before it says so. The
 *  controller's own lock retry caps at 5 s; a real create answers in well
 *  under a second — anything past this is "taking longer than usual". */
export const CREATE_SLOW_MS = 8000;

/** The create dialog (the create-category modal pattern). The submit
 *  handler is injected by the sidebar wiring (it owns the verb call and
 *  the toast); this component owns the input, its validation and the
 *  Enter-to-submit contract. */
export function VaultCreateDialog({
  open,
  onClose,
  onCreate,
}: {
  open: boolean;
  onClose: () => void;
  /** Runs the createVault verb; resolves true on success (the dialog
   *  closes only then — an error keeps the dialog and toasts). */
  onCreate?: (name: string) => Promise<boolean>;
}) {
  const t = useStrings();
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    if (open) {
      setName("");
      setBusy(false);
      setSlow(false);
    }
  }, [open]);

  /* The v1.54.0 smoke-test report ("Create vault blue but not clickable"):
     `busy` disables the button from the first Enter/click until the verb
     answers, and the Wails bridge has no timeout — a verb that never
     answers left the dialog trapped with no message (a rejected onCreate
     stuck `busy` for good: there was no finally). Now: the busy state says
     so ("Creating…"), the note appears after CREATE_SLOW_MS, the × and Esc
     stay live, and `busy` always resets. The honest wording — the vault
     MAY have been created (the controller writes before the OS half). */
  async function submit() {
    const trimmed = name.trim();
    if (trimmed === "" || busy) return;
    setBusy(true);
    setSlow(false);
    const slowTimer = setTimeout(() => setSlow(true), CREATE_SLOW_MS);
    let ok = false;
    try {
      ok = onCreate ? await onCreate(trimmed) : true;
    } catch {
      /* The verb seam rejects (the wiring toasts its own refusals; a
         rejection is a bug elsewhere) — the dialog stays open and usable,
         `busy` resets, never a trap. */
      ok = false;
    } finally {
      clearTimeout(slowTimer);
      setBusy(false);
    }
    if (ok) onClose();
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t.vault.createTitle}
      width="min(440px, calc(100vw - var(--space-6)))"
      footer={
        <>
          <Btn variant="ghost" label={t.common.cancel} onClick={onClose} disabled={busy} />
          <Btn
            variant="primary"
            label={busy ? t.vault.createBusy : t.vault.createButton}
            ariaLabel={busy ? t.vault.createBusy : undefined}
            onClick={() => void submit()}
            disabled={busy || name.trim() === ""}
          />
        </>
      }
    >
      <label style={{ display: "block", marginBottom: "var(--space-2)" }}>
        <span className="t-muted" style={{ display: "block", fontSize: "var(--text-xs)", marginBottom: "var(--space-1)" }}>
          {t.vault.createName}
        </span>
        <TextInput
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={t.vault.createPlaceholder}
          dir="auto"
          aria-label={t.vault.createName}
          autoFocus
          onKeyDown={(e) => {
            if (e.key === "Enter" && name.trim() !== "") {
              e.preventDefault();
              void submit();
            }
          }}
        />
      </label>
      {slow ? (
        <p
          role="status"
          className="t-muted"
          style={{ margin: "0 0 var(--space-2)", fontSize: "var(--text-xs)" }}
          data-testid="vault-create-slow"
        >
          {t.vault.createSlow}
        </p>
      ) : null}
    </Modal>
  );
}

/** The switched toast (shared by the switcher and the manage modal).
 *  currentStrings() — the React-free seam — because toasts fire from
 *  event handlers where a hook cannot run. */
export function toastVaultSwitched(name: string) {
  toast.success(currentStrings().vault.switched(name));
}
