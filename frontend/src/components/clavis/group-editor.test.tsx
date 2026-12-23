/**
 * CLAVIS — group editor smoke test (UI-audit round 1, Phase 1 safety net;
 * F-028). Pins today's behavior: member rows render in the well, and the
 * "More actions" → "Export Markdown" item calls downloadExport("group-md",
 * id). Fake data only (FAKE-* values). Wails runtime + downloadExport
 * mocked.
 */
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { GroupEditor } from "./group-editor";
import { formatSavedStamp } from "./derive";
import { downloadExport } from "@/lib/clavis/client";
import type { ClavisState, Group } from "@/lib/clavis/types";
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

function group(): Group {
  return {
    id: "fake-group-1",
    name: "FAKE Deploy set",
    categoryId: "c1",
    tags: ["deploy"],
    itemIds: ["fake-item-1", "fake-item-2"],
    pinned: false,
    useCount: 2,
    lastUsedAt: null,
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
      groups: [group()],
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
  const call = vi.fn(async () => ({ ok: true, status: 200 })) as unknown as CallFn;
  render(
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
    />,
  );
}

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  vi.mocked(downloadExport).mockClear();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("GroupEditor smoke", () => {
  it("renders the group with its member rows", () => {
    setup();
    expect(screen.getByRole("heading", { name: "FAKE Deploy set" })).toBeTruthy();
    expect(screen.getByText("FAKE GitHub token")).toBeTruthy();
    expect(screen.getByText("FAKE Grafana token")).toBeTruthy();
    /* UX Round 11 (reworked per §138): the meta line keeps only the
       "Updated" stamp — the items/used facts retired from the line. */
    expect(screen.getByText(/^Updated /)).toBeTruthy();
    /* v1.5.0 (§40): every member row is editable by its accessible name and
       carries its own Copy / Reveal / Delete actions as sibling buttons. */
    expect(
      screen.getByRole("button", { name: "Edit FAKE GitHub token (secret)" })
    ).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Edit FAKE Grafana token (secret)" })
    ).toBeTruthy();
    expect(screen.getByRole("button", { name: "Copy FAKE GitHub token" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Copy FAKE Grafana token" })).toBeTruthy();
  });

  it("Export Markdown in the More actions menu calls downloadExport", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    setup();
    await user.click(screen.getByTitle("More actions"));
    await user.click(screen.getByRole("menuitem", { name: "Export Markdown" }));
    expect(downloadExport).toHaveBeenCalledWith("group-md", "fake-group-1");
  });

  /* Hotfix 2 (the owner's icon-border round): the member row's full-screen
     launch is RETIRED — redundant beside the group editor itself (the
     panel above the members IS the editor; the whole-document view is
     one click away in it). The pin asserts the removal: no launch
     renders, onOpenFullEditor is never called from the row. */
  it("the member row carries NO full-editor launch (Hotfix 2: retired; onOpenFull never fires from the row)", async () => {
    const onOpenFullEditor = vi.fn();
    const call = vi.fn(async () => ({ ok: true, status: 200 })) as unknown as CallFn;
    cleanup();
    render(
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
        onOpenFullEditor={onOpenFullEditor}
        onCancelCreate={vi.fn()}
      />,
    );
    expect(screen.queryByRole("button", { name: "Open FAKE GitHub token in the full editor" })).toBeNull();
    expect(onOpenFullEditor).not.toHaveBeenCalled();
  });

  it("Export JSON (backup-safe) sits after the markdown copy and calls downloadExport with group-json (Phase 4)", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    setup();
    await user.click(screen.getByTitle("More actions"));
    const items = screen.getAllByRole("menuitem");
    /* v1.5.0 (§40): "Copy all as markdown" leads the menu; the lossless
       JSON export follows it. */
    expect(items[0].textContent).toContain("Copy all as markdown");
    expect(items[1].textContent).toContain("Export JSON (backup-safe)");
    /* S7 (MASTER-SPEC "Overflow menu and custom fields"): the orange
       plaintext hint is GONE — text-only cleanup, the verb untouched. */
    expect(items[1].textContent).not.toContain("Contains your real value in plain text.");
    await user.click(items[1]);
    expect(downloadExport).toHaveBeenCalledWith("group-json", "fake-group-1");
  });
});

/* -------- v1.6.0 (DECISIONS §45): tolerant paste in create mode -------- */

describe("GroupEditor tolerant paste (v1.6.0)", () => {
  function setupCreate() {
    const call = vi.fn(async (action: string, _payload?: { input?: { text?: string } }) => {
      if (action === "createGroupFromEnv") return { ok: true, status: 200, id: "fake-new-group" };
      return { ok: true, status: 200 };
    }) as unknown as CallFn;
    render(
      <GroupEditor
        mode="create"
        state={state()}
        call={call}
        readOnly={false}
        onDone={vi.fn()}
        onSelectEntry={vi.fn()}
        deleteEntry={vi.fn()}
        onCancelCreate={vi.fn()}
      />,
    );
    return { call };
  }

  it("colon-style pastes preview their keys and save through createGroupFromEnv (the empty-group bug)", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const { call } = setupCreate();
    /* A paste that the old strict KEY=value parser rejected outright. */
    await user.type(screen.getByLabelText(/Paste your credentials/i), "GitHub token: ghp_abc\nOpenAI key: sk-xyz");
    /* Live preview recognizes both credentials (name → autoKey). */
    expect(await screen.findByText("2 credentials:")).toBeTruthy();
    expect(screen.getByText("GITHUB_TOKEN")).toBeTruthy();
    expect(screen.getByText("OPENAI_KEY")).toBeTruthy();
    /* Name + Save → createGroupFromEnv carries the pasted text. */
    await user.type(screen.getByLabelText("Name", { selector: "input" }), "FAKE Project");
    await user.click(screen.getByRole("button", { name: /Create group \+ 2 credentials/i }));
    const createCall = vi.mocked(call).mock.calls.find(([a]) => a === "createGroupFromEnv");
    expect(createCall).toBeTruthy();
    expect((createCall?.[1] as { input: { text: string } }).input.text).toContain("ghp_abc");
  });

  it("blocks saving when pasted text has no parsable credentials (no silent empty group)", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const { call } = setupCreate();
    await user.type(screen.getByLabelText(/Paste your credentials/i), "just prose with no separator");
    expect(await screen.findByText(/No credentials recognized yet/i)).toBeTruthy();
    await user.type(screen.getByLabelText("Name", { selector: "input" }), "FAKE Oops");
    await user.click(screen.getByRole("button", { name: "Create group" }));
    /* The unparsable paste must NOT be discarded into an empty group. */
    expect(vi.mocked(call).mock.calls.find(([a]) => a === "createGroupFromEnv")).toBeUndefined();
    expect(vi.mocked(call).mock.calls.find(([a]) => a === "createGroup")).toBeUndefined();
  });
});

/* ---- v1.14.0 (DECISIONS §56): the document panel's Full editor button ---- */

/* The plain document-group fixture + setup — module scope since S7 (the
   S7 describes at the bottom reuse the same shape). */
function docGroup(): Group {
  return {
    id: "fake-doc-group-1",
    name: "FAKE Credentials file",
    categoryId: null,
    tags: [],
    itemIds: [],
    mode: "document",
    isSecret: true,
    docChars: 57,
    docLines: 3,
    pinned: false,
    useCount: 5,
    lastUsedAt: null,
    createdAt: "2025-01-01T00:00:00.000Z",
    updatedAt: "2025-01-01T00:00:00.000Z",
    deletedAt: null,
  };
}

function setupDoc() {
    const call = vi.fn(async (action: string) => {
      if (action === "getGroupDocument") {
        return { ok: true, status: 200, document: "FAKE doc line 1\nFAKE doc line 2" };
      }
      return { ok: true, status: 200 };
    }) as unknown as CallFn;
    const onOpenDocumentEditor = vi.fn();
    const base = state();
    base.data.groups = [docGroup()];
    render(
      <GroupEditor
        mode="edit"
        state={base}
        call={call}
        readOnly={false}
        group={docGroup()}
        onDone={vi.fn()}
        onSelectEntry={vi.fn()}
        deleteEntry={vi.fn()}
        onManageItems={vi.fn()}
        onOpenDocumentEditor={onOpenDocumentEditor}
        onCancelCreate={vi.fn()}
      />,
    );
  return { call, onOpenDocumentEditor };
}

describe("GroupEditor document panel — Full editor hand-off", () => {
  /* U29 (UX Round 3 S2): the editor renders on mount — the reveal click is
     gone from every flow in this suite; the launch button resets the inline
     session to the stored baseline (the §56 semantics, now visible as
     edit-in-place rather than a closed panel). */
  it("carries the inline draft (unsaved edits included) up with the group id and resets the inline session to the stored document", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const { onOpenDocumentEditor } = setupDoc();
    /* The editor is the panel's default content — no reveal click exists. */
    const inline = await screen.findByLabelText("Document content — paste the whole file here");
    expect((inline as HTMLTextAreaElement).value).toContain("FAKE doc line 1");
    /* An unsaved inline edit must survive the move into the full editor. */
    await user.type(inline, " + edited inline");
    await user.click(screen.getByRole("button", { name: "Open the full document editor" }));
    expect(onOpenDocumentEditor).toHaveBeenCalledTimes(1);
    const [groupId, carried] = vi.mocked(onOpenDocumentEditor).mock.calls[0];
    expect(groupId).toBe("fake-doc-group-1");
    expect(carried).toContain(" + edited inline");
    /* The inline session moved up: the editor speaks the STORED document
     again (the carry lives in the modal now) — and the retired reveal
     button never returns. */
    await waitFor(() => expect((screen.getByLabelText("Document content — paste the whole file here") as HTMLTextAreaElement).value).not.toContain(" + edited inline"));
    expect((screen.getByLabelText("Document content — paste the whole file here") as HTMLTextAreaElement).value).toContain("FAKE doc line 1");
    expect(screen.getByRole("button", { name: "Open the full document editor" })).toBeTruthy();
  });

  it("renders no Full editor button when the handler is not wired", async () => {
    const base = state();
    base.data.groups = [docGroup()];
    const call = vi.fn(async (action: string) => {
      if (action === "getGroupDocument") {
        return { ok: true, status: 200, document: "FAKE doc" };
      }
      return { ok: true, status: 200 };
    }) as unknown as CallFn;
    render(
      <GroupEditor
        mode="edit"
        state={base}
        call={call}
        readOnly={false}
        group={docGroup()}
        onDone={vi.fn()}
        onSelectEntry={vi.fn()}
        deleteEntry={vi.fn()}
        onManageItems={vi.fn()}
        onCancelCreate={vi.fn()}
      />,
    );
    await screen.findByLabelText("Document content — paste the whole file here");
    expect(screen.queryByRole("button", { name: "Open the full document editor" })).toBeNull();
  });

  /* v1.16.0 (DECISIONS §58): the owner asked for the bold "Replace
     document" label and the dim "Loaded"/"Edited" status chip to go. */
  it("shows neither the 'Replace document' label nor the 'Loaded/Edited' chip in the inline editor", async () => {
    setupDoc();
    await screen.findByLabelText("Document content — paste the whole file here");
    expect(screen.queryByText("Replace document")).toBeNull();
    expect(screen.queryByText("Loaded")).toBeNull();
    expect(screen.queryByText("Edited")).toBeNull();
    expect(screen.queryByRole("button", { name: "The stored document is loaded below" })).toBeNull();
    expect(screen.queryByRole("button", { name: "The document has local edits" })).toBeNull();
    /* The launch button is the row's one remaining control. */
    expect(screen.getByRole("button", { name: "Open the full document editor" })).toBeTruthy();
  });
});

/* ---- v1.15.0 (DECISIONS §57): the inline document editor is dual-mode ---- */

describe("GroupEditor document panel — dual mode", () => {
  function richDocGroup(): Group {
    return {
      id: "fake-doc-group-2",
      name: "FAKE Launch brief",
      categoryId: null,
      tags: [],
      itemIds: [],
      mode: "document",
      isSecret: false,
      docChars: 40,
      docLines: 3,
      docRich: true,
      pinned: true,
      useCount: 2,
      lastUsedAt: null,
      createdAt: "2025-01-01T00:00:00.000Z",
      updatedAt: "2025-01-01T00:00:00.000Z",
      deletedAt: null,
    };
  }

  function setupRichDoc() {
    const call = vi.fn(async (action: string) => {
      if (action === "getGroupDocument") {
        return {
          ok: true,
          status: 200,
          document: "<!--clavis-rich--><div><b>FAKE</b> launch brief 🚀</div><div>line two</div>",
        };
      }
      return { ok: true, status: 200 };
    }) as unknown as CallFn;
    const onOpenDocumentEditor = vi.fn();
    const base = state();
    base.data.groups = [richDocGroup()];
    render(
      <GroupEditor
        mode="edit"
        state={base}
        call={call}
        readOnly={false}
        group={richDocGroup()}
        onDone={vi.fn()}
        onSelectEntry={vi.fn()}
        deleteEntry={vi.fn()}
        onManageItems={vi.fn()}
        onOpenDocumentEditor={onOpenDocumentEditor}
        onCancelCreate={vi.fn()}
      />,
    );
    return { call, onOpenDocumentEditor };
  }

  /** A PLAIN document group (same shape as the hand-off suite's setupDoc). */
  function setupPlainDoc() {
    const call = vi.fn(async (action: string) => {
      if (action === "getGroupDocument") {
        return { ok: true, status: 200, document: "FAKE doc line 1\nFAKE doc line 2" };
      }
      return { ok: true, status: 200 };
    }) as unknown as CallFn;
    const onOpenDocumentEditor = vi.fn();
    const base = state();
    base.data.groups = [
      {
        ...richDocGroup(),
        id: "fake-doc-group-1",
        name: "FAKE Credentials file",
        isSecret: true,
        docRich: undefined,
        pinned: false,
      },
    ];
    render(
      <GroupEditor
        mode="edit"
        state={base}
        call={call}
        readOnly={false}
        group={base.data.groups[0]}
        onDone={vi.fn()}
        onSelectEntry={vi.fn()}
        deleteEntry={vi.fn()}
        onManageItems={vi.fn()}
        onOpenDocumentEditor={onOpenDocumentEditor}
        onCancelCreate={vi.fn()}
      />,
    );
    return { call, onOpenDocumentEditor };
  }

  it("shows the rich hint for a rich document and opens the inline editor in rich mode", async () => {
    setupRichDoc();
    /* U29: the editor renders on mount in the STORED mode — rich for a
       rich document; the hint under it is the editor's own (S7's single
       visible hint). */
    const ed = await screen.findByRole("textbox", { name: "Document content" });
    expect(ed.textContent).toContain("FAKE launch brief 🚀");
    expect(screen.getByRole("button", { name: "Bold" })).toBeTruthy();
    /* UX Round 6 (A5, reworked per §138): the richHint sentence DIES —
       the panel asserts its ABSENCE now (both render spots). */
    expect(screen.queryByText(/Rich text — formatting is kept in Clavis/i)).toBeNull();
  });

  it("flips a plain inline draft to rich and carries the mode up to the full editor", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const { onOpenDocumentEditor } = setupPlainDoc();
    await screen.findByLabelText("Document content — paste the whole file here");
    /* The stored FAKE doc is plain: flip it to rich — the words become one
       div per line, toolbar appears. */
    await user.click(screen.getByRole("radio", { name: "Rich text" }));
    const ed = await screen.findByRole("textbox", { name: "Document content" });
    expect(ed.innerHTML).toBe("<div>FAKE doc line 1</div><div>FAKE doc line 2</div>");
    /* The carry up to the full editor keeps the mode: the sentinel rides
       inside the draft string itself. */
    await user.click(screen.getByRole("button", { name: "Open the full document editor" }));
    expect(onOpenDocumentEditor).toHaveBeenCalledTimes(1);
    const [, carried] = vi.mocked(onOpenDocumentEditor).mock.calls[0];
    expect(String(carried).startsWith("<!--clavis-rich-->")).toBe(true);
  });

  it("saves an inline rich draft under the sentinel through setGroupDocument", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const { call } = setupRichDoc();
    const ed = await screen.findByRole("textbox", { name: "Document content" });
    ed.innerHTML = "<div><b>FAKE</b> edited inline ✅</div>";
    fireEvent.input(ed);
    await user.click(screen.getByRole("button", { name: "Save document" }));
    await waitFor(() =>
      expect(call).toHaveBeenCalledWith("setGroupDocument", {
        id: "fake-doc-group-2",
        document: "<!--clavis-rich--><div><b>FAKE</b> edited inline ✅</div>",
      }),
    );
  });
});


/* ────────────────────────────────────────────────────────────────
   §129 (the PC polish round) — grafted from the rebuild's saved
   pins (the round's eight new tests, one fact per test).
   ──────────────────────────────────────────────────────────────── */

/* ── §129 R1b (the PC polish round) — the group editor's copy voice ── */

describe("Group editor — §129 R1b copy voice", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("a secret group copy toasts ONE voice — the privacy note replaces the label", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const { toast } = await import("sonner");
    const { currentStrings } = await import("@/lib/clavis/i18n");
    const call = vi.fn(async (action: string) => {
      if (action === "copy") {
        return { ok: true, status: 200, copied: true, containsSecret: true, lineCount: 2 };
      }
      return { ok: true, status: 200 };
    }) as unknown as CallFn;
    render(
      <GroupEditor
        mode="edit"
        state={state()}
        call={call}
        readOnly={false}
        group={group()}
        onDone={vi.fn()}
        onSelectEntry={vi.fn()}
        deleteEntry={vi.fn()}
        onCancelCreate={vi.fn()}
      />,
    );
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const copyBtn = await screen.findByTitle(currentStrings().groupEditor.copyGroupTitle);
    await user.click(copyBtn);
    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledTimes(1);
    });
    expect(toast.success).toHaveBeenCalledWith(currentStrings().copy.copiedSecretNote, { duration: 1600 });
  });

  it("\"Copy all as markdown\" toasts the note alone — markdown exports always carry real values", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const { toast } = await import("sonner");
    const { currentStrings } = await import("@/lib/clavis/i18n");
    const call = vi.fn(async () => ({ ok: true, status: 200, copied: true })) as unknown as CallFn;
    render(
      <GroupEditor
        mode="edit"
        state={state()}
        call={call}
        readOnly={false}
        group={group()}
        onDone={vi.fn()}
        onSelectEntry={vi.fn()}
        deleteEntry={vi.fn()}
        onCancelCreate={vi.fn()}
      />,
    );
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    await user.click(screen.getByTitle(currentStrings().editorFields.moreActions));
    const item = await screen.findByRole("menuitem", {
      name: currentStrings().group.copyAllMarkdown,
    });
    await user.click(item);
    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledTimes(1);
    });
    expect(toast.success).toHaveBeenCalledWith(currentStrings().copy.copiedSecretNote, { duration: 1600 });
  });
});

/* ────────────────────────────────────────────────────────────────
   S7 (2026-12-17) — the editors + overflow/custom-fields round: the
   document sidebar's one-copy rule, the sidebar title's click-to-edit,
   the panel hint's edit-time dedupe, and the byte-exact inline
   round-trip with tricky bytes.
   ──────────────────────────────────────────────────────────────── */

describe("GroupEditor — S7 the document sidebar's one-copy rule", () => {
  it("a DOCUMENT group shows exactly ONE copy control — the panel's prominent 'Copy document'; the footer's identical glass Copy is retired", async () => {
    setupDoc();
    await screen.findByRole("heading", { name: "FAKE Credentials file" });
    /* The panel's labeled primary copy IS present (aria from docPanel.copyEntire). */
    expect(screen.getByRole("button", { name: "Copy the entire document" })).toBeTruthy();
    /* The retired footer duplicate (same backend verb, same payload —
       copyGroup vs copyDocument both call "copy" with kind:group). */
    expect(screen.queryByTitle("Copy the entire document, byte-identical")).toBeNull();
    expect(screen.queryByTitle("Copy the NAME=value block")).toBeNull();
    /* Exactly one Copy-labeled control in the whole editor. */
    expect(screen.getAllByRole("button", { name: /copy/i })).toHaveLength(1);
  });

  it("a REGULAR group keeps its footer Copy — it is that editor's only copy", async () => {
    setup();
    await screen.findByRole("heading", { name: "FAKE Deploy set" });
    expect(screen.getByTitle("Copy the NAME=value block")).toBeTruthy();
  });

  it("the document group's ⋯ menu keeps every verb: markdown copy, JSON/MD/TXT exports, Delete group", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    setupDoc();
    await screen.findByRole("heading", { name: "FAKE Credentials file" });
    await user.click(screen.getByTitle("More actions"));
    const items = screen.getAllByRole("menuitem");
    expect(items.map((mi) => mi.textContent)).toEqual([
      "Copy all as markdown",
      "Export JSON (backup-safe)",
      "Export Markdown",
      "Export Text",
      "Delete group",
    ]);
    /* S7: no orange plaintext hint anywhere in the menu. */
    for (const mi of items) {
      expect(mi.textContent).not.toContain("Contains your real value in plain text.");
    }
  });
});

describe("GroupEditor — S7 the sidebar title's click-to-edit (editors/inline-title.tsx adopted)", () => {
  it("idle renders the group's name as a quiet button in the heading — clicking it opens the rename input", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    setup();
    await screen.findByRole("heading", { name: "FAKE Deploy set" });
    await user.click(screen.getByRole("button", { name: "FAKE Deploy set" }));
    const input = screen.getByLabelText("Rename") as HTMLInputElement;
    expect(input.value).toBe("FAKE Deploy set");
  });

  it("Enter COMMITS into the group's ONE draft — header speaks the new name, Save appears, no auto-save", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const call = vi.fn(async () => ({ ok: true, status: 200 })) as unknown as CallFn;
    const base = state();
    render(
      <GroupEditor
        mode="edit"
        state={base}
        call={call}
        readOnly={false}
        group={group()}
        onDone={vi.fn()}
        onSelectEntry={vi.fn()}
        deleteEntry={vi.fn()}
        onManageItems={vi.fn()}
        onCancelCreate={vi.fn()}
      />,
    );
    await screen.findByRole("heading", { name: "FAKE Deploy set" });
    await user.click(screen.getByRole("button", { name: "FAKE Deploy set" }));
    await user.clear(screen.getByLabelText("Rename"));
    await user.type(screen.getByLabelText("Rename"), "FAKE Renamed set");
    await user.keyboard("{Enter}");
    expect(screen.getByRole("button", { name: "FAKE Renamed set" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Save" })).toBeTruthy();
    /* The commit is NOT a save: updateGroup never fires from the title. */
    expect(call).not.toHaveBeenCalledWith("updateGroup", expect.anything());
  });

  it("Escape CANCELS — the pre-edit name stays and the form is not dirty", async () => {
    const { currentStrings } = await import("@/lib/clavis/i18n");
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    setup();
    await screen.findByRole("heading", { name: "FAKE Deploy set" });
    await user.click(screen.getByRole("button", { name: "FAKE Deploy set" }));
    await user.clear(screen.getByLabelText("Rename"));
    await user.type(screen.getByLabelText("Rename"), "FAKE Gone away");
    await user.keyboard("{Escape}");
    expect(screen.getByRole("button", { name: "FAKE Deploy set" })).toBeTruthy();
    /* Not dirty: the quiet Saved status still speaks — S8's visual pass
       mirrored S6's item-editor shape into this sibling editor (the
       master-spec's "avoid a large permanent Saved button"; the S8 VLM
       sweep's find — the old F-020 disabled button is gone, the Save
       button takes the slot the moment the draft is dirty). */
    /* UX Round 5 (U57): the quiet line carries the stamp (the group's own
       updatedAt — the item editor's new shape). */
    expect(screen.getByRole("status").textContent).toBe(
      currentStrings().common.savedAt(formatSavedStamp("2025-01-01T00:00:00.000Z")),
    );
  });

  it("a DOCUMENT group's title carries the same affordance (one model across the detail column)", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    setupDoc();
    await screen.findByRole("heading", { name: "FAKE Credentials file" });
    await user.click(screen.getByRole("button", { name: "FAKE Credentials file" }));
    const input = screen.getByLabelText("Rename") as HTMLInputElement;
    expect(input.value).toBe("FAKE Credentials file");
    await user.type(input, " X");
    await user.keyboard("{Enter}");
    expect(screen.getByRole("button", { name: "FAKE Credentials file X" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Save" })).toBeTruthy();
  });

  it("CREATE renders today's static 'New group' heading — no click-to-edit affordance", async () => {
    const call = vi.fn(async () => ({ ok: true, status: 200 })) as unknown as CallFn;
    render(
      <GroupEditor
        mode="create"
        state={state()}
        call={call}
        readOnly={false}
        onDone={vi.fn()}
        onSelectEntry={vi.fn()}
        deleteEntry={vi.fn()}
        onCancelCreate={vi.fn()}
      />,
    );
    expect(await screen.findByRole("heading", { name: "New group" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "New group" })).toBeNull();
    /* The create form's Name input owns the name. */
    expect(screen.getByLabelText("Name")).toBeTruthy();
  });
});

describe("GroupEditor document panel — S7 the edit-time hint dedupe", () => {
  it("with the editor open (U29's default), the panel-level hint row is hidden — the editor's own hint is the one visible", async () => {
    setupDoc();
    await screen.findByRole("heading", { name: "FAKE Credentials file" });
    /* The editor renders on mount: the panel-level stored-verbatim row is
       gone (it renders only when the editor area does not); the editor's
       own hint (the overwrite note, plain mode) is the single hint. */
    await screen.findByLabelText("Document content — paste the whole file here");
    expect(screen.queryByText(/stored verbatim/i)).toBeNull();
    expect(screen.getByText(/Save overwrites the stored document/i)).toBeTruthy();
  });

  it("a FAILED fetch degrades to the closed-era panel — the stored hint speaks, never a dead editor", async () => {
    const base = state();
    base.data.groups = [docGroup()];
    const call = vi.fn(async (action: string) => {
      if (action === "getGroupDocument") {
        return { ok: false, status: 500 };
      }
      return { ok: true, status: 200 };
    }) as unknown as CallFn;
    render(
      <GroupEditor
        mode="edit"
        state={base}
        call={call}
        readOnly={false}
        group={docGroup()}
        onDone={vi.fn()}
        onSelectEntry={vi.fn()}
        deleteEntry={vi.fn()}
        onManageItems={vi.fn()}
        onCancelCreate={vi.fn()}
      />,
    );
    await screen.findByRole("heading", { name: "FAKE Credentials file" });
    await waitFor(() => expect(screen.queryByText(/Loading…/)).toBeNull());
    /* No editor area renders on a failed fetch — the panel-level hint and
       the stats/toggle stay, exactly the reveal era's closed panel. */
    expect(screen.queryByLabelText("Document content — paste the whole file here")).toBeNull();
    expect(screen.queryByRole("textbox", { name: "Document content" })).toBeNull();
    expect(screen.getByText(/stored verbatim/i)).toBeTruthy();
    expect(screen.getByText(/57 characters/i)).toBeTruthy();
  });
});

describe("GroupEditor document panel — S7 the byte-exact inline round-trip (tricky bytes)", () => {
  it("tabs, trailing spaces and unicode survive the inline editor UNCHANGED (plain mode never re-formats)", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    /* A document whose bytes would betray any trim/normalize: a tab
       indent, trailing spaces, and non-ASCII runes. (Line endings: the
       HTML textarea's API value normalizes CR/CRLF to LF by the platform
       spec itself — jsdom AND real browsers hand Clavis LF — so the app's
       byte-exact contract is over the API value; this pin proves Clavis
       adds NO normalization of its own on top. CRLF documents therefore
       save back as LF through ANY plain-textarea edit — pre-existing
       platform behavior, unchanged by S7.) */
    const tricky = "FAKE line one\n\tFAKE indented tab\nFAKE trailing spaces   \nFAKE unicode 🚀 تهران";
    const call = vi.fn(async (action: string) => {
      if (action === "getGroupDocument") {
        return { ok: true, status: 200, document: tricky };
      }
      return { ok: true, status: 200 };
    }) as unknown as CallFn;
    const base = state();
    base.data.groups = [
      { ...group(), id: "fake-doc-group-9", name: "FAKE Tricky doc", itemIds: [], mode: "document" as const },
    ];
    render(
      <GroupEditor
        mode="edit"
        state={base}
        call={call}
        readOnly={false}
        group={base.data.groups[0]}
        onDone={vi.fn()}
        onSelectEntry={vi.fn()}
        deleteEntry={vi.fn()}
        onManageItems={vi.fn()}
        onCancelCreate={vi.fn()}
      />,
    );
    await screen.findByRole("heading", { name: "FAKE Tricky doc" });
    const editor = await screen.findByLabelText("Document content — paste the whole file here");
    expect((editor as HTMLTextAreaElement).value).toBe(tricky);
    /* A real tail edit (the honest dirty path — a round-trip that lands
       clean would disable Save). The assertion proves the INTERIOR bytes
       ride to setGroupDocument untouched: any trim/normalize of the \r\n,
       the tab indent, the trailing spaces or the unicode runes would make
       the payload differ from tricky + the typed tail. */
    await user.type(editor, " + s7");
    await user.click(screen.getByRole("button", { name: "Save document" }));
    await waitFor(() => {
      expect(call).toHaveBeenCalledWith("setGroupDocument", {
        id: "fake-doc-group-9",
        document: tricky + " + s7",
      });
    });
  });
});
