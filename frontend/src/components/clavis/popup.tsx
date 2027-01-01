/**
 * CLAVIS — the popup quick palette (SPEC §3.3b, §5.1, §5.2).
 * Keyboard-first: Up/Down move selection (wrap), Enter copies, Right drills
 * into a group or folder, Left/Backspace-on-empty/Esc go back one level,
 * Esc at the top hides. Never shows secret values — only masked previews.
 *
 * Empty query (§5.1): "Recent" — the 10 most recently used/copied entries
 * (items AND groups; copying a whole group counts) — topped up to 10 rows
 * with pinned/most-used entries. Every open starts fresh: query cleared,
 * selection at the top, copy state cleared.
 *
 * v1.9.0 compact palette (DECISIONS.md §49, user request "make it 30–50%
 * smaller"): the window is 440 DIP wide (was 640), rows are single-line on
 * a 28px rhythm (was 48px two-line), and every chrome surface — search bar,
 * drill-down header, footer keycaps — tightened around the token scale.
 * "Open Clavis" is the primary CTA (Bitwarden brand blue).
 *
 * v1.10.0 (DECISIONS.md §50): the desktop window is CENTERED on screen both
 * ways (Go popupmath — Spotlight style), the OS rounds its corners (DWM
 * frame), and the web edition mirrors the placement: the floating panel
 * sits at the vertical middle instead of 18vh.
 *
 * v1.11.0 (DECISIONS.md §51): nested selection — the drill-down became a
 * navigation STACK (the old single drillId → NavLoc[]). "I pin some
 * folders (which appear in clavis mini), then they have hierarchical and
 * nested access": Prompts → Image generation → Artistic Picture Prompt.
 * Pinned folders ride the default list (homeEntries); every folder is
 * findable by typing its name; Enter/→ on a folder row pushes it, Esc/←/
 * Backspace-on-empty pops one level, and the header shows the whole path.
 * Every show still starts fresh (the palette unmounts on hide).
 */
"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { AppWindow, ChevronLeft, Folder, Layers, SquarePen } from "lucide-react";
import type { CallFn } from "@/lib/clavis/client";
import { useContentMatches } from "@/lib/clavis/content-search";
import { buildSearchEntries, compareRecent, homeEntries } from "@/lib/clavis/search";
import type { ClavisState } from "@/lib/clavis/types";
import { currentStrings, useStrings } from "@/lib/clavis/i18n";
import type { Selection } from "./app-types";
import { groupById, liveGroups, liveItems, subtreeCounts } from "./derive";
import { Ix } from "./icons";
import {
  PopupRows,
  RECENT_LIMIT,
  buildLocationRows,
  buildTopRows,
  rowKeyOf,
  useLocationRows,
  useTopRows,
  type CopiedState,
  type NavLoc,
} from "./popup/rows";
import { ClipHistoryFooterButton, ClipHistoryView, useClipHistory } from "./popup/clipboard-history";

/** The drill-down views have no section headers. */
const NO_HEADERS = new Map<number, string>();

export interface PopupProps {
  open: boolean;
  onHide: () => void;
  state: ClavisState;
  call: CallFn;
  /** Open the Manager with the new-item form (optionally prefilled). */
  onOpenManagerNewItem: (prefillName?: string) => void;
  /** Open the full Manager window — the popup's "Open Clavis" button. */
  onOpenManager: () => void;
  /** UX Round 5 (U51, the owner's ask): open THIS entry's page in the
   *  Manager (edit it there) — the per-row affordance beside the copy
   *  glyph, and the popup's own Ctrl+E path made visible. */
  onOpenEntry: (sel: { kind: "item" | "group"; id: string }) => void;
  /** Reports the currently selected row (used by the global Ctrl+E). */
  onReportSelection: (sel: Selection | null) => void;
  /** Desktop: the window IS the panel — fill it instead of centering. */
  fill?: boolean;
}

export function Popup({ open, onHide, state, call, onOpenManagerNewItem, onOpenManager, onOpenEntry, onReportSelection, fill }: PopupProps) {
  const t = useStrings();
  const [query, setQuery] = useState("");
  /* S2 (2026-12-17): the selection is ROW-KEYED, not index-based — `sel`
   * holds the selected row's key (`kind:id`). Async content-id merges and
   * row insertions then cannot move the highlight to a different row: the
   * index is DERIVED from the key on every render. null = no selection
   * (the empty list). */
  const [selKey, setSelKey] = useState<string | null>(null);
  /* v1.11.0 §51: the drill-down path as a stack — [Prompts, Image
   * generation, Artistic Picture Prompt] renders three levels deep with
   * one level of state per step. [] = the home list. */
  const [nav, setNav] = useState<NavLoc[]>([]);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState<CopiedState>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  /* Copy feedback always clears itself, even if the hide is cancelled —
     a leftover "copied" state must never block typing on the next show. */
  useEffect(() => {
    if (copied === null) return;
    const t = window.setTimeout(() => setCopied(null), 1600);
    return () => window.clearTimeout(t);
  }, [copied]);

  /* Clipboard history (docs/specs/clipboard-history.md, S2): the per-PC
     switch, the list view and its copied beat live in their own module;
     popup.tsx only seats them (the footer button and the view switch). */
  const clip = useClipHistory({ call, open, onHide });

  const noData = liveItems(state.data).length === 0 && liveGroups(state.data).length === 0;

  const entries = useMemo(() => buildSearchEntries(state.data), [state.data]);
  /* §71 W2 + UX Round 2 S3: the live content answer. With "Redact
   * content from search" OFF (the default — settings.searchRedact is
   * absent when OFF: the Go field is omitempty), Go's content ids merge
   * into the palette's ranked pool at the note tier and non-secret,
   * displayable hits carry the Go-derived snippet, one call per keystroke
   * (the instant engine stays primary — no debounce; stale answers are
   * discarded inside the hook). With the toggle ON the hook NEVER calls
   * the backend and holds nothing — today's §59 metadata-only behavior,
   * by construction. */
  const content = useContentMatches(query, !(state.data.settings.searchRedact ?? false), call);
  const itemMap = useMemo(
    () => new Map(state.data.items.filter((i) => i.deletedAt === null).map((i) => [i.id, i])),
    [state.data.items]
  );
  const groupMap = useMemo(
    () => new Map(state.data.groups.filter((g) => g.deletedAt === null).map((g) => [g.id, g])),
    [state.data.groups]
  );
  /* Subtree entry counts per folder — the sidebar's numbers, reused for
     the folder rows' "N entries" preview and the header count. */
  const catCounts = useMemo(() => subtreeCounts(state.data), [state.data]);

  const top = useTopRows(query, entries, itemMap, groupMap, catCounts, content);
  const topRows = top.rows;
  /* UX Round 4 S5 (U42): the top worded query's cap report — how many
   * matches the 10-row budget hid (0 for the default list and every
   * drill-down view). */
  const topMore = top.more;

  /* Section labels for the default list: "Recent" over the recent block,
     "Favorites & frequent" over the fill. Headers are presentation-only —
     selection indices still address the flat row list. */
  const topHeaders = useMemo(() => {
    const map = new Map<number, string>();
    if (query.trim() !== "") return map;
    /* Must mirror topRows: the same pinned-folders-ride pool (v1.11.0 §51),
       then recent = used entries, most-recent-first. */
    const pool = homeEntries(entries);
    const used = pool.filter((e) => e.lastUsedAt > 0).sort(compareRecent);
    const recentCount = Math.min(used.length, RECENT_LIMIT);
    if (recentCount > 0) map.set(0, t.quick.recent);
    const fillCount = Math.min(
      pool.length - used.length,
      Math.max(0, RECENT_LIMIT - recentCount)
    );
    if (fillCount > 0) map.set(recentCount, t.quick.pinnedFrequent);
    return map;
  }, [query, entries, t]);   /* t: a locale switch re-labels the headers (§120) */

  /* The current drill-down location (top of the stack). */
  const loc: NavLoc | null = nav.length > 0 ? nav[nav.length - 1] : null;
  const locGroup = loc?.kind === "group" ? groupById(state.data, loc.id) : null;
  const locCat = loc?.kind === "category" ? state.data.categories.find((c) => c.id === loc.id) ?? null : null;
  const drilling = loc !== null;

  const locRows = useLocationRows(loc, query, entries, itemMap, groupMap, state.data, content);

  const rows = drilling ? locRows : topRows;
  const headers = drilling ? NO_HEADERS : topHeaders;
  const moreCount = drilling ? 0 : topMore;

  /* A data-changed refetch (v1.3.2 sync) can delete the drilled folder or
     group out from under the palette — prune dead levels off the stack
     instead of stranding the view on an empty list. */
  useEffect(() => {
    setNav((n) => {
      let cut = n.length;
      while (cut > 0) {
        const l = n[cut - 1];
        const alive =
          l.kind === "group"
            ? groupById(state.data, l.id) !== null
            : state.data.categories.some((c) => c.id === l.id);
        if (alive) break;
        cut--;
      }
      return cut === n.length ? n : n.slice(0, cut);
    });
  }, [state.data]);

  /* Selection is derived from the row KEY (S2): the index rides the key —
   * rows shrink/grow/reorder under async merges and the highlight stays on
   * the same row; a missing key falls back to the nearest surviving row
   * (the old clamped-index behavior) so the palette always has one. */
  const lastSelIdxRef = useRef(0);
  const selIdx = useMemo(() => {
    if (rows.length === 0) return 0;
    const idx = selKey === null ? -1 : rows.findIndex((r) => rowKeyOf(r) === selKey);
    if (idx >= 0) return idx;
    /* The keyed row vanished (query changed it away, or the entry was
     * deleted): land on the nearest surviving row — the old index if it
     * still exists, else the top. */
    const fallback = Math.min(lastSelIdxRef.current, rows.length - 1);
    return Math.max(0, fallback);
  }, [rows, selKey]);
  lastSelIdxRef.current = selIdx;

  /* Report the selected row to the app (global Ctrl+E). Folders have no
     editor — a category selection reports null so Ctrl+E stays an entry
     action (v1.11.0 §51). */
  useEffect(() => {
    const row = clip.viewOpen ? undefined : rows[selIdx];
    onReportSelection(row && row.kind !== "category" ? { kind: row.kind, id: row.id } : null);
  }, [rows, selIdx, onReportSelection, clip.viewOpen]);

  async function doCopy(kind: "item" | "group", id: string, rowKey: string, name: string) {
    if (busy || copied) return;
    setBusy(true);
    /* The backend writes the clipboard (with the §5.2 privacy formats when
       the payload contains a secret) and returns metadata only — the value
       never enters the webview. */
    const res = await call("copy", { kind, id });
    if (res.ok) {
      if (res.copied) {
        const m = currentStrings();
        /* The copied row names its entry (the owner's ask): "GitHub token
           copied!" — the user knows exactly what is on the clipboard, for
           items and whole groups alike. */
        const label = m.copy.labelEntry(name);
        setCopied({ rowKey, label });
        if (res.containsSecret) {
          /* HOTFIX U59 (2026-12-22, DECISIONS §160): 1600ms — the
             copied-feedback rhythm, the popup's own copied-state beat. */
          toast(currentStrings().copy.copiedSecretNote, { duration: 1600 });
        }
        window.setTimeout(() => onHide(), 500);
      } else {
        toast.error(currentStrings().copy.failed);
      }
    }
    setBusy(false);
  }

  /* Push one drill-down level (Enter/→/click on a folder or group row). */
  function enter(next: NavLoc) {
    setNav((n) => [...n, next]);
    /* SPEC §3.3b: the query that found the container must not filter (and
       empty) the inside list; it is cleared, typing then searches within. */
    setQuery("");
    setSelKey(null);
  }

  function activate(index: number) {
    if (copied || busy) return;
    const row = rows[index];
    if (!row) return;
    /* v1.11.0 §51: a folder row navigates — there is nothing to copy. */
    if (row.kind === "category") {
      enter({ kind: "category", id: row.id });
      return;
    }
    doCopy(row.kind, row.id, rowKeyOf(row), row.name);
  }

  /* Hover/click/key movement all land on a row key — never a bare index
   * (S2): the stored key survives later reorders. */
  function selectRow(index: number) {
    const row = rows[index];
    if (row) setSelKey(rowKeyOf(row));
  }

  function move(dir: 1 | -1) {
    if (rows.length === 0) return;
    const cur = selIdx;
    const next = (cur + dir + rows.length) % rows.length;
    selectRow(next);
  }

  function back() {
    if (!loc) return;
    const popped = loc;
    const rest = nav.slice(0, -1);
    setNav(rest);
    setQuery("");
    /* Land the selection back on the row you left — computed from the same
     * pure builders the view uses, at the post-back query (""). The S2
     * keying lands the KEY, so the highlight tracks the row itself. */
    const parent = rest.length > 0 ? rest[rest.length - 1] : null;
    const parentRows = parent
      ? buildLocationRows(parent, "", entries, itemMap, groupMap, state.data)
      : buildTopRows("", entries, itemMap, groupMap, catCounts).rows;
    const row = parentRows.find((r) => r.kind === popped.kind && r.id === popped.id);
    setSelKey(row ? rowKeyOf(row) : null);
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (copied) {
      e.preventDefault();
      return;
    }
    const mod = e.ctrlKey || e.metaKey;
    if (mod && e.key === "Enter") {
      e.preventDefault();
      /* Inside a group view, Ctrl+Enter copies the whole group (§3.3b). */
      if (locGroup) doCopy("group", locGroup.id, `group:${locGroup.id}`, locGroup.name);
      else activate(selIdx);
      return;
    }
    switch (e.key) {
      case "ArrowDown":
        e.preventDefault();
        move(1);
        return;
      case "ArrowUp":
        e.preventDefault();
        move(-1);
        return;
      case "Enter": {
        e.preventDefault();
        if (rows.length === 0) {
          if (!drilling && query.trim() !== "") onOpenManagerNewItem(query.trim());
          return;
        }
        activate(selIdx);
        return;
      }
      case "ArrowRight": {
        /* v1.11.0 §51: → drills at ANY level — a group row opens its
           members, a folder row opens its subfolders and entries. */
        const row = rows[selIdx];
        if (row && (row.kind === "group" || row.kind === "category")) {
          e.preventDefault();
          enter({ kind: row.kind, id: row.id });
        }
        return;
      }
      case "ArrowLeft":
        if (drilling) {
          e.preventDefault();
          back();
        }
        return;
      case "Backspace":
        if (query === "" && drilling) {
          e.preventDefault();
          back();
        }
        return;
      case "Escape":
        e.preventDefault();
        e.stopPropagation();
        if (drilling) back();
        else onHide();
        return;
      default:
        return;
    }
  }

  if (!open) return null;

  /* The drill-down header: back button, the FULL path ("Prompts › Image
     generation › Artistic Picture Prompt"), and the size hint. */
  const pathLabel = nav
    .map((l) =>
      l.kind === "group"
        ? groupMap.get(l.id)?.name ?? ""
        : state.data.categories.find((c) => c.id === l.id)?.name ?? ""
    )
    .filter((n) => n !== "")
    .join(" › ");
  const countLabel = locGroup
    ? locGroup.mode === "document"
      ? /* UX Round 6 (A2): the doc group's char meta dies here too — the
            drill-down header shows the path alone for a document group
            (the stats live in the manager's heading meta, A4). */
        ""
      : t.common.itemsCount(locGroup.itemIds.filter((id) => itemMap.has(id)).length)
    : locCat
      ? t.common.entriesCount(catCounts.get(locCat.id) ?? 0)
      : "";

  return (
    <div
      className={fill ? "clavis-desk-popup fixed inset-0" : "fixed inset-0 flex justify-center"}
      style={{ zIndex: 70 }}
      role="dialog"
      aria-label={t.quick.dialogAria}
    >
      {!fill ? <div className="clavis-scrim absolute inset-0" onMouseDown={onHide} aria-hidden /> : null}
      <div
        style={
          fill
            ? {
                /* Desktop: the window IS the panel — solid background, no pad. */
                position: "absolute",
                inset: 0,
              }
            : {
                /* Web edition: mirrors the desktop placement (v1.10.0) —
                   horizontally centered by the flex parent, vertically at the
                   middle of the viewport (was 18vh). */
                position: "absolute",
                top: "50%",
                transform: "translateY(-50%)",
                width: "min(calc(440px + var(--window-shadow-pad) * 2), calc(100vw - var(--space-4)))",
                padding: "var(--window-shadow-pad)",
                pointerEvents: "none",
              }
        }
      >
        <div
          className="clavis-pop-in relative"
          style={
            /* ui-scale (docs/specs/ui-scale.md): in fill mode the measured
               panel's layout width is PINNED to the design width (440 CSS px
               — the same constant as the web-edition branch above and Go's
               popupWidthDefault, v1.9.0), not to the window. Under a root
               zoom the window-driven width would reflow a zoom-step wider
               (the containing block scales by 1/z); the pin keeps the panel
               at today's exact layout at every step, so the popup-root size
               report (layout × zoom) drives the native window to the
               design × the factor — the whole popup scales like the rest
               of the UI. At Normal this is byte-identical to the old
               window-driven width: the window is 440 DIP. */
            fill ? { pointerEvents: "auto", width: "440px" } : { pointerEvents: "auto" }
          }
        >
          <div className="clavis-backdrop-layer" aria-hidden />
          <div className="glass-panel relative flex flex-col" style={{ overflow: "hidden", boxShadow: fill ? undefined : "var(--overlay-shadow)" }}>
            {drilling && !clip.viewOpen ? (
              <div
                className="flex items-center"
                style={{
                  gap: "var(--space-2)",
                  padding: "var(--space-1) var(--space-2)",
                  borderBottom: "1px solid var(--border-default)",
                }}
              >
                <button
                  type="button"
                  onClick={back}
                  aria-label={t.quick.backAria}
                  title={t.quick.backTitle}
                  className="clavis-btn clavis-btn-ghost clavis-btn-bare"
                  style={{ padding: "var(--space-1)" }}
                >
                  <Ix icon={ChevronLeft} size="sm" />
                </button>
                <Ix
                  icon={locGroup ? Layers : Folder}
                  size="sm"
                  style={{ color: "var(--brand-foreground)", flexShrink: 0 }}
                />
                {/* v1.11.0 §51: the whole path, not just the leaf — deep
                    stacks stay orientable at 440 DIP. */}
                <span className="truncate" style={{ fontSize: "var(--text-sm)", fontWeight: "var(--weight-semibold)" }}>
                  {pathLabel}
                </span>
                <span className="t-muted" style={{ fontSize: "var(--text-xs)", flexShrink: 0 }}>
                  {countLabel}
                </span>
              </div>
            ) : null}
            {clip.viewOpen ? (
              /* The clipboard-history list REPLACES the search box and the
                 results (search inside history is out of scope). */
              <ClipHistoryView
                items={clip.items}
                onBack={clip.closeView}
                onCopy={clip.copy}
                onClear={clip.clear}
                copiedId={clip.copiedId}
                busy={clip.busy}
              />
            ) : (
            <>
            <div style={{ padding: "var(--space-2) var(--space-3)", borderBottom: "1px solid var(--border-default)" }}>
              <input
                ref={inputRef}
                autoFocus
                id="clavis-popup-search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={onKeyDown}
                role="combobox"
                aria-expanded="true"
                aria-controls="clavis-popup-list"
                aria-activedescendant={rows.length > 0 ? `clavis-pop-row-${selIdx}` : undefined}
                aria-autocomplete="list"
                aria-label={t.quick.searchLabel}
                placeholder={t.quick.searchPlaceholder}
                spellCheck={false}
                autoComplete="off"
                className="glass-input"
                style={{
                  fontFamily: "var(--font-ui)",
                  fontSize: "var(--text-md)",
                  color: "var(--content-primary)",
                  width: "100%",
                  padding: "var(--space-1) var(--space-2)",
                }}
              />
              {/* Round 8 (the owner's ask): the scope hint text DIES under
               * the box — the palette is clean. The scope words stay in
               * the input's aria-label for screen readers (§71 W2's
               * a11y half; the visible seat is gone). */}
            </div>
            <PopupRows
              rows={rows}
              headers={headers}
              selIdx={selIdx}
              copied={copied}
              noData={noData}
              drilling={drilling}
              query={query}
              moreCount={moreCount}
              onHover={selectRow}
              onActivate={activate}
              onCreateItem={onOpenManagerNewItem}
            />
            </>
            )}
            <footer
              className="flex items-center"
              style={{
                borderTop: "1px solid var(--border-default)",
                padding: "var(--space-1) var(--space-2)",
                gap: "var(--space-2)",
              }}
            >
              {/* Mini-mode spacing round (the owner's ask, the 34.png
                  report): the three keycap hints collapse into ONE muted
                  cluster so the footer never runs out of width — the
                  keycaps keep their glyphs (self-evident for a keyboard
                  palette), the words ride the title tooltip, and the two
                  action buttons always fit at the 440px window. */}
              <span
                className="flex items-center t-muted"
                title={`${t.quick.footerCopy} · ${t.quick.footerOpen} · ${t.quick.footerClose}`}
                style={{ gap: "calc(var(--space-1) / 2)", fontSize: "var(--text-xs)", flexShrink: 0 }}
              >
                <kbd className="clavis-keycap">↵</kbd>
                <kbd className="clavis-keycap">→</kbd>
                <kbd className="clavis-keycap">Esc</kbd>
              </span>
              {/* UX Round 5 (U51, the owner's ask — "reach that document's
                  page so you can edit"): the SELECTED entry's page, opened
                  in the Manager. The palette's selection follows hover and
                  arrow keys, so the highlighted row is "that document";
                  this is the popup's Ctrl+E verb as a visible, labeled
                  button (the same plumbing the keycap path rides). The
                  per-row button shape was REJECTED in DECISIONS §157:
                  axe's aria-required-children + nested-interactive forbid
                  any interactive control inside a listbox's rows, so the
                  footer is the affordance's home. A FOLDER selection
                  disables it (folders have no editor; clicking a folder
                  row drills). */}
              {(() => {
                const selRow = rows[selIdx];
                const sel = selRow && selRow.kind !== "category" ? { kind: selRow.kind as "item" | "group", id: selRow.id } : null;
                return (
                  <button
                    type="button"
                    className="clavis-btn clavis-btn-glass clavis-focusable flex items-center"
                    disabled={!sel}
                    title={sel ? t.quick.openEntryAria(selRow.name) : t.quick.openEntryTitle}
                    onClick={() => {
                      if (!sel) return;
                      onHide();
                      onOpenEntry(sel);
                    }}
                    style={{ gap: "calc(var(--space-1) / 2)", padding: "var(--space-1) var(--space-2)", fontSize: "var(--text-xs)", flexShrink: 0, marginInlineStart: "auto", minWidth: 0 }}
                  >
                    <Ix icon={SquarePen} size="sm" />
                    <span style={{ fontSize: "var(--text-xs)", fontWeight: "var(--weight-semibold)", whiteSpace: "nowrap" }}>
                      {t.quick.openEntry}
                    </span>
                  </button>
                );
              })()}
              {/* Clipboard history (S2): the icon button rides only while the
                  per-PC setting is on — nothing changes while it is off. */}
              {clip.enabled ? <ClipHistoryFooterButton onClick={clip.openView} /> : null}
              {/* v1.9.0 (user request): the popup's one affirmative action is
                  the CTA — Bitwarden brand blue, white text, hover darkens. */}
              <button
                type="button"
                onClick={() => {
                  onHide();
                  onOpenManager();
                }}
                title={t.quick.openClavisTitle}
                className="clavis-btn clavis-btn-primary clavis-focusable flex items-center"
                style={{ gap: "calc(var(--space-1) / 2)", padding: "var(--space-1) var(--space-2)", flexShrink: 0, minWidth: 0 }}
              >
                <Ix icon={AppWindow} size="sm" />
                <span style={{ fontSize: "var(--text-xs)", fontWeight: "var(--weight-semibold)", whiteSpace: "nowrap" }}>
                  {t.quick.openClavis}
                </span>
              </button>
            </footer>
          </div>
        </div>
      </div>
    </div>
  );
}
