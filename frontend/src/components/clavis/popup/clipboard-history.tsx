/**
 * CLAVIS — the mini window's clipboard history (docs/specs/clipboard-
 * history.md, S2 M2): the footer's icon button, the list that replaces the
 * normal results, and the state behind both.
 *
 * The setting off: nothing renders here — no button, no list (the default
 * on a new or upgraded install). On: an icon button in the footer (tooltip
 * "Clipboard history", the shortcut Ctrl+H) opens the list.
 *
 * The list: newest first, each row the one-line preview and how long ago
 * (the first minute in exact seconds — the owner's v1.59.1 walk);
 * arrows move, Enter or click copies — the row shows the same "Copied"
 * beat an ordinary copy gives, then the window closes; Esc, Backspace or ←
 * go back one level (Esc at the normal view still hides); the header holds
 * "Clear all" (one click, no confirmation). It updates live while open:
 * the event clavis:cliphistory-changed ({ enabled } only) re-fetches
 * through clipHistoryGet, and the highlight stays on the same row (ids).
 * Every new window show starts on the normal view (the view is component
 * state; the palette unmounts on hide, and the hook also resets on !open).
 *
 * PRIVACY (the spec's safety rules): the frontend shows only what
 * clipHistoryGet returns — previews and ids; the full copy never crosses.
 * A preview can contain a password: it is rendered, never logged, never
 * put in an error message (every error text here is the dictionary's or
 * the Go side's fixed sentence). The private flag is display-only — the
 * Go side decides how a copy is written back.
 *
 * Visible rows: the palette's own 10-row budget (globals.css,
 * .clavis-popup-rows); the rest scroll inside the window (DECISIONS §231).
 */
"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { Check, ClipboardList, Copy } from "lucide-react";
import type { ApiResult, CallFn } from "@/lib/clavis/client";
import { platform } from "@/desktop/platform";
import { currentStrings, useStrings } from "@/lib/clavis/i18n";
import type { ClipHistoryItem } from "@/lib/clavis/types";
import { formatDateTime } from "../derive";
import { BackChevron, Ix } from "../icons";

/** The palette's copied beat: how long the "Copied" row stays before the
 *  window closes, and the fallback clear (an ordinary copy's own numbers). */
const COPIED_HIDE_MS = 500;
const COPIED_CLEAR_MS = 1600;
/** The "how long ago" labels re-render on this beat while the list is open —
 *  once a SECOND (the owner's v1.59.1 walk: the first minute speaks
 *  seconds, so the labels must count up at the second's own pace). */
const AGO_TICK_MS = 1_000;

/* ---- "how long ago" (pure; the dictionary speaks the digits) ---- */

export type AgoStrings = {
  agoSeconds: (n: number) => string;
  agoMinutes: (n: number) => string;
  agoHours: (n: number) => string;
  agoDays: (n: number) => string;
};

/** The label for one copy's age: SECONDS under the first minute (the
 *  owner's v1.59.1 walk — "just now" cannot tell 20 seconds from 50),
 *  then min / hours / days. An unreadable time (or a clock that went
 *  backwards) shows nothing. */
export function agoLabel(iso: string, nowMs: number, s: AgoStrings): string {
  const t = new Date(iso).getTime();
  if (!Number.isFinite(t)) return "";
  const ms = nowMs - t;
  if (ms < 0) return "";
  if (ms < 60_000) return s.agoSeconds(Math.floor(ms / 1_000));
  const minutes = Math.floor(ms / 60_000);
  if (minutes < 60) return s.agoMinutes(minutes);
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return s.agoHours(hours);
  return s.agoDays(Math.floor(hours / 24));
}

/* ---- the state behind the button and the list ---- */

export interface ClipHistoryApi {
  /** The per-PC switch as the Go side reports it. */
  enabled: boolean;
  items: ClipHistoryItem[];
  /** The list view is showing. */
  viewOpen: boolean;
  openView: () => void;
  closeView: () => void;
  /** Copy one entry back; the Go side writes the clipboard. */
  copy: (item: ClipHistoryItem) => void;
  clear: () => void;
  /** The id whose "Copied" beat is showing (null = none). */
  copiedId: string | null;
  busy: boolean;
}

/** Read one clipHistoryGet answer defensively: anything but the contract's
 *  shape reads as "off, empty" — never a guess from a half answer. */
function readGet(res: ApiResult | undefined): { enabled: boolean; items: ClipHistoryItem[] } {
  if (res?.ok && typeof res.enabled === "boolean" && Array.isArray(res.items)) {
    return { enabled: res.enabled, items: res.items };
  }
  return { enabled: false, items: [] };
}

export function useClipHistory({ call, open, onHide }: { call: CallFn; open: boolean; onHide: () => void }): ClipHistoryApi {
  const [enabled, setEnabled] = useState(false);
  const [items, setItems] = useState<ClipHistoryItem[]>([]);
  const [viewOpen, setViewOpen] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const enabledRef = useRef(false);
  enabledRef.current = enabled;
  const viewRef = useRef(false);
  viewRef.current = viewOpen;
  const busyRef = useRef(false);
  busyRef.current = busy;
  /* Sequence guard: a slower older answer never overwrites a newer one. */
  const seqRef = useRef(0);

  const refresh = useCallback(async () => {
    const seq = ++seqRef.current;
    let res: ApiResult | undefined;
    try {
      res = await call("clipHistoryGet");
    } catch {
      res = undefined;
    }
    if (seq !== seqRef.current) return;
    const read = readGet(res);
    setEnabled(read.enabled);
    setItems(read.enabled ? read.items : []);
    /* The switch went off (or the answer was refused): the list is gone,
       so the view goes back to the normal results. (A refusal — the lock's
       423 — has popup-root's own call wrapper swapping the lock screen
       in; this only makes sure nothing of the list lingers.) */
    if (!read.enabled && viewRef.current) setViewOpen(false);
  }, [call]);

  /* Read on every show (and on the event below): the switch follows the
     per-PC file, and the list is fresh when the view opens. */
  useEffect(() => {
    if (open) void refresh();
  }, [open, refresh]);

  /* Live while open (D-list: "updates live through the event"): Go emits
     clavis:cliphistory-changed on every list change and every switch
     change; the payload is the switch state only — re-fetch for the list. */
  useEffect(() => platform.onClipHistoryChanged(() => void refresh()), [refresh]);

  /* Every new window show starts on the normal view. The palette unmounts
     on hide in the app; a harness that keeps it mounted is covered too. */
  useEffect(() => {
    if (!open) {
      setViewOpen(false);
      setCopiedId(null);
    }
  }, [open]);

  /* Ctrl+H toggles the list — caught at the window so it works wherever
     focus rests (the search box, a footer button, the list itself). While
     the setting is off the key is left alone: nothing changes for a user
     who never turned the feature on. */
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey) return;
      if (e.key.toLowerCase() !== "h") return;
      if (!enabledRef.current) return;
      e.preventDefault();
      e.stopPropagation();
      setViewOpen((v) => !v);
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [open]);

  /* The copied beat always clears itself, even if the hide is cancelled —
     the palette's own rule: a leftover "copied" state must never block
     typing on the next show. */
  useEffect(() => {
    if (copiedId === null) return;
    const clear = window.setTimeout(() => setCopiedId(null), COPIED_CLEAR_MS);
    return () => window.clearTimeout(clear);
  }, [copiedId]);

  const openView = useCallback(() => {
    if (!enabledRef.current) return;
    setViewOpen(true);
  }, []);

  const closeView = useCallback(() => {
    setViewOpen(false);
    setCopiedId(null);
  }, []);

  /* Copy one entry back. The Go side writes the clipboard (privately when
     the source marked the copy private) and answers { ok, copied }; a stale
     id answers 404 with the fixed sentence. */
  const copy = useCallback(
    (item: ClipHistoryItem) => {
      if (busyRef.current || copiedId !== null) return;
      setBusy(true);
      void (async () => {
        const m = currentStrings();
        let res: ApiResult | undefined;
        try {
          res = await call("clipHistoryCopy", { id: item.id });
        } catch {
          res = undefined;
        }
        setBusy(false);
        if (res?.ok && res.copied) {
          setCopiedId(item.id);
          /* The same beat an ordinary secret copy gives: the note that
             the copy is kept out of Windows' own clipboard history (the
             private flag describes what the Go side's write did). */
          if (item.private) toast(m.copy.copiedSecretNote, { duration: COPIED_CLEAR_MS });
          /* The Go side moved the entry to the top and emitted the event;
             the list re-fetches on it — the beat below closes the window
             before anything can repaint under the check. */
          window.setTimeout(onHide, COPIED_HIDE_MS);
          return;
        }
        if (res && !res.ok) {
          /* The Go side's fixed refusal (a stale id; the lock) — never a
             text of ours that could carry a preview. */
          toast.error(res.error ?? m.copy.failed);
          void refresh();
          return;
        }
        toast.error(m.copy.failed);
      })();
    },
    [call, copiedId, onHide, refresh],
  );

  /* Clear all — the list only; the Windows clipboard is not touched (D11).
     The event refetches; the explicit refresh keeps our own action
     immediate even if the event raced the answer. */
  const clear = useCallback(() => {
    void (async () => {
      let res: ApiResult | undefined;
      try {
        res = await call("clipHistoryClear");
      } catch {
        res = undefined;
      }
      if (res?.ok) void refresh();
    })();
  }, [call, refresh]);

  return { enabled, items, viewOpen, openView, closeView, copy, clear, copiedId, busy };
}

/* ---- the list view (header + rows) ---- */

const rowId = (i: number) => `clavis-clip-row-${i}`;

export function ClipHistoryView({
  items,
  onBack,
  onCopy,
  onClear,
  copiedId,
  busy,
}: {
  items: ClipHistoryItem[];
  onBack: () => void;
  onCopy: (item: ClipHistoryItem) => void;
  onClear: () => void;
  copiedId: string | null;
  busy: boolean;
}) {
  const t = useStrings();
  /* The selection is row-KEYED (the palette's S2 rule): live updates that
     insert or reorder rows never move the highlight to a different copy.
     The view opens on the newest copy (null = the top row). */
  const [selId, setSelId] = useState<string | null>(null);
  const lastIdxRef = useRef(0);
  const selIdx = useMemo(() => {
    if (items.length === 0) return 0;
    const idx = selId === null ? -1 : items.findIndex((it) => it.id === selId);
    if (idx >= 0) return idx;
    /* The keyed row vanished (cleared, or the list was rewritten): land on
       the nearest surviving row — the old index if it still exists, else
       the top. */
    return Math.max(0, Math.min(lastIdxRef.current, items.length - 1));
  }, [items, selId]);
  lastIdxRef.current = selIdx;

  /* Focus lands on the list when the view mounts (the search box is
     unmounted above it) so a screen reader follows aria-activedescendant. */
  const listRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    listRef.current?.focus();
  }, []);

  /* Keyboard-moved selection stays in view when the list scrolls. */
  useEffect(() => {
    document.getElementById(rowId(selIdx))?.scrollIntoView?.({ block: "nearest" });
  }, [selIdx]);

  /* "How long ago" re-renders on a slow beat while the list is open. */
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const tick = window.setInterval(() => setNow(Date.now()), AGO_TICK_MS);
    return () => window.clearInterval(tick);
  }, []);

  function move(dir: 1 | -1) {
    if (items.length === 0) return;
    const next = (selIdx + dir + items.length) % items.length;
    setSelId(items[next].id);
  }

  /* The list owns the keyboard WHILE IT SHOWS — caught at the window, so
     arrows, Enter, Esc, Backspace and ← keep working wherever focus rested
     (the list itself, the header's buttons after a click, the body). Enter
     on a focused BUTTON stays native (that button's own action); the
     navigation keys are the list's everywhere. The harness walk caught the
     gap a list-mounted handler had: one click on "Clear all" moved focus off
     the list and the keyboard went dead. */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (copiedId !== null) {
        e.preventDefault();
        return;
      }
      const onControl = e.target instanceof Element && e.target.closest("button, input, textarea, select, a") !== null;
      switch (e.key) {
        case "ArrowDown":
          e.preventDefault();
          move(1);
          return;
        case "ArrowUp":
          e.preventDefault();
          move(-1);
          return;
        case "Enter":
          /* A focused button's Enter is its own click. */
          if (onControl) return;
          e.preventDefault();
          {
            const it = items[selIdx];
            if (it) onCopy(it);
          }
          return;
        case "ArrowLeft":
          e.preventDefault();
          onBack();
          return;
        case "Backspace":
          e.preventDefault();
          onBack();
          return;
        case "Escape":
          e.preventDefault();
          e.stopPropagation();
          onBack();
          return;
        default:
          return;
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  });

  function clearAll() {
    onClear();
    /* The verb's button gives focus back to the list (the list may be gone
       by then — an empty state needs no focus target). */
    listRef.current?.focus();
  }

  /* An EXACT 28px row (the palette's rhythm, --clavis-row-h): fixed height,
     no vertical padding, the one preview line centered — the palette's own
     rows ride min-height and measure 29.5px (their 13px line + padding),
     which pushed a 10-row budget 17px past its bound in the harness. */
  const rowStyle = { gap: "var(--space-2)", padding: "0 var(--space-2)", height: "var(--clavis-row-h)" } as const;
  const copiedRow = (key: string) => (
    <div
      key={key}
      role="option"
      aria-selected="true"
      data-selected="true"
      className="glass-row flex items-center justify-center clavis-copied"
      style={rowStyle}
    >
      <Ix icon={Check} size="sm" />
      <span style={{ fontSize: "var(--text-sm)", fontWeight: "var(--weight-medium)" }}>{t.copy.label}</span>
    </div>
  );

  return (
    <>
      {/* The header: back, the title, the count, and "Clear all" — one click,
          no confirmation (D11). */}
      <div
        className="flex items-center"
        style={{ gap: "var(--space-2)", padding: "var(--space-1) var(--space-2)", borderBottom: "1px solid var(--border-default)" }}
      >
        <button
          type="button"
          onClick={onBack}
          aria-label={t.quick.backAria}
          title={t.quick.backTitle}
          className="clavis-btn clavis-btn-ghost clavis-btn-bare"
          style={{ padding: "var(--space-1)" }}
        >
          <BackChevron />
        </button>
        <Ix icon={ClipboardList} size="sm" style={{ color: "var(--brand-foreground)", flexShrink: 0 }} />
        <span className="truncate" style={{ fontSize: "var(--text-sm)", fontWeight: "var(--weight-semibold)" }}>
          {t.clipHistory.title}
        </span>
        <span className="t-muted" style={{ fontSize: "var(--text-xs)", flexShrink: 0 }}>
          {t.clipHistory.count(items.length)}
        </span>
        <button
          type="button"
          className="clavis-btn clavis-btn-ghost clavis-focusable"
          style={{ marginInlineStart: "auto", padding: "var(--space-1) var(--space-2)", fontSize: "var(--text-xs)", flexShrink: 0 }}
          disabled={items.length === 0 || busy}
          onClick={clearAll}
          title={t.clipHistory.clearAllTitle}
        >
          {t.clipHistory.clearAll}
        </button>
      </div>
      {items.length === 0 ? (
        /* The empty state (presentation — the listbox is not rendered
           empty: axe's required-children). */
        <div
          data-clavis-clip-state="empty"
          className="flex items-center"
          style={{ gap: "var(--space-2)", padding: "var(--space-2)", minHeight: "calc(var(--space-6) * 2)" }}
        >
          <Ix icon={ClipboardList} size="sm" />
          <span className="t-muted" style={{ fontSize: "var(--text-sm)" }}>
            {t.clipHistory.empty}
          </span>
        </div>
      ) : (
        <div
          ref={listRef}
          id="clavis-clip-list"
          role="listbox"
          aria-label={t.clipHistory.title}
          tabIndex={0}
          aria-activedescendant={items[selIdx] ? rowId(selIdx) : undefined}
          data-clavis-clip-state="list"
          className="clavis-popup-rows clavis-popup-clip clavis-scroll flex flex-col"
          style={{ gap: 0, padding: "0 var(--space-2) calc(var(--space-1) / 2)" }}
        >
          {items.map((it, i) =>
            copiedId === it.id ? (
              copiedRow(it.id)
            ) : (
              <div
                key={it.id}
                id={rowId(i)}
                role="option"
                aria-selected={i === selIdx}
                data-selected={i === selIdx ? "true" : "false"}
                className="glass-row flex cursor-pointer items-center"
                style={rowStyle}
                /* Hover moves the selection (the palette's own rule); the
                   mouse-down default is cancelled so focus stays on the
                   list and the keyboard keeps working after a click. */
                onMouseEnter={() => setSelId(it.id)}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => onCopy(it)}
                /* The exact time as the tooltip — never the preview (it
                   would pop a password as a tooltip). */
                title={Number.isFinite(new Date(it.at).getTime()) ? formatDateTime(it.at) : undefined}
              >
                {/* dir="auto": Persian and English copies mix in one list —
                    each preview reads in its own script's direction, and the
                    truncation ellipsis follows it. */}
                <span className="truncate" dir="auto" style={{ fontSize: "var(--text-sm)", flex: "1 1 auto", minWidth: 0 }}>
                  {it.preview}
                </span>
                <span className="t-muted" style={{ fontSize: "var(--text-xs)", flexShrink: 0, whiteSpace: "nowrap" }}>
                  {agoLabel(it.at, now, t.clipHistory)}
                </span>
                <Ix icon={Copy} size="smPlus" style={{ color: i === selIdx ? "var(--brand-foreground)" : "var(--text-muted)" }} />
              </div>
            ),
          )}
        </div>
      )}
    </>
  );
}

/* ---- the footer's icon button ---- */

/** The footer button: a LABELED glass button — the owner's v1.59.1 walk
 *  ("the clipboard icon must be the same size as the others"): the
 *  icon-only square became the same shape as its two neighbours (Edit ·
 *  … · Open Clavis — icon + short label, the same padding, the same
 *  glyph size, the 36px labeled floor). The visible label is the
 *  accessible name; aria-keyshortcuts names the shortcut. Rendered only
 *  while the setting is on (popup.tsx owns that gate). */
export function ClipHistoryFooterButton({ onClick }: { onClick: () => void }) {
  const t = useStrings();
  return (
    <button
      type="button"
      onClick={onClick}
      title={t.clipHistory.title}
      aria-keyshortcuts="Control+H"
      className="clavis-btn clavis-btn-glass clavis-focusable flex items-center"
      style={{ gap: "calc(var(--space-1) / 2)", padding: "var(--space-1) var(--space-2)", flexShrink: 0, minWidth: 0 }}
    >
      <Ix icon={ClipboardList} size="sm" />
      <span style={{ fontSize: "var(--text-xs)", fontWeight: "var(--weight-semibold)", whiteSpace: "nowrap" }}>
        {t.clipHistory.openLabel}
      </span>
    </button>
  );
}
