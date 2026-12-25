/**
 * CLAVIS — UX Round 13 pins (2026-12-24, the owner's e34 report):
 *
 * THE TWO ASKS:
 *   1. "The width of the sidebar is too narrow, caused text editor to
 *      appear with horizontal scroll… alternate that space with sidebar:
 *      sidebar has more width and central part less." — the column
 *      DEFAULTS rebalance (column-sizes.ts: sidebar 224→280 + the max
 *      280→340, list 416→336; the arithmetic rides ux-round3-s3's
 *      reworked pins) PLUS the diagnosis the screenshot carried: the
 *      horizontal scrollbar was the RICH TOOLBAR's honest floor — the
 *      14-tool set measured 445px against the 326px column at the
 *      default 1000×680 window. This file pins the compaction rules.
 *   2. "In recent items list, I want a button to clear recents next to
 *      new button." — the clearRecents verb (Go + the harness fake) and
 *      the Recent view's Clear button.
 *
 * jsdom cannot compute layout (§138) — the toolbar's "fits" truth rides
 * this round's harness probe (scripts/r13-probe.mjs: BEFORE 445 > 326
 * overflowing; AFTER 336 ≤ 350 with the rebalanced columns). What CAN
 * pin here: the source rules and the DOM behavior. CRLF-proof (§138).
 */
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { toast } from "sonner";
import { Manager } from "./manager";
import type { ClavisState, Item } from "@/lib/clavis/types";
import type { CallFn } from "@/lib/clavis/client";

vi.mock("@wailsio/runtime", () => ({
  Call: { ByName: vi.fn(async () => ({})) },
  Events: { On: vi.fn(() => () => {}) },
}));
vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

/** Read a repo file from the vitest root (frontend/). */
async function read(rel: string): Promise<string> {
  const fs = await vi.importActual<typeof import("fs")>("fs");
  return fs.readFileSync(rel, "utf8");
}

/** §138's CRLF self-proof: the pin must match a Windows-shaped copy too. */
function crlfProof(source: string): string {
  return source.replace(/\r?\n/g, "\r\n");
}

/* ---- fake data (FAKE-* only) ---- */

function fakeItem(over: Partial<Item> & { id: string }): Item {
  return {
    name: `FAKE ${over.id}`,
    key: "",
    value: "",
    note: "",
    categoryId: null,
    tags: [],
    isSecret: false,
    pinned: false,
    useCount: 3,
    lastUsedAt: null,
    createdAt: "2026-12-20T10:00:00Z",
    updatedAt: "2026-12-20T10:00:00Z",
    deletedAt: null,
    ...over,
  };
}

function managerState(items: Item[], settingsExtra: Record<string, unknown> = {}): ClavisState {
  return {
    data: {
      schemaVersion: 1,
      appVersion: "test",
      encryption: { enabled: false },
      settings: {
        shortcut: "Ctrl+Shift+Space",
        startWithWindows: false,
        solidMode: false,
        glassIntensity: 100,
        showLast4: true,
        managerBounds: null,
        ...settingsExtra,
      },
      categories: [{ id: "c1", name: "Credentials", sortOrder: 0 }],
      items,
      groups: [],
    },
    backups: [],
    readOnly: false,
    readOnlyReason: null,
    recoveredNotice: null,
    dataDir: "C:\\fake\\data",
    appVersion: "test",
    osTransparency: true,
    vault: { id: "test-vault", name: "Main" },
    vaults: [{ id: "test-vault", name: "Main" }],
  };
}

interface Setup {
  call: ReturnType<typeof vi.fn>;
  view: ReturnType<typeof render>;
}

function setupRecent(items: Item[], readOnly = false, callImpl?: () => Promise<unknown>): Setup {
  const call = vi.fn(callImpl ?? (async () => ({ ok: true, status: 200 }))) as unknown as ReturnType<typeof vi.fn>;
  const view = render(
    <Manager
      state={managerState(items)}
      call={call as unknown as CallFn}
      readOnly={readOnly}
      filter={{ view: "recent" } as never}
      setFilter={vi.fn()}
      query=""
      setQuery={vi.fn()}
      selection={null}
      setSelection={vi.fn()}
      creating={null}
      setCreating={vi.fn()}
      onHide={vi.fn()}
      deleteEntry={vi.fn()}
    />,
  );
  return { call, view };
}

const USED = "2026-12-23T09:15:00Z";

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.useRealTimers();
});

/* ── A. The toolbar compaction (the scrollbar's real seat) ─────────────── */

describe("UX Round 13 — the rich toolbar fits the rebalanced column (source)", () => {
  it("the bar's row compacts: the quarter gap, the halved padding, the halved tool box", async () => {
    const css = await read("src/globals.css");
    for (const t of [css, crlfProof(css)] as const) {
      expect(t).toMatch(/\.clavis-tool-bar \{[^}]*gap: calc\(var\(--space-1\) \/ 4\);/s);
      expect(t).toMatch(/\.clavis-tool-bar \{[^}]*padding: calc\(var\(--space-1\) \/ 2\);/s);
      expect(t).toMatch(/\.clavis-btn\.clavis-tool \{[^}]*padding: calc\(var\(--space-1\) \/ 2\);/s);
    }
  });

  it("the ghost+ghost row margin dies INSIDE the bar — and the kill rule lives OUTSIDE @layer components (the e34 hidden half)", async () => {
    const css = await read("src/globals.css");
    for (const t of [css, crlfProof(css)] as const) {
      expect(t).toMatch(/\.clavis-tool-bar \.clavis-btn-ghost \+ \.clavis-btn-ghost \{\s*margin-inline-start: 0;\s*\}/);
    }
    /* The cancellation must sit OUTSIDE the components layer, beside the
       un-layered rule it cancels: an un-layered origin beats any layered
       copy in the cascade, so a kill placed inside @layer components is
       dead letter (this round's own first attempt — caught by the
       harness probe, pinned so it cannot return). */
    const end = css.indexOf("} /* end @layer components */");
    const kill = css.indexOf(".clavis-tool-bar .clavis-btn-ghost + .clavis-btn-ghost");
    const original = css.indexOf(".clavis-btn-ghost + .clavis-btn-ghost {");
    expect(end).toBeGreaterThan(0);
    expect(kill).toBeGreaterThan(end);
    expect(kill).toBeGreaterThan(original);
    expect(original).toBeGreaterThan(end);
  });
});

/* ── B. The clear-recents button (the Recent view) ─────────────────────── */

describe("UX Round 13 — the Recent view's Clear button (DOM)", () => {
  it("renders NEXT TO New in the recent view — and only there", async () => {
    const { view } = setupRecent([fakeItem({ id: "i1", lastUsedAt: USED })]);
    const clear = view.getByRole("button", { name: "Clear the recent list" }) as HTMLButtonElement;
    expect(clear).toBeTruthy();
    expect(clear.textContent).toBe("Clear");
    expect(clear.getAttribute("title")).toBe("Clear the recent list");
    expect(clear.disabled).toBe(false);
    /* "next to New": the New trigger PRECEDES Clear in the search row's
       document order (the owner's [search][New][Clear] sketch). The
       trigger's accessible name is its label "New"; its title carries the
       full phrase — query by title to stay unambiguous. */
    const newBtn = view.container.querySelector('button[title="New item or group"]') as HTMLButtonElement;
    expect(newBtn).toBeTruthy();
    const order = newBtn.compareDocumentPosition(clear);
    expect(order & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    /* Other views render NO clear trigger. */
    cleanup();
    const call = vi.fn(async () => ({ ok: true, status: 200 }));
    const all = render(
      <Manager
        state={managerState([fakeItem({ id: "i1", lastUsedAt: USED })])}
        call={call as unknown as CallFn}
        readOnly={false}
        filter={{ view: "all" } as never}
        setFilter={vi.fn()}
        query=""
        setQuery={vi.fn()}
        selection={null}
        setSelection={vi.fn()}
        creating={null}
        setCreating={vi.fn()}
        onHide={vi.fn()}
        deleteEntry={vi.fn()}
      />,
    );
    expect(all.queryByRole("button", { name: "Clear the recent list" })).toBeNull();
  });

  it("the click runs the verb and lands the toast; a refusal stays silent", async () => {
    const { call, view } = setupRecent([fakeItem({ id: "i1", lastUsedAt: USED })]);
    fireEvent.click(view.getByRole("button", { name: "Clear the recent list" }));
    await vi.advanceTimersByTimeAsync(0);
    expect(call).toHaveBeenCalledWith("clearRecents");
    expect(toast.success).toHaveBeenCalledWith("Recents cleared.");
    /* A failed verb never toasts. */
    vi.mocked(toast.success).mockClear();
    cleanup();
    const failing = setupRecent([fakeItem({ id: "i2", lastUsedAt: USED })], false, async () => ({
      ok: false,
      status: 500,
      error: "nope",
    }));
    fireEvent.click(failing.view.getByRole("button", { name: "Clear the recent list" }));
    await vi.advanceTimersByTimeAsync(0);
    expect(failing.call).toHaveBeenCalledWith("clearRecents");
    expect(toast.success).not.toHaveBeenCalled();
  });

  it("disabled with nothing to clear and in read-only — the Empty-trash rule", () => {
    const noRecents = setupRecent([fakeItem({ id: "i1", lastUsedAt: null })]);
    expect((noRecents.view.getByRole("button", { name: "Clear the recent list" }) as HTMLButtonElement).disabled).toBe(true);
    cleanup();
    const ro = setupRecent([fakeItem({ id: "i1", lastUsedAt: USED })], true);
    expect((ro.view.getByRole("button", { name: "Clear the recent list" }) as HTMLButtonElement).disabled).toBe(true);
  });
});

/* ── C. The verb's other seats (source) ─────────────────────────────────── */

describe("UX Round 13 — the clearRecents verb's seats (source)", () => {
  it("the Go service dispatches the verb beside emptyTrash; the store wipes the stamps, never the counts", async () => {
    const service = await read("../internal/service/service.go");
    for (const t of [service, crlfProof(service)] as const) {
      expect(t).toMatch(/case "clearRecents":\s*\{\s*\/\* UX Round 13/);
      expect(t).toMatch(/s\.Store\.ClearRecents\(\)/);
    }
    const store = await read("../internal/store/store.go");
    for (const t of [store, crlfProof(store)] as const) {
      expect(t).toMatch(/func \(s \*Store\) ClearRecents\(\) error/);
      /* The lifetime counts stay: the wipe touches LastUsedAt only. */
      const body = store.slice(store.indexOf("func (s *Store) ClearRecents()"), store.indexOf("func membersToPairs"));
      expect(body).not.toMatch(/UseCount\s*=/);
    }
  });

  it("the harness fakes the verb (the capture driver's path) and the locales carry both languages", async () => {
    const harness = await read("src/dev-harness-entry.tsx");
    for (const t of [harness, crlfProof(harness)] as const) {
      expect(t).toMatch(/case "clearRecents": \{/);
    }
    const en = await read("src/lib/clavis/locales/en.ts");
    const fa = await read("src/lib/clavis/locales/fa.ts");
    for (const t of [en, crlfProof(en)] as const) {
      expect(t).toMatch(/clearRecents: "Clear",/);
      expect(t).toMatch(/clearRecentsTitle: "Clear the recent list",/);
      expect(t).toMatch(/recentsCleared: "Recents cleared\.",/);
    }
    for (const t of [fa, crlfProof(fa)] as const) {
      expect(t).toMatch(/clearRecents: "پاک کردن",/);
      expect(t).toMatch(/clearRecentsTitle: "پاک‌کردن فهرست اخیرها",/);
      expect(t).toMatch(/recentsCleared: "اخیرها پاک شد\.",/);
    }
  });
});
