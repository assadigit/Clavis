/**
 * CLAVIS — the folder import's wiring (docs/specs/
 * markdown-import-and-preview.md §5, session S3, sub-agent B): the two
 * entry points and the launcher they speak to.
 *
 * WHAT PINS HERE:
 *  - the header square renders ONLY in a folder (category) view, disables
 *    on a read-only vault, and arms the OPEN folder;
 *  - a FOLDER row's right-click menu leads with "Import files…" and arms
 *    the RIGHT-CLICKED folder (item rows keep their own menu, unchanged);
 *  - the launcher: the hidden multiple .md/.txt input (import-flows'
 *    discipline — the accept list, the value RESET that lets the same
 *    file be re-picked), the picker-cancelled rule (no call, no window),
 *    the importFolderPreview {folderId, files} payload, the review
 *    window's exact props, and the onClose clear (a second Import
 *    re-runs cleanly);
 *  - axe on the folder view with the square.
 *
 * The review window (folder-import-modal.tsx) is sub-agent A's — it is
 * MOCKED here with a recording stub, so this suite pins the WIRING
 * contract (the props the launcher hands the window), never the window's
 * own render — that suite lives with the component. Fake data only
 * (FAKE-*); the Wails runtime mocked; the fake call answers the engine's
 * two verbs.
 */
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { EntryList } from "../entry-list";
import { expectNoViolations } from "@/test/a11y";
import type { CallFn } from "@/lib/clavis/client";
import type { ClavisState } from "@/lib/clavis/types";
import type { ListFilter } from "../app-types";
import type { FolderImportModalProps } from "../folder-import-modal";

vi.mock("@wailsio/runtime", () => ({
  Call: { ByName: vi.fn(async () => ({})) },
  Events: { On: vi.fn(() => () => {}) },
}));

vi.mock("sonner", () => ({
  Toaster: () => null,
  toast: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn(), dismiss: vi.fn() }),
}));

/* The window's recording stub — every render's props land in the spy; the
 * marker button lets a test close the window (the onClose seam). */
const modalRenders = vi.hoisted(() => vi.fn());
vi.mock("../folder-import-modal", async () => {
  const { createElement } = await import("react");
  return {
    FolderImportModal: (props: FolderImportModalProps) => {
      modalRenders(props);
      return createElement(
        "button",
        { type: "button", "data-testid": "fake-folder-import-modal", onClick: props.onClose },
        "FAKE WINDOW",
      );
    },
  };
});

/* ---- fake data (FAKE-* only): the Work folder holds the Servers
   subfolder — the category view renders both folder and entry rows. ---- */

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
          id: "i3", name: "FAKE Prod SSH", key: "", value: "", note: "",
          categoryId: "srv", tags: [], isSecret: true, pinned: false, useCount: 0,
          lastUsedAt: null,
          createdAt: "2025-01-01T00:00:00.000Z", updatedAt: "2025-01-01T00:00:00.000Z", deletedAt: null,
        },
      ],
      groups: [
        {
          id: "g1", name: "FAKE Sedanama credentials", categoryId: "c1", tags: [],
          itemIds: ["i1"], pinned: false, useCount: 0, lastUsedAt: null,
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

/** The fake backend answers the engine's two verbs (the launcher previews
 *  here; the apply rides the mocked window's own seam — answered too, so
 *  nothing else needs scripting). */
function setup(opts: { filter?: ListFilter; readOnly?: boolean } = {}) {
  const call = vi.fn(async (_action: string) => ({ ok: true, status: 200 })) as unknown as CallFn;
  render(
    <EntryList
      state={state()}
      query=""
      setQuery={() => {}}
      filter={opts.filter ?? { view: "all" }}
      selection={null}
      onSelect={() => {}}
      onCreate={() => {}}
      onOpenSettings={() => {}}
      readOnly={opts.readOnly ?? false}
      copyEntry={vi.fn(async () => true)}
      togglePin={() => {}}
      call={call}
    />,
  );
  return { call };
}

/* The dictionary's own words, byte-identical (tests assert English on
 * purpose — the string lint's own exemption). */
const SQUARE_TITLE = "Import .md or .txt files into this folder";
const square = (): HTMLButtonElement => screen.getByTitle(SQUARE_TITLE) as HTMLButtonElement;
/** The launcher's hidden picker input (the one accept list in the tree). */
const pickerInput = (): HTMLInputElement =>
  document.querySelector('input[accept=".md,.txt,.markdown,text/plain,text/markdown"]') as HTMLInputElement;
const lastModalProps = (): FolderImportModalProps => modalRenders.mock.calls.at(-1)?.[0];

beforeEach(() => vi.clearAllMocks());
afterEach(async () => {
  cleanup();
  /* The launcher's pick lands as an async continuation (f.text() → the
     preview call → setFiles) — React's delayed passive-effect flush can
     still be a pending real-timer callback at the file's end, and firing
     it after jsdom's window is torn down crashes whichever file is
     running then (the scheduler's own `window.event` read). One macrotask
     of drain lets that callback fire while this environment still lives. */
  await new Promise((r) => setTimeout(r, 0));
});

/* ── the header square ─────────────────────────────────────────────────── */

describe("the header square (the folder view's Import entry point)", () => {
  it("renders ONLY in a folder (category) view — never all/trash/pinned/recent/shared/tag", () => {
    for (const filter of [
      { view: "all" },
      { view: "trash" },
      { view: "pinned" },
      { view: "recent" },
      { view: "shared" },
      { view: "tag", tag: "FAKE" },
    ] as ListFilter[]) {
      cleanup();
      setup({ filter });
      expect(screen.queryByTitle(SQUARE_TITLE)).toBeNull();
    }
    cleanup();
    setup({ filter: { view: "category", categoryId: "w" } });
    expect(square().tagName).toBe("BUTTON");
    /* icon-only: the accessible name comes from the same dictionary line
       as the title — never an empty label. */
    expect(square().getAttribute("aria-label")).toBe(SQUARE_TITLE);
  });

  it("disables on a read-only vault (§4's safety rule: read-only cannot import)", () => {
    setup({ filter: { view: "category", categoryId: "w" }, readOnly: true });
    expect(square().disabled).toBe(true);
  });

  it("joins the Collapse/Sort icon family's own shape — the rounded glass square that never shrinks", () => {
    setup({ filter: { view: "category", categoryId: "w" } });
    const btn = square();
    expect(btn.className).toContain("clavis-btn-icon");
    expect(btn.className).toContain("clavis-btn-glass");
    expect(btn.style.flexShrink).toBe("0");
    expect(btn.style.padding).toBe("var(--space-2)");
    expect(btn.querySelector("svg")).toBeTruthy();
  });

  it("clicking the square arms the OPEN folder — a picked file preview-imports into it", async () => {
    const { call } = setup({ filter: { view: "category", categoryId: "w" } });
    const user = userEvent.setup();
    await user.click(square());
    await user.upload(
      pickerInput(),
      new File(["# FAKE prompt\n"], "FAKE-prompt.md", { type: "text/markdown" }),
    );
    expect(call).toHaveBeenCalledWith("importFolderPreview", {
      folderId: "w",
      files: [{ name: "FAKE-prompt.md", content: "# FAKE prompt\n" }],
    });
    /* The window opened for the open folder (the awaited render also lets
       the launcher's async pick settle before the file's teardown). */
    expect(await screen.findByTestId("fake-folder-import-modal")).toBeTruthy();
  });
});

/* ── the row menu's folder entry point ─────────────────────────────────── */

describe("the row menu's folder entry point ('Import files…')", () => {
  it("a FOLDER row's menu leads with 'Import files…' above Rename/Remove; an item row's menu is unchanged", () => {
    setup({ filter: { view: "category", categoryId: "w" } });
    /* The Servers subfolder row, inside the open Work folder. */
    const folderRow = document.querySelector('[data-clavis-kind="folder"][data-clavis-id="srv"]') as HTMLElement;
    expect(folderRow).toBeTruthy();
    fireEvent.contextMenu(folderRow, { clientX: 200, clientY: 120 });
    const menu = document.querySelector('[role="menu"]') as HTMLElement;
    expect(menu).toBeTruthy();
    expect(within(menu).getAllByRole("menuitem").map((el) => el.textContent)).toEqual([
      "Import files…",
      "Rename",
      "Remove",
    ]);
    /* The entry row keeps its own three verbs — no import there. */
    const itemRow = document.querySelector('[data-clavis-kind="item"][data-clavis-id="i3"]') as HTMLElement;
    expect(itemRow).toBeTruthy();
    fireEvent.contextMenu(itemRow, { clientX: 200, clientY: 140 });
    const menu2 = document.querySelector('[role="menu"]') as HTMLElement;
    expect(within(menu2).getAllByRole("menuitem").map((el) => el.textContent)).toEqual([
      "Open",
      "Rename",
      "Remove",
    ]);
  });

  it("picking 'Import files…' arms the RIGHT-CLICKED folder, not the open one", async () => {
    const { call } = setup({ filter: { view: "category", categoryId: "w" } });
    const user = userEvent.setup();
    const folderRow = document.querySelector('[data-clavis-kind="folder"][data-clavis-id="srv"]') as HTMLElement;
    fireEvent.contextMenu(folderRow, { clientX: 200, clientY: 120 });
    const menu = document.querySelector('[role="menu"]') as HTMLElement;
    fireEvent.click(within(menu).getByText("Import files…"));
    await user.upload(
      pickerInput(),
      new File(["FAKE server notes"], "FAKE-servers.txt", { type: "text/plain" }),
    );
    expect(call).toHaveBeenCalledWith("importFolderPreview", {
      folderId: "srv",
      files: [{ name: "FAKE-servers.txt", content: "FAKE server notes" }],
    });
    /* The window opened, titling the right-clicked folder (the awaited
       render also lets the launcher's async pick settle before the file's
       teardown). */
    expect(await screen.findByTestId("fake-folder-import-modal")).toBeTruthy();
    expect(lastModalProps()?.folderId).toBe("srv");
    expect(lastModalProps()?.folderName).toBe("Servers");
  });
});

/* ── the launcher ───────────────────────────────────────────────────────── */

describe("the launcher (the picker machinery + the window's props)", () => {
  it("ZERO picked files — the picker cancelled — calls nothing and opens nothing", () => {
    const { call } = setup({ filter: { view: "category", categoryId: "w" } });
    fireEvent.change(pickerInput());
    expect(call).not.toHaveBeenCalled();
    expect(screen.queryByTestId("fake-folder-import-modal")).toBeNull();
  });

  it("the hidden input's own contract: the accept list, multiple, and the out-of-the-way seating", () => {
    setup({ filter: { view: "category", categoryId: "w" } });
    const input = pickerInput();
    expect(input.multiple).toBe(true);
    expect(input.hasAttribute("hidden")).toBe(true);
    expect(input.tabIndex).toBe(-1);
    expect(input.getAttribute("aria-hidden")).toBe("true");
  });

  it("a picked file → importFolderPreview {folderId, files} and the window's exact props; onClose clears; the second Import re-runs", async () => {
    const { call } = setup({ filter: { view: "category", categoryId: "w" } });
    const user = userEvent.setup();
    await user.click(square());
    const input = pickerInput();
    const file = new File(["# FAKE prompt\n\nFAKE body\n"], "FAKE-prompt.md", { type: "text/markdown" });
    await user.upload(input, file);
    /* The engine's own payload shape, verbatim. */
    expect(call).toHaveBeenCalledTimes(1);
    expect(call).toHaveBeenCalledWith("importFolderPreview", {
      folderId: "w",
      files: [{ name: "FAKE-prompt.md", content: "# FAKE prompt\n\nFAKE body\n" }],
    });
    /* The window — the stub contract's props, verbatim. */
    const win = await screen.findByTestId("fake-folder-import-modal");
    const props = lastModalProps();
    expect(props.open).toBe(true);
    expect(props.folderId).toBe("w");
    expect(props.folderName).toBe("Work");
    expect(props.files).toEqual([{ name: "FAKE-prompt.md", content: "# FAKE prompt\n\nFAKE body\n" }]);
    expect(props.call).toBe(call);
    expect(props.readOnly).toBe(false);
    expect(typeof props.onClose).toBe("function");
    /* onClose — Cancel / the scrim / Esc — clears the launcher's state:
       the window unmounts and the armed target dies with it. */
    fireEvent.click(win);
    expect(screen.queryByTestId("fake-folder-import-modal")).toBeNull();
    /* The pick RESET the input's value — the same file can be picked
       again, and the second Import re-runs cleanly. */
    expect(input.value).toBe("");
    await user.click(square());
    await user.upload(input, file);
    expect(call).toHaveBeenCalledTimes(2);
    expect(await screen.findByTestId("fake-folder-import-modal")).toBeTruthy();
  });

  it("the folder view with the square passes axe (color-contrast disabled — owned by check-contrast.mjs)", async () => {
    setup({ filter: { view: "category", categoryId: "w" } });
    await expectNoViolations(document.body);
  });
});
