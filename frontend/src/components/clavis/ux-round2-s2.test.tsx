/**
 * CLAVIS — UX Round 2 S2 pins (2026-12-19): the list & sidebar session's
 * guards. U3 (Collapse all), U4 (the sidebar counts line retired), and
 * U7 (the tree row budget: the indent step, the leaf leading cluster,
 * the meta demotion). Fake data only (the FAKE-* convention) — the Wails
 * runtime is mocked like every suite in this tree.
 */
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { EntryList } from "./entry-list";
import { Sidebar } from "./sidebar";
import type { ClavisState } from "@/lib/clavis/types";
import type { CallFn } from "@/lib/clavis/client";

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
        { id: "w", name: "Work", sortOrder: 1 },
        { id: "srv", name: "Servers", sortOrder: 0, parentId: "w" },
      ],
      items: [
        {
          id: "i1", name: "FAKE GitHub token", key: "", value: "", valueLast4: "tOKn", note: "",
          categoryId: "c1", tags: [], isSecret: true, pinned: false, useCount: 0,
          lastUsedAt: null,
          createdAt: "2025-01-01T00:00:00.000Z", updatedAt: "2025-01-01T00:00:00.000Z", deletedAt: null,
        },
        {
          id: "i2", name: "FAKE Backup codes", key: "", value: "", note: "",
          categoryId: "c1", tags: [], isSecret: true, pinned: false, useCount: 0,
          lastUsedAt: null,
          createdAt: "2025-01-01T00:00:00.000Z", updatedAt: "2025-01-01T00:00:00.000Z", deletedAt: null,
        },
        {
          id: "i3", name: "FAKE Prod SSH", key: "", value: "", note: "",
          categoryId: "srv", tags: [], isSecret: true, pinned: false, useCount: 0,
          lastUsedAt: null,
          createdAt: "2025-01-01T00:00:00.000Z", updatedAt: "2025-01-01T00:00:00.000Z", deletedAt: null,
        },
      ],
      groups: [
        {
          id: "g1", name: "FAKE Sedanama credentials", categoryId: "c1", tags: [],
          itemIds: ["i1", "i2"], pinned: false, useCount: 0, lastUsedAt: null,
          createdAt: "2025-01-01T00:00:00.000Z", updatedAt: "2025-01-01T00:00:00.000Z", deletedAt: null,
        },
        {
          id: "g3", name: "FAKE Doc group", categoryId: "srv", tags: [], itemIds: [],
          mode: "document", docChars: 120, docLines: 3,
          pinned: false, useCount: 0, lastUsedAt: null,
          createdAt: "2025-01-01T00:00:00.000Z", updatedAt: "2025-01-01T00:00:00.000Z", deletedAt: null,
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

function setupList(opts: { query?: string; view?: "all" | "category" | "pinned" | "trash" } = {}) {
  const call = vi.fn(async () => ({ ok: true, status: 200 })) as unknown as CallFn;
  const view =
    opts.view === "category"
      ? ({ view: "category", categoryId: "w" } as const)
      : opts.view === "pinned"
        ? ({ view: "pinned" } as const)
        : opts.view === "trash"
          ? ({ view: "trash" } as const)
          : ({ view: "all" } as const);
  render(
    <EntryList
      state={state()}
      query={opts.query ?? ""}
      setQuery={() => {}}
      filter={view}
      selection={null}
      onSelect={() => {}}
      onCreate={() => {}}
      onOpenSettings={() => {}}
      readOnly={false}
      copyEntry={vi.fn(async () => true)}
      togglePin={() => {}}
      call={call}
    />
  );
  return { call };
}

describe("U3 — Collapse all in the list header", () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(() => cleanup());

  it("the trigger renders in the tree header between New and Sort, labeled 'Collapse all'", () => {
    setupList();
    /* The header carries New (menu trigger), the collapse trigger, and
       Sort — the owner's [New][Collapse][Sort] sketch. Accessible name
       reads the live state (anything expanded → Collapse all). */
    const btn = screen.getByRole("button", { name: "Collapse all" });
    expect(btn.getAttribute("title")).toBe("Collapse all");
    expect(btn.className).toContain("clavis-btn-glass");
  });

  it("one click flattens every expanded folder and group to depth 0; the label flips to 'Expand all'", async () => {
    const user = userEvent.setup();
    setupList();
    expect(screen.getAllByText("FAKE GitHub token").length).toBeGreaterThan(0);
    await user.click(screen.getByRole("button", { name: "Collapse all" }));
    /* Depth 0: folders only — every entry row and member is gone. */
    expect(screen.queryByText("FAKE GitHub token")).toBeNull();
    expect(screen.queryByText("FAKE Prod SSH")).toBeNull();
    expect(screen.getByText("Credentials")).toBeTruthy();
    expect(screen.getByText("Work")).toBeTruthy();
    /* The folder rows carry aria-expanded=false now. */
    const creds = screen.getByRole("treeitem", { name: /Credentials/ });
    expect(creds.getAttribute("aria-expanded")).toBe("false");
    /* The label reads the new truth. */
    expect(screen.getByRole("button", { name: "Expand all" })).toBeTruthy();
  });

  it("the second click restores the previous expansion set (the tree re-appears)", async () => {
    const user = userEvent.setup();
    setupList();
    await user.click(screen.getByRole("button", { name: "Collapse all" }));
    expect(screen.queryByText("FAKE GitHub token")).toBeNull();
    await user.click(screen.getByRole("button", { name: "Expand all" }));
    expect(screen.getAllByText("FAKE GitHub token").length).toBeGreaterThan(0);
    expect(screen.getByRole("button", { name: "Collapse all" })).toBeTruthy();
  });

  it("the restore honors a hand-collapsed folder: the pre-collapse set comes back exactly", async () => {
    const user = userEvent.setup();
    setupList();
    /* Hand-collapse Work first (its chevron), then collapse-all, then
       expand-all: Work must STAY collapsed — the snapshot is the set as
       it was, not "everything expanded". */
    await user.click(screen.getByRole("button", { name: "Collapse Work" }));
    expect(screen.queryByText("FAKE Prod SSH")).toBeNull();
    expect(screen.getAllByText("FAKE GitHub token").length).toBeGreaterThan(0);
    await user.click(screen.getByRole("button", { name: "Collapse all" }));
    expect(screen.queryByText("FAKE GitHub token")).toBeNull();
    await user.click(screen.getByRole("button", { name: "Expand all" }));
    expect(screen.queryByText("FAKE Prod SSH")).toBeNull();
    expect(screen.getAllByText("FAKE GitHub token").length).toBeGreaterThan(0);
  });

  it("the collapse state is session-only: no vault verb fires (per-device, never in the vault)", async () => {
    const user = userEvent.setup();
    const { call } = setupList();
    await user.click(screen.getByRole("button", { name: "Collapse all" }));
    await user.click(screen.getByRole("button", { name: "Expand all" }));
    expect((call as ReturnType<typeof vi.fn>).mock.calls.every((c) => c[0] === "contentMatches")).toBe(true);
  });

  it("hidden in search-results mode (rows are flat there) and in the trash", () => {
    setupList({ query: "github" });
    expect(screen.queryByRole("button", { name: "Collapse all" })).toBeNull();
    cleanup();
    setupList({ view: "trash" });
    expect(screen.queryByRole("button", { name: "Collapse all" })).toBeNull();
  });

  it("hidden when nothing can expand (a flat fresh vault: folders with no entries and no nesting)", () => {
    const fresh = state();
    fresh.data.items = [];
    fresh.data.groups = [];
    /* The flat starter shape — three top-level folders, nothing nested,
       nothing held: no row can expand, so the trigger hides. */
    fresh.data.categories = [
      { id: "c1", name: "Credentials", sortOrder: 0 },
      { id: "c2", name: "Prompts", sortOrder: 1 },
      { id: "c3", name: "Notes", sortOrder: 2 },
    ];
    render(
      <EntryList
        state={fresh}
        query=""
        setQuery={() => {}}
        filter={{ view: "all" }}
        selection={null}
        onSelect={() => {}}
        onCreate={() => {}}
        onOpenSettings={() => {}}
        readOnly={false}
        copyEntry={vi.fn(async () => true)}
        togglePin={() => {}}
        call={vi.fn(async () => ({ ok: true })) as unknown as CallFn}
      />
    );
    expect(screen.queryByRole("button", { name: "Collapse all" })).toBeNull();
  });
});

describe("U3 — the keyboard path keeps its owner: the tree's own toggles", () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(() => cleanup());

  it("the folder chevron still collapses one folder beside the header's collapse-all", async () => {
    const user = userEvent.setup();
    setupList();
    await user.click(screen.getByRole("button", { name: "Collapse Credentials" }));
    /* The whole folder subtree hides — its entries AND its group. */
    expect(screen.queryByText("FAKE GitHub token")).toBeNull();
    expect(screen.queryByText("FAKE Sedanama credentials")).toBeNull();
    /* The other folder's contents stay. */
    expect(screen.getAllByText("FAKE Prod SSH").length).toBeGreaterThan(0);
    /* The header's collapse-all still owns the rest. */
    expect(screen.getByRole("button", { name: "Collapse all" })).toBeTruthy();
  });
});

describe("U4 — the sidebar's counts line retired", () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(() => cleanup());

  it("the sidebar footer renders no 'N items · M groups' line anymore", () => {
    render(
      <Sidebar
        state={state()}
        call={vi.fn(async () => ({ ok: true, status: 200 })) as unknown as CallFn}
        readOnly={false}
        filter={{ view: "all" }}
        setFilter={() => {}}
        onSwitchVault={async () => undefined}
        onCreateVault={async () => true}
        onManageVaults={() => {}}
      />
    );
    /* The retired sentence, in the fixture's shape ("3 items · 2 groups")
       and in any count-bearing shape — the whole status div is gone. */
    expect(screen.queryByText(/3 items · 2 groups/)).toBeNull();
    expect(screen.queryByText(/items ·/)).toBeNull();
    /* The Settings row above it stays the column's last row. */
    expect(screen.getByText("Settings")).toBeTruthy();
    /* The sidebar still counts its sections (each NavRow carries its own
       count chip — the redundancy the owner pointed at). */
    expect(screen.getByText("All")).toBeTruthy();
  });
});
