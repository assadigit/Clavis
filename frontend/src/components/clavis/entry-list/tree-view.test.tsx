/**
 * CLAVIS — tree view tests (v1.18.0, DECISIONS §61): the tree renders in
 * the empty-query All view with ARIA tree semantics, folders and groups
 * expand/collapse (chevron, row click, keyboard), Up/Down walk the rows,
 * read-only hides every grip, and any query flattens back to today's
 * ranked list. Fake data only (FAKE-* values). Wails runtime mocked.
 *
 * The pointer-drag itself is jsdom-untestable (dnd-kit needs real rects);
 * the drop rules are pinned headlessly in tree.test.ts and the handler
 * here is one thin resolveDrop+call — the real-browser harness round and
 * the owner's smoke test carry the visual verification.
 */
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { EntryList } from "../entry-list";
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

function setup(opts: { query?: string; view?: "all" | "category" | "pinned"; readOnly?: boolean } = {}) {
  const call = vi.fn(async () => ({ ok: true, status: 200 })) as unknown as CallFn;
  const onSelect = vi.fn();
  const view =
    opts.view === "category"
      ? ({ view: "category", categoryId: "w" } as const)
      : opts.view === "pinned"
        ? ({ view: "pinned" } as const)
        : ({ view: "all" } as const);
  render(
    <EntryList
      state={state()}
      query={opts.query ?? ""}
      setQuery={() => {}}
      filter={view}
      selection={null}
      onSelect={onSelect}
      onCreate={() => {}}
      onOpenSettings={() => {}}
      readOnly={opts.readOnly ?? false}
      copyEntry={vi.fn(async () => true)}
      togglePin={() => {}}
      call={call}
    />
  );
  return { call, onSelect };
}

describe("the tree view (empty query, All view)", () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(() => cleanup());

  it("renders the ARIA tree: folder, group, and member treeitems with levels; members under the group", () => {
    setup();
    const tree = screen.getByRole("tree", { name: "Entries tree" });
    const items = within(tree).getAllByRole("treeitem");
    /* c1 folder(1) → g1(1, inside c1's segment depth1) → i1,i2 members(2) → i1,i2 loose(1) →
       w(1) → srv(2) → g3(2) → i3(3)? no: srv entries at depth 2 → i3 level 3? depth 2 → level 3. */
    const names = items.map((el) => el.textContent ?? "");
    expect(names.some((n) => n.includes("Credentials"))).toBe(true);
    expect(names.some((n) => n.includes("FAKE GitHub token"))).toBe(true);
    const c1 = items.find((el) => (el.textContent ?? "").includes("Credentials") && el.getAttribute("aria-level") === "1")!;
    expect(c1.getAttribute("aria-expanded")).toBe("true");
    expect(c1.getAttribute("aria-level")).toBe("1");
    const g1 = items.find((el) => (el.textContent ?? "").includes("FAKE Sedanama credentials"))!;
    expect(g1.getAttribute("aria-level")).toBe("2");
    /* the group's two members sit at level 3 (folder 1 → group 2 → member 3). */
    const member = items.find((el) => el.id === "clavis-list-row-2")!;
    expect(member.getAttribute("aria-level")).toBe("3");
  });

  it("collapses a folder by clicking its row and brings it back via the chevron", async () => {
    const user = userEvent.setup();
    setup();
    expect(screen.getAllByRole("treeitem").length).toBeGreaterThan(6);
    /* the folder row itself (its treeitem, level 1 — the item meta lines
       carry "Credentials" too, so the name text alone is ambiguous). */
    const c1 = screen
      .getAllByRole("treeitem")
      .find((el) => (el.textContent ?? "").includes("Credentials") && el.getAttribute("aria-level") === "1")!;
    await user.click(c1);
    expect(screen.getAllByRole("treeitem").length).toBe(5); // c1, w, srv, g3, (i3 hidden under srv? no—srv expanded) → c1 collapsed leaves w, srv, g3, i3
    const chevron = screen.getByRole("button", { name: "Expand Credentials" });
    await user.click(chevron);
    expect(screen.getAllByRole("treeitem").length).toBeGreaterThan(6);
  });

  it("collapses a group by its chevron (members hide, group row stays)", async () => {
    const user = userEvent.setup();
    setup();
    const before = screen.getAllByRole("treeitem").length;
    await user.click(screen.getByRole("button", { name: "Collapse FAKE Sedanama credentials" }));
    expect(screen.getAllByRole("treeitem").length).toBe(before - 2);
    await user.click(screen.getByRole("button", { name: "Expand FAKE Sedanama credentials" }));
    expect(screen.getAllByRole("treeitem").length).toBe(before);
  });

  it("keyboard: Up/Down walk rows (entries select, folders focus), ArrowRight/Left toggle, Enter selects", async () => {
    const user = userEvent.setup();
    const { onSelect } = setup();
    const tree = screen.getByRole("tree");
    tree.focus();
    /* from nothing selected: first Down lands on the first row (Credentials folder) —
       focus moves, no entry selection. */
    await user.keyboard("{ArrowDown}");
    expect(onSelect).not.toHaveBeenCalled();
    /* second Down lands on the group row (depth-1 segment) → selects it. */
    await user.keyboard("{ArrowDown}");
    expect(onSelect).toHaveBeenCalledWith({ kind: "group", id: "g1" });
    /* the group is expanded; collapse it with ArrowLeft, expand with ArrowRight. */
    const before = screen.getAllByRole("treeitem").length;
    await user.keyboard("{ArrowLeft}");
    expect(screen.getAllByRole("treeitem").length).toBe(before - 2);
    await user.keyboard("{ArrowRight}");
    expect(screen.getAllByRole("treeitem").length).toBe(before);
    /* Enter on the focused entry re-selects it. */
    await user.keyboard("{Enter}");
    expect(onSelect).toHaveBeenCalledWith({ kind: "group", id: "g1" });
  });

  it("read-only hides every grip handle (no drag affordance)", () => {
    setup({ readOnly: true });
    expect(screen.queryAllByRole("button", { name: /^Drag / }).length).toBe(0);
    setup();
    expect(screen.getAllByRole("button", { name: /^Drag / }).length).toBeGreaterThan(0);
  });

  it("a category view roots at the folder (Work first, Servers nested, no Credentials rows)", () => {
    setup({ view: "category" });
    const items = screen.getAllByRole("treeitem");
    expect(items[0]!.textContent).toContain("Work");
    expect(items.some((el) => (el.textContent ?? "").includes("Credentials"))).toBe(false);
    expect(items.some((el) => (el.textContent ?? "").includes("FAKE Prod SSH"))).toBe(true);
  });
});

describe("the tree gives way to the flat list", () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(() => cleanup());

  it("any query flattens to today's ranked list (role list, not tree)", () => {
    setup({ query: "gh" });
    expect(screen.queryByRole("tree")).toBeNull();
    const list = screen.getByRole("list", { name: "Entries" });
    expect(within(list).getAllByRole("listitem").length).toBe(1); // "gh" matches GitHub token
  });

  it("non-tree views keep the flat list even with an empty query", () => {
    setup({ query: "", view: "pinned" });
    expect(screen.queryByRole("tree")).toBeNull();
    expect(screen.getByRole("list", { name: "Entries" })).toBeTruthy();
  });
});
