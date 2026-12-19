/**
 * CLAVIS — UX Round 3 S4 (U33, spec §3.12) regression pins: the Obsidian
 * two-line search row, in BOTH windows.
 *
 * Pins, one fact each:
 *  - MANAGER: a query row carrying a snippet renders TWO lines — line 1
 *    the name (highlighted) with the match label at its END, line 2 the
 *    highlighted snippet; a doc-group's "document · N chars" count rides
 *    the SNIPPET line's end, never the name's line and never again a
 *    direct child of the row (the §144 squeeze cashed);
 *  - MANAGER: a pure NAME match stays ONE line — no empty second line
 *    (the second line exists only when a snippet exists);
 *  - POPUP: the queried row is the same two-line shape (the chip on the
 *    name's line, the snippet under it, the doc-group preview on the
 *    snippet's line); the EMPTY-query row keeps today's single-line DOM.
 *
 * Guard arithmetic (the §134 "git" lesson): the query "cinnamon" (8
 * runes) shares no run with the fixtures' names ("Vault doc" 9, "Grafana
 * token" 13 — only the latter name-matches "graf"); the doc group has
 * empty metadata, so it reaches the list ONLY through the content-ids
 * merge — exactly the snippet row the widening answers.
 */
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { act, cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Manager } from "@/components/clavis/manager";
import { Popup } from "@/components/clavis/popup";
import type { ClavisState } from "@/lib/clavis/types";
import type { CallFn, ApiResult } from "@/lib/clavis/client";
import type { ListFilter } from "@/components/clavis/app-types";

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
      categories: [{ id: "c1", name: "Credentials", sortOrder: 0 }],
      items: [
        {
          /* The pure name-match fixture: "graf" prefixes the name (tier 2,
             13 ≤ 4×4 runes) and NOTHING else matches — the one-line row. */
          id: "fake-item-1", name: "Grafana token", key: "", value: "",
          valueLast4: "graf", note: "", categoryId: "c1", tags: [],
          isSecret: true, pinned: false, useCount: 3, lastUsedAt: null,
          createdAt: "2026-01-01T00:00:00.000Z",
          updatedAt: "2026-01-01T00:00:00.000Z", deletedAt: null,
        },
      ],
      groups: [
        {
          /* The doc-group fixture: empty metadata, content-only arrival —
             the widened Go answer carries its snippet (M1); the row is the
             Obsidian two-line shape with the count re-homed. */
          id: "fake-doc-1", name: "Vault doc", categoryId: "c1", tags: [],
          itemIds: [], mode: "document", docChars: 416, docLines: 18,
          pinned: false, useCount: 0, lastUsedAt: null,
          createdAt: "2026-01-01T00:00:00.000Z",
          updatedAt: "2026-01-01T00:00:00.000Z", deletedAt: null,
        },
      ],
    },
    backups: [], readOnly: false, readOnlyReason: null, recoveredNotice: null,
    dataDir: "C:\\test", appVersion: "test", osTransparency: true,
    vault: { id: "v", name: "Main" }, vaults: [{ id: "v", name: "Main" }],
  };
}

/** The seam shape the widened S4 backend answers with: ids + a snippet for
 * EVERY content hit (the doc group included — the M1 widening). */
function callWithSnippets(
  ids: string[],
  snippets: Record<string, { text: string; ranges: { start: number; end: number }[] }>
): CallFn {
  return (async (action: string): Promise<ApiResult> => {
    if (action === "contentMatches") return { ok: true, status: 200, ids, snippets };
    return { ok: true, status: 200, copied: true, lineCount: 1, containsSecret: false };
  }) as unknown as CallFn;
}

const DOC_SNIPPET = { text: "…two teaspoons of cinnamon and a pinch of…", ranges: [{ start: 18, end: 26 }] };

beforeEach(() => vi.useFakeTimers({ shouldAdvanceTime: true }));
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe("UX Round 3 S4 — the Obsidian two-line row (U33)", () => {
  it("MANAGER: a doc-group snippet row renders line 1 (name, no chip) + line 2 (highlighted snippet, the count at its end) — the count never eats the name's line", async () => {
    render(
      <Manager
        state={state()}
        call={callWithSnippets(["fake-doc-1"], { "fake-doc-1": DOC_SNIPPET })}
        readOnly={false}
        filter={{ view: "all" } as ListFilter}
        setFilter={vi.fn()}
        query="cinnamon"
        setQuery={vi.fn()}
        selection={null}
        setSelection={vi.fn()}
        creating={null}
        setCreating={vi.fn()}
        onHide={vi.fn()}
        deleteEntry={vi.fn()}
      />,
    );
    await act(async () => { await vi.advanceTimersByTimeAsync(50); });
    const row = screen.getByText("Vault doc").closest('[role="listitem"]');
    expect(row).not.toBeNull();
    /* The snippet line: the highlighted snippet + the doc count at its END. */
    const snippetSpan = [...row!.querySelectorAll("span.truncate")].find((sp) =>
      sp.textContent?.includes("cinnamon")
    );
    expect(snippetSpan).toBeTruthy();
    const mark = snippetSpan!.querySelector("mark.clavis-hl");
    expect(mark?.textContent).toBe("cinnamon");
    const snippetLine = snippetSpan!.parentElement as HTMLElement;
    expect(snippetLine.textContent).toContain("document · 416 chars");
    /* The NAME's line (the column's FIRST line): the name alone — no
       count (the §144 squeeze), no chip (the snippet is the story). */
    const nameSpan = [...row!.querySelectorAll("span.truncate")].find((sp) =>
      sp.textContent === "Vault doc"
    );
    expect(nameSpan).toBeTruthy();
    const nameLine = nameSpan!.parentElement as HTMLElement;
    expect(nameLine.textContent).not.toContain("document · 416 chars");
    expect(nameLine.querySelector("[data-match-kind]")).toBeNull();
    /* The count is NOT a direct child of the row (its old flat home). */
    const count = row!.querySelectorAll("span");
    const countEl = [...count].find((c) => c.textContent === "document · 416 chars");
    expect(countEl).toBeTruthy();
    expect(countEl!.parentElement).not.toBe(row);
  });

  it("MANAGER: a pure name match stays ONE line — no empty second line renders", async () => {
    render(
      <Manager
        state={state()}
        call={callWithSnippets(["fake-item-1"], {})}
        readOnly={false}
        filter={{ view: "all" } as ListFilter}
        setFilter={vi.fn()}
        query="graf"
        setQuery={vi.fn()}
        selection={null}
        setSelection={vi.fn()}
        creating={null}
        setCreating={vi.fn()}
        onHide={vi.fn()}
        deleteEntry={vi.fn()}
      />,
    );
    await act(async () => { await vi.advanceTimersByTimeAsync(50); });
    /* The name is split by the highlight marks ("Graf" + "ana token") —
       find the row through the mark (manager-s3's own pattern). */
    const row = document.querySelector("mark.clavis-hl")?.closest('[role="listitem"]');
    expect(row).not.toBeNull();
    /* No snippet span renders (a pure name match never grows the
       Obsidian second line — the row breathes only when there is a
       story), and no highlighted snippet text exists anywhere. */
    /* The name's mark is the ONLY highlight — no snippet span, no
       second story line (a pure name match never grows one). */
    expect(row!.querySelectorAll("mark.clavis-hl").length).toBe(1);
    expect(row!.textContent).not.toContain("cinnamon");
    const column = row!.querySelector("span.flex-col") as HTMLElement;
    expect(column).toBeTruthy();
    /* Every column line is a single-line shape; none carries a count
       re-homed (the group-only rule) — the item row keeps its meta line
       (today's shape) and nothing more. */
    expect(column.textContent).toContain("Grafana token");
    expect(column.textContent).not.toContain("cinnamon");
  });

  it("POPUP: the queried doc row is the two-line shape — the chip never rides beside a snippet, the doc preview rides the snippet's line", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(
      <Popup
        open onHide={() => undefined} state={state()}
        call={callWithSnippets(["fake-doc-1"], { "fake-doc-1": DOC_SNIPPET })}
        onOpenManagerNewItem={() => undefined} onOpenManager={() => undefined}
        onReportSelection={() => undefined}
        fill
      />,
    );
    await user.type(screen.getByLabelText("Search Clavis"), "cinnamon");
    await act(async () => { await vi.advanceTimersByTimeAsync(50); });
    const row = screen.getByText("Vault doc").closest('[role="option"]');
    expect(row).not.toBeNull();
    /* Line 1: the name, no chip (contentSnippet suppresses it). */
    expect(row!.querySelector("[data-match-kind]")).toBeNull();
    /* Line 2: the highlighted snippet + the "document · N chars" preview
       on the SAME line (re-homed — never beside the name). */
    const snippetSpan = [...row!.querySelectorAll("span.truncate")].find((sp) =>
      sp.textContent?.includes("cinnamon")
    );
    expect(snippetSpan).toBeTruthy();
    const snippetLine = snippetSpan!.parentElement as HTMLElement;
    expect(snippetLine.textContent).toContain("document · 416 chars");
    /* The NAME's line does not carry the preview. */
    const nameSpan = [...row!.querySelectorAll("span.truncate")].find((sp) =>
      sp.textContent === "Vault doc"
    );
    const nameLine = nameSpan!.parentElement as HTMLElement;
    expect(nameLine.textContent).not.toContain("document · 416 chars");
  });

  it("POPUP: the empty-query row keeps today's SINGLE-LINE name+meta shape (the two-line shape is query-only)", () => {
    render(
      <Popup
        open onHide={() => undefined} state={state()}
        call={callWithSnippets([], {})}
        onOpenManagerNewItem={() => undefined} onOpenManager={() => undefined}
        onReportSelection={() => undefined}
        fill
      />,
    );
    /* The doc group row (browse mode): one line — the name and the meta
       share a baseline, the preview right-aligns (v1.9.0's shape). */
    const row = screen.getByText("Vault doc").closest('[role="option"]');
    expect(row).not.toBeNull();
    const nameSpan = [...row!.querySelectorAll("span.truncate")].find((sp) =>
      sp.textContent === "Vault doc"
    );
    expect(nameSpan).toBeTruthy();
    const baseline = nameSpan!.parentElement as HTMLElement;
    expect(baseline.className).toContain("items-baseline");
    expect(baseline.textContent).toContain("Credentials");
    /* No column stack in browse mode (the two-line column is query-only). */
    expect(row!.querySelector("span.flex-col")).toBeNull();
  });
});


