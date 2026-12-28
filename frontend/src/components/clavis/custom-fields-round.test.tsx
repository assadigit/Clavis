/**
 * CLAVIS — the custom-fields round's pins (the owner's five-item list,
 * items 1+2+5): the per-field emoji picker (a row keeps its icon through
 * the draft → the patch), the save-eligibility rule (ONE field with
 * content saves without a typed name — no main-value requirement), and
 * the document preview's two-paragraph Read more (never the flat
 * 300-character guillotine). Items 3+4 of the owner's list are pinned
 * elsewhere (the Security tab in security-protocol.test.tsx; the trash
 * header's keptNote removal re-pinned in trash-view.test.tsx).
 *
 * Fake data only; the call seam is mocked (the Go tables own the verbs'
 * behavior — internal/store/customfields_test.go carries the
 * fallback-name + icon round-trips on the real store).
 */
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { ItemEditor } from "./item-editor";
import { DocumentPanel } from "./group-editor/document-panel";
import { TrashView } from "./trash-view";
import type { CallFn } from "@/lib/clavis/client";
import type { ClavisState, Group, Item } from "@/lib/clavis/types";

vi.mock("@wailsio/runtime", () => ({
  Call: { ByName: vi.fn(async () => ({})) },
  Events: { On: vi.fn(() => () => {}) },
}));
/* The s6 pattern: sonner mocked so the nameRequired refusal is asserted
 * on toast.error directly (jsdom never mounts the Toaster here). */
vi.mock("sonner", () => ({
  Toaster: () => null,
  toast: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn(), dismiss: vi.fn() }),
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
          valueLast4: "tOKn", note: "", categoryId: "c1", tags: [], isSecret: true, pinned: false,
          shared: false, useCount: 3, lastUsedAt: "2025-01-02T00:00:00.000Z",
          createdAt: "2025-01-01T00:00:00.000Z", updatedAt: "2025-01-01T00:00:00.000Z",
          deletedAt: null,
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

function group(id: string, overrides: Partial<Group> = {}): Group {
  return {
    id,
    name: "Runbook",
    itemIds: [],
    categoryId: null,
    tags: [],
    isSecret: false,
    pinned: false,
    useCount: 0,
    lastUsedAt: null,
    createdAt: "2025-01-01T00:00:00.000Z",
    updatedAt: "2025-01-01T00:00:00.000Z",
    deletedAt: null,
    icon: "",
    iconName: "",
    mode: "document",
    document: "",
    docChars: 0,
    ...overrides,
  } as Group;
}

function editorCall() {
  return vi.fn(async (action: string) => {
    if (action === "getValue") {
      return { ok: true, status: 200, value: "FAKE-VALUE-1234567890", fields: [] };
    }
    return { ok: true, status: 200, id: "new-id" };
  }) as unknown as CallFn;
}

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("Item 1 — the per-field emoji", () => {
  it("a field row keeps a picked emoji through the save patch (§88 verbatim)", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const st = state();
    const item = st.data.items[0] as Item;
    const call = editorCall();
    render(
      <ItemEditor
        mode="edit"
        state={st}
        call={call}
        readOnly={false}
        item={item}
        variant="inline"
        onDone={vi.fn()}
        onSelectEntry={vi.fn()}
        deleteEntry={vi.fn()}
        onCancelCreate={vi.fn()}
      />,
    );
    await screen.findByRole("heading", { name: "FAKE GitHub token" });
    await user.click(screen.getByRole("button", { name: "Add field" }));
    await user.type(screen.getByLabelText("Custom field 1 name"), "Phone");
    // Open the row's emoji picker and pick from the grid (the cell is
    // role=option, name "<title> emoji" — the rich editor test's own
    // pattern; the default tab's grinning face needs no search).
    await user.click(screen.getByRole("button", { name: "Choose an emoji for Phone" }));
    const pick = await screen.findByRole("option", { name: "grinning face emoji" });
    await user.click(pick);
    // The trigger now wears the emoji and the patch carries it.
    expect(screen.getByRole("button", { name: "Choose an emoji for Phone" }).textContent).toContain("😀");
    await user.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => {
      expect(call).toHaveBeenCalledWith("updateItem", {
        id: "fake-item-1",
        patch: expect.objectContaining({
          fields: [{ name: "Phone", value: "", icon: "😀" }],
        }),
      });
    });
  });
});

describe("Item 2 — one custom field makes the item save-eligible", () => {
  it("saves with an empty main value when a field row has content (no nameRequired toast)", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const st = state();
    const call = editorCall();
    render(
      <ItemEditor
        mode="create"
        state={st}
        call={call}
        readOnly={false}
        variant="inline"
        onDone={vi.fn()}
        onSelectEntry={vi.fn()}
        deleteEntry={vi.fn()}
        onCancelCreate={vi.fn()}
      />,
    );
    await user.click(screen.getByRole("button", { name: "Add field" }));
    await user.type(screen.getByLabelText("Custom field 1 name"), "Telephone");
    await user.type(screen.getByLabelText("Custom field Telephone value"), "FAKE-555-0100");
    // No main value typed, no heading typed — the save must LAND.
    await user.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => {
      expect(call).toHaveBeenCalledWith("createItem", {
        input: expect.objectContaining({
          name: "",
          value: "",
          fields: [{ name: "Telephone", value: "FAKE-555-0100", icon: "" }],
        }),
      });
    });
    // The refusal never fired: no error toast for the name.
    expect(toast.error).not.toHaveBeenCalledWith("Give the item a name first.");
  });

  it("a genuinely empty draft still refuses (name or one field required)", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const st = state();
    const call = editorCall();
    render(
      <ItemEditor
        mode="create"
        state={st}
        call={call}
        readOnly={false}
        variant="inline"
        onDone={vi.fn()}
        onSelectEntry={vi.fn()}
        deleteEntry={vi.fn()}
        onCancelCreate={vi.fn()}
      />,
    );
    await user.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith("Give the item a name first.");
    });
    expect(call).not.toHaveBeenCalledWith("createItem", expect.anything());
  });
});

describe("Item 5 — the document preview clamps to ~2 paragraphs behind Read more", () => {
  const para = (word: string) => `${word} ${"sentence ".repeat(30)}.`;
  const longDoc = [para("Alpha"), para("Bravo"), para("Charlie"), para("Delta")].join("\n\n");

  it("shows the first two paragraphs + Read more; expanding reveals the rest + Show less", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const call = vi.fn(async (action: string) => {
      if (action === "getGroupDocument") {
        return { ok: true, status: 200, document: longDoc };
      }
      return { ok: true, status: 200 };
    }) as unknown as CallFn;
    render(<DocumentPanel group={group("g1", { docChars: longDoc.length })} call={call} readOnly={false} />);
    // The two-paragraph preview: Alpha + Bravo visible, Charlie NOT.
    expect(await screen.findByText(/Alpha/)).toBeTruthy();
    expect(screen.getByText(/Bravo/)).toBeTruthy();
    expect(screen.queryByText(/Charlie/)).toBeNull();
    // Read more expands: all four paragraphs + Show less.
    await user.click(screen.getByRole("button", { name: "Read more" }));
    expect(screen.getByText(/Charlie/)).toBeTruthy();
    expect(screen.getByText(/Delta/)).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Show less" }));
    expect(screen.queryByText(/Charlie/)).toBeNull();
    expect(screen.getByText(/Alpha/)).toBeTruthy();
  });

  it("a short document keeps the editor (no Read more under the 300-char cap)", async () => {
    /* The cap measures PLAIN length: two ~50-char paragraphs stay under
     * 300, so the editor renders — the Read more only exists for a doc
     * long enough to need it. */
    const shortDoc = ["Alpha short paragraph.", "Bravo short paragraph."].join("\n\n");
    const call = vi.fn(async (action: string) => {
      if (action === "getGroupDocument") {
        return { ok: true, status: 200, document: shortDoc };
      }
      return { ok: true, status: 200 };
    }) as unknown as CallFn;
    render(<DocumentPanel group={group("g1", { docChars: shortDoc.length })} call={call} readOnly={false} />);
    expect(await screen.findByLabelText("Document content — paste the whole file here")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Read more" })).toBeNull();
  });
});

describe("Item 4 — the trash header drops the redundant 30-day note", () => {
  it("the header counts entries and never repeats the 30-day sentence (emptyHint owns it)", () => {
    const st = state();
    const call = vi.fn(async () => ({ ok: true, status: 200 })) as unknown as CallFn;
    render(<TrashView state={st} call={call} readOnly={false} />);
    expect(screen.getByRole("heading", { name: "Trash" })).toBeTruthy();
    expect(screen.getByText("0 entries")).toBeTruthy();
    // The redundant sub-heading is GONE from the header…
    expect(screen.queryByText(/kept for 30 days, then purged/)).toBeNull();
    // …while the empty state keeps the one honest 30-day line.
    expect(screen.getByText("Trash is empty. Deleted items rest here for 30 days.")).toBeTruthy();
  });
});
