/**
 * CLAVIS — the unshare-staleness reproduction (the owner's 66.png report:
 * an item shared then UNSHARED stayed in the sidebar's Shared list).
 *
 * The harness mirrors the REAL manager entry exactly: the wrapper owns
 * the state and applies every successful response's fresh snapshot
 * (manager-entry.tsx's call wrapper), so what this file exercises is
 * the true production data flow — not a hand-fed prop change.
 */
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { Manager } from "./manager";
import type { ClavisState } from "@/lib/clavis/types";
import type { CallFn, ApiResult } from "@/lib/clavis/client";
import type { ListFilter, Selection } from "./app-types";

vi.mock("@wailsio/runtime", () => ({
  Call: { ByName: vi.fn(async () => ({})) },
  Events: { On: vi.fn(() => () => {}) },
}));

function makeState(shared: boolean, secondGroup: boolean): ClavisState {
  const groups = [
    {
      id: "fake-group-1", name: "FAKE Deploy set", categoryId: "c1", tags: [],
      itemIds: ["fake-shared-1"], pinned: false, useCount: 0, lastUsedAt: null,
      createdAt: "2025-01-01T00:00:00.000Z", updatedAt: "2025-01-01T00:00:00.000Z", deletedAt: null,
    },
  ];
  if (secondGroup) {
    groups.push({
      id: "fake-group-2", name: "FAKE Staging set", categoryId: "c1", tags: [],
      itemIds: ["fake-shared-1"], pinned: false, useCount: 0, lastUsedAt: null,
      createdAt: "2025-01-01T00:00:00.000Z", updatedAt: "2025-01-01T00:00:00.000Z", deletedAt: null,
    });
  }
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
      items: [
        {
          id: "fake-shared-1", name: "FAKE Shared token", key: "", value: "",
          valueLast4: "", note: "", categoryId: "c1", tags: [],
          isSecret: true, pinned: false, useCount: 3, shared,
          lastUsedAt: "2025-01-02T00:00:00.000Z",
          createdAt: "2025-01-01T00:00:00.000Z",
          updatedAt: "2025-01-01T00:00:00.000Z", deletedAt: null,
        },
      ],
      groups,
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

/** The manager-entry replica: owns the state, applies res.state on every
 *  successful call, exactly like ManagerRoot's call wrapper. Returns the
 *  call log for assertions. */
function setup(initial: ClavisState, filter: ListFilter, selection: Selection | null) {
  const calls: Array<{ action: string; payload?: Record<string, unknown> }> = [];
  function Harness() {
    const [state, setState] = useState<ClavisState>(initial);
    const [sel, setSel] = useState<Selection | null>(selection);
    const [query, setQuery] = useState("");
    const [curFilter] = useState<ListFilter>(filter);
    const call = vi.fn(async (action: string, payload: Record<string, unknown> = {}): Promise<ApiResult> => {
      calls.push({ action, payload });
      if (action === "updateItem") {
        /* The real backend writes the patch and returns the fresh snapshot. */
        const next: ClavisState = {
          ...initial,
          data: {
            ...initial.data,
            items: initial.data.items.map((i) =>
              i.id === (payload.id as string)
                ? { ...i, shared: Boolean((payload.patch as { shared?: boolean }).shared) }
                : i,
            ),
          },
        };
        const res: ApiResult = { ok: true, status: 200, state: next };
        /* manager-entry's wrapper applies the fresh snapshot — THIS is the
           step the reproduction first missed, and the reason the Shared
           list seemed stale in a broken harness. */
        setState(next);
        return res;
      }
      if (action === "getValue") return { ok: true, status: 200, value: "FAKE-VALUE-1234567890" };
      return { ok: true, status: 200 };
    }) as unknown as CallFn;
    return (
      <Manager
        state={state}
        call={call}
        readOnly={false}
        filter={curFilter}
        setFilter={() => {}}
        query={query}
        setQuery={setQuery}
        selection={sel}
        setSelection={setSel}
        creating={null}
        setCreating={() => {}}
        onHide={() => {}}
        deleteEntry={() => {}}
      />
    );
  }
  render(<Harness />);
  return { calls };
}

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

async function unshareThroughEditor(user: ReturnType<typeof userEvent.setup>) {
  /* The editor's Shared toggle rides the detail column. */
  const sharedToggle = screen.getAllByRole("switch").find((el) => el.textContent?.includes("Shared"));
  expect(sharedToggle).toBeTruthy();
  await user.click(sharedToggle!);
  /* The discrete-change confirm (U23) — its own Save runs the real save
     path (the editor's inline Save button coexists behind the modal). */
  const dialog = screen.getByRole("dialog");
  await user.click(within(dialog).getByRole("button", { name: "Save" }));
}

describe("the Shared view reacts to an unshare (66.png)", () => {
  it("an unshared item leaves the Shared list (single-group item)", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const { calls } = setup(makeState(true, false), { view: "shared" }, { kind: "item", id: "fake-shared-1" });
    /* The shared view lists the item (the list row + the open editor's
       heading in the detail column both carry the name). */
    await vi.waitFor(() => expect(screen.getAllByText("FAKE Shared token").length).toBe(2));
    await unshareThroughEditor(user);
    await vi.waitFor(() => {
      /* THE OWNER'S REPORT: the list row must leave — only the open
         editor's heading may remain. */
      expect(screen.getAllByText("FAKE Shared token").length).toBe(1);
    });
    expect(calls.some((c) => c.action === "updateItem")).toBe(true);
  });

  it("the SharedHome overview's Unshare button clears the flag directly (no editor round-trip)", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const { calls } = setup(makeState(true, false), { view: "shared" }, null);
    /* No selection: the right column is the SharedHome overview, the left
       list shows the row — the name appears twice. */
    await vi.waitFor(() => expect(screen.getAllByText("FAKE Shared token").length).toBe(2));
    await user.click(screen.getByRole("button", { name: "Unshare" }));
    /* The minimal patch flips only the shared flag. */
    await vi.waitFor(() => {
      expect(calls.some((c) => c.action === "updateItem" && (c.payload?.patch as { shared?: boolean })?.shared === false)).toBe(true);
    });
    /* Both the overview's row and the list's row leave with the fresh state. */
    await vi.waitFor(() => {
      expect(screen.queryByText("FAKE Shared token")).toBeNull();
    });
  });

  it("the multi-group chain lands too: Update everywhere clears the shared flag", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    setup(makeState(true, true), { view: "shared" }, { kind: "item", id: "fake-shared-1" });
    await vi.waitFor(() => expect(screen.getAllByText("FAKE Shared token").length).toBe(2));
    await unshareThroughEditor(user);
    /* The shared-item modal (SPEC §5.6) — Update everywhere runs the patch. */
    await vi.waitFor(() => {
      expect(screen.getByRole("dialog")).toBeTruthy();
    });
    const updateEverywhere = screen
      .getAllByRole("button")
      .find((b) => /everywhere/i.test(b.textContent ?? ""));
    expect(updateEverywhere).toBeTruthy();
    await user.click(updateEverywhere!);
    await vi.waitFor(() => {
      expect(screen.getAllByText("FAKE Shared token").length).toBe(1);
    });
  });
});
