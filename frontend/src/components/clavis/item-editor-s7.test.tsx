/**
 * CLAVIS — item editor S7 pins (2026-12-17; MASTER-SPEC "Overflow menu and
 * custom fields" + the Credential subsection). One fact per test:
 *
 *  - the OVERFLOW menu's orange "Contains your real value in plain text."
 *    hint is GONE (text-only cleanup — no replacement warning) while every
 *    export verb still works (Duplicate / Export JSON / Export Markdown /
 *    Export Text / Delete all present, JSON/MD/TXT click through to
 *    downloadExport);
 *  - the CUSTOM FIELDS default view is compact: one muted "No custom
 *    fields" line + the Add field action on the header row (the Members
 *    header's pattern); the verbose FIELDNAME=value hint line and the
 *    "add pairs like…" paragraph are gone; add/edit/remove and the save
 *    patch's fields array (the group copy's FIELDNAME=value material) are
 *    untouched;
 *  - the inline EDIT form carries NO separate Name input (the S6 title
 *    owns the name — vertical overhead, DECISIONS §139); the CREATE form
 *    and the full-modal editor keep theirs;
 *  - meaning is NOT obscured: the value field's keyboard hint and the
 *    toggle notes survive the helper-text reduction.
 *
 * Fake data only (FAKE-* values). Wails runtime mocked. No engine queries
 * here, so the §134 guard-arithmetic lesson does not apply.
 */
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ItemEditor } from "./item-editor";
import { downloadExport } from "@/lib/clavis/client";
import type { ClavisState, Item } from "@/lib/clavis/types";
import type { CallFn } from "@/lib/clavis/client";

vi.mock("@wailsio/runtime", () => ({
  Call: { ByName: vi.fn(async () => ({})) },
  Events: { On: vi.fn(() => () => {}) },
}));

vi.mock("sonner", () => ({
  Toaster: () => null,
  toast: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn(), dismiss: vi.fn() }),
}));

vi.mock("@/lib/clavis/client", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/clavis/client")>();
  return { ...actual, downloadExport: vi.fn(async () => {}) };
});

function item(): Item {
  return {
    id: "fake-item-1",
    name: "FAKE GitHub token",
    key: "GITHUB_TOKEN",
    value: "",
    valueLast4: "tOKn",
    note: "fake note",
    categoryId: "c1",
    tags: ["github"],
    isSecret: true,
    pinned: false,
    useCount: 3,
    lastUsedAt: "2025-01-02T00:00:00.000Z",
    createdAt: "2025-01-01T00:00:00.000Z",
    updatedAt: "2025-01-01T00:00:00.000Z",
    deletedAt: null,
  };
}

function state(theItem: Item): ClavisState {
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
      items: [theItem],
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

/** Edit-mode inline form. `fields` seeds the getValue round-trip. */
function setup(fields: { name: string; value: string }[] = []) {
  const theItem = item();
  const call = vi.fn(async (action: string) => {
    if (action === "getValue") {
      return { ok: true, status: 200, value: "FAKE-VALUE-1234567890", fields };
    }
    return { ok: true, status: 200 } as const;
  }) as unknown as CallFn;
  render(
    <ItemEditor
      mode="edit"
      state={state(theItem)}
      call={call}
      readOnly={false}
      item={theItem}
      onDone={vi.fn()}
      onSelectEntry={vi.fn()}
      deleteEntry={vi.fn()}
      onCancelCreate={vi.fn()}
    />,
  );
  return { call };
}

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  vi.mocked(downloadExport).mockClear();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("S7 — the overflow menu: orange hint gone, every export verb intact", () => {
  it("the Export JSON item carries NO hint — the orange sentence is gone from the whole menu", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    setup();
    await screen.findByRole("heading", { name: "FAKE GitHub token" });
    await user.click(screen.getByTitle("More actions"));
    const items = screen.getAllByRole("menuitem");
    /* MASTER-SPEC "Overflow menu and custom fields": remove the orange
       explanatory text; do NOT replace it with another prominent warning.
       The menu's full text is asserted item by item below, so the absence
       holds for the WHOLE menu, not just the JSON row. */
    for (const mi of items) {
      expect(mi.textContent).not.toContain("Contains your real value in plain text.");
      expect(mi.textContent).not.toContain("plain text");
    }
    expect(items.map((mi) => mi.textContent)).toEqual([
      "Duplicate item",
      "Export JSON (backup-safe)",
      "Export Markdown",
      "Export Text",
      "Delete item",
    ]);
  });

  it("every export still works: JSON / Markdown / Text click through to downloadExport", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    setup();
    await screen.findByRole("heading", { name: "FAKE GitHub token" });
    await user.click(screen.getByTitle("More actions"));
    await user.click(screen.getByRole("menuitem", { name: "Export JSON (backup-safe)" }));
    expect(downloadExport).toHaveBeenCalledWith("item-json", "fake-item-1");
    await user.click(screen.getByTitle("More actions"));
    await user.click(screen.getByRole("menuitem", { name: "Export Markdown" }));
    expect(downloadExport).toHaveBeenCalledWith("item-md", "fake-item-1");
    await user.click(screen.getByTitle("More actions"));
    await user.click(screen.getByRole("menuitem", { name: "Export Text" }));
    expect(downloadExport).toHaveBeenCalledWith("item-txt", "fake-item-1");
  });
});

describe("S7 — the compact custom-fields default view", () => {
  it("empty: ONE muted 'No custom fields' line + the Add field action on the header row — no verbose paragraph, no FIELDNAME hint", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    setup();
    await screen.findByRole("heading", { name: "FAKE GitHub token" });
    expect(screen.getByText("No custom fields")).toBeTruthy();
    /* The retired default-view text (MASTER-SPEC: "remove unnecessary
       explanatory paragraphs from default view"). */
    expect(screen.queryByText(/No custom fields yet/i)).toBeNull();
    expect(screen.queryByText(/Ride the group copy as FIELDNAME=value lines/i)).toBeNull();
    /* The Add field action is present and adds a row on click. */
    await user.click(screen.getByRole("button", { name: "Add field" }));
    expect(screen.getByLabelText("Custom field 1 name")).toBeTruthy();
  });

  it("populated: the rows render and the Add field action stays on the header row (one Add, not two)", async () => {
    setup([{ name: "City", value: "FAKE-Tehran" }]);
    expect(await screen.findByLabelText("Custom field 1 name")).toBeTruthy();
    expect((screen.getByLabelText("Custom field City value") as HTMLInputElement).value).toBe("FAKE-Tehran");
    expect(screen.getAllByRole("button", { name: "Add field" })).toHaveLength(1);
    expect(screen.queryByText("No custom fields")).toBeNull();
  });

  it("the save patch still carries the fields as name/value pairs — the group copy's FIELDNAME=value material is untouched", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const { call } = setup([{ name: "City", value: "FAKE-Tehran" }]);
    await screen.findByLabelText("Custom field 1 name");
    /* Dirty the form through the S7 rename flow (the title edit), then
       save: the patch must carry BOTH the new name AND the fields array
       with its name/value pairs exactly as loaded — the custom-fields
       material is untouched by the text cleanup. */
    await user.click(screen.getByRole("button", { name: "FAKE GitHub token" }));
    await user.type(screen.getByLabelText("Rename"), " X");
    await user.keyboard("{Enter}");
    await user.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => {
      expect(call).toHaveBeenCalledWith("updateItem", {
        id: "fake-item-1",
        patch: expect.objectContaining({
          name: "FAKE GitHub token X",
          fields: [{ name: "City", value: "FAKE-Tehran", icon: "" }],
        }),
      });
    });
  });
});

describe("S7 — the inline form's Name row retired; create + modal keep theirs", () => {
  it("inline EDIT: no Name input in the DOM — the title button is the name's one affordance", async () => {
    setup();
    await screen.findByRole("heading", { name: "FAKE GitHub token" });
    expect(screen.queryByLabelText("Name")).toBeNull();
    expect(screen.getByRole("button", { name: "FAKE GitHub token" })).toBeTruthy();
  });

  it("CREATE: the Name input stays (the static 'New item' heading owns no edit)", async () => {
    const call = vi.fn(async () => ({ ok: true, status: 200 })) as unknown as CallFn;
    render(
      <ItemEditor
        mode="create"
        state={state(item())}
        call={call}
        readOnly={false}
        onDone={vi.fn()}
        onSelectEntry={vi.fn()}
        deleteEntry={vi.fn()}
        onCancelCreate={vi.fn()}
      />,
    );
    expect(await screen.findByRole("heading", { name: "New item" })).toBeTruthy();
    const name = screen.getByLabelText("Name") as HTMLInputElement;
    expect(name.tagName).toBe("INPUT");
  });

  it("the full-modal editor keeps its separate Name input (the spec's own line)", async () => {
    const theItem = item();
    const call = vi.fn(async (action: string) => {
      if (action === "getValue") {
        return { ok: true, status: 200, value: "FAKE-VALUE-1234567890", fields: [] };
      }
      return { ok: true, status: 200 } as const;
    }) as unknown as CallFn;
    render(
      <ItemEditor
        mode="edit"
        variant="modal"
        state={state(theItem)}
        call={call}
        readOnly={false}
        item={theItem}
        onDone={vi.fn()}
        onSelectEntry={vi.fn()}
        deleteEntry={vi.fn()}
        onCancelCreate={vi.fn()}
        onClose={vi.fn()}
      />,
    );
    const dialog = await screen.findByRole("dialog");
    const name = within(dialog).getByLabelText("Name") as HTMLInputElement;
    expect(name.value).toBe("FAKE GitHub token");
  });
});

describe("S7 — the helper-text reduction does not obscure meaning", () => {
  it("the value field keeps its keyboard hint; the toggle notes keep their one-liners", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    setup();
    await screen.findByRole("heading", { name: "FAKE GitHub token" });
    /* The value field's hint explains the non-standard Enter behavior —
       meaning-bearing, kept. (The value sits behind Reveal for a masked
       secret, so reveal it first. UX Round 14 (A3): the reveal is now
       read-only — the pencil's Edit arms the editing surface the hint
       rides on.) */
    await user.click(screen.getByRole("button", { name: "Reveal value" }));
    await user.click(screen.getByRole("button", { name: "Edit value" }));
    expect(screen.getByText("Enter saves · Ctrl+Enter adds a line")).toBeTruthy();
    /* Round 8: the Secret toggle AND its note ("Masked everywhere") are
       GONE — the behavior stays (a default-secret item, clipboard-history
       exclusion); the Shared note is the one survivor of the pair. */
    expect(screen.queryByText("Masked everywhere")).toBeNull();
    expect(screen.queryByRole("switch", { name: /^Secret$/ })).toBeNull();
    expect(screen.getByText("Define once, add to any project")).toBeTruthy();
    /* UX Round 5 (U56): the "Add to favorites" toggle is GONE — its note
       ("Shows first in lists") died with it, and the Favorites verb now
       rides the header's Star switch (pinned in ux-round5.test.tsx). */
    expect(screen.queryByText("Shows first in lists")).toBeNull();
    expect(screen.queryByRole("switch", { name: /Add to favorites/ })).toBeNull();
  });
});
