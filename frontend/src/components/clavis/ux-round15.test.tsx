/**
 * CLAVIS — UX Round 15 pins (2026-12-26, the owner's correction round;
 * docs/specs/ux-round-15.md is the contract).
 *
 * M2 — the row context menu, BEHAVIOR pins (the round-14 A7 "pins" were
 * source-text regexes; the owner's report proved the wiring wrong in the
 * real app — the clipped menu, the rename detour). These render the real
 * Manager and click the real things:
 *   - right-click a row → the menu opens; Remove rides the delete seam;
 *   - Rename swaps the ROW itself for an input (Enter commits through
 *     updateItem/updateGroup/renameCategory, Escape cancels, empty is
 *     refused) — folders included, and folders speak no "Open" item;
 *   - the viewport clamp: the menu flips above a bottom-edge pointer
 *     (the A7 bug — the panel measured a ref that never attached, so
 *     the flip never ran; mocked offsets make the math observable).
 */
import { describe, expect, it, vi, beforeEach } from "vitest";
import { cleanup, render, screen, fireEvent, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Manager } from "./manager";
import { RowContextMenu } from "./entry-list/row-context-menu";
import type { ClavisState } from "@/lib/clavis/types";
import type { CallFn } from "@/lib/clavis/client";
import type { ListFilter, Selection } from "./app-types";

vi.mock("@wailsio/runtime", () => ({
  Call: { ByName: vi.fn(async () => ({})) },
  Events: { On: vi.fn(() => () => {}) },
}));

vi.mock("sonner", () => ({
  Toaster: () => null,
  toast: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn(), dismiss: vi.fn() }),
}));

/* ---- fake data (FAKE-* only) ---- */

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

function setup() {
  const call = vi.fn(async (action: string) => {
    if (action === "getValue") return { ok: true, status: 200, value: "FAKE-VALUE-1234567890" };
    if (action === "deleteCategory") return { ok: true, status: 200, undoToken: "fake-cat-token" };
    return { ok: true, status: 200 };
  }) as unknown as CallFn;
  const deleteEntry = vi.fn();
  render(
    <Manager
      state={state()}
      call={call}
      readOnly={false}
      filter={{ view: "all" } as ListFilter}
      setFilter={vi.fn()}
      query=""
      setQuery={vi.fn()}
      selection={null as Selection | null}
      setSelection={vi.fn()}
      creating={null}
      setCreating={vi.fn()}
      onHide={vi.fn()}
      deleteEntry={deleteEntry}
    />,
  );
  return { call, deleteEntry };
}

/** The row div that carries the delegated identity (data-clavis-*). A
 *  name can appear TWICE (a member item renders under its group too, a
 *  folder's name rides the sidebar as well) — only the main-list rows
 *  carry the clavis-list-row id, and duplicates share the identity. */
function rowOf(name: string): HTMLElement {
  const hits = screen
    .getAllByText(name)
    .map((el) => el.closest('[id^="clavis-list-row-"]'))
    .filter((el): el is HTMLElement => el instanceof HTMLElement);
  if (hits.length < 1) throw new Error(`no row for ${name}`);
  return hits[0];
}

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("UX Round 15 M2 — the row context menu (behavior, not source regexes)", () => {
  it("right-click an ITEM row → Open/Rename/Remove; Remove rides the delete seam", async () => {
    const { deleteEntry } = setup();
    const row = rowOf("FAKE GitHub token");
    expect(row.getAttribute("data-clavis-kind")).toBe("item");
    fireEvent.contextMenu(row, { clientX: 300, clientY: 200 });
    const menu = await screen.findByRole("menu");
    expect(menu.textContent).toContain("Open");
    expect(menu.textContent).toContain("Rename");
    expect(menu.textContent).toContain("Remove");
    fireEvent.click(within(menu).getByText("Remove"));
    await waitFor(() => {
      expect(deleteEntry).toHaveBeenCalledWith("item", "fake-item-1");
    });
  });

  it("Rename edits the ROW in place — an input inside the row, Enter commits updateItem", async () => {
    const { call } = setup();
    const user = userEvent.setup();
    const row = rowOf("FAKE GitHub token");
    fireEvent.contextMenu(row, { clientX: 300, clientY: 200 });
    const menu = await screen.findByRole("menu");
    /* fireEvent (not userEvent) for the menu trigger: userEvent's
       post-click focus restoration blurs the just-autoFocused rename
       input and the blur-commit would fire before the test can type
       (the sidebar's own U39 tests use the same care). */
    fireEvent.click(within(menu).getByText("Rename"));
    /* The input renders INSIDE the row itself (the owner's ask — no
       detour through the detail title). */
    const input = await screen.findByRole("textbox", { name: "Rename" });
    expect(input.closest('[id^="clavis-list-row-"]')).not.toBeNull();
    await user.type(input, "X{Enter}");
    await waitFor(() => {
      expect(call).toHaveBeenCalledWith("updateItem", {
        id: "fake-item-1",
        patch: { name: "FAKE GitHub tokenX" },
      });
    });
  });

  it("a GROUP row's rename commits updateGroup (the same input, the group's own verb)", async () => {
    const { call } = setup();
    const user = userEvent.setup();
    const row = rowOf("FAKE Deploy set");
    expect(row.getAttribute("data-clavis-kind")).toBe("group");
    fireEvent.contextMenu(row, { clientX: 300, clientY: 200 });
    const menu = await screen.findByRole("menu");
    /* fireEvent (not userEvent) for the menu trigger: userEvent's
       post-click focus restoration blurs the just-autoFocused rename
       input and the blur-commit would fire before the test can type
       (the sidebar's own U39 tests use the same care). */
    fireEvent.click(within(menu).getByText("Rename"));
    const input = await screen.findByRole("textbox", { name: "Rename" });
    await user.type(input, "2{Enter}");
    await waitFor(() => {
      expect(call).toHaveBeenCalledWith("updateGroup", {
        id: "fake-group-1",
        patch: { name: "FAKE Deploy set2" },
      });
    });
  });

  it("a FOLDER row joins the menu: Rename/Remove only (no Open), Remove rides deleteCategory", async () => {
    const { call } = setup();
    const user = userEvent.setup();
    const row = rowOf("Credentials");
    expect(row.getAttribute("data-clavis-kind")).toBe("folder");
    fireEvent.contextMenu(row, { clientX: 300, clientY: 200 });
    const menu = await screen.findByRole("menu");
    expect(menu.textContent).toContain("Rename");
    expect(menu.textContent).toContain("Remove");
    expect(menu.textContent).not.toContain("Open");
    /* Rename: the input commits through the sidebar's own verb (the
       static mock state never re-renders the tree — the verb call is the
       commit's proof; the real app refreshes state from the reply). */
    fireEvent.click(within(menu).getByText("Rename"));
    const input = await screen.findByRole("textbox", { name: "Rename" });
    await user.type(input, "s{Enter}");
    await waitFor(() => {
      expect(call).toHaveBeenCalledWith("renameCategory", { id: "c1", name: "Credentialss" });
    });
    /* Then Remove on the same row: the category delete verb. */
    fireEvent.contextMenu(rowOf("Credentials"), { clientX: 300, clientY: 200 });
    const menu2 = await screen.findByRole("menu");
    fireEvent.click(within(menu2).getByText("Remove"));
    await waitFor(() => {
      expect(call).toHaveBeenCalledWith("deleteCategory", { id: "c1" });
    });
  });

  it("Escape cancels the rename; an empty name is refused (no verb, the error toast)", async () => {
    const { call } = setup();
    const user = userEvent.setup();
    const row = rowOf("FAKE GitHub token");
    fireEvent.contextMenu(row, { clientX: 300, clientY: 200 });
    const menu = await screen.findByRole("menu");
    /* fireEvent (not userEvent) for the menu trigger: userEvent's
       post-click focus restoration blurs the just-autoFocused rename
       input and the blur-commit would fire before the test can type
       (the sidebar's own U39 tests use the same care). */
    fireEvent.click(within(menu).getByText("Rename"));
    const input = await screen.findByRole("textbox", { name: "Rename" });
    await user.type(input, "{Escape}");
    expect(screen.queryByRole("textbox", { name: "Rename" })).toBeNull();
    expect(call).not.toHaveBeenCalledWith("updateItem", expect.anything());

    fireEvent.contextMenu(rowOf("FAKE GitHub token"), { clientX: 300, clientY: 200 });
    const menu2 = await screen.findByRole("menu");
    fireEvent.click(within(menu2).getByText("Rename"));
    const input2 = await screen.findByRole("textbox", { name: "Rename" });
    await user.clear(input2);
    await user.type(input2, "  {Enter}");
    await waitFor(() => {
      expect(screen.queryByRole("textbox", { name: "Rename" })).toBeNull();
    });
    expect(call).not.toHaveBeenCalledWith("updateItem", expect.anything());
    const { toast } = await import("sonner");
    expect(toast.error).toHaveBeenCalled();
  });
});

describe("UX Round 15 M3 — the owner's delete rule (every deletion carries UNDO)", () => {
  it("a FOLDER delete via the sidebar's ⋯ menu shows the UNDO toast (close button, 5s)", async () => {
    const { call } = setup();
    const user = userEvent.setup();
    /* The sidebar's folder row ⋯ menu → Delete. */
    const menuTrigger = await screen.findByTitle("Folder options for Credentials");
    await user.click(menuTrigger);
    const deleteItem = await screen.findByRole("menuitem", { name: "Delete" });
    await user.click(deleteItem);
    await waitFor(() => {
      expect(call).toHaveBeenCalledWith("deleteCategory", { id: "c1" });
    });
    const { toast } = await import("sonner");
    await waitFor(() => {
      expect(toast).toHaveBeenCalled();
    });
    const arg = (toast as unknown as { mock: { calls: unknown[][] } }).mock.calls.at(-1)!;
    expect(typeof arg[0]).toBe("string");
    expect(arg[0]).toContain("Credentials");
    const opts = arg[1] as { duration: number; closeButton: boolean; action: { label: string; onClick: () => void } };
    expect(opts.duration).toBe(5000);
    expect(opts.closeButton).toBe(true);
    expect(opts.action.label).toBe("Undo");
    /* The owner's rule, verified: the UNDO click rides the token. */
    opts.action.onClick();
    await waitFor(() => {
      expect(call).toHaveBeenCalledWith("undoDelete", { undoToken: "fake-cat-token" });
    });
  });
});

describe("UX Round 15 M2 — the context menu's viewport clamp (the A7 bug)", () => {
  it("flips ABOVE a bottom-edge pointer (the measure reads the attached ref now)", async () => {
    /* jsdom reports 0×0 — mock real offsets so the flip math runs with
       observable numbers: 768-high viewport (jsdom default), menu 96px
       tall, pointer at y=750. */
    const wSpy = vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(140);
    const hSpy = vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(96);
    try {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      render(
        <RowContextMenu x={vw - 10} y={vh - 18} onClose={() => undefined} ariaLabel="row menu">
          <button type="button">one</button>
        </RowContextMenu>,
      );
      const panel = await screen.findByRole("menu");
      const top = parseFloat(panel.style.top);
      /* Flipped above the pointer AND fully inside the viewport — the
         raw-pointer render (the A7 bug) would sit at vh-18 and clip. */
      expect(top).toBeLessThanOrEqual(vh - 96 - 8);
      expect(top).toBeGreaterThanOrEqual(8);
      const left = parseFloat(panel.style.left);
      expect(left).toBeLessThanOrEqual(vw - 140 - 8 + 1);
    } finally {
      wSpy.mockRestore();
      hSpy.mockRestore();
    }
  });
});
