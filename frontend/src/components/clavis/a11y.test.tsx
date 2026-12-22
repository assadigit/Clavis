/**
 * CLAVIS — a11y test (UI-audit round 1, Phase 12, F-016; tightened in
 * v1.3.1). Renders each major screen with fake data and runs axe-core
 * against the rendered container. Color-contrast is disabled here (jsdom
 * can't measure it; `scripts/check-contrast.mjs` owns that). Fails on any
 * other serious violation. Fake data only — no real secrets. Wails runtime
 * mocked.
 *
 * v1.3.1: the standalone sub-screens (editors, trash) render inside
 * `<aside aria-label="Details">` — the same landmark they live in inside
 * the real Manager — so the `region` rule measures production context,
 * not a bare test render.
 */
import { describe, it, vi, expect, beforeEach, afterEach } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

vi.mock("@wailsio/runtime", () => ({
  Call: { ByName: vi.fn(async () => ({})) },
  Events: { On: vi.fn(() => () => {}) },
}));

vi.mock("@/lib/clavis/client", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/clavis/client")>();
  return { ...actual, downloadExport: vi.fn(async () => {}) };
});

import { Manager } from "./manager";
import { SettingsView } from "./settings-view";
import { ItemEditor } from "./item-editor";
import { GroupEditor } from "./group-editor";
import { TrashView } from "./trash-view";
import { ManageItemsModal } from "./manage-items-modal";
import { SharedHome } from "./shared-duplicates";
import { Popup } from "./popup";
import { expectNoViolations } from "@/test/a11y";
import type { ClavisState, Group, Item } from "@/lib/clavis/types";
import type { CallFn } from "@/lib/clavis/client";
import type { ListFilter, Selection } from "./app-types";

function item(id: string, name: string, isSecret: boolean = true, deletedAt: string | null = null): Item {
  return {
    id, name, key: id === "fake-item-1" ? "GITHUB_TOKEN" : "", value: "",
    valueLast4: id === "fake-item-1" ? "tOKn" : "", note: "", categoryId: "c1",
    tags: ["github"], isSecret, pinned: false, useCount: 3,
    lastUsedAt: "2025-01-02T00:00:00.000Z",
    createdAt: "2025-01-01T00:00:00.000Z",
    updatedAt: "2025-01-01T00:00:00.000Z", deletedAt,
  };
}

function group(): Group {
  return {
    id: "fake-group-1", name: "FAKE Deploy set", categoryId: "c1", tags: ["deploy"],
    itemIds: ["fake-item-1", "fake-item-2"], pinned: false, useCount: 2,
    lastUsedAt: null,
    createdAt: "2025-01-01T00:00:00.000Z",
    updatedAt: "2025-01-01T00:00:00.000Z", deletedAt: null,
  };
}

function state(opts: { withDeleted?: boolean } = {}): ClavisState {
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
        /* v1.4.0: nested categories so the axe gate covers the tree UI
           (chevron disclosure buttons, indent spacers, subtree counts). */
        { id: "p1", name: "Projects", sortOrder: 1 },
        { id: "h1", name: "Hibana", sortOrder: 2, parentId: "p1" },
      ],
      items: [
        item("fake-item-1", "FAKE GitHub token"),
        item("fake-item-2", "FAKE Grafana token"),
        ...(opts.withDeleted ? [item("fake-item-3", "FAKE Old login", true, "2025-01-04T00:00:00.000Z")] : []),
        { ...item("fake-item-4", "FAKE Hibana key"), categoryId: "h1" },
      ],
      groups: [group()],
    },
    backups: [
      { name: "clavis-backup-20250101-0900.json", takenAt: "2025-01-01T09:00:00.000Z", sizeBytes: 1234 },
    ],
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

const call = vi.fn(async (action: string) => {
  if (action === "getValue") return { ok: true, status: 200, value: "FAKE-VALUE-1234567890" };
  return { ok: true, status: 200 };
}) as unknown as CallFn;

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("a11y: every major screen passes axe (color-contrast disabled — owned by check-contrast.mjs)", () => {
  it("Manager (three-column) passes axe", async () => {
    render(
      <Manager
        state={state()}
        call={call}
        readOnly={false}
        filter={{ view: "all" } as ListFilter}
        setFilter={vi.fn()}
        query=""
        setQuery={vi.fn()}
        selection={{ kind: "item", id: "fake-item-1" } as Selection}
        setSelection={vi.fn()}
        creating={null}
        setCreating={vi.fn()}
        onHide={vi.fn()}
        deleteEntry={vi.fn()}
      />,
    );
    await expectNoViolations(document.body);
  });

  it("Settings passes axe", async () => {
    render(<SettingsView state={state()} call={call} readOnly={false} />);
    await expectNoViolations(document.body);
  });

  it("ItemEditor (edit mode) passes axe", async () => {
    render(
      <aside aria-label="Details">
        <ItemEditor
          mode="edit"
          state={state()}
          call={call}
          readOnly={false}
          item={state().data.items[0]}
          onDone={vi.fn()}
          onSelectEntry={vi.fn()}
          deleteEntry={vi.fn()}
          onCancelCreate={vi.fn()}
        />
      </aside>,
    );
    await expectNoViolations(document.body);
  });

  /* v1.12.0 (DECISIONS §53): the full-modal editor — the axe gate covers
     the dialog presentation (focus trap, labels, the pinned action bar). */
  it("ItemEditor (full-modal variant) passes axe", async () => {
    render(
      <ItemEditor
        mode="edit"
        variant="modal"
        state={state()}
        call={call}
        readOnly={false}
        item={state().data.items[0]}
        onDone={vi.fn()}
        onSelectEntry={vi.fn()}
        deleteEntry={vi.fn()}
        onCancelCreate={vi.fn()}
        onClose={vi.fn()}
      />,
    );
    await expectNoViolations(document.body);
  });

  /* UX Round 3 S1 (U23): the discrete-change save-confirm — the gate covers
     the open dialog (labels, the two-button footer, the scrim layering). */
  it("ItemEditor with the U23 save-confirm open passes axe", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(
      <aside aria-label="Details">
        <ItemEditor
          mode="edit"
          state={state()}
          call={call}
          readOnly={false}
          item={state().data.items[0]}
          onDone={vi.fn()}
          onSelectEntry={vi.fn()}
          deleteEntry={vi.fn()}
          onCancelCreate={vi.fn()}
        />
      </aside>,
    );
    await waitFor(() => expect(screen.getByRole("heading", { name: "FAKE GitHub token" })).toBeTruthy());
    /* A discrete change fires the confirm (the Shared toggle is the
       cheapest trigger — no panel to open; the U56 star beside it works
       too, but the toggle's accessible name is the stable pin). */
    await user.click(screen.getByRole("switch", { name: /Shared/ }));
    await screen.findByRole("dialog", { name: "Save changes?" });
    await expectNoViolations(document.body);
  });

  /* UX Round 3 S1 (U23): the inline dirty-leave guard — the gate covers the
     manager with the open guard (three-button footer, the body sentence). */
  it("Manager with the U23 leave-guard open passes axe", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const setSelection = vi.fn();
    render(
      <Manager
        state={state()}
        call={call}
        readOnly={false}
        filter={{ view: "all" } as ListFilter}
        setFilter={vi.fn()}
        query=""
        setQuery={vi.fn()}
        selection={{ kind: "item", id: "fake-item-1" } as Selection}
        setSelection={setSelection}
        creating={null}
        setCreating={vi.fn()}
        onHide={vi.fn()}
        deleteEntry={vi.fn()}
      />,
    );
    await waitFor(() => expect(screen.getByRole("heading", { name: "FAKE GitHub token" })).toBeTruthy());
    /* UX Round 6 (A7, reworked per §138): the empty note renders the
       "Note · Optional" disclosure — expand it before the textarea query. */
    await userEvent.click(screen.getByRole("button", { name: /Note · Optional/i }));
    const note = screen.getByRole("textbox", { name: "Note" });
    note.innerHTML = "FAKE unsaved note";
    fireEvent.input(note);
    const rows = screen.getAllByRole("treeitem").filter((el) => (el.textContent ?? "").includes("FAKE Grafana token"));
    await user.click(rows[0]!);
    await screen.findByRole("dialog", { name: "Unsaved changes" });
    await expectNoViolations(document.body);
  });

  it("GroupEditor (edit mode) passes axe", async () => {
    render(
      <aside aria-label="Details">
        <GroupEditor
          mode="edit"
          state={state()}
          call={call}
          readOnly={false}
          group={group()}
          onDone={vi.fn()}
          onSelectEntry={vi.fn()}
          deleteEntry={vi.fn()}
          onManageItems={vi.fn()}
          onCancelCreate={vi.fn()}
        />
      </aside>,
    );
    await expectNoViolations(document.body);
  });

  it("TrashView passes axe", async () => {
    render(
      <aside aria-label="Details">
        <TrashView state={state({ withDeleted: true })} call={call} readOnly={false} />
      </aside>,
    );
    await expectNoViolations(document.body);
  });

  it("ManageItemsModal passes axe", async () => {
    render(
      <ManageItemsModal
        group={group()}
        state={state()}
        call={call}
        readOnly={false}
        onClose={vi.fn()}
        onCreateItemHere={vi.fn()}
      />,
    );
    await expectNoViolations(document.body);
  });

  /* v1.8.0 (DECISIONS §48): the Shared view's home panel — rendered with a
     detected cluster (card + chips + merge action) so the axe gate covers
     the detection UI, not just the all-clear line. */
  it("SharedHome (duplicate detection) passes axe", async () => {
    render(
      <aside aria-label="Details">
        <SharedHome
          state={state()}
          call={vi.fn(async (action: string) => {
            if (action === "detectSharedDuplicates") {
              return {
                ok: true,
                status: 200,
                clusters: [
                  {
                    itemId: "fake-item-1",
                    name: "FAKE GitHub token",
                    key: "GITHUB_TOKEN",
                    valueLast4: "tOKn",
                    copies: 2,
                    groupNames: ["FAKE Alpha", "FAKE Beta"],
                    members: [
                      { itemId: "fake-item-1", name: "FAKE GitHub token", key: "GITHUB_TOKEN", groupNames: ["FAKE Alpha"] },
                      { itemId: "fake-item-2", name: "FAKE GH_PAT", key: "GH_PAT", groupNames: ["FAKE Beta"] },
                    ],
                  },
                ],
              };
            }
            return { ok: true, status: 200 };
          }) as unknown as CallFn}
          readOnly={false}
        />
      </aside>,
    );
    // Wait for the async scan so the card (not just the loading line) is
    // what axe measures.
    await waitFor(() => {
      expect(document.body.textContent).toContain("FAKE GH_PAT");
    });
    await expectNoViolations(document.body);
  });

  it("Popup (quick palette) passes axe", async () => {
    render(
      <Popup
        open
        onHide={vi.fn()}
        state={state()}
        call={call}
        onOpenManagerNewItem={vi.fn()}
        onOpenManager={vi.fn()}
        onOpenEntry={vi.fn()}
        onReportSelection={vi.fn()}
        fill
      />,
    );
    await expectNoViolations(document.body);
  });
});
