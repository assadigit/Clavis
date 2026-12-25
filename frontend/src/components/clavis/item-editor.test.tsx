/**
 * CLAVIS — item editor smoke test (UI-audit round 1, Phase 1 safety net;
 * F-028). Pins today's behavior: fields render from the item, the value is
 * fetched once via "getValue", and the Save button appears only once the
 * form is dirty (F-020 pins this now; Phase 7 changes it deliberately).
 * Fake data only (FAKE-* values). Wails runtime mocked.
 */
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ItemEditor } from "./item-editor";
import type { ClavisState, Item } from "@/lib/clavis/types";
import type { CallFn } from "@/lib/clavis/client";
import { formatSavedStamp } from "./derive";

vi.mock("@wailsio/runtime", () => ({
  Call: { ByName: vi.fn(async () => ({})) },
  Events: { On: vi.fn(() => () => {}) },
}));

vi.mock("sonner", () => ({
  Toaster: () => null,
  toast: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn(), dismiss: vi.fn() }),
}));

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
      items: [item()],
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

function setup() {
  const call = vi.fn(async (action: string) => {
    if (action === "getValue") {
      return { ok: true, status: 200, value: "FAKE-VALUE-1234567890" };
    }
    return { ok: true, status: 200 };
  }) as unknown as CallFn;
  render(
    <ItemEditor
      mode="edit"
      state={state()}
      call={call}
      readOnly={false}
      item={item()}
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
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("ItemEditor smoke", () => {
  it("renders fields from the item and fetches the value once", async () => {
    const { call } = setup();
    /* Edit mode fetches the value on mount — wait for the form. */
    expect(await screen.findByRole("heading", { name: "FAKE GitHub token" })).toBeTruthy();
    /* S7: the inline EDIT form has NO separate Name input — the title
       button owns the name (the click-to-edit title, S6). The value
       still displays through the masked preview. */
    expect(screen.queryByLabelText("Name")).toBeNull();
    expect(screen.getByRole("button", { name: "FAKE GitHub token" })).toBeTruthy();
    /* UX Round 11 (reworked per §138): the meta line keeps only the
       "Updated" stamp — the Secret/used facts retired from the line. */
    expect(screen.getByText(/^Updated /)).toBeTruthy();
    expect(call).toHaveBeenCalledWith("getValue", { id: "fake-item-1" });
  });

  it("the save affordance exists from the start — a QUIET Saved status when clean (F-020, re-shaped by S6)", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const { currentStrings } = await import("@/lib/clavis/i18n");
    setup();
    expect(await screen.findByRole("heading", { name: "FAKE GitHub token" })).toBeTruthy();
    /* Clean form: the quiet feedback — a muted status line, NOT a button
       (S6 per MASTER-SPEC "Detail sidebar": unobtrusive save feedback;
       the large permanent disabled Saved button is gone). */
    const saved = screen.getByRole("status");
    /* UX Round 5 (U57): the quiet line carries the WHEN — "Saved 4:02 AM,
       Thu, Aug 2026" (the item's own updatedAt through formatSavedStamp). */
    expect(saved.textContent).toBe(currentStrings().common.savedAt(formatSavedStamp("2025-01-01T00:00:00.000Z")));
    expect(saved.textContent).not.toBe("Saved");
    expect(screen.queryByRole("button", { name: "Saved — no changes yet" })).toBeNull();
    /* S7: the form dirties through the title edit (the name's one
        affordance in the inline form now) — the Save button appears. */
    await user.click(screen.getByRole("button", { name: "FAKE GitHub token" }));
    const titleInput = screen.getByLabelText("Rename");
    await user.type(titleInput, "X");
    await user.keyboard("{Enter}");
    expect(screen.getByRole("button", { name: "Save" })).toBeTruthy();
  });

  it("masked secret shows the Reveal affordance instead of the raw value", async () => {
    setup();
    /* The masked preview shows dots + the fetched value's last 4 chars. */
    expect(await screen.findByText("••••••••7890")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Reveal value" })).toBeTruthy();
  });
});

/* v1.12.0 (DECISIONS §53): the full-modal editor — the same editor in the
 * app's Modal shell, opened by the inline "Full editor" button. Fake data
 * only (FAKE-* values). */
function group(id: string, name: string): ClavisState["data"]["groups"][number] {
  return {
    id,
    name,
    categoryId: "c1",
    tags: [],
    itemIds: ["fake-item-1"],
    pinned: false,
    useCount: 0,
    lastUsedAt: null,
    createdAt: "2025-01-01T00:00:00.000Z",
    updatedAt: "2025-01-01T00:00:00.000Z",
    deletedAt: null,
  };
}

function setupModal(overrides?: {
  readOnly?: boolean;
  groupContextId?: string;
  state?: ClavisState;
}) {
  const st = overrides?.state ?? state();
  const onDone = vi.fn();
  const onSelectEntry = vi.fn();
  const deleteEntry = vi.fn();
  const onClose = vi.fn();
  const call = vi.fn(async (action: string) => {
    if (action === "getValue") {
      return { ok: true, status: 200, value: "FAKE-VALUE-1234567890" };
    }
    return { ok: true, status: 200 };
  }) as unknown as CallFn;
  render(
    <ItemEditor
      mode="edit"
      variant="modal"
      state={st}
      call={call}
      readOnly={overrides?.readOnly ?? false}
      item={st.data.items[0]}
      groupContextId={overrides?.groupContextId}
      onDone={onDone}
      onSelectEntry={onSelectEntry}
      deleteEntry={deleteEntry}
      onCancelCreate={vi.fn()}
      onClose={onClose}
    />,
  );
  return { call, onDone, onSelectEntry, deleteEntry, onClose };
}

describe("ItemEditor full-modal variant (v1.12.0)", () => {
  it("inline edit mode shows the Full editor button, and it fires the open callback", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const onOpenFullEditor = vi.fn();
    const call = vi.fn(async (action: string) => {
      if (action === "getValue") {
        return { ok: true, status: 200, value: "FAKE-VALUE-1234567890" };
      }
      return { ok: true, status: 200 };
    }) as unknown as CallFn;
    render(
      <ItemEditor
        mode="edit"
        state={state()}
        call={call}
        readOnly={false}
        item={state().data.items[0]}
        onOpenFullEditor={onOpenFullEditor}
        onDone={vi.fn()}
        onSelectEntry={vi.fn()}
        deleteEntry={vi.fn()}
        onCancelCreate={vi.fn()}
      />,
    );
    await screen.findByRole("heading", { name: "FAKE GitHub token" });
    /* Two launch affordances: the header's always-visible expand button
       (long values push the footer below the fold) and the footer's
       labeled button. */
    /* U2 (UX Round 2 S1): the header affordance is now the LABELED glass
   button ("Fullscreen edit"); the icon-only name is gone. */
    await user.click(screen.getByRole("button", { name: "Fullscreen edit" }));
    expect(onOpenFullEditor).toHaveBeenCalledTimes(1);
    await user.click(screen.getByRole("button", { name: "Full editor" }));
    expect(onOpenFullEditor).toHaveBeenCalledTimes(2);
  });

  it("renders the complete editor as a dialog — no Key editing affordance (U22), name focused, value fetched", async () => {
    setupModal();
    const dialog = await screen.findByRole("dialog");
    expect(dialog.getAttribute("aria-label")).toBe("Edit item FAKE GitHub token");
    /* UX Round 3 S1 (U22): the Advanced disclosure and the Key input are
       REMOVED — neither editor variant offers key editing (the vault keeps
       the field; empty keys auto-derive at every copy/export site). */
    expect(within(dialog).queryByLabelText("Key — used as NAME=value when the group is copied")).toBeNull();
    expect(within(dialog).queryByRole("button", { name: "Advanced" })).toBeNull();
    const name = within(dialog).getByLabelText("Name") as HTMLInputElement;
    expect(name.value).toBe("FAKE GitHub token");
    /* The full editor lands the focus on the first field, not the close
       button. */
    expect(document.activeElement).toBe(name);
    /* UX Round 11 (reworked per §138): Updated-only (see the smoke pin). */
      expect(within(dialog).getByText(/^Updated /)).toBeTruthy();
  });

  it("saving inside the modal calls updateItem with the patch and keeps the modal open", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const { call, onClose } = setupModal();
    const dialog = await screen.findByRole("dialog");
    const name = within(dialog).getByLabelText("Name");
    await user.type(name, "X");
    await user.click(within(dialog).getByRole("button", { name: "Save" }));
    await waitFor(() =>
      expect(call).toHaveBeenCalledWith("updateItem", {
        id: "fake-item-1",
        patch: expect.objectContaining({ name: "FAKE GitHub tokenX" }),
      }),
    );
    /* U22's companion pin: the vault keeps the key field — a save from an
       editor with NO key input still carries the STORED key byte-identically
       (existing keys keep riding group copies and exports). */
    await waitFor(() =>
      expect(call).toHaveBeenCalledWith("updateItem", {
        id: "fake-item-1",
        patch: expect.objectContaining({ key: "GITHUB_TOKEN" }),
      }),
    );
    expect(onClose).not.toHaveBeenCalled();
    /* The dialog is still there after the save. */
    expect(screen.getByRole("dialog")).toBeTruthy();
  });

  it("closing with a dirty draft asks first — Keep editing stays, Discard closes", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const { onClose } = setupModal();
    const dialog = await screen.findByRole("dialog");
    await user.type(within(dialog).getByLabelText("Name"), "X");
    await user.click(within(dialog).getByRole("button", { name: "Close dialog" }));
    /* The dirty-close guard appears on top of the editor. */
    const guard = await screen.findByRole("dialog", { name: "Discard changes?" });
    await user.click(within(guard).getByRole("button", { name: "Keep editing" }));
    expect(onClose).not.toHaveBeenCalled();
    /* Close again, discard this time. */
    await user.click(within(dialog).getByRole("button", { name: "Close dialog" }));
    const guard2 = await screen.findByRole("dialog", { name: "Discard changes?" });
    await user.click(within(guard2).getByRole("button", { name: "Discard changes" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("a clean draft closes directly — no guard", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const { onClose } = setupModal();
    const dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: "Close dialog" }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("dialog", { name: "Discard changes?" })).toBeNull();
  });

  it("a shared item (2 groups) saved from the modal still routes through the SPEC 5.6 choices", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const shared = state();
    shared.data.groups = [group("fake-group-1", "FAKE Alpha project"), group("fake-group-2", "FAKE Beta project")];
    const { call } = setupModal({ state: shared, groupContextId: "fake-group-1" });
    const dialog = await screen.findByRole("dialog");
    await user.type(within(dialog).getByLabelText("Name"), "X");
    await user.click(within(dialog).getByRole("button", { name: "Save" }));
    /* The shared-item modal appears on top of the full editor. */
    const sharedModal = await screen.findByRole("dialog", { name: "This item is used in 2 groups" });
    expect(within(sharedModal).getByText("FAKE Alpha project")).toBeTruthy();
    expect(within(sharedModal).getByText("FAKE Beta project")).toBeTruthy();
    await user.click(within(sharedModal).getByRole("button", { name: "Update everywhere (2 groups)" }));
    await waitFor(() =>
      expect(call).toHaveBeenCalledWith("updateItem", {
        id: "fake-item-1",
        patch: expect.objectContaining({ name: "FAKE GitHub tokenX" }),
      }),
    );
  });

  it("read-only: fields disabled and closing needs no guard", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const { onClose } = setupModal({ readOnly: true });
    const dialog = await screen.findByRole("dialog");
    const name = within(dialog).getByLabelText("Name") as HTMLInputElement;
    expect(name.disabled).toBe(true);
    await user.click(within(dialog).getByRole("button", { name: "Close dialog" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("U31→UX Round 14 A4: the note disclosure is a TWO-WAY toggle — content starts EXPANDED, the pill collapses to the preview, re-expanding keeps the text", async () => {
    const { currentStrings } = await import("@/lib/clavis/i18n");
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    setupModal();
    const dialog = await screen.findByRole("dialog");
    const row = within(dialog).getByRole("button", { name: /Note · Optional/ });
    /* A4's own contract: a note WITH CONTENT starts EXPANDED (the editor
       opens on the text it holds) — the pill carries the has-content
       fill while collapsed. */
    expect(row.getAttribute("aria-expanded")).toBe("true");
    expect(row.getAttribute("data-has-content")).toBe("true");
    const note = within(dialog).getByRole("textbox", { name: currentStrings().editorFields.note }) as HTMLTextAreaElement;
    expect(note.tagName).toBe("TEXTAREA");
    expect(note.value).toBe("fake note");
    /* Collapsing (the owner's ask: "no way to toggle-off") — the editor
       hides, the preview carries the text, the draft is never touched. */
    await user.click(row);
    expect(row.getAttribute("aria-expanded")).toBe("false");
    expect(within(dialog).queryByRole("textbox", { name: currentStrings().editorFields.note })).toBeNull();
    expect(within(dialog).getByText("fake note")).toBeTruthy();
    /* Re-expanding shows the same text — collapse is safe by construction
       (the draft's string is the source of truth, the textarea is
       controlled). UX Round 4 S3 (U40): the expanded note opens the BARE
       PLAIN TextArea (no toolbar until Rich is engaged); the mode switch
       rides the disclosure row. */
    await user.click(row);
    expect(row.getAttribute("aria-expanded")).toBe("true");
    const again = within(dialog).getByRole("textbox", { name: currentStrings().editorFields.note }) as HTMLTextAreaElement;
    expect(again.value).toBe("fake note");
    expect(within(dialog).queryByRole("toolbar", { name: currentStrings().richText.toolbarAria })).toBeNull();
    expect(within(dialog).getByRole("radiogroup", { name: currentStrings().docMode.aria })).toBeTruthy();
    expect(within(dialog).queryByText("fake note", { selector: "span.t-muted" })).toBeNull();
  });

  it("U31: typing into the expanded note marks the form dirty (the draft persists through the toggle), and the collapsed row shows no preview when the note is empty", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const st = { ...state(), data: { ...state().data, items: [{ ...item(), note: "" }] } };
    const { call } = setupModal({ state: st });
    const dialog = await screen.findByRole("dialog");
    const row = within(dialog).getByRole("button", { name: /Note · Optional/ });
    /* An EMPTY note renders no preview span — nothing to show. */
    expect(within(dialog).queryByText("fake note")).toBeNull();
    await user.click(row);
    const note = within(dialog).getByRole("textbox", { name: "Note" });
    /* jsdom's contentEditable caret reverses user.type runs (the
       document-editor suite's own quirk) — the repo's idiom for exact
       content is innerHTML + fireEvent.input, the same as the §57
       sanitizer pin. The typed note must ride the SAME draft the toggle
       kept — Save lands it in the patch. */
    note.innerHTML = "FAKE typed note";
    fireEvent.input(note);
    await user.click(within(dialog).getByRole("button", { name: "Save" }));
    await waitFor(() =>
      expect(call).toHaveBeenCalledWith("updateItem", {
        id: "fake-item-1",
        patch: expect.objectContaining({ note: "FAKE typed note" }),
      }),
    );
  });

  it("U31: read-only keeps the disclosure toggle ENABLED (it reveals content; the editor inside stays disabled)", async () => {
    setupModal({ readOnly: true });
    const dialog = await screen.findByRole("dialog");
    const row = within(dialog).getByRole("button", { name: /Note · Optional/ });
    expect((row as HTMLButtonElement).disabled).toBe(false);
  });

  it("U31→UX Round 14 A4: the INLINE variant gains the SAME disclosure — content starts expanded, the pill collapses it, an empty note starts collapsed", async () => {
    const { currentStrings } = await import("@/lib/clavis/i18n");
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    setup();
    await screen.findByRole("heading", { name: "FAKE GitHub token" });
    /* A4 (the owner's 4.png): the inline note field rides the modal's own
       disclosure now — the pill is a TWO-WAY toggle. A note with content
       starts EXPANDED (the editor opens on the text it holds). */
    const row = screen.getByRole("button", { name: /Note · Optional/ });
    expect(row.getAttribute("aria-expanded")).toBe("true");
    expect(row.className).toContain("clavis-note-pill");
    expect(row.getAttribute("data-has-content")).toBe("true");
    /* The note opens the bare plain TextArea (U40) with the compact mode
       switch on the pill's line — no toolbar. */
    const note = screen.getByRole("textbox", { name: currentStrings().editorFields.note }) as HTMLTextAreaElement;
    expect(note.tagName).toBe("TEXTAREA");
    expect(note.className).not.toContain("clavis-rich-area");
    expect(screen.queryByRole("toolbar", { name: currentStrings().richText.toolbarAria })).toBeNull();
    const group = screen.getByRole("radiogroup", { name: currentStrings().docMode.aria });
    expect(group.className).toContain("clavis-mode-group");
    /* Collapsing hides the editor (the pill alone + the preview); the
       draft is untouched. */
    await user.click(row);
    expect(row.getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByRole("textbox", { name: currentStrings().editorFields.note })).toBeNull();
    expect(screen.getByText("fake note")).toBeTruthy();
    /* The empty default: a create form's note starts collapsed (the pill
       alone, the quiet default). */
    cleanup();
    const createCall = vi.fn(async () => ({ ok: true, status: 200 })) as unknown as CallFn;
    render(
      <ItemEditor mode="create" state={state()} call={createCall} readOnly={false} onDone={vi.fn()} onSelectEntry={vi.fn()} deleteEntry={vi.fn()} onCancelCreate={vi.fn()} />,
    );
    await screen.findByRole("heading", { name: currentStrings().editorFields.newItem });
    const emptyRow = screen.getByRole("button", { name: /Note · Optional/ });
    expect(emptyRow.getAttribute("aria-expanded")).toBe("false");
    expect(emptyRow.getAttribute("data-has-content")).toBeNull();
    expect(screen.queryByRole("textbox", { name: currentStrings().editorFields.note })).toBeNull();
  });
});

/* ── v1.17.0 (DECISIONS §59): custom fields + the three-way visibility ── */

function setupWithFields(fields: { name: string; value: string }[], visibility?: import("@/lib/clavis/types").ItemVisibility) {
  const theItem = { ...item(), visibility, fields: fields.map((f) => ({ name: f.name })) };
  const call = vi.fn(async (action: string) => {
    if (action === "getValue") {
      return { ok: true, status: 200, value: "FAKE-VALUE-1234567890", fields };
    }
    return { ok: true, status: 200 } as const;
  }) as unknown as CallFn;
  render(
    <ItemEditor
      mode="edit"
      state={{ ...state(), data: { ...state().data, items: [theItem] } }}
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

describe("ItemEditor custom fields (v1.17.0 §59)", () => {
  it("renders the fetched fields and saves edits with fields + visibility in the patch", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const { call } = setupWithFields([{ name: "City", value: "FAKE-Tehran" }]);
    const nameInput = await screen.findByLabelText("Custom field 1 name") as HTMLInputElement;
    expect(nameInput.value).toBe("City");
    expect((screen.getByLabelText("Custom field City value") as HTMLInputElement).value).toBe("FAKE-Tehran");

    await user.clear(screen.getByLabelText("Custom field City value"));
    await user.type(screen.getByLabelText("Custom field City value"), "FAKE-Shiraz");
    const save = screen.getByRole("button", { name: "Save" });
    await user.click(save);
    expect(call).toHaveBeenCalledWith("updateItem", {
      id: "fake-item-1",
      patch: expect.objectContaining({
        fields: [{ name: "City", value: "FAKE-Shiraz" }],
        visibility: "",
      }),
    });
  });

  it("adds and removes field rows; fully-empty rows never reach the patch", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const { call } = setupWithFields([]);
    await screen.findByRole("heading", { name: "FAKE GitHub token" });
    await user.click(screen.getByRole("button", { name: "Add field" }));
    await user.type(screen.getByLabelText("Custom field 1 name"), "PIN");
    await user.type(screen.getByLabelText("Custom field PIN value"), "FAKE-1234");
    // A second row left fully empty is dropped on save.
    await user.click(screen.getByRole("button", { name: "Add field" }));
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(call).toHaveBeenCalledWith("updateItem", {
      id: "fake-item-1",
      patch: expect.objectContaining({ fields: [{ name: "PIN", value: "FAKE-1234" }] }),
    });

    // Remove: the row disappears and the patch clears the list.
    await user.click(screen.getByRole("button", { name: "Remove custom field PIN" }));
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(call).toHaveBeenCalledWith("updateItem", {
      id: "fake-item-1",
      patch: expect.objectContaining({ fields: [] }),
    });
  });

  it("changing only a field value marks the form dirty", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const { currentStrings } = await import("@/lib/clavis/i18n");
    setupWithFields([{ name: "City", value: "FAKE-Tehran" }]);
    await screen.findByLabelText("Custom field 1 name");
    /* S6: the clean form's quiet Saved status (the re-shaped F-020 slot);
       UX Round 5 (U57): the line speaks the stamp. */
    expect(screen.getByRole("status").textContent).toBe(currentStrings().common.savedAt(formatSavedStamp("2025-01-01T00:00:00.000Z")));
    await user.type(screen.getByLabelText("Custom field City value"), "X");
    expect(screen.getByRole("button", { name: "Save" })).toBeTruthy();
  });
});

describe("ItemEditor visibility control (v1.17.0 §59; behind the S6 disclosure)", () => {
  it("switches the level and carries it in the save patch — the radio is a U23 trigger, the confirm's Save runs the same path", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const { call } = setupWithFields([]);
    await screen.findByRole("heading", { name: "FAKE GitHub token" });
    /* S6: the control rides behind a compact disclosure — open it first
        (the collapsed row already names the current mode). */
    const disclosure = screen.getByRole("button", { name: /Value visibility in the app/ });
    expect(disclosure.getAttribute("aria-expanded")).toBe("false");
    await user.click(disclosure);
    const group = screen.getByRole("radiogroup", { name: "Value visibility in the app" });
    expect(within(group).getByRole("radio", { name: "Masked" }).getAttribute("aria-checked")).toBe("true");
    await user.click(within(group).getByRole("radio", { name: "Partial" }));
    /* U23 (UX Round 3 S1): the radio is a DISCRETE control — the compact
       save-confirm fires right where the change happened; its Save runs
       the same save() path the footer's Save owns. */
    const confirm = await screen.findByRole("dialog", { name: "Save changes?" });
    await user.click(within(confirm).getByRole("button", { name: "Save" }));
    await waitFor(() =>
      expect(call).toHaveBeenCalledWith("updateItem", {
        id: "fake-item-1",
        patch: expect.objectContaining({ visibility: "partial" }),
      }),
    );
  });

  it("partial/full relax the editor's masked+reveal default for secrets (one rule with mobile §96)", async () => {
    setupWithFields([], "partial");
    // No Reveal button: the secret's value sits in the open textarea.
    const ta = await screen.findByLabelText("Content");
    expect((ta as HTMLTextAreaElement).value).toBe("FAKE-VALUE-1234567890");
    expect(screen.queryByRole("button", { name: "Reveal value" })).toBeNull();
    expect(screen.queryByText("••••••••7890")).toBeNull();
  });

  it("masked (absent) keeps today's masked+reveal behavior", async () => {
    setupWithFields([]);
    expect(await screen.findByText("••••••••7890")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Reveal value" })).toBeTruthy();
  });
});


/* ────────────────────────────────────────────────────────────────
   §129 (the PC polish round) — grafted from the rebuild's saved
   pins (the round's eight new tests, one fact per test).
   ──────────────────────────────────────────────────────────────── */

/* ── §129 (the PC polish round) — the editor's copy voice + prose fonts ── */

describe("Item editor — §129 polish (R1b/R2/R3)", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("a secret copy speaks ONE voice — the privacy note, never a stacked second strip (R1b)", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const { toast } = await import("sonner");
    const { currentStrings } = await import("@/lib/clavis/i18n");
    const call = vi.fn(async (action: string) => {
      if (action === "getValue") {
        return { ok: true, status: 200, value: "FAKE-VALUE-1234567890", fields: [] };
      }
      if (action === "copy") {
        return { ok: true, status: 200, copied: true, containsSecret: true };
      }
      return { ok: true, status: 200 };
    }) as unknown as CallFn;
    render(
      <ItemEditor
        mode="edit"
        state={state()}
        call={call}
        readOnly={false}
        item={item()}
        onDone={vi.fn()}
        onSelectEntry={vi.fn()}
        deleteEntry={vi.fn()}
        onCancelCreate={vi.fn()}
      />,
    );
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    await screen.findByRole("heading", { name: "FAKE GitHub token" });
    await user.click(screen.getByTitle(currentStrings().editorFields.copyTitle));
    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledTimes(1);
    });
    expect(toast.success).toHaveBeenCalledWith(currentStrings().copy.copiedSecretNote, { duration: 1600 });
    expect(toast.success).not.toHaveBeenCalledWith(currentStrings().copy.copied, { duration: 1600 });
  });

  it("the NOTE field opens PLAIN by default — the bare TextArea, no toolbar, until Rich is engaged (U40; R3 + §130's prose surface kept)", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const { currentStrings } = await import("@/lib/clavis/i18n");
    setup();
    await screen.findByRole("heading", { name: "FAKE GitHub token" });
    /* UX Round 4 S3 (U40): a plain note ("fake note" in the fixture) opens
       the BARE TextArea — no toolbar, no clavis-rich-area — with the
       compact mode switch riding the label line. The prose surface (R3 +
       §130: --font-ui, never mono) rides the plain editor's ui font; the
       rich surface + its toolbar are what ENGAGING Rich swaps in (the
       stored-rich pin below). */
    const note = screen.getByRole("textbox", { name: currentStrings().editorFields.note });
    expect(note.tagName).toBe("TEXTAREA");
    expect(note.className).not.toContain("clavis-rich-area");
    expect(note.className).not.toContain("t-mono");
    expect((note as HTMLTextAreaElement).value).toBe("fake note");
    /* The U40 ask, verbatim: no toolbar until the user engages rich. */
    expect(screen.queryByRole("toolbar", { name: currentStrings().richText.toolbarAria })).toBeNull();
    /* The compact mode switch rides the note's label line (U38's shape). */
    const group = screen.getByRole("radiogroup", { name: currentStrings().docMode.aria });
    expect(group.className).toContain("clavis-mode-group");
  });

  it("UX Round 14 A8: the Copy+⋯ cluster rides the HEADING's top row — the footer keeps only Save/Saved + the Full editor launch (R2's one row survives)", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const { currentStrings } = await import("@/lib/clavis/i18n");
    const call = vi.fn(async (action: string) => {
      if (action === "getValue") {
        return { ok: true, status: 200, value: "FAKE-VALUE-1234567890", fields: [] };
      }
      return { ok: true, status: 200 };
    }) as unknown as CallFn;
    render(
      <ItemEditor
        mode="edit"
        state={state()}
        call={call}
        readOnly={false}
        item={item()}
        onDone={vi.fn()}
        onSelectEntry={vi.fn()}
        deleteEntry={vi.fn()}
        onCancelCreate={vi.fn()}
        onOpenFullEditor={vi.fn()}
      />,
    );
    await screen.findByRole("heading", { name: "FAKE GitHub token" });
    /* A8 (8.png — the owner's ask): the Copy + ⋯ cluster LEFT the sticky
       footer — it renders at the detail heading's top row now. */
    const copy = screen.getByTitle(currentStrings().editorFields.copyTitle);
    expect(copy.textContent).toBe("");
    expect(copy.className).toContain("clavis-action-shadow");
    const menu = screen.getByTitle(currentStrings().editorFields.moreActions);
    expect(menu.className).toContain("clavis-btn-icon");
    const header = copy.closest("header");
    expect(header).not.toBeNull();
    expect(header!.contains(menu)).toBe(true);
    /* The footer keeps ONLY the Save/Saved line + the Full editor launch
       (the ⋯'s verbs — Duplicate, the exports, Delete — moved with the
       menu; the footer carries none of them). */
    const footer = copy.closest("footer");
    expect(footer).toBeNull();
    const fullEditor = screen.getByRole("button", { name: currentStrings().editorFields.fullEditor });
    const footerBar = fullEditor.closest("footer");
    expect(footerBar).not.toBeNull();
    expect(footerBar!.className).not.toContain("flex-wrap");
    expect(footerBar!.contains(menu)).toBe(false);
    expect(screen.queryByTitle(currentStrings().editorFields.duplicateTitle)).not.toBe(footerBar);
  });
});

describe("Item editor — §130 (the owner's two-bug round)", () => {
  it("the NOTE field round-trips: plain notes stay byte-exact plain, formatting opts into the sentinel", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const { currentStrings } = await import("@/lib/clavis/i18n");
    const calls: Array<{ action: string; payload: Record<string, unknown> }> = [];
    const call = vi.fn(async (action: string, payload: Record<string, unknown> = {}) => {
      calls.push({ action, payload });
      if (action === "getValue") {
        return { ok: true, status: 200, value: "FAKE-VALUE-1234567890", fields: [] };
      }
      return { ok: true, status: 200 };
    }) as unknown as CallFn;
    render(
      <ItemEditor
        mode="edit"
        state={state()}
        call={call}
        readOnly={false}
        item={item()}
        onDone={vi.fn()}
        onSelectEntry={vi.fn()}
        deleteEntry={vi.fn()}
        onCancelCreate={vi.fn()}
      />,
    );
    await screen.findByRole("heading", { name: "FAKE GitHub token" });
    /* UX Round 4 S3 (U40): a plain stored note opens the BARE TextArea —
       the value is the note's own plain text (byte-exact, no editor HTML
       wrapper anymore — the old always-on rich editor rendered one div
       per line). */
    const note = screen.getByRole("textbox", { name: currentStrings().editorFields.note }) as HTMLTextAreaElement;
    expect(note.tagName).toBe("TEXTAREA");
    expect(note.value).toBe("fake note");

    /* Typing unformatted lines keeps the stored form byte-exact plain — no
       sentinel. The textarea's change event is the onChange seam. */
    fireEvent.change(note, { target: { value: "plain line one\nplain line two" } });
    const save1 = await screen.findByRole("button", { name: currentStrings().common.save });
    await userEvent.setup({ advanceTimers: vi.advanceTimersByTime }).click(save1);
    const update = calls.find((c) => c.action === "updateItem");
    expect(update).toBeTruthy();
    expect((update!.payload as { patch: { note: string } }).patch.note).toBe("plain line one\nplain line two");

    /* Engaging RICH swaps in the RichTextEditor WITH its toolbar (U40);
       formatting opts into the sentinel + sanitized HTML. */
    cleanup();
    calls.length = 0;
    render(
      <ItemEditor
        mode="edit"
        state={state()}
        call={call}
        readOnly={false}
        item={item()}
        onDone={vi.fn()}
        onSelectEntry={vi.fn()}
        deleteEntry={vi.fn()}
        onCancelCreate={vi.fn()}
      />,
    );
    await screen.findByRole("heading", { name: "FAKE GitHub token" });
    const { currentStrings: cs2 } = await import("@/lib/clavis/i18n");
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    /* Engage Rich through the note's own mode switch. */
    await user.click(screen.getByRole("radio", { name: cs2().docMode.rich }));
    const note2 = screen.getByRole("textbox", { name: currentStrings().editorFields.note }) as HTMLDivElement;
    expect(note2.className).toContain("clavis-rich-area");
    expect(screen.getByRole("toolbar", { name: cs2().richText.toolbarAria })).toBeTruthy();
    note2.innerHTML = "<div><b>bold</b> and a <span style=\"font-weight: 700\">styled</span> line<script>evil()</script></div>";
    note2.dispatchEvent(new Event("input", { bubbles: true }));
    const save2 = await screen.findByRole("button", { name: currentStrings().common.save });
    await userEvent.setup({ advanceTimers: vi.advanceTimersByTime }).click(save2);
    const update2 = calls.filter((c) => c.action === "updateItem").at(-1);
    expect(update2).toBeTruthy();
    const stored = (update2!.payload as { patch: { note: string } }).patch.note;
    /* The sentinel, the bold, the allowed style — and no script. */
    expect(stored.startsWith("<!--clavis-rich-->")).toBe(true);
    expect(stored).toContain("<b>bold</b>");
    expect(stored).toContain("font-weight: 700");
    expect(stored).not.toContain("script");
    /* The round-trip: the stored form loads back as its HTML. */
    const { noteToEditorHtml } = await import("./editors/rich-text");
    expect(noteToEditorHtml(stored)).toContain("<b>bold</b>");
  });

  it("a stored RICH note (the sentinel) loads into the editor as its HTML — and the toolbar renders", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const { currentStrings } = await import("@/lib/clavis/i18n");
    const richItem = { ...item(), note: "<!--clavis-rich--><div><i>rotate</i> every 90 days</div>" };
    const call = vi.fn(async (action: string) => {
      if (action === "getValue") {
        return { ok: true, status: 200, value: "FAKE-VALUE-1234567890", fields: [] };
      }
      return { ok: true, status: 200 };
    }) as unknown as CallFn;
    render(
      <ItemEditor mode="edit" state={state()} call={call} readOnly={false} item={richItem} onDone={vi.fn()} onSelectEntry={vi.fn()} deleteEntry={vi.fn()} onCancelCreate={vi.fn()} />,
    );
    await screen.findByRole("heading", { name: "FAKE GitHub token" });
    const note = screen.getByRole("textbox", { name: currentStrings().editorFields.note }) as HTMLDivElement;
    expect(note.innerHTML).toBe("<div><i>rotate</i> every 90 days</div>");
    expect(note.innerHTML).not.toContain("clavis-rich");
    /* The toolbar (the buttons and features half of the owner's ask). */
    expect(screen.getByRole("toolbar", { name: currentStrings().richText.toolbarAria })).toBeTruthy();
    expect(screen.getByRole("button", { name: currentStrings().richText.bold })).toBeTruthy();
    expect(screen.getByRole("button", { name: currentStrings().richText.bulletedList })).toBeTruthy();
  });

  it("CREATE mode carries the full-screen option: the launch fires, and ×/Esc exits without the discard guard", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const { currentStrings } = await import("@/lib/clavis/i18n");
    const onOpenFullEditor = vi.fn();
    const call = vi.fn(async () => ({ ok: true, status: 200 })) as unknown as CallFn;
    const { rerender } = render(
      <ItemEditor mode="create" state={state()} call={call} readOnly={false} onDone={vi.fn()} onSelectEntry={vi.fn()} deleteEntry={vi.fn()} onCancelCreate={vi.fn()} onOpenFullEditor={onOpenFullEditor} />,
    );
    /* Inline create: the header expand + the footer's labeled launch. */
    /* U2: the labeled header button now. */
    const expand = screen.getByRole("button", { name: currentStrings().editorFields.fullscreenEdit });
    expect(expand).toBeTruthy();
    expect(screen.getByRole("button", { name: currentStrings().editorFields.fullEditor })).toBeTruthy();
    await userEvent.setup({ advanceTimers: vi.advanceTimersByTime }).click(expand);
    expect(onOpenFullEditor).toHaveBeenCalledTimes(1);

    /* The manager flips the variant on the same instance — mounted as the
       create modal, × exits the presentation with no discard dialog. */
    const onClose = vi.fn();
    rerender(
      <ItemEditor mode="create" variant="modal" state={state()} call={call} readOnly={false} onDone={vi.fn()} onSelectEntry={vi.fn()} deleteEntry={vi.fn()} onCancelCreate={vi.fn()} onClose={onClose} />,
    );
    const dialog = await screen.findByRole("dialog");
    expect(dialog).toBeTruthy();
    await userEvent.setup({ advanceTimers: vi.advanceTimersByTime }).click(
      screen.getByRole("button", { name: currentStrings().ui.closeDialog }),
    );
    expect(onClose).toHaveBeenCalledTimes(1);
    /* No dirty-discard dialog stacked above (the create exit never asks). */
    expect(screen.queryByText(currentStrings().editorDirty.title)).toBeNull();
  });
});
