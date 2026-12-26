/**
 * CLAVIS — manager smoke test (UI-audit round 1, Phase 1 safety net; F-028).
 * Pins today's behavior: the three-column manager renders, a selected item
 * opens in the detail column, and clicking a list row hands the selection
 * back to the manager. Fake data only (FAKE-* values). Wails runtime mocked.
 */
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Manager } from "./manager";
import type { ClavisState } from "@/lib/clavis/types";
import type { CallFn } from "@/lib/clavis/client";
import type { ListFilter, Selection } from "./app-types";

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
          id: "fake-item-1", name: "FAKE GitHub token", key: "GITHUB_TOKEN", value: "",
          valueLast4: "tOKn", note: "", categoryId: "c1", tags: ["github"],
          isSecret: true, pinned: false, useCount: 3,
          lastUsedAt: "2025-01-02T00:00:00.000Z",
          createdAt: "2025-01-01T00:00:00.000Z",
          updatedAt: "2025-01-01T00:00:00.000Z", deletedAt: null,
        },
        {
          id: "fake-item-2", name: "FAKE Grafana token", key: "", value: "",
          valueLast4: "", note: "", categoryId: "c1", tags: [],
          isSecret: true, pinned: false, useCount: 0, lastUsedAt: null,
          createdAt: "2025-01-01T00:00:00.000Z",
          updatedAt: "2025-01-01T00:00:00.000Z", deletedAt: null,
        },
      ],
      groups: [
        {
          id: "fake-group-1", name: "FAKE Deploy set", categoryId: "c1", tags: [],
          itemIds: ["fake-item-1", "fake-item-2"], pinned: false, useCount: 0,
          lastUsedAt: null,
          createdAt: "2025-01-01T00:00:00.000Z",
          updatedAt: "2025-01-01T00:00:00.000Z", deletedAt: null,
        },
      ],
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

function setup(selection: Selection | null) {
  const call = vi.fn(async (action: string) => {
    if (action === "getValue") {
      return { ok: true, status: 200, value: "FAKE-VALUE-1234567890" };
    }
    return { ok: true, status: 200 };
  }) as unknown as CallFn;
  const setFilter = vi.fn();
  const setQuery = vi.fn();
  const setSelection = vi.fn();
  const setCreating = vi.fn();
  const onHide = vi.fn();
  const deleteEntry = vi.fn();
  render(
    <Manager
      state={state()}
      call={call}
      readOnly={false}
      filter={{ view: "all" } as ListFilter}
      setFilter={setFilter}
      query=""
      setQuery={setQuery}
      selection={selection}
      setSelection={setSelection}
      creating={null}
      setCreating={setCreating}
      onHide={onHide}
      deleteEntry={deleteEntry}
    />,
  );
  return { call, setSelection, onHide };
}

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("Manager smoke", () => {
  it("renders the three columns and opens a selected item in the detail column", async () => {
    setup({ kind: "item", id: "fake-item-1" });
    /* The editor fetches the value on mount — wait for it to appear. */
    expect(await screen.findByRole("heading", { name: "FAKE GitHub token" })).toBeTruthy();
    /* v1.18.0 (§61): the empty-query All view is the tree now — the row
       appears twice (member of FAKE Deploy set + loose under the folder:
       reference semantics, exactly the owner's sketch). */
    expect(screen.getAllByText("FAKE Grafana token").length).toBe(2);
  });

  it("clicking a list row hands the selection back", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const { setSelection } = setup(null);
    /* Nothing selected yet: the detail column shows the empty panel. */
    expect(screen.getByText("Nothing selected")).toBeTruthy();
    /* The tree shows the row twice (group member + loose); either hands
       the same selection. */
    await user.click(screen.getAllByText("FAKE Grafana token")[0]!);
    expect(setSelection).toHaveBeenCalledWith({ kind: "item", id: "fake-item-2" });
  });

  it("shows the read-only banner when the store is read-only", () => {
    // sanity pin for the readOnly prop path (B15 baseline)
    cleanup();
    const call = vi.fn(async () => ({ ok: true, status: 200 })) as unknown as CallFn;
    render(
      <Manager
        state={state()}
        call={call}
        readOnly
        filter={{ view: "all" } as ListFilter}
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
    expect(screen.getByRole("alert").textContent).toContain("Read-only");
  });

  it("a category view lists the whole subtree's entries (v1.4.0 hierarchy)", async () => {
    cleanup();
    const nested: ClavisState = {
      ...state(),
      data: {
        ...state().data,
        categories: [
          { id: "c1", name: "Credentials", sortOrder: 0 },
          { id: "p", name: "Projects", sortOrder: 1 },
          { id: "h", name: "Hibana", sortOrder: 2, parentId: "p" },
        ],
        items: [
          {
            id: "fake-item-1", name: "FAKE Projects root key", key: "", value: "",
            valueLast4: "", note: "", categoryId: "p", tags: [],
            isSecret: true, pinned: false, useCount: 0, lastUsedAt: null,
            createdAt: "2025-01-01T00:00:00.000Z",
            updatedAt: "2025-01-01T00:00:00.000Z", deletedAt: null,
          },
          {
            id: "fake-item-2", name: "FAKE Hibana key", key: "", value: "",
            valueLast4: "", note: "", categoryId: "h", tags: [],
            isSecret: true, pinned: false, useCount: 0, lastUsedAt: null,
            createdAt: "2025-01-01T00:00:00.000Z",
            updatedAt: "2025-01-01T00:00:00.000Z", deletedAt: null,
          },
          {
            id: "fake-item-3", name: "FAKE unrelated key", key: "", value: "",
            valueLast4: "", note: "", categoryId: "c1", tags: [],
            isSecret: true, pinned: false, useCount: 0, lastUsedAt: null,
            createdAt: "2025-01-01T00:00:00.000Z",
            updatedAt: "2025-01-01T00:00:00.000Z", deletedAt: null,
          },
        ],
        groups: [],
      },
    };
    const call = vi.fn(async () => ({ ok: true, status: 200 })) as unknown as CallFn;
    render(
      <Manager
        state={nested}
        call={call}
        readOnly={false}
        filter={{ view: "category", categoryId: "p" } as ListFilter}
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
    /* The parent's own entry AND the subcategory's entry appear… */
    expect(screen.getByText("FAKE Projects root key")).toBeTruthy();
    expect(screen.getByText("FAKE Hibana key")).toBeTruthy();
    /* …while entries outside the subtree stay out. */
    expect(screen.queryByText("FAKE unrelated key")).toBeNull();
  });

  /* v1.12.0 (DECISIONS §53): the inline editor's "Full editor" button
     opens the full-modal editor, and saving there persists through
     updateItem. */
  it("Full editor opens the modal editor and saving persists through updateItem", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const { call } = setup({ kind: "item", id: "fake-item-1" });
    await screen.findByRole("heading", { name: "FAKE GitHub token" });
    /* UX Round 15: the launch is the header cluster's icon-only Pen. */
    await user.click(screen.getByTitle("Open the full editor — every field, more room"));
    const dialog = await screen.findByRole("dialog");
    expect(dialog.getAttribute("aria-label")).toBe("Edit item FAKE GitHub token");
    /* UX Round 3 S1 (U22): no Key editing affordance in the full editor. */
    expect(within(dialog).queryByLabelText("Key — used as NAME=value when the group is copied")).toBeNull();
    expect(within(dialog).queryByRole("button", { name: "Advanced" })).toBeNull();
    /* Edit and save inside the modal. */
    const name = within(dialog).getByLabelText("Name");
    await user.type(name, "X");
    await user.click(within(dialog).getByRole("button", { name: "Save" }));
    await waitFor(() =>
      expect(call).toHaveBeenCalledWith("updateItem", {
        id: "fake-item-1",
        patch: expect.objectContaining({ name: "FAKE GitHub tokenX" }),
      }),
    );
  });

  /* v1.13.0 (DECISIONS §55): the entry-list row's expand button opens the
     full-modal editor directly — no detour through the inline editor — and
     hands the selection up so the editor behind the modal matches. */
  it("the row's own open carries the selection (Hotfix 2: the full-screen launch retired from every row)", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const { setSelection } = setup(null);
    /* Nothing selected yet: the detail column shows the empty panel. */
    expect(screen.getByText("Nothing selected")).toBeTruthy();
    /* Hotfix 2 (the owner's ask): the row's full-screen launch is RETIRED
       — the affordance renders nowhere in the row. The row's own open
       (click/Enter/double-click) is the way in: the click hands the
       selection up exactly as before (the line-134 precedent). */
    await user.click(screen.getAllByText("FAKE GitHub token")[0]!);
    expect(setSelection).toHaveBeenCalledWith({ kind: "item", id: "fake-item-1" });
    expect(screen.queryByRole("button", { name: "Open FAKE GitHub token in the full editor" })).toBeNull();
    /* The modal path itself is unchanged and stays pinned by its own
       neighbors below ("Full editor opens the modal editor…", the §53
       detail-panel seat with the selection pre-set). */
  });

  /* v1.13.0 (§55): group rows never get the full-editor button (the full
     editor is an item editor; groups open their own editor on click). */
  it("no row carries the full-editor button (Hotfix 2: retired everywhere)", () => {
    setup(null);
    /* Hotfix 2: the full-screen launch is retired from EVERY row — no
       row (item or group) carries it; the affordance is simply gone. */
    expect(screen.queryByRole("button", { name: "Open FAKE GitHub token in the full editor" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Open FAKE Deploy set in the full editor" })).toBeNull();
  });
  /* v1.14.0 (DECISIONS §56): the document panel's Full editor button opens
     the document group's content in the full-modal editor, and saving there
     persists through setGroupDocument. */
  it("the document panel's Full editor button opens the modal and saving persists", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    /* A local state variant with a whole-document group (the default state
       stays untouched for the other tests). */
    const docState: ClavisState = {
      ...state(),
      data: {
        ...state().data,
        groups: [
          ...state().data.groups,
          {
            id: "fake-doc-group-1", name: "FAKE Credentials file", categoryId: null, tags: [],
            itemIds: [], mode: "document", isSecret: true, docChars: 57, docLines: 3,
            pinned: false, useCount: 5, lastUsedAt: null,
            createdAt: "2025-01-01T00:00:00.000Z",
            updatedAt: "2025-01-01T00:00:00.000Z", deletedAt: null,
          },
        ],
      },
    };
    const call = vi.fn(async (action: string) => {
      if (action === "getGroupDocument") {
        return { ok: true, status: 200, document: "FAKE doc line 1\nFAKE doc line 2" };
      }
      return { ok: true, status: 200 };
    }) as unknown as CallFn;
    render(
      <Manager
        state={docState}
        call={call}
        readOnly={false}
        filter={{ view: "all" } as ListFilter}
        setFilter={vi.fn()}
        query=""
        setQuery={vi.fn()}
        selection={{ kind: "group", id: "fake-doc-group-1" }}
        setSelection={vi.fn()}
        creating={null}
        setCreating={vi.fn()}
        onHide={vi.fn()}
        deleteEntry={vi.fn()}
      />,
    );
    /* U29: the inline editor renders on mount — make an unsaved edit, then
       move the session up. */
    const inline = await screen.findByLabelText("Document content — paste the whole file here");
    await user.type(inline, " + inline edit");
    await user.click(screen.getByRole("button", { name: "Open the full document editor" }));
    const dialog = await screen.findByRole("dialog");
    expect(dialog.getAttribute("aria-label")).toBe("Edit document FAKE Credentials file");
    /* The carried draft (inline edit included) seeds the modal — the inline
       session behind it reset to the stored document (U29: the editor stays
       open; the session itself moved up), so the words live in the modal. */
    const editor = within(dialog).getByLabelText("Document content — paste the whole file here");
    expect((editor as HTMLTextAreaElement).value).toContain(" + inline edit");
    /* Edit in the modal and save: byte-exact through setGroupDocument. */
    await user.type(editor, " + modal edit");
    await user.click(within(dialog).getByRole("button", { name: "Save document" }));
    await waitFor(() =>
      expect(call).toHaveBeenCalledWith("setGroupDocument", {
        id: "fake-doc-group-1",
        document: expect.stringContaining(" + inline edit + modal edit"),
      }),
    );
  });
});


/* ────────────────────────────────────────────────────────────────
   §129 (the PC polish round) — grafted from the rebuild's saved
   pins (the round's eight new tests, one fact per test).
   ──────────────────────────────────────────────────────────────── */

/* ── §129 R4 (the PC polish round) — the list header's one-row alignment ── */

describe("Manager list header — §129 R4", () => {
  it("the search input and the New/sort triggers share ONE row; the scope hint is its own line under it", () => {
    setup(null);
    const input = screen.getByLabelText("Search entries");
    const newBtn = screen.getByTitle("New item or group");
    /* ONE row: the input's direct parent is the flex row that carries the
       buttons — they sit on the input's centerline, not below it. */
    const row = input.parentElement;
    expect(row).not.toBeNull();
    expect(row!.contains(newBtn)).toBe(true);
    /* The sort trigger rides the same row (the All view with an empty
       query renders the tree, so the picker is present). */
    const sortBtn = screen.getByTitle("Sort — Manual");
    expect(row!.contains(sortBtn)).toBe(true);
    /* The scope hint moved UNDER the row — its own line, left edge
       unchanged (the same header, the hint a sibling of the row). */
    /* Round 8 (the owner's ask): the visible scope hint is GONE — the
       box carries no under-text (the aria keeps the scope words). */
    expect(screen.queryByText("Searches names, notes and content")).toBeNull();
  });
});
