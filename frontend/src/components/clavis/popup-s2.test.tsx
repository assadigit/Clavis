/**
 * CLAVIS — S2 (2026-12-17) regression pins, popup half:
 *
 *  - ROW-KEYED selection: a late content-id merge that inserts rows mid-list
 *    never moves the highlight to a different row; the copied-row feedback
 *    still targets the right row;
 *  - the delayed-contentMatches race: the list must not reorder under the
 *    user within one query; stale ids never merge (the seq guard).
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
      categories: [{ id: "c1", name: "Credentials", sortOrder: 0 }],
      items: [
        {
          id: "i1", name: "Alpha item", key: "", value: "", valueLast4: "alph",
          note: "", categoryId: "c1", tags: [], isSecret: false, pinned: false,
          useCount: 3, lastUsedAt: null,
          createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z", deletedAt: null,
        },
        {
          id: "i2", name: "Beta item", key: "", value: "", valueLast4: "beta",
          note: "", categoryId: "c1", tags: [], isSecret: false, pinned: false,
          useCount: 2, lastUsedAt: null,
          createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z", deletedAt: null,
        },
      ],
      groups: [],
    },
    backups: [], readOnly: false, readOnlyReason: null, recoveredNotice: null,
    dataDir: "C:\\test", appVersion: "test", osTransparency: true,
    vault: { id: "v", name: "Main" }, vaults: [{ id: "v", name: "Main" }],
  };
}

/** A call seam whose contentMatches answers LATE with extra ids — the race. */
function lateCall(extraIds: string[], delayMs: number, log: string[] = []): CallFn {
  return (async (action: string, _payload?: Record<string, unknown>): Promise<ApiResult> => {
    log.push(action);
    if (action === "contentMatches") {
      await new Promise((r) => setTimeout(r, delayMs));
      return { ok: true, status: 200, ids: extraIds };
    }
    return { ok: true, status: 200, copied: true, lineCount: 1, containsSecret: false };
  }) as unknown as CallFn;
}

beforeEach(() => vi.useFakeTimers({ shouldAdvanceTime: true }));
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe("Popup row-keyed selection (S2)", () => {
  it("a LATE content merge inserting rows mid-list never steals the highlight", async () => {
    /* "al" prefixes Alpha; the late merge adds i2 (Beta) as a tier-1 row
       AFTER the first paint. The user is hovering/selecting Alpha — the
       highlight must stay on Alpha (the row KEY), not the index. */
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const { container } = render(
      <Popup
        open onHide={() => undefined} state={state()}
        call={lateCall(["i2"], 40)}
        onOpenManagerNewItem={() => undefined} onOpenManager={() => undefined}
        onOpenEntry={() => undefined}
        onReportSelection={() => undefined} fill
      />,
    );
    const input = screen.getByLabelText("Search Clavis");
    await user.type(input, "al");
    /* Alpha is the first row and selected. */
    const selBefore = container.querySelector('[data-selected="true"]')?.textContent ?? "";
    expect(selBefore).toContain("Alpha item");
    /* The late ids land (advance past the delay) — the list may grow, but
       the selected row must still BE the same row: Alpha. */
    await act(async () => { await vi.advanceTimersByTimeAsync(80); });
    const selAfter = container.querySelector('[data-selected="true"]')?.textContent ?? "";
    expect(selAfter).toContain("Alpha item");
  });

  it("the copied-row feedback still targets the right row after a merge", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const spy = vi.fn(lateCall(["i2"], 40));
    const { container } = render(
      <Popup
        open onHide={() => undefined} state={state()}
        call={spy as unknown as CallFn}
        onOpenManagerNewItem={() => undefined} onOpenManager={() => undefined}
        onOpenEntry={() => undefined}
        onReportSelection={() => undefined} fill
      />,
    );
    const input = screen.getByLabelText("Search Clavis");
    await user.type(input, "al");
    await act(async () => { await vi.advanceTimersByTimeAsync(80); }); // merge lands first
    await user.keyboard("{Enter}"); // copy Alpha (the selected row)
    await act(async () => { await vi.advanceTimersByTimeAsync(20); });
    expect(spy).toHaveBeenCalledWith("copy", { kind: "item", id: "i1" });
    /* The copied row names its entry (the owner's ask) — "Alpha item
       copied!", not the bare count-free "Copied". */
    expect(container.textContent).toContain("Alpha item copied!");
  });
});
