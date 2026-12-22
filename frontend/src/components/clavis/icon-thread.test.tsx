/**
 * CLAVIS — §128 W5 icon-thread tests: the picked emoji (the mobile's §88
 * field) renders in the lead tile at the row sites and both editors'
 * pickers set/clear/save it. Fake data only (FAKE-* values). Wails runtime
 * + downloadExport mocked (the in-file pattern of tree-view.test.tsx).
 *
 * The pointer-drag sites (sortable rows) are jsdom-untestable as drags;
 * their LEAD RENDER is the same conditional the flat rows pin here.
 */
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { EntryTile } from "./icons";
import { EntryListRow } from "./entry-list/entry-list-row";
import { EntryList } from "./entry-list";
import { ItemEditor } from "./item-editor";
import { GroupEditor } from "./group-editor";
import type { ClavisState, Group, Item } from "@/lib/clavis/types";
import type { CallFn } from "@/lib/clavis/client";

vi.mock("@wailsio/runtime", () => ({
  Call: { ByName: vi.fn(async () => ({})) },
  Events: { On: vi.fn(() => () => {}) },
}));

/* ---- fake data (FAKE-* only) ---- */

function fakeItem(over: Partial<Item> = {}): Item {
  return {
    id: "fake-item-1",
    name: "FAKE GitHub token",
    key: "",
    value: "",
    note: "",
    categoryId: "c1",
    tags: [],
    isSecret: true,
    pinned: false,
    useCount: 0,
    lastUsedAt: null,
    createdAt: "2025-01-01T00:00:00.000Z",
    updatedAt: "2025-01-01T00:00:00.000Z",
    deletedAt: null,
    ...over,
  };
}

function fakeGroup(over: Partial<Group> = {}): Group {
  return {
    id: "fake-group-1",
    name: "FAKE Deploy set",
    categoryId: "c1",
    tags: [],
    itemIds: [],
    pinned: false,
    useCount: 0,
    lastUsedAt: null,
    createdAt: "2025-01-01T00:00:00.000Z",
    updatedAt: "2025-01-01T00:00:00.000Z",
    deletedAt: null,
    ...over,
  };
}

function state(items: Item[] = [fakeItem()], groups: Group[] = []): ClavisState {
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

function rowFor(it: Item) {
  return {
    kind: "item" as const,
    id: it.id,
    name: it.name,
    meta: "",
    isSecret: it.isSecret,
    pinned: false,
    shared: 0,
    icon: it.icon,
  };
}

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

/* ---- (a) the tile itself ---- */

describe("§128 W5 EntryTile icon", () => {
  it("renders the picked emoji inside the tile, the type glyph when absent", () => {
    const { container } = render(<EntryTile kind="item" isSecret={true} icon="🔑" />);
    const tile = container.querySelector(".clavis-icon-tile");
    expect(tile).not.toBeNull();
    const emoji = tile?.querySelector(".clavis-icon-emoji");
    expect(emoji?.textContent).toBe("🔑");

    /* Absent icon → today's type icon, byte-for-byte (the svg glyph). */
    const { container: bare } = render(<EntryTile kind="item" isSecret={true} />);
    const bareTile = bare.querySelector(".clavis-icon-tile");
    expect(bareTile?.querySelector(".clavis-icon-emoji")).toBeNull();
    expect(bareTile?.querySelector("svg")).not.toBeNull();
  });
});

/* ---- (b, c) two row sites thread it ---- */

describe("§128 W5 row sites thread the icon", () => {
  it("the flat list row (EntryListRow) renders the emoji lead", () => {
    const it = fakeItem({ icon: "🔑" });
    const { container } = render(
      <EntryListRow
        row={rowFor(it)}
        index={0}
        selected={false}
        readOnly={false}
        registerRef={() => {}}
        onSelect={() => {}}
        copyEntry={vi.fn(async () => true)}
        togglePin={() => {}}
      />,
    );
    expect(container.querySelector(".clavis-icon-tile .clavis-icon-emoji")?.textContent).toBe("🔑");
  });

  it("the tree row renders the emoji lead (the tree's item rows reuse EntryListRow)", () => {
    const it = fakeItem({ icon: "🔑" });
    const { container } = render(
      <EntryListRow
        row={rowFor(it)}
        index={0}
        selected={false}
        readOnly={false}
        registerRef={() => {}}
        onSelect={() => {}}
        copyEntry={vi.fn(async () => true)}
        togglePin={() => {}}
        tree={{ level: 2, indent: 24 }}
      />,
    );
    /* Same conditional markup through the tree hooks — the emoji still leads. */
    expect(container.querySelector('[role="treeitem"] .clavis-icon-emoji')?.textContent).toBe("🔑");
  });

  it("the whole flat list carries the item's icon from the state snapshot", async () => {
    const it = fakeItem({ icon: "\u{1F511}" });
    const call = vi.fn(async () => ({ ok: true, status: 200 })) as unknown as CallFn;
    const { container } = render(
      <EntryList
        state={state([it])}
        call={call}
        readOnly={false}
        selection={null}
        onSelect={() => {}}
        onCreate={() => {}}
        onOpenSettings={() => {}}
        copyEntry={vi.fn(async () => true)}
        togglePin={() => {}}
        setQuery={() => {}}
        filter={{ view: "all" }}
        /* Any query flattens the tree back to the ranked flat list. */
        query="FAKE"
      />,
    );
    await waitFor(() => {
      expect(container.querySelector(".clavis-icon-emoji")?.textContent).toBe("\u{1F511}");
    });
  });
});

/* ---- (d, e, f) the editors' pickers set / clear the draft ---- */

describe("§128 W5 editors' icon pickers", () => {
  it("the item editor's picker sets the draft icon (shown in the header tile)", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const it = fakeItem();
    const st = state([it]);
    const call = vi.fn(async (action: string) => {
      if (action === "getValue") return { ok: true, status: 200, value: "FAKE-VALUE-1234567890" };
      return { ok: true, status: 200 };
    }) as unknown as CallFn;
    const { container } = render(
      <ItemEditor
        mode="edit"
        state={st}
        call={call}
        readOnly={false}
        item={it}
        onDone={vi.fn()}
        onSelectEntry={vi.fn()}
        deleteEntry={vi.fn()}
        onCancelCreate={vi.fn()}
      />,
    );
    /* S7: the inline EDIT form has no Name textbox any more — the loaded
       form speaks through its heading (the click-to-edit title). */
    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "FAKE GitHub token" })).toBeTruthy();
    });

    await user.click(screen.getByRole("button", { name: "Icon" }));
    await waitFor(() => expect(screen.getByRole("tab", { name: "Smileys" })).toBeTruthy());
    await user.click(screen.getByRole("option", { name: "grinning face emoji" }));

    /* The pick lands in the draft — the header tile now shows the emoji. */
    await waitFor(() => {
      expect(container.querySelector(".clavis-icon-tile[data-lg='true'] .clavis-icon-emoji")?.textContent).toBe("😀");
    });
  });

  it("the group editor's picker sets the draft icon (shown in the header tile)", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const g = fakeGroup();
    const st = state([fakeItem()], [g]);
    const call = vi.fn(async () => ({ ok: true, status: 200 })) as unknown as CallFn;
    const { container } = render(
      <GroupEditor
        mode="edit"
        state={st}
        call={call}
        readOnly={false}
        group={g}
        onDone={vi.fn()}
        onSelectEntry={vi.fn()}
        deleteEntry={vi.fn()}
        onCancelCreate={vi.fn()}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Icon" }));
    await waitFor(() => expect(screen.getByRole("tab", { name: "Smileys" })).toBeTruthy());
    await user.click(screen.getByRole("option", { name: "grinning face emoji" }));
    await waitFor(() => {
      expect(container.querySelector(".clavis-icon-tile[data-lg='true'] .clavis-icon-emoji")?.textContent).toBe("😀");
    });
  });

  it("the clear affordance (UX Round 5 U53's unified panel) removes a picked icon back to the type glyph", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const it = fakeItem({ icon: "🔑" });
    const st = state([it]);
    const call = vi.fn(async (action: string) => {
      if (action === "getValue") return { ok: true, status: 200, value: "FAKE-VALUE-1234567890" };
      return { ok: true, status: 200 };
    }) as unknown as CallFn;
    const { container } = render(
      <ItemEditor
        mode="edit"
        state={st}
        call={call}
        readOnly={false}
        item={it}
        onDone={vi.fn()}
        onSelectEntry={vi.fn()}
        deleteEntry={vi.fn()}
        onCancelCreate={vi.fn()}
      />,
    );
    await waitFor(() => {
      /* The pre-picked phone icon shows first (§88 carried). */
      expect(container.querySelector(".clavis-icon-tile[data-lg='true'] .clavis-icon-emoji")?.textContent).toBe("🔑");
    });

    await user.click(screen.getByRole("button", { name: "Icon" }));
    /* UX Round 5 (U53): the unified panel's one clear — "Remove icon"
       (the retired "None" was the emoji panel's own label). */
    await user.click(screen.getByRole("button", { name: "Remove icon" }));
    await waitFor(() => {
      /* Cleared: no emoji span, the type glyph is back. */
      expect(container.querySelector(".clavis-icon-tile[data-lg='true'] .clavis-icon-emoji")).toBeNull();
      expect(container.querySelector(".clavis-icon-tile[data-lg='true'] svg")).not.toBeNull();
    });
  });
});

/* ---- (g, h, i) the save payloads carry it ---- */

describe("§128 W5 save payloads carry the icon", () => {
  it("updateItem's patch carries the picked icon (mocked dispatch capture)", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const it = fakeItem();
    const st = state([it]);
    const call = vi.fn(async (action: string) => {
      if (action === "getValue") return { ok: true, status: 200, value: "FAKE-VALUE-1234567890" };
      return { ok: true, status: 200 };
    }) as unknown as CallFn;
    render(
      <ItemEditor
        mode="edit"
        state={st}
        call={call}
        readOnly={false}
        item={it}
        onDone={vi.fn()}
        onSelectEntry={vi.fn()}
        deleteEntry={vi.fn()}
        onCancelCreate={vi.fn()}
      />,
    );
    /* S7: the inline EDIT form has no Name textbox any more — the loaded
       form speaks through its heading (the click-to-edit title). */
    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "FAKE GitHub token" })).toBeTruthy();
    });

    await user.click(screen.getByRole("button", { name: "Icon" }));
    await waitFor(() => expect(screen.getByRole("tab", { name: "Smileys" })).toBeTruthy());
    await user.click(screen.getByRole("option", { name: "grinning face emoji" }));
    /* U23 (UX Round 3 S1): the emoji pick is a DISCRETE control — the
       compact save-confirm fires; its Save runs the same save() path. */
    const confirm = await screen.findByRole("dialog", { name: "Save changes?" });
    await user.click(within(confirm).getByRole("button", { name: "Save" }));

    await waitFor(() => {
      const update = vi.mocked(call).mock.calls.find((c) => (c[0] as string) === "updateItem");
      expect(update).toBeTruthy();
      expect((update?.[1] as { patch: { icon?: string } }).patch.icon).toBe("😀");
    });
  });

  it("createItem's input carries the picked icon (create mode)", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const st = state();
    const call = vi.fn(async () => ({ ok: true, status: 200, id: "fake-new-1" })) as unknown as CallFn;
    render(
      <ItemEditor
        mode="create"
        state={st}
        call={call}
        readOnly={false}
        onDone={vi.fn()}
        onSelectEntry={vi.fn()}
        deleteEntry={vi.fn()}
        onCancelCreate={vi.fn()}
      />,
    );

    await user.type(screen.getByRole("textbox", { name: "Name" }), "FAKE New thing");
    await user.click(screen.getByRole("button", { name: "Icon" }));
    await waitFor(() => expect(screen.getByRole("tab", { name: "Smileys" })).toBeTruthy());
    await user.click(screen.getByRole("option", { name: "grinning face emoji" }));

    await user.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => {
      const create = vi.mocked(call).mock.calls.find((c) => (c[0] as string) === "createItem");
      expect(create).toBeTruthy();
      expect((create?.[1] as { input: { icon?: string } }).input.icon).toBe("😀");
    });
  });

  it("createGroup's input carries the picked icon (create mode)", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const st = state();
    const call = vi.fn(async () => ({ ok: true, status: 200, id: "fake-new-g" })) as unknown as CallFn;
    render(
      <GroupEditor
        mode="create"
        state={st}
        call={call}
        readOnly={false}
        onDone={vi.fn()}
        onSelectEntry={vi.fn()}
        deleteEntry={vi.fn()}
        onCancelCreate={vi.fn()}
      />,
    );

    await user.type(screen.getByRole("textbox", { name: "Name" }), "FAKE New group");
    await user.click(screen.getByRole("button", { name: "Icon" }));
    await waitFor(() => expect(screen.getByRole("tab", { name: "Smileys" })).toBeTruthy());
    await user.click(screen.getByRole("option", { name: "grinning face emoji" }));

    /* Create mode's primary button speaks the verb, not "Save". */
    await user.click(screen.getByRole("button", { name: "Create group" }));
    await waitFor(() => {
      const create = vi.mocked(call).mock.calls.find((c) => (c[0] as string) === "createGroup");
      expect(create).toBeTruthy();
      expect((create?.[1] as { input: { icon?: string } }).input.icon).toBe("😀");
    });
  });
});
