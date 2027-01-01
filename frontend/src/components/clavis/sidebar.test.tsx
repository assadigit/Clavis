/**
 * CLAVIS — sidebar hierarchy tests (v1.4.0, DECISIONS.md §41): the category
 * tree renders nested, collapses via the chevron, filters on click, and the
 * per-category menu creates subcategories / deletes with the lift-up hint.
 * Fake data only (FAKE-* values). Wails runtime mocked.
 */
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Sidebar } from "./sidebar";
import type { ClavisState } from "@/lib/clavis/types";
import type { CallFn } from "@/lib/clavis/client";
import type { ListFilter } from "./app-types";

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
      categories: [
        { id: "c1", name: "Credentials", sortOrder: 0 },
        { id: "p", name: "Projects", sortOrder: 1 },
        { id: "h", name: "Hibana", sortOrder: 2, parentId: "p" },
        { id: "y", name: "Younblock", sortOrder: 3, parentId: "p" },
      ],
      items: [
        {
          id: "fake-item-1", name: "FAKE GitHub token", key: "GITHUB_TOKEN", value: "",
          valueLast4: "tOKn", note: "", categoryId: "c1", tags: [],
          isSecret: true, pinned: false, useCount: 3,
          lastUsedAt: "2025-01-02T00:00:00.000Z",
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

function setup(filter: ListFilter = { view: "all" }) {
  const call = vi.fn(async (action: string) => {
    if (action === "createCategory") return { ok: true, status: 200, id: "new-cat" };
    return { ok: true, status: 200 };
  }) as unknown as CallFn;
  const setFilter = vi.fn();
  render(
    <Sidebar state={state()} call={call} readOnly={false} filter={filter} setFilter={setFilter} />,
  );
  return { call, setFilter };
}

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("Sidebar category tree", () => {
  it("renders the capped flat folder list (hh.png: ≤5 rows, favorites/most-used), chevron only on parents with children", () => {
    setup();
    expect(screen.getByText("Projects")).toBeTruthy();
    expect(screen.getByText("Hibana")).toBeTruthy();
    expect(screen.getByText("Younblock")).toBeTruthy();
    /* The parent carries the chevron; leaves carry none. */
    expect(screen.getByRole("button", { name: "Collapse Projects" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Collapse Hibana" })).toBeNull();
  });

  it("shows subtree counts on parents (own + descendants)", () => {
    setup();
    /* Projects itself has no direct entries; Hibana's one entry must roll up. */
    const row = screen.getByText("Projects").closest("button");
    expect(row?.textContent).toContain("1");
    const leaf = screen.getByText("Hibana").closest("button");
    expect(leaf?.textContent).toContain("1");
  });

  it("the chevron flips the tree's expand state (hh.png: the flat sidebar rows stay)", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    setup();
    const chevron = screen.getByRole("button", { name: "Collapse Projects" });
    await user.click(chevron);
    /* The flat list keeps its rows; only the expand state flips (the
       main tree view owns the collapse). */
    expect(screen.getByText("Hibana")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Expand Projects" })).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Expand Projects" }));
    expect(screen.getByText("Hibana")).toBeTruthy();
  });

  it("clicking a subcategory filters the list by it", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const { setFilter } = setup();
    await user.click(screen.getByText("Hibana"));
    expect(setFilter).toHaveBeenCalledWith({ view: "category", categoryId: "h" });
  });

  it("New subcategory creates inside the parent (createCategory with parentId)", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const { call } = setup();
    await user.click(screen.getByTitle("Folder options for Projects"));
    await user.click(screen.getByText("New subfolder"));
    expect(screen.getByText("Inside “Projects”")).toBeTruthy();
    await user.type(screen.getByLabelText("Folder name"), "Clavis");
    await user.click(screen.getByRole("button", { name: "Add" }));
    // UX Round 17 D5: the folder editor's icon pair rides the create ("" = no pick).
    expect(call).toHaveBeenCalledWith("createCategory", { name: "Clavis", parentId: "p", icon: "", iconName: "" });
  });

  it("the plain + button creates a top-level category (parentId null)", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const { call } = setup();
    await user.click(screen.getByRole("button", { name: "Add folder" }));
    await user.type(screen.getByLabelText("Folder name"), "Servers");
    await user.click(screen.getByRole("button", { name: "Add" }));
    expect(call).toHaveBeenCalledWith("createCategory", { name: "Servers", parentId: null, icon: "", iconName: "" });
  });

  it("delete on a parent warns that subcategories move up, then calls deleteCategory", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const { call } = setup();
    await user.click(screen.getByTitle("Folder options for Projects"));
    expect(
      screen.getByText("Subfolders move up one level; entries stay, unfiled."),
    ).toBeTruthy();
    await user.click(screen.getByText("Delete"));
    expect(call).toHaveBeenCalledWith("deleteCategory", { id: "p" });
  });
});

/* -------- v1.11.0 (DECISIONS.md §51): folder pin toggle -------- */

describe("Sidebar folder pin toggle (v1.11.0 §51)", () => {
  it("pins a folder via setCategoryPinned", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const call = vi.fn(async () => ({ ok: true, status: 200 })) as unknown as CallFn;
    render(
      <Sidebar state={state()} call={call} readOnly={false} filter={{ view: "all" }} setFilter={vi.fn()} />,
    );
    const toggle = screen.getByRole("switch", { name: "Pin Projects" });
    expect(toggle.getAttribute("aria-checked")).toBe("false");
    await user.click(toggle);
    expect(call).toHaveBeenCalledWith("setCategoryPinned", { id: "p", pinned: true });
  });

  it("shows a pinned folder as checked and unpins with pinned: false", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const s = state();
    s.data.categories[1].pinned = true; // Projects pinned
    const call = vi.fn(async () => ({ ok: true, status: 200 })) as unknown as CallFn;
    render(
      <Sidebar state={s} call={call} readOnly={false} filter={{ view: "all" }} setFilter={vi.fn()} />,
    );
    const toggle = screen.getByRole("switch", { name: "Unpin Projects" });
    expect(toggle.getAttribute("aria-checked")).toBe("true");
    await user.click(toggle);
    expect(call).toHaveBeenCalledWith("setCategoryPinned", { id: "p", pinned: false });
  });

  it("read-only hides the pin toggles", () => {
    render(
      <Sidebar state={state()} call={vi.fn()} readOnly filter={{ view: "all" }} setFilter={vi.fn()} />,
    );
    expect(screen.queryByRole("switch", { name: "Pin Projects" })).toBeNull();
  });
});

/* -------- v1.6.0 (DECISIONS §44): the Shared view row -------- */

describe("Sidebar shared credentials view (v1.6.0)", () => {
  function sharedState(): ClavisState {
    const s = state();
    s.data.items[0].shared = true;
    return s;
  }

  it("shows the Shared row with the shared-item count", () => {
    const call = vi.fn(async () => ({ ok: true, status: 200 })) as unknown as CallFn;
    render(
      <Sidebar state={sharedState()} call={call} readOnly={false} filter={{ view: "all" }} setFilter={vi.fn()} />,
    );
    const row = screen.getByText("Shared").closest("button");
    expect(row?.textContent).toContain("1");
  });

  it("clicking Shared filters the list to the shared view", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const call = vi.fn(async () => ({ ok: true, status: 200 })) as unknown as CallFn;
    const setFilter = vi.fn();
    render(
      <Sidebar state={sharedState()} call={call} readOnly={false} filter={{ view: "all" }} setFilter={setFilter} />,
    );
    await user.click(screen.getByText("Shared"));
    expect(setFilter).toHaveBeenCalledWith({ view: "shared" });
  });
});

/* -------- v1.23.0 (the vault round): the create-verb thread (the harness
   round's find #3 — the switcher's New vault… used to close the dialog and
   pretend success with no verb wired; the thread is pinned here) -------- */

describe("Sidebar vault create thread (v1.23.0)", () => {
  it("threads the switcher's New vault… into the parent's create verb", async () => {
    const onCreateVault = vi.fn().mockResolvedValue(true);
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const call = vi.fn(async () => ({ ok: true, status: 200 })) as unknown as CallFn;
    render(
      <Sidebar
        state={state()}
        call={call}
        readOnly={false}
        filter={{ view: "all" }}
        setFilter={vi.fn()}
        onCreateVault={onCreateVault}
      />,
    );
    await user.click(screen.getByTestId("vault-switcher-row"));
    const menu = await screen.findByTestId("vault-switcher-menu");
    const newVault = [...menu.querySelectorAll('[role="menuitem"]')].find(
      (el) => el.textContent?.includes("New vault…"),
    ) as HTMLElement;
    await user.click(newVault);
    const input = await screen.findByLabelText("Vault name");
    await user.type(input, "Journal");
    await user.click(screen.getByRole("button", { name: "Create vault" }));
    expect(onCreateVault).toHaveBeenCalledWith("Journal");
    // The dialog closed only on the verb's success.
    await waitFor(() => expect(screen.queryByLabelText("Vault name")).toBeNull());
  });
});
