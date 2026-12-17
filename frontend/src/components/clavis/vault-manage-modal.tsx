/**
 * CLAVIS — the Manage vaults modal (the vault round, v1.23.0; DECISIONS
 * §67 / docs/specs/multi-vault.md). Manager-owned (the managingGroupId
 * pattern — the state lives in manager.tsx so it survives sidebar
 * re-renders): one row per vault — the glyph, the name (dir=auto), the
 * "Active" chip, the folder path as small muted text, and the actions
 * Open (switch) / Rename / Remove from list (disabled + the
 * switch-away-first hint on the active vault). Footer: New vault… + Done.
 *
 * The remove confirm (the removeConfirmTitle/Body strings) rides the
 * house Modal; the files-stay line is its body — the refusal never
 * deletes anything (the Obsidian wording).
 *
 * The rename dialog (the create dialog's shape seeded with the current
 * name) and the create dialog live here too, so every vault-verb surface
 * is one file.
 */
"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { FolderOpen, Layers, Pencil, Plus, Trash2 } from "lucide-react";
import { currentStrings, useStrings } from "@/lib/clavis/i18n";
import type { VaultMeta } from "@/lib/clavis/types";
import { Btn, Modal, TextInput } from "./ui-bits";
import { Ix } from "./icons";
import { VaultCreateDialog } from "./vault-switcher";

export interface VaultManageModalProps {
  open: boolean;
  /** The registry list (State.vaults). */
  vaults: VaultMeta[];
  /** The active vault (State.vault). */
  active: VaultMeta;
  /** The vaults root (State.dataDir) — each row shows
   *  <root>\vaults\<id> as its folder path. */
  dataDir: string;
  /** Switch to a vault (the parent runs the §53 dirty guard first). */
  onSwitch: (id: string, name: string) => Promise<void>;
  /** Create a vault: runs the verb + the switched/created toast; resolves
   *  success so the dialog closes only then. */
  onCreate: (name: string) => Promise<boolean>;
  /** Rename: runs the verb + the renamed toast. */
  onRename: (id: string, name: string) => Promise<void>;
  /** Remove from list: runs the verb + the removed toast. */
  onRemove: (id: string) => Promise<void>;
  onClose: () => void;
  /** Read-only mode hides create/rename/remove (vault writes), keeps
   *  Open — switching is app-level, not a vault write. */
  readOnly: boolean;
}

export function VaultManageModal(props: VaultManageModalProps) {
  const { open, vaults, active, dataDir, onSwitch, onCreate, onRename, onRemove, onClose, readOnly } = props;
  const t = useStrings();
  const [renaming, setRenaming] = useState<VaultMeta | null>(null);
  const [removing, setRemoving] = useState<VaultMeta | null>(null);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    if (!open) {
      setRenaming(null);
      setRemoving(null);
      setCreating(false);
    }
  }, [open]);

  return (
    <>
      <Modal
        open={open}
        onClose={onClose}
        title={t.vault.manageTitle}
        width="min(560px, calc(100vw - var(--space-6)))"
        footer={
          <>
            {!readOnly ? (
              <Btn variant="glass" icon={Plus} label={t.vault.new} onClick={() => setCreating(true)} />
            ) : null}
            <Btn variant="primary" label={t.vault.done} onClick={onClose} />
          </>
        }
      >
        {/* The count line — the spec's `vault.count` key: Farsi digits
            ride the fa locale's own formatting («۲ خزانه»), Latin in en. */}
        <div className="t-muted" style={{ fontSize: "var(--text-xs)", flexShrink: 0 }} data-testid="vault-manage-count">
          {t.vault.count(vaults.length)}
        </div>
        {/* S8 (the visual pass): the list's maxHeight rode a --space-12
            token that does not exist (the dangling-var sweep's find), so
            the whole calc was invalid and the cap never applied — the
            modal's own body scroll silently took over. The intended 48px
            reserve is expressed with real tokens: space-6 + space-4. */}
        <div className="clavis-scroll" style={{ display: "flex", flexDirection: "column", gap: "var(--space-2)", maxHeight: "calc(var(--clavis-modal-vh, 100dvh) - var(--space-6) - var(--space-4))", overflowY: "auto" }} data-testid="vault-manage-list">
          {vaults.map((v) => {
            const isActive = v.id === active.id;
            const folder = `${dataDir}\\vaults\\${v.id}`;
            return (
              <div
                key={v.id}
                className="glass-row flex items-center"
                style={{ gap: "var(--space-2)", padding: "var(--space-2) var(--space-3)", flexWrap: "wrap" }}
                data-testid={`vault-row-${v.id}`}
              >
                <Ix icon={Layers} size="sm" style={{ color: isActive ? "var(--color-accent-text)" : "var(--text-muted)", flexShrink: 0 }} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center" style={{ gap: "var(--space-2)", minWidth: 0 }}>
                    <span dir="auto" className="truncate" style={{ fontSize: "var(--text-sm)", fontWeight: "var(--weight-medium)" }}>
                      {v.name}
                    </span>
                    {isActive ? (
                      <span
                        className="glass-chip"
                        style={{ fontSize: "var(--text-xs)", padding: "0 var(--space-2)", flexShrink: 0, color: "var(--color-accent-text)" }}
                      >
                        {t.vault.activeChip}
                      </span>
                    ) : null}
                  </div>
                  {/* The folder path: small muted text (the remove
                      confirm's "the files stay" promise is verifiable). */}
                  <div className="t-muted truncate" style={{ fontSize: "var(--text-xs)" }} title={folder}>
                    <span style={{ marginInlineEnd: "var(--space-1)" }}>{t.vault.folderLabel}:</span>
                    <span className="t-mono">{folder}</span>
                  </div>
                </div>
                <div className="flex items-center" style={{ gap: "var(--space-1)", flexShrink: 0 }}>
                  {!isActive ? (
                    <Btn
                      variant="ghost"
                      icon={FolderOpen}
                      label={t.vault.open}
                      onClick={() => {
                        void onSwitch(v.id, v.name);
                        onClose();
                      }}
                    />
                  ) : null}
                  {!readOnly ? (
                    <Btn
                      variant="ghost"
                      icon={Pencil}
                      label={t.common.rename}
                      ariaLabel={t.vault.renameTitle}
                      onClick={() => setRenaming(v)}
                    />
                  ) : null}
                  {!readOnly ? (
                    <Btn
                      variant="ghost"
                      icon={Trash2}
                      label={t.vault.remove}
                      disabled={isActive}
                      title={isActive ? t.vault.switchAwayFirst : undefined}
                      onClick={() => setRemoving(v)}
                    />
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      </Modal>

      {/* The rename dialog (the create shape, seeded). */}
      <VaultRenameDialog
        vault={renaming}
        onClose={() => setRenaming(null)}
        onRename={async (id, name) => {
          await onRename(id, name);
          setRenaming(null);
        }}
      />

      {/* The remove confirm (the files-stay body). */}
      <Modal
        open={removing !== null}
        onClose={() => setRemoving(null)}
        title={t.vault.removeConfirmTitle}
        width="min(440px, calc(100vw - var(--space-6)))"
        footer={
          <>
            <Btn variant="ghost" label={t.common.cancel} onClick={() => setRemoving(null)} />
            <Btn
              variant="danger"
              label={t.vault.remove}
              onClick={() => {
                if (removing) void onRemove(removing.id);
                setRemoving(null);
              }}
            />
          </>
        }
      >
        <p className="t-muted" style={{ margin: 0, fontSize: "var(--text-sm)", lineHeight: "var(--leading-relaxed)" }}>
          {t.vault.removeConfirmBody}
        </p>
      </Modal>

      {/* The create dialog (shared with the switcher's dropdown). */}
      <VaultCreateDialog
        open={creating}
        onClose={() => setCreating(false)}
        onCreate={async (name) => {
          const ok = await onCreate(name);
          if (ok) setCreating(false);
          return ok;
        }}
      />
    </>
  );
}

/** The rename dialog: the create dialog's shape seeded with the current
 *  name. Renames are instant (registry-only, Q2 = A) — the busy state is
 *  one verb round trip. */
export function VaultRenameDialog({
  vault,
  onClose,
  onRename,
}: {
  vault: VaultMeta | null;
  onClose: () => void;
  onRename: (id: string, name: string) => Promise<void>;
}) {
  const t = useStrings();
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setName(vault?.name ?? "");
    setBusy(false);
  }, [vault]);

  async function submit() {
    const trimmed = name.trim();
    if (!vault || trimmed === "" || busy) return;
    setBusy(true);
    await onRename(vault.id, trimmed);
    setBusy(false);
  }

  return (
    <Modal
      open={vault !== null}
      onClose={onClose}
      title={t.vault.renameTitle}
      width="min(440px, calc(100vw - var(--space-6)))"
      footer={
        <>
          <Btn variant="ghost" label={t.common.cancel} onClick={onClose} disabled={busy} />
          <Btn
            variant="primary"
            label={t.vault.renameButton}
            onClick={() => void submit()}
            disabled={busy || name.trim() === "" || name.trim() === vault?.name}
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
    </Modal>
  );
}

/* ---- the toast voice (currentStrings: toasts fire outside React) ---- */

export function toastVaultCreated(name: string) {
  toast.success(currentStrings().vault.created(name));
}

export function toastVaultRenamed() {
  toast.success(currentStrings().vault.renamed);
}

export function toastVaultRemoved() {
  toast.success(currentStrings().vault.removed);
}

export function toastVaultRefused(error: string) {
  toast.error(error);
}
