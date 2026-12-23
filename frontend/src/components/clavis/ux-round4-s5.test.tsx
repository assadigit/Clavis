/**
 * CLAVIS — UX Round 4 S5 pins (2026-12-22): the two behaviors.
 *
 * U39 (the double-click folder rename) — spec §3.6; U42 (the popup's
 * bounded, legible worded-query results) — spec §3.9, whose fixes land
 * reproduce-first per DECISIONS §154's mandate.
 *
 * U39 pins, one fact each:
 *  - dblclick on the folder NAME swaps the row for an input PREFILLED
 *    with the name (the inline-title idiom);
 *  - Enter commits through the existing renameCategory verb with its
 *    own toast; Escape reverts without a verb; blur commits (the
 *    outside-click rule);
 *  - an EMPTY name is refused (the folder-voiced nameRequired toast,
 *    never a silent revert);
 *  - dblclick on the CHEVRON never edits (the hit area is the name's
 *    box only — the chevron/pin/⋯ controls flank it);
 *  - read-only folders never open the editor; the pin switch is
 *    untouched by the round.
 *
 * U42 pins follow the implementation below.
 */
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Sidebar } from "./sidebar";
import { Popup } from "./popup";
import { buildTopRows, POPUP_RESULTS_LIMIT, RECENT_LIMIT, rowKeyOf } from "./popup/rows";
import { buildSearchEntries } from "@/lib/clavis/search";
import { en } from "@/lib/clavis/locales/en";
import { fa } from "@/lib/clavis/locales/fa";
import type { ClavisState } from "@/lib/clavis/types";
import type { CallFn } from "@/lib/clavis/client";
import type { ListFilter } from "./app-types";

/** Read a repo file from the vitest root (frontend/). */
async function read(rel: string): Promise<string> {
  const fs = await vi.importActual<typeof import("fs")>("fs");
  return fs.readFileSync(rel, "utf8");
}

/** §138's CRLF self-proof: the pin must match a Windows-shaped copy too. */
function crlfProof(source: string): string {
  return source.replace(/\r?\n/g, "\r\n");
}

vi.mock("@wailsio/runtime", () => ({
  Call: { ByName: vi.fn(async () => ({})) },
  Events: { On: vi.fn(() => () => {}) },
}));
vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function state(): ClavisState {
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
      },
      categories: [
        { id: "c1", name: "Credentials", sortOrder: 0 },
        { id: "p", name: "Projects", sortOrder: 1 },
        { id: "h", name: "Hibana", sortOrder: 2, parentId: "p" },
      ],
      items: [
        {
          id: "fake-item-1", name: "FAKE GitHub token", key: "", value: "",
          valueLast4: "tOKn", note: "", categoryId: "c1", tags: [],
          isSecret: true, pinned: false, useCount: 3,
          lastUsedAt: "2025-01-02T00:00:00.000Z",
          createdAt: "2025-01-01T00:00:00.000Z", updatedAt: "2025-01-01T00:00:00.000Z", deletedAt: null,
        },
      ],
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

function setup(filter: ListFilter = { view: "all" }, readOnly = false) {
  const call = vi.fn(async () => {
    return { ok: true, status: 200 };
  }) as unknown as CallFn;
  const setFilter = vi.fn();
  render(
    <Sidebar state={state()} call={call} readOnly={readOnly} filter={filter} setFilter={setFilter} />,
  );
  return { call, setFilter };
}

describe("U39 — double-click a folder name to rename it in place", () => {
  it("dblclick on the NAME opens the input prefilled; Enter commits through the verb with the toast", async () => {
    const { call } = setup();
    const { toast } = await import("sonner");
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const row = screen.getByText("Credentials").closest("button") as HTMLElement;
    await user.dblClick(row);
    const input = await screen.findByRole("textbox", { name: en.common.rename });
    expect(input.getAttribute("value")).toBe("Credentials");
    await user.clear(input);
    await user.type(input, "Servers");
    await user.keyboard("{Enter}");
    await vi.waitFor(() => {
      expect(call).toHaveBeenCalledWith("renameCategory", { id: "c1", name: "Servers" });
    });
    await vi.waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith(en.sidebar.renamedToast("Servers"));
    });
    /* The input is gone — the row is back. */
    expect(screen.queryByRole("textbox", { name: en.common.rename })).toBeNull();
  });

  it("Escape reverts without a verb; blur commits (the outside-click rule)", async () => {
    const { call } = setup();
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const row = screen.getByText("Credentials").closest("button") as HTMLElement;
    await user.dblClick(row);
    const input = await screen.findByRole("textbox", { name: en.common.rename });
    await user.clear(input);
    await user.type(input, "Nope");
    await user.keyboard("{Escape}");
    expect(call).not.toHaveBeenCalledWith("renameCategory", expect.anything());
    expect(screen.queryByRole("textbox", { name: en.common.rename })).toBeNull();
    /* Blur: dblclick another folder (the input loses focus) — the edit
       commits, exactly like the inline-title's outside click. */
    await user.dblClick(screen.getByText("Projects").closest("button") as HTMLElement);
    const second = await screen.findByRole("textbox", { name: en.common.rename });
    await user.clear(second);
    await user.type(second, "Work");
    await user.click(document.body);
    await vi.waitFor(() => {
      expect(call).toHaveBeenCalledWith("renameCategory", { id: "p", name: "Work" });
    });
  });

  it("an EMPTY name is refused with the folder's own toast — never a silent edit", async () => {
    const { call } = setup();
    const { toast } = await import("sonner");
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    await user.dblClick(screen.getByText("Credentials").closest("button") as HTMLElement);
    const input = await screen.findByRole("textbox", { name: en.common.rename });
    await user.clear(input);
    await user.keyboard("{Enter}");
    await vi.waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(en.sidebar.folderNameRequired);
    });
    expect(call).not.toHaveBeenCalledWith("renameCategory", expect.anything());
  });

  it("dblclick on the CHEVRON never edits — the hit area is the name's box only", async () => {
    setup();
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const chevron = screen.getByRole("button", { name: en.sidebar.collapse("Projects") });
    await user.dblClick(chevron);
    expect(screen.queryByRole("textbox", { name: en.common.rename })).toBeNull();
    /* The chevron still toggles the collapse — its own behavior, untouched
       (a dblclick's two singles cancel out; ONE click proves the toggle). */
    await user.click(chevron);
    expect(chevron.getAttribute("aria-expanded")).toBe("false");
  });

  it("read-only folders never open the inline editor; the pin switch stays its own control", async () => {
    setup({ view: "all" }, true);
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    await user.dblClick(screen.getByText("Credentials").closest("button") as HTMLElement);
    expect(screen.queryByRole("textbox", { name: en.common.rename })).toBeNull();
    /* No pin/pin-off switch renders in read-only (today's rule, untouched). */
    expect(screen.queryByRole("switch", { name: /Pin Credentials/ })).toBeNull();
  });
});

/* ────────────────────────────────────────────────────────────────────────
   U42 — the popup's bounded, legible worded-query results (spec §3.9,
   DECISIONS §154: reproduced first — the S5 harness seed measured 24 rows
   squeezed into 28px boxes inside a 328px budget, the kkk.png wall).
   ──────────────────────────────────────────────────────────────────────── */

/** A popup fixture with MORE matches than the cap: 14 "zz"-probe items
 * (names START with the probe — the engine's short-word rule matches
 * name prefixes only — a word matching many entries at once, the kkk
 * scenario's shape) so the cap and the honest footer engage; 8 used + 6
 * unused so the default list shows BOTH section headers. */
function popupState(): ClavisState {
  const items = Array.from({ length: 14 }, (_, i) => ({
    id: `zz-${i + 1}`,
    name: `zz service ${i + 1}`,
    key: "",
    value: "",
    valueLast4: `sv${i + 1}`,
    note: "",
    categoryId: "c1",
    tags: [] as string[],
    isSecret: false,
    pinned: false,
    useCount: i + 1,
    lastUsedAt: i < 8 ? `2025-01-${String(i + 1).padStart(2, "0")}T00:00:00.000Z` : null,
    createdAt: "2025-01-01T00:00:00.000Z",
    updatedAt: "2025-01-01T00:00:00.000Z",
    deletedAt: null,
  }));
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

function popupSetup() {
  const call = vi.fn(async () => ({ ok: true, status: 200, ids: [], snippets: {} })) as unknown as CallFn;
  render(
    <Popup
      open
      onHide={vi.fn()}
      state={popupState()}
      call={call}
      onOpenManagerNewItem={vi.fn()}
      onOpenManager={vi.fn()}
      onOpenEntry={vi.fn()}
      onReportSelection={vi.fn()}
      fill
    />,
  );
  return { call };
}

describe("U42 — the popup's bounded results", () => {
  it("a worded query renders at most POPUP_RESULTS_LIMIT rows + the honest footer (14 hits → 10 rows + '4 more')", async () => {
    popupSetup();
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const input = screen.getByRole("combobox", { name: en.quick.searchLabel });
    await user.type(input, "zz");
    await vi.waitFor(() => {
      expect(document.querySelectorAll("[role=option]").length).toBe(POPUP_RESULTS_LIMIT);
    });
    /* The footer: the honest count of what the cap hid. */
    const footer = document.querySelector(".clavis-pop-more");
    expect(footer?.textContent).toBe(en.quick.moreMatches(4));
    expect(footer?.getAttribute("role")).toBe("presentation");
  });

  it("keyboard nav stays bounded to the RENDERED rows — the footer is never addressable", async () => {
    popupSetup();
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const input = screen.getByRole("combobox", { name: en.quick.searchLabel });
    await user.type(input, "zz");
    await vi.waitFor(() => {
      expect(document.querySelectorAll("[role=option]").length).toBe(POPUP_RESULTS_LIMIT);
    });
    /* Walk past the end: the wrap stays within the 10 rows, and the
       aria-activedescendant never names the footer (presentation-only). */
    for (let i = 0; i < POPUP_RESULTS_LIMIT + 3; i++) {
      await user.keyboard("{ArrowDown}");
    }
    const active = input.getAttribute("aria-activedescendant");
    expect(active).toMatch(/^clavis-pop-row-\d+$/);
    const activeIdx = Number(active?.slice("clavis-pop-row-".length));
    expect(activeIdx).toBeLessThan(POPUP_RESULTS_LIMIT);
    expect(document.querySelectorAll("[role=option]").length).toBe(POPUP_RESULTS_LIMIT);
  });

  it("the EMPTY query keeps today's DOM: RECENT_LIMIT rows, both headers, no footer, the search-state attribute away", async () => {
    popupSetup();
    expect(document.querySelectorAll("[role=option]").length).toBe(RECENT_LIMIT);
    expect([...document.querySelectorAll(".clavis-pop-header")].map((h) => h.textContent)).toEqual([
      en.quick.recent,
      en.quick.pinnedFrequent,
    ]);
    /* The footer never renders for the default list. */
    expect(document.querySelector(".clavis-pop-more")).toBeNull();
    expect(document.querySelector("[role=listbox]")?.getAttribute("data-clavis-search-state")).toBeNull();
  });

  it("buildTopRows answers the honest more-count; the empty query answers more=0 (the pure core)", () => {
    const st = popupState();
    const itemMap = new Map(st.data.items.map((x) => [x.id, x]));
    const capped = buildTopRows("zz", buildSearchEntries(st.data), itemMap, new Map(), new Map());
    expect(capped.rows.length).toBe(POPUP_RESULTS_LIMIT);
    expect(capped.more).toBe(4);
    const empty = buildTopRows("", buildSearchEntries(st.data), itemMap, new Map(), new Map());
    expect(empty.more).toBe(0);
    expect(empty.rows.length).toBe(RECENT_LIMIT);
    expect(capped.rows.map(rowKeyOf).length).toBe(new Set(capped.rows.map(rowKeyOf)).size);
  });

  it("fa carries the footer with Farsi digits (the §120 chrome rule)", () => {
    expect(fa.quick.moreMatches(14)).toContain("۱۴");
    expect(fa.quick.moreMatches(14)).not.toContain("14");
  });

  it("the honest budget + the no-shrink + the one-paint rules (source-pinned, CRLF-proof)", async () => {
    const css = await read("src/globals.css");
    for (const s of [css, crlfProof(css)]) {
      /* The budget derives from the two-line row shape + the footer row. */
      expect(s).toMatch(/--clavis-row-h-2:\s*calc\(var\(--clavis-row-h\) \+ var\(--space-1\) \+ var\(--text-xs\) \* 1\.5\)/);
      expect(s).toMatch(/max-height:\s*calc\(var\(--clavis-row-h-2\) \* 10 \+ var\(--clavis-row-h\) \+ var\(--space-6\) \+ var\(--space-4\)\)/);
      /* The listbox's children NEVER shrink (the kkk collision's mechanism). */
      expect(s).toMatch(/\.clavis-popup-rows > \* \{\s*flex-shrink: 0;/);
      /* ONE painted row: the options never carry the hover tint. */
      expect(s).toMatch(/\.clavis-popup-rows \[role="option"\]\.glass-row:hover \{\s*background: transparent;/);
    }
  });
});
