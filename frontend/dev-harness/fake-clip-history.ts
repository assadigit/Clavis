/**
 * CLAVIS — dev harness: the FAKE clipboard history (docs/specs/
 * clipboard-history.md, S2). Dev tool only — never shipped (the
 * production build never imports this file).
 *
 * The harness mounts the REAL Settings card and the REAL Popup, so it needs
 * fake answers for the four verbs S1 put behind Dispatch, answering exactly
 * the S1 contract and emitting the same `clavis:cliphistory-changed` event
 * ({ enabled } only) on every list change and every switch change — so the
 * popup's live-update path verifies here without Windows. Every copy is
 * FAKE data (the harness's own FAKE- convention) — no real secret ever.
 */
import { Emit } from "./wails-runtime-mock";
import type { ApiResult } from "@/lib/clavis/client";
import type { ClipHistoryItem } from "@/lib/clavis/types";

const EVENT = "clavis:cliphistory-changed";
const LIMIT = 20;
const MINUTE = 60_000;

/** The harness's FAKE copies — mixed scripts and shapes so the rows
 *  exercise dir="auto" (Persian beside English), a long one-line preview,
 *  line breaks shown as spaces, a private one and the ages ladder. */
const FAKE_COPIES: { text: string; minutesAgo: number; private?: boolean }[] = [
  { text: "FAKE-api-key-9f3c7b21d84e", minutesAgo: 0 },
  { text: "سلام، وقتتون بخیر — این یک متن نمونهٔ فارسی است", minutesAgo: 4 },
  { text: "FAKE prompt — a cinematic wide shot of a lighthouse at dawn, volumetric fog, warm rim light on the rocks, shot on 35mm film", minutesAgo: 12 },
  { text: "first FAKE line\nsecond FAKE line", minutesAgo: 47 },
  { text: "FAKE-ssh-ed25519-AAAAC3NzaC1lZDI1NTE5AAAAIFake", minutesAgo: 58, private: true },
  { text: "FAKE-postal-code-4656757", minutesAgo: 61 },
  { text: "Thanks! I will send it tomorrow morning.", minutesAgo: 130 },
  { text: "FAKE-grafana-token-9988776655", minutesAgo: 60 * 3, private: true },
  { text: "نیم‌پیمانه آرد و دو قاشق غذاخوری دارچین را با هم الک کنید", minutesAgo: 60 * 5 },
  { text: "FAKE Gmail login", minutesAgo: 60 * 26 },
];

/** The texts the "FAKE copy" control cycles through, newest-last. */
const FAKE_NEXT = [
  "FAKE-fresh-copy-1",
  "FAKE-fresh-copy-2 — copied while the list was open",
  "این هم یک کپی تازه",
];

/** The fake engine: the full texts stay in a map the page never renders;
 *  the webview-facing list carries previews and ids only (the S1 shape). */
let enabled = false;
let entries: { id: string; text: string; private: boolean; at: number }[] = [];
let next = 1;
let nextIdx = 0;

/** The Go preview's rule (engine.go): the first 200 characters on one
 *  line, every line break shown as one space. */
export function fakePreview(text: string): string {
  return [...text.replace(/\r\n|[\n\r\u0085\u2028\u2029]/g, " ")]
    .slice(0, 200)
    .join("");
}

function list(): ClipHistoryItem[] {
  return entries.map((e) => ({ id: e.id, preview: fakePreview(e.text), private: e.private, at: new Date(e.at).toISOString() }));
}

function changed(): void {
  Emit(EVENT, { enabled });
}

/** Add one FAKE copy (the watcher's onCopy, faked): the same text moves to
 *  the top, never duplicated; the cap is 20. */
function add(text: string, private_: boolean, at: number): void {
  if (!enabled) return;
  entries = entries.filter((e) => e.text !== text);
  entries.unshift({ id: `fake-clip-${next++}`, text, private: private_, at });
  entries = entries.slice(0, LIMIT);
  changed();
}

export function harnessClipEnabled(): boolean {
  return enabled;
}

/** The "FAKE copy" control: a recordable copy lands now (ignored while the
 *  switch is off — exactly the watcher's rule). */
export function harnessClipCopy(): void {
  const text = FAKE_NEXT[nextIdx % FAKE_NEXT.length];
  nextIdx += 1;
  add(text, false, Date.now());
}

/** Seed the capture set (a fresh page starts empty — the per-PC switch is
 *  off by default, like a new install). */
export function harnessClipSeed(): void {
  if (!enabled) return;
  const now = Date.now();
  entries = [];
  for (const c of FAKE_COPIES) {
    entries.push({ id: `fake-clip-${next++}`, text: c.text, private: c.private ?? false, at: now - c.minutesAgo * MINUTE });
  }
  changed();
}

/** Fill the list to its cap — the 20-row scroll capture. */
export function harnessClipFill(): void {
  if (!enabled) return;
  for (let i = 0; i < 40; i++) add(`FAKE filler copy ${i + 1}`, false, Date.now() - i * MINUTE);
}

/** The four verbs behind the harness's call() seam. Returns undefined for
 *  every other action (the caller's own switch runs those). */
export function fakeClipHistory(action: string, payload?: Record<string, unknown>): ApiResult | undefined {
  const p = payload ?? {};
  switch (action) {
    case "clipHistoryGet":
      return { ok: true, status: 200, enabled, items: list() };
    case "clipHistoryCopy": {
      const id = String(p.id ?? "");
      const e = entries.find((x) => x.id === id);
      if (!e) return { ok: false, status: 404, error: "That copy is no longer in the list." };
      /* The restore write, faked: the item moves to the top (Go's Touch). */
      entries = entries.filter((x) => x.id !== id);
      e.at = Date.now();
      entries.unshift(e);
      changed();
      return { ok: true, status: 200, copied: true };
    }
    case "clipHistoryClear":
      entries = [];
      changed();
      return { ok: true, status: 200 };
    case "clipHistorySetEnabled": {
      const on = Boolean(p.on);
      if (on !== enabled) {
        enabled = on;
        /* D6: turning it off erases the list. */
        if (!on) entries = [];
        changed();
      }
      return { ok: true, status: 200, enabled };
    }
    default:
      return undefined;
  }
}
