/**
 * CLAVIS — one member row inside an open ITEMS group (v1.5.0, DECISIONS.md
 * §40). Per-item instant copy, fixed-length masked value with an on-demand
 * reveal (the value is fetched from the backend only when revealed — the
 * state snapshot never carries it), URL detection with a clickable open
 * action, edit (the row body) and delete — every action stops propagation
 * so the row's own edit click still works.
 *
 * v1.13.0 (DECISIONS §55): the full-editor launch button (Maximize2, like
 * every other full-editor affordance) — one click pops the member into the
 * big modal editor with the group's context, no detour through the inline
 * editor.
 */
"use client";

import { useState } from "react";
import { toast } from "sonner";
import {
  Check,
  ClipboardCopy,
  Eye,
  EyeOff,
  ExternalLink,
  Maximize2,
  Trash2,
} from "lucide-react";
import type { CallFn } from "@/lib/clavis/client";
import { useStrings } from "@/lib/clavis/i18n";
import type { Item } from "@/lib/clavis/types";
import { isHttpUrl, maskFromLast4 } from "../derive";
import { richPlainText } from "../editors/rich-text";
import { EntryTypeIcon, Ix, resolveIconGlyph } from "../icons";
import { ManualCopyModal } from "../manual-copy-modal";
import { MemberRowBody } from "../ui-bits";

/** Fixed-length mask — exactly eight dots, no matter how long the value is,
 *  so even the length of a secret never leaks into the UI. */
const FIXED_MASK = "••••••••";

export interface GroupMemberRowProps {
  item: Item;
  /** The member's dotenv key (autoKey + dedupe) shown under the name. */
  valueKey: string;
  sharedCount: number;
  call: CallFn;
  readOnly: boolean;
  onSelect: () => void;
  onDelete: () => void;
  /** v1.13.0 (§55): open this member in the full-modal editor (with the
   *  group's context — the caller wires the groupContextId). */
  onOpenFull?: () => void;
}

export function GroupMemberRow({ item, valueKey, sharedCount, call, readOnly, onSelect, onDelete, onOpenFull }: GroupMemberRowProps) {
  const t = useStrings();
  const [copied, setCopied] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [value, setValue] = useState<string | null>(null);
  const [manual, setManual] = useState<string | null>(null); // manual-copy fallback payload

  async function ensureValue(): Promise<string | null> {
    if (value !== null) return value;
    const res = await call("getValue", { id: item.id });
    if (res.ok && typeof res.value === "string") {
      setValue(res.value);
      return res.value;
    }
    return null;
  }

  async function copyValue() {
    if (readOnly || copied) return;
    /* Backend-side copy: the value never enters the webview on the success
       path; §5.2 privacy formats apply for secrets. */
    const res = await call("copy", { kind: "item", id: item.id });
    if (res.ok && res.copied) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1400);
      if (res.containsSecret) {
        /* HOTFIX U59 (2026-12-22, DECISIONS §160): 1600ms — the
           copied-feedback rhythm (the popup's beat), not the 4000ms
           manager default. */
        toast(t.copy.copiedSecretNote, { duration: 1600 });
      }
      return;
    }
    /* Fallback: the platform blocked the copy — fetch the payload and show
       it pre-selected for a manual Ctrl+C. */
    const v = await ensureValue();
    if (v !== null) setManual(v);
  }

  async function toggleReveal() {
    if (revealed) {
      setRevealed(false);
      return;
    }
    const v = await ensureValue();
    if (v !== null) setRevealed(true);
  }

  const url = revealed && value !== null && isHttpUrl(richPlainText(value)) ? richPlainText(value).trim() : null;

  /* v1.17.0 (§59): the member row honors the item's visibility level
     exactly like list rows — a FULL item shows its value line without a
     reveal fetch (the state carries it, the one envelope exception; the
     reveal button hides — there is nothing to reveal), a PARTIAL item
     shows dots + the gated last-4 hint. U1 (UX Round 2, S1): a rich value
     displays its PLAIN text everywhere a row shows it (the raw stored
     string is for the editor only). */
  const isFull = item.visibility === "full";
  const shownValue = revealed && value !== null ? richPlainText(value) : isFull ? richPlainText(item.value) : null;
  const preview = isFull
    ? ""
    : item.visibility === "partial"
      ? maskFromLast4(item.valueLast4)
      : item.isSecret && !revealed
        ? FIXED_MASK
        : "";

  const rowLabel = t.memberRow.editAria(item.name, item.isSecret);

  /* Structure note: the edit target is its OWN button (flex-1) and the
     copy/reveal/delete actions are SIBLING buttons — no interactive element
     is ever nested inside another (axe-clean), and the row keeps the same
     look as the rest of the app's member rows. */
  return (
    <div
      className="clavis-member-row flex items-center"
      style={{ gap: "var(--space-2)", padding: "var(--space-2) var(--space-3)", textAlign: "start" }}
    >
      <button
        type="button"
        className="clavis-focusable flex min-w-0 flex-1 items-center"
        onClick={onSelect}
        title={t.memberRow.editAria(item.name, false)}
        aria-label={rowLabel}
        style={{ gap: "var(--space-2)", cursor: "pointer", textAlign: "start", background: "none", border: "none", padding: 0 }}
      >
        {/* UX Round 2 §3.16/U21: the member row's lead glyph rides the same
            order as EntryTile (iconName → emoji → type glyph), kept in this
            file's own markup because its glyph sizes are the dense list's
            (md), one step above the tile rows'. */}
        {resolveIconGlyph(item.iconName) ? (
          <Ix icon={resolveIconGlyph(item.iconName)!} size="md" />
        ) : item.icon ? (
          <span className="clavis-icon-tile">
            <span className="clavis-icon-emoji">{item.icon}</span>
          </span>
        ) : (
          <EntryTypeIcon kind="item" isSecret={item.isSecret} size="md" />
        )}
        <span className="flex min-w-0 flex-1 flex-col items-start" style={{ gap: "calc(var(--space-1) / 2)" }}>
          <MemberRowBody
            name={item.name}
            shared={sharedCount}
            valueKey={valueKey}
            preview={preview}
            nameSize="var(--text-sm)"
          />
          {shownValue !== null ? (
            <span className="t-value flex w-full min-w-0 items-center" dir="auto" style={{ fontSize: "var(--text-2xs)", lineHeight: "var(--leading-2xs)", gap: "var(--space-2)" }}>
              <span className="truncate" style={{ maxWidth: "100%" }}>
                {shownValue.split("\n")[0]}
                {shownValue.includes("\n") ? "…" : ""}
              </span>
            </span>
          ) : null}
        </span>
      </button>

      {/* v1.13.0 (§55): the full editor, straight from the member row — the
          same Maximize2 affordance as the entry list rows and the inline
          editor. Not disabled in read-only: it opens the read-only view. */}
      {onOpenFull ? (
        <button
          type="button"
          className="clavis-btn clavis-btn-ghost clavis-focusable clavis-row-action"
          aria-label={t.listRow.openFullAria(item.name)}
          title={t.memberRow.fullEditorTitle}
          style={{ padding: "var(--space-1)", flexShrink: 0 }}
          onClick={onOpenFull}
        >
          <Ix icon={Maximize2} size="sm" />
        </button>
      ) : null}

      {/* Open link — appears only when the revealed value is an http(s) URL. */}
      {url ? (
        <button
          type="button"
          className="clavis-btn clavis-btn-ghost clavis-focusable clavis-row-action"
          title={t.memberRow.openLink}
          aria-label={t.memberRow.openLinkAria(url)}
          style={{ padding: "var(--space-1)", flexShrink: 0 }}
          onClick={() => void call("openUrl", { url })}
        >
          <Ix icon={ExternalLink} size="sm" style={{ color: "var(--color-accent-text)" }} />
        </button>
      ) : null}

      {/* Copy — the row's whole point: one click puts exactly this value on
          the clipboard (✓ beat on success, manual fallback on failure).
          U14 (UX Round 2 S4, the §143 sweep S1 deferred to this session):
          the idle glyph rides accent blue like every entry-list copy
          button, both themes; the copied beat keeps its success green. */}
      <button
        type="button"
        className="clavis-btn clavis-btn-ghost clavis-focusable clavis-row-action"
        aria-label={copied ? t.listRow.copiedAria(item.name) : t.listRow.copyAriaItem(item.name)}
        title={t.memberRow.copyValue}
        style={{ padding: "var(--space-1)", flexShrink: 0, color: copied ? "var(--color-success-text)" : "var(--color-accent-text)" }}
        onClick={() => void copyValue()}
      >
        <Ix icon={copied ? Check : ClipboardCopy} size="sm" />
      </button>

      {/* Reveal / hide — fetches the value once, on demand. Hidden for
          full-visibility items (v1.17.0 §59): the value is already shown. */}
      {!isFull ? (
        <button
          type="button"
          className="clavis-btn clavis-btn-ghost clavis-focusable clavis-row-action"
          role="switch"
          aria-checked={revealed}
          aria-label={revealed ? t.memberRow.hideAria(item.name) : t.memberRow.revealAria(item.name)}
          title={revealed ? t.memberRow.hideValue : t.memberRow.revealValue}
          style={{ padding: "var(--space-1)", flexShrink: 0 }}
          onClick={() => void toggleReveal()}
        >
          <Ix icon={revealed ? EyeOff : Eye} size="sm" />
        </button>
      ) : null}

      {/* Delete — the app-wide soft delete with the central Undo toast. */}
      {!readOnly ? (
        <button
          type="button"
          className="clavis-btn clavis-btn-ghost clavis-focusable clavis-row-action"
          aria-label={t.memberRow.deleteAria(item.name)}
          title={t.memberRow.deleteMember}
          style={{ padding: "var(--space-1)", flexShrink: 0 }}
          onClick={onDelete}
        >
          <Ix icon={Trash2} size="sm" />
        </button>
      ) : null}

      <ManualCopyModal
        open={manual !== null}
        title={t.manualCopy.withName(item.name)}
        text={manual ?? ""}
        onClose={() => setManual(null)}
      />
    </div>
  );
}
