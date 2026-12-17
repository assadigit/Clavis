/**
 * CLAVIS — S4 (2026-12-17) regression pins: the Mini-mode search UI
 * (MASTER-SPEC "Mini-mode search UI" + "Secret handling").
 *
 * Pins, one fact each:
 *  - M1: the empty-query state renders Recent-first byte-for-byte — the
 *    two section headers, the recent-then-fill row order, Open Clavis,
 *    and NO match chrome (no marks, no chips, no results-state marker).
 *    (Beyond this structural pin, the session verified the empty-query DOM
 *    against the pre-S4 render mechanically — the same fixture rendered
 *    by the old and the new rows.tsx, HTML diffed empty; see DECISIONS
 *    §136. The 11 pre-existing popup/root/s2 suites staying green is the
 *    standing behavioral half of the evidence.)
 *  - M2: typing transitions to the results state — the marker appears,
 *    "Recent" is gone, the name's matched runes render in the amber wash,
 *    the match-type chip sits BESIDE the name, and a NOTE snippet rides
 *    the row's own muted meta slot — all on the ONE single line (the
 *    compact form: no second line, the row keeps the 28px rhythm);
 *  - M2: Open Clavis stays visible in the results state (and in the
 *    no-results state), and the Recent/Favorites list is restored the
 *    moment the query empties;
 *  - M2: the S2 row-keyed selection keeps holding under a late content
 *    merge, and the metadata row keeps its place above the content-only
 *    row (the engine's tiers, re-pinned under the new presentation);
 *  - M3: THE RED LINE — a content-only row carries the neutral
 *    "Matched in secret value" chip and NOTHING else beyond its own
 *    name/meta/preview: never matched text, never a snippet, no tooltip;
 *  - M3: one-click copy is untouched — a click on a queried result row
 *    dispatches the copy immediately (no confirmation) and paints the
 *    copied-row feedback.
 *
 * Guard arithmetic for the FAKE fixtures (the "git" lesson, DECISIONS
 * §134 — every query word clears the S2 guards DELIBERATELY):
 *  - "graf" (4 runes) is a prefix of "Grafana token" (13 runes) — a
 *    name match at tier 2; the highlight paints runes 0–4 ("Graf").
 *  - "lighthouse" (10 runes) matches the note "A lighthouse at dawn
 *    with fog." (30 runes; 30 ≤ 4×10 — the subsequence clears the
 *    coverage floor, and the word itself sits whole in the prose).
 *  - "Vault item" shares no word run with "graf" and carries empty
 *    metadata — it reaches the list ONLY through the ids-only content
 *    set, which is exactly the neutral-label case.
 *  - "zzzzq" matches nothing anywhere — the no-results case.
 */
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { act, cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Popup } from "@/components/clavis/popup";
import type { ClavisState } from "@/lib/clavis/types";
import type { CallFn, ApiResult } from "@/lib/clavis/client";

vi.mock("@wailsio/runtime", () => ({
  Call: { ByName: vi.fn(async () => ({})) },
  Events: { On: vi.fn(() => () => {}) },
}));

function state(): ClavisState {
  return {
    data: {
      schemaVersion: 1,
      appVersion: "test",
      encryption: { enabled: false },
      settings: {
        shortcut: "Ctrl+Shift+Space", startWithWindows: false, solidMode: false,
        glassIntensity: 100, showLast4: true, managerBounds: null,
      },
      categories: [
        { id: "c1", name: "Credentials", sortOrder: 0 },
        { id: "c2", name: "Prompts", sortOrder: 1 },
      ],
      items: [
        {
          /* The name-match fixture: "graf" (4 runes) prefixes this name —
             tier 2, name highlight. Guard math in the header comment. */
          id: "fake-item-1", name: "Grafana token", key: "", value: "",
          valueLast4: "graf", note: "", categoryId: "c1", tags: [],
          isSecret: true, pinned: false, useCount: 3,
          lastUsedAt: "2026-01-02T00:00:00.000Z",
          createdAt: "2026-01-01T00:00:00.000Z",
          updatedAt: "2026-01-01T00:00:00.000Z", deletedAt: null,
        },
        {
          /* The note-match fixture: the name shares no word with the
             query; the note's prose carries "lighthouse" whole — the
             snippet and the "Note match" label. The note is 30 runes,
             30 ≤ 4×10 — the subsequence clears the coverage floor. */
          id: "fake-item-2", name: "Dawn shot", key: "", value: "",
          valueLast4: "", note: "A lighthouse at dawn with fog.",
          categoryId: "c2", tags: [], isSecret: false, pinned: false,
          useCount: 1, lastUsedAt: "2026-01-01T00:00:00.000Z",
          createdAt: "2026-01-01T00:00:00.000Z",
          updatedAt: "2026-01-01T00:00:00.000Z", deletedAt: null,
        },
        {
          /* The CONTENT-only fixture: empty metadata fields — the row can
             only arrive through the ids-only content merge; its label must
             be the neutral one, with no snippet and no matched text. */
          id: "fake-item-3", name: "Vault item", key: "", value: "",
          valueLast4: "", note: "", categoryId: "c1", tags: [],
          isSecret: true, pinned: false, useCount: 0, lastUsedAt: null,
          createdAt: "2026-01-01T00:00:00.000Z",
          updatedAt: "2026-01-01T00:00:00.000Z", deletedAt: null,
        },
      ],
      groups: [],
    },
    backups: [], readOnly: false, readOnlyReason: null, recoveredNotice: null,
    dataDir: "C:\\test", appVersion: "test", osTransparency: true,
    vault: { id: "v", name: "Main" }, vaults: [{ id: "v", name: "Main" }],
  };
}

/** A call seam whose contentMatches answers (optionally LATE) with a fixed
 * ids set — the popup-s2 lateCall pattern, plus a copy answer that says
 * the clipboard write succeeded. */
function callSeam(ids: string[], delayMs = 0): CallFn {
  return (async (action: string): Promise<ApiResult> => {
    if (action === "contentMatches") {
      if (delayMs > 0) await new Promise((r) => setTimeout(r, delayMs));
      return { ok: true, status: 200, ids };
    }
    return { ok: true, status: 200, copied: true, lineCount: 1, containsSecret: false };
  }) as unknown as CallFn;
}

function setup(ids: string[] = [], delayMs = 0) {
  const onOpenManager = vi.fn();
  const onOpenManagerNewItem = vi.fn();
  const view = render(
    <Popup
      open
      onHide={vi.fn()}
      state={state()}
      call={callSeam(ids, delayMs)}
      onOpenManagerNewItem={onOpenManagerNewItem}
      onOpenManager={onOpenManager}
      onReportSelection={() => undefined}
      fill
    />,
  );
  const input = screen.getByLabelText("Search Clavis");
  return { input, onOpenManager, onOpenManagerNewItem, container: view.container };
}

beforeEach(() => vi.useFakeTimers({ shouldAdvanceTime: true }));
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe("Popup empty-query state — Recent-first, preserved (S4 M1)", () => {
  it("renders the Recent/Favorites headers, the recent-then-fill order, Open Clavis — and zero match chrome", () => {
    setup();
    /* The two section headers, in order. */
    expect(screen.getByText("Recent")).toBeTruthy();
    expect(screen.getByText("Favorites & frequent")).toBeTruthy();
    /* The row order: the two used entries (most-recent-first), then the
       fill entry — §5.1's exact shape (the name is each row's FIRST
       truncate span — the meta and preview ride after it on the same
       line). */
    const names = [...document.querySelectorAll('#clavis-popup-list [role="option"]')].map(
      (r) => r.querySelector("span.truncate")?.textContent ?? ""
    );
    expect(names).toEqual(["Grafana token", "Dawn shot", "Vault item"]);
    /* Open Clavis rides the footer — the empty state keeps it. */
    expect(screen.getByText("Open Clavis")).toBeTruthy();
    /* NO match chrome of any kind: no highlight, no chip, no results
       state marker (byte-for-byte today's empty-query DOM). */
    expect(document.querySelector("mark.clavis-hl")).toBeNull();
    expect(document.querySelector("[data-match-kind]")).toBeNull();
    const listbox = document.getElementById("clavis-popup-list")!;
    expect(listbox.getAttribute("data-clavis-search-state")).toBeNull();
  });
});

describe("Popup queried state — the compact match context (S4 M2)", () => {
  it("typing transitions to the results state: the marker appears, Recent is gone, the row carries the compact context", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    setup(["fake-item-1"]);
    await user.type(screen.getByLabelText("Search Clavis"), "graf");
    /* The state is now "results": the marker on the listbox… */
    const listbox = document.getElementById("clavis-popup-list")!;
    expect(listbox.getAttribute("data-clavis-search-state")).toBe("results");
    /* …the Recent header is gone (the transition is visible)… */
    expect(screen.queryByText("Recent")).toBeNull();
    /* …the name's matched runes carry the amber wash… */
    const mark = document.querySelector("mark.clavis-hl");
    expect(mark).not.toBeNull();
    expect(mark!.textContent).toBe("Graf");
    /* …and the match-type chip sits BESIDE the name, on the SAME single
       line — the compact form: the row never grows a second line. */
    const row = mark!.closest('[role="option"]')!;
    const nameSpan = mark!.parentElement!;
    const line = nameSpan.parentElement!;
    const chip = row.querySelector('[data-match-kind="name"]')!;
    expect(chip.textContent).toBe("Name match");
    expect(chip.parentElement).toBe(line);
    expect(row.querySelectorAll("span.min-w-0.flex-1").length).toBe(1);
    /* The preview (the masked value — what a click will copy) stays. */
    expect(row.textContent).toContain("graf"); /* valueLast4's preview run */
  });

  it("a NOTE match renders the safe snippet in the row's own muted meta slot — still the ONE line", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    setup([]);
    await user.type(screen.getByLabelText("Search Clavis"), "lighthouse");
    const row = screen.getByText("Dawn shot").closest('[role="option"]')!;
    /* The snippet is drawn from the note's own plain text… */
    const snippet = [...row.querySelectorAll("span.truncate")].find(
      (s) => s.textContent?.includes("lighthouse")
    );
    expect(snippet).toBeTruthy();
    expect(snippet!.textContent).toContain("A lighthouse at dawn with fog.");
    /* …with the matched runes highlighted inside it… */
    const snippetMark = snippet!.querySelector("mark.clavis-hl");
    expect(snippetMark?.textContent).toBe("lighthouse");
    /* …and the "Note match" chip rides the SAME line as the name and the
       snippet (the meta slot is what the snippet borrowed — one line). */
    const chip = row.querySelector('[data-match-kind="note"]')!;
    expect(chip.textContent).toBe("Note match");
    expect(chip.parentElement).toBe(snippet!.parentElement);
    expect(row.querySelectorAll("span.min-w-0.flex-1").length).toBe(1);
    /* The name itself is NOT highlighted (its runes didn't match). */
    const nameMark = [...row.querySelectorAll("mark.clavis-hl")].find(
      (m) => m.closest("span.truncate")?.textContent === "Dawn shot"
    );
    expect(nameMark).toBeUndefined();
  });

  it("Open Clavis stays visible in the results state and in the no-results state", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    /* The empty ids seam: "graf" surfaces the Grafana row through the
       metadata pass alone, "zzzzq" matches nothing anywhere — the honest
       no-results shape (a non-empty ids set would merge content rows in). */
    setup([]);
    /* Results state: the CTA is on screen. */
    await user.type(screen.getByLabelText("Search Clavis"), "graf");
    expect(screen.getByText("Open Clavis")).toBeTruthy();
    /* No-results state: still on screen. */
    await user.clear(screen.getByLabelText("Search Clavis"));
    await user.type(screen.getByLabelText("Search Clavis"), "zzzzq");
    expect(screen.getByText("Open Clavis")).toBeTruthy();
    /* The popup's no-results affordance (the create offer, quoted query)
       carries its own marker. */
    expect(
      document.querySelector('[data-clavis-search-state="no-results"]')
    ).not.toBeNull();
    expect(screen.getByText("Nothing found. Press Enter to create “zzzzq”.")).toBeTruthy();
  });

  it("the Recent/Favorites list is restored the moment the query empties", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    setup(["fake-item-1"]);
    const input = screen.getByLabelText("Search Clavis");
    await user.type(input, "graf");
    /* A results state exists… */
    expect(document.querySelector('[data-clavis-search-state="results"]')).not.toBeNull();
    /* …clearing the query restores the Recent-first list, byte-for-byte:
       headers back, order back, chrome gone. */
    await user.clear(input);
    expect(screen.getByText("Recent")).toBeTruthy();
    expect(screen.getByText("Favorites & frequent")).toBeTruthy();
    const names = [...document.querySelectorAll('#clavis-popup-list [role="option"]')].map(
      (r) => r.querySelector("span.truncate")?.textContent ?? ""
    );
    expect(names).toEqual(["Grafana token", "Dawn shot", "Vault item"]);
    expect(document.querySelector("mark.clavis-hl")).toBeNull();
    expect(document.querySelector("[data-match-kind]")).toBeNull();
    expect(
      document.getElementById("clavis-popup-list")!.getAttribute("data-clavis-search-state")
    ).toBeNull();
  });

  it("the S2 row-keyed selection and the tier order keep holding under a late content merge", async () => {
    /* The popup-s2 lateCall pattern: the ids land AFTER the first paint. */
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const { container } = setup(["fake-item-1", "fake-item-3"], 40);
    await user.type(screen.getByLabelText("Search Clavis"), "graf");
    /* Before the merge: Grafana is the (only) row and carries the selection. */
    const selBefore = container.querySelector('[data-selected="true"]')?.textContent ?? "";
    expect(selBefore).toContain("Grafana token");
    /* The late ids land — the highlight must STILL be Grafana (the row
       key, never the index), and the content-only Vault row joins BELOW
       the metadata row (the engine's tiers — the S2 stability shape). */
    await act(async () => { await vi.advanceTimersByTimeAsync(80); });
    const selAfter = container.querySelector('[data-selected="true"]')?.textContent ?? "";
    expect(selAfter).toContain("Grafana token");
    const rows = [...container.querySelectorAll('[role="option"]')].map(
      (r) => r.textContent ?? ""
    );
    const grafIdx = rows.findIndex((r) => r.includes("Grafana token"));
    const vaultIdx = rows.findIndex((r) => r.includes("Vault item"));
    expect(grafIdx).toBeGreaterThanOrEqual(0);
    expect(vaultIdx).toBeGreaterThan(grafIdx);
  });
});

describe("Popup secret handling — the red line + one-click copy (S4 M3)", () => {
  it("THE RED LINE: a content-only row carries the neutral label — never matched text, never a snippet, no tooltip", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    setup(["fake-item-1", "fake-item-3"]);
    await user.type(screen.getByLabelText("Search Clavis"), "graf");
    await act(async () => { await vi.advanceTimersByTimeAsync(50); });
    const vaultRow = screen.getByText("Vault item").closest('[role="option"]');
    expect(vaultRow).not.toBeNull();
    /* The NEUTRAL label… */
    const chip = vaultRow!.querySelector('[data-match-kind="content"]');
    expect(chip?.textContent).toBe("Matched in secret value");
    /* …with NO tooltip (the chip's own text is the whole story)… */
    expect(chip?.getAttribute("title")).toBeNull();
    /* …NO highlight and NO snippet anywhere in the row… */
    expect(vaultRow!.querySelectorAll("mark.clavis-hl").length).toBe(0);
    /* …and the query's runes never appear in the row's text: the row is
       name + label + meta + preview, nothing secret-derived at all. */
    const text = (vaultRow!.textContent ?? "").toLowerCase();
    expect(text).toContain("vault item");
    expect(text).toContain("matched in secret value");
    expect(text).not.toContain("graf");
  });

  it("one-click copy is untouched: a click on a queried result row dispatches the copy immediately and paints the feedback", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const spy = vi.fn(callSeam(["fake-item-1"]));
    render(
      <Popup
        open onHide={() => undefined} state={state()}
        call={spy as unknown as CallFn}
        onOpenManagerNewItem={() => undefined} onOpenManager={() => undefined}
        onReportSelection={() => undefined} fill
      />,
    );
    await user.type(screen.getByLabelText("Search Clavis"), "graf");
    await act(async () => { await vi.advanceTimersByTimeAsync(20); });
    /* One click — no confirmation, no Enter requirement. The name is
       split by the highlight marks ("Graf" + "ana token") — click the
       ROW that owns the mark. */
    const row = document.querySelector("mark.clavis-hl")!.closest('[role="option"]')!;
    await user.click(row);
    await act(async () => { await vi.advanceTimersByTimeAsync(20); });
    expect(spy).toHaveBeenCalledWith("copy", { kind: "item", id: "fake-item-1" });
    expect(document.body.textContent).toContain("Copied");
  });

  it("Enter still copies the SELECTED row in the results state (the keyboard path unchanged)", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const spy = vi.fn(callSeam(["fake-item-1", "fake-item-3"]));
    render(
      <Popup
        open onHide={() => undefined} state={state()}
        call={spy as unknown as CallFn}
        onOpenManagerNewItem={() => undefined} onOpenManager={() => undefined}
        onReportSelection={() => undefined} fill
      />,
    );
    await user.type(screen.getByLabelText("Search Clavis"), "graf");
    await act(async () => { await vi.advanceTimersByTimeAsync(50); });
    await user.keyboard("{Enter}");
    await act(async () => { await vi.advanceTimersByTimeAsync(20); });
    /* The selected row is Grafana (tier 2, first painted) — Enter copies it. */
    expect(spy).toHaveBeenCalledWith("copy", { kind: "item", id: "fake-item-1" });
  });
});
