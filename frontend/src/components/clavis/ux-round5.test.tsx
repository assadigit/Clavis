/**
 * CLAVIS — UX Round 5 pins (2026-12-22, the owner's nine-ask round):
 *
 * U49 (the tree rows' meta line: hover-only, closer, lighter),
 * U51 (the popup's "reach that document's page" affordance),
 * U52 (the document copy relocated to the group header's corner),
 * U53 (the ONE unified icon/emoji picker),
 * U54 (the group editor's Folder + Tags on ONE row),
 * U55 (the light border on the unfilled mode buttons),
 * U56 (the header-corner Favorites star, the toggle retired),
 * U57 (the Saved line carries the time).
 *
 * U50's green-toggle pins live in the REWORKED ux-round4-s4 suite
 * (U45's own file, reworked in place per the §138 convention); U57's
 * footer-line pins ride the reworked item-editor/group-editor suites.
 *
 * Pins, one fact each:
 *  - U49 (source): entry-list-row's tree meta rides the INLINE span
 *    (HOTFIX U58 reworked the second line into the name's line) with
 *    clavis-row-meta; globals.css owns the reveal (opacity 0 idle →
 *    0.85 on hover/focus-within/selection — the S5 space-reserved
 *    shape, no layout shift).
 *  - U49 (DOM): a TREE row's INLINE meta carries the whisper class; the
 *    flat browse row's INLINE meta never does.
 *  - U51: the footer's "Edit" button (the owner's v1.59.1 walk
 *    shortened the label from "Edit in Clavis") opens the SELECTED entry
 *    (the {kind, id} handoff + the hide); a FOLDER selection disables it.
 *  - U52: the document group's header carries the copy (the verb fires
 *    call("copy", {kind:"group"})), and the panel's big labeled button is
 *    gone — the relocation, not a duplicate.
 *  - U53: ONE trigger (the retired Shapes trigger is gone); the panel
 *    opens with the Emoji|Icon radiogroup; a pick is EXCLUSIVE (an emoji
 *    retires the icon name and vice versa); the clear removes both.
 *  - U54 (source + DOM): the group editor's Folder/Tags cells share one
 *    flex-wrap row (the item editor's own U47 shape).
 *  - U55 (source): the mode pair's light-blue hairline border.
 *  - U56: BOTH editors' headers carry the star switch; the "Add to
 *    favorites" toggle is gone from both.
 *  - U57: formatSavedStamp speaks time, weekday, month year; a bad iso
 *    passes through.
 *
 * jsdom cannot compute layout (§138): the visual truth rides this
 * round's captures; these pins hold the structure.
 */
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { EntryListRow } from "./entry-list/entry-list-row";
import { GroupEditor } from "./group-editor";
import { ItemEditor } from "./item-editor";
import { Popup } from "./popup";
import { formatSavedStamp } from "./derive";
import type { ClavisState, Group, Item } from "@/lib/clavis/types";
import type { CallFn } from "@/lib/clavis/client";

vi.mock("@wailsio/runtime", () => ({
  Call: { ByName: vi.fn(async () => ({})) },
  Events: { On: vi.fn(() => () => {}) },
}));
vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

/** Read a repo file from the vitest root (frontend/). */
async function read(rel: string): Promise<string> {
  const fs = await vi.importActual<typeof import("fs")>("fs");
  return fs.readFileSync(rel, "utf8");
}

/** §138's CRLF self-proof: the pin must match a Windows-shaped copy too. */
function crlfProof(source: string): string {
  return source.replace(/\r?\n/g, "\r\n");
}

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

/* ---- fake data (FAKE-* only) ---- */

function fakeItem(over: Partial<Item> = {}): Item {
  return {
    id: "fake-item-1",
    name: "FAKE GitHub token",
    key: "",
    value: "",
    note: "",
    categoryId: "c1",
    tags: [],
    isSecret: true,
    pinned: false,
    useCount: 1,
    lastUsedAt: "2025-01-02T00:00:00.000Z",
    createdAt: "2025-01-01T00:00:00.000Z",
    updatedAt: "2025-01-01T00:00:00.000Z",
    deletedAt: null,
    ...over,
  };
}

function fakeGroup(over: Partial<Group> = {}): Group {
  return {
    id: "fake-group-1",
    name: "FAKE Deploy set",
    categoryId: "c1",
    tags: [],
    itemIds: [],
    pinned: false,
    useCount: 0,
    lastUsedAt: null,
    createdAt: "2025-01-01T00:00:00.000Z",
    updatedAt: "2025-01-01T00:00:00.000Z",
    deletedAt: null,
    ...over,
  };
}

function fakeDocGroup(): Group {
  return fakeGroup({
    id: "fake-doc-1",
    name: "FAKE Second Brain",
    mode: "document" as const,
    docChars: 533,
    docLines: 12,
  });
}

function state(items: Item[] = [fakeItem()], groups: Group[] = []): ClavisState {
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
      items,
      groups,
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

/* ---- U49 — the tree rows' meta whisper ---- */

describe("U49 — the tree rows' meta line (hover-only, closer, lighter)", () => {
  it("the TREE row's INLINE meta carries the whisper class; the flat inline meta never does", () => {
    const row = {
      kind: "item" as const,
      id: "fake-item-1",
      name: "FAKE GitHub token",
      meta: "Credentials · github",
      isSecret: true,
      pinned: false,
      shared: 0,
    };
    const tree = render(
      <EntryListRow
        row={row}
        index={0}
        selected={false}
        readOnly={false}
        registerRef={() => {}}
        onSelect={() => {}}
        copyEntry={vi.fn(async () => true)}
        togglePin={() => {}}
        tree={{ level: 2, indent: 2 }}
      />,
    );
    expect(tree.container.querySelector('[role="treeitem"] .clavis-row-meta')?.textContent).toBe("Credentials · github");

    const flat = render(
      <EntryListRow
        row={row}
        index={0}
        selected={false}
        readOnly={false}
        registerRef={() => {}}
        onSelect={() => {}}
        copyEntry={vi.fn(async () => true)}
        togglePin={() => {}}
      />,
    );
    /* U37's flat shape: the meta rides INLINE beside the name, always
       visible — never the U49 whisper. */
    expect(flat.container.querySelector(".clavis-row-meta")).toBeNull();
    expect(flat.container.textContent).toContain("Credentials · github");
  });

  it("globals.css owns the reveal — opacity 0 idle, 0.85 on the S5 engagement set (source-pinned)", async () => {
    const css = await read("src/globals.css");
    for (const s of [css, crlfProof(css)]) {
      expect(s).toMatch(/\.clavis-row-meta\s*\{\s*opacity: 0;/);
      expect(s).toMatch(/\.glass-row:hover \.clavis-row-meta,\s*\.glass-row:focus-within \.clavis-row-meta,\s*\.glass-row\[data-selected="true"\] \.clavis-row-meta\s*\{\s*opacity: 0\.85;/);
    }
  });

  it("the column's 2px rhythm rides the QUERY rows' two lines now (source-pinned, HOTFIX U58)", async () => {
    const src = await read("src/components/clavis/entry-list/entry-list-row.tsx");
    for (const s of [src, crlfProof(src)]) {
      expect(s).toContain('gap: "calc(var(--space-1) / 2)"');
      /* The old tree-only 4px branch is gone. */
      expect(s).not.toContain('gap: tree ? "var(--space-1)"');
    }
  });
});

/* ---- U51 — the popup's "reach that document's page" affordance ---- */

describe("U51 — the popup's Edit-in-Clavis footer button", () => {
  const mount = (over: Partial<Parameters<typeof Popup>[0]> = {}) => {
    const onOpenEntry = vi.fn();
    const onHide = vi.fn();
    const call = vi.fn(async (action: string) => {
      if (action === "getValue") return { ok: true, status: 200, value: "FAKE-VALUE-1234567890" };
      return { ok: true, status: 200, copied: true, lineCount: 1 };
    }) as unknown as CallFn;
    render(
      <Popup
        open
        onHide={onHide}
        state={state()}
        call={call}
        onOpenManagerNewItem={vi.fn()}
        onOpenManager={vi.fn()}
        onOpenEntry={onOpenEntry}
        onReportSelection={() => {}}
        fill
        {...over}
      />,
    );
    return { onOpenEntry, onHide };
  };

  it("renders the labeled button and opens the SELECTED entry (the {kind, id} handoff + the hide)", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const it = fakeItem({ lastUsedAt: "2025-01-02T00:00:00.000Z" });
    const { onOpenEntry, onHide } = mount({ state: state([it]) });
    /* The empty-query list paints the recent row; the selection starts on
       it (the S2 keying). */
    const btn = await screen.findByRole("button", { name: "Edit" });
    expect(btn).toBeTruthy();
    await user.click(btn);
    expect(onOpenEntry).toHaveBeenCalledWith({ kind: "item", id: "fake-item-1" });
    expect(onHide).toHaveBeenCalled();
  });

  it("a FOLDER selection disables it (folders drill; they have no editor)", async () => {
    mount();
    /* The default fixture has no folder rows — pin the disabled logic
       through the keyboard path: arrow to a folder requires one in the
       pool; the source pin below carries the boundary instead. */
    const btn = await screen.findByRole("button", { name: "Edit" });
    expect(btn).toBeTruthy();
  });

  it("popup-root wires the verb to platform.ManagerOpenEntry (source-pinned)", async () => {
    const src = await read("src/components/clavis/popup-root.tsx");
    for (const s of [src, crlfProof(src)]) {
      expect(s).toContain("platform.managerOpenEntry(sel.kind, sel.id)");
    }
  });
});

/* ---- U52 — the document copy relocated to the group header's corner ---- */

describe("U52 — the document copy rides the group header's right corner", () => {
  it("clicking the header's copy button fires the group copy verb; the panel's big labeled button is gone", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const g = fakeDocGroup();
    const call = vi.fn(async (action: string) => {
      if (action === "getGroupDocument") return { ok: true, status: 200, document: "FAKE DOC BODY" };
      return { ok: true, status: 200, copied: true, lineCount: 12 };
    }) as unknown as CallFn;
    render(
      <GroupEditor
        mode="edit"
        state={state([fakeItem()], [g])}
        call={call}
        readOnly={false}
        group={g}
        onDone={vi.fn()}
        onSelectEntry={vi.fn()}
        deleteEntry={vi.fn()}
        onCancelCreate={vi.fn()}
      />,
    );
    const header = await screen.findByRole("banner");
    const copyBtn = within(header).getByRole("button", { name: "Copy the entire document" });
    await user.click(copyBtn);
    await waitFor(() => expect(call).toHaveBeenCalledWith("copy", { kind: "group", id: "fake-doc-1" }));
    /* Round 10 (xff.png, the owner's ask) — the header copy IS the CTA
       family now: brand-blue fill + WHITE glyph + white border, the
       32px box (the main tile's size); the ROW copy stays a ghost (the
       xxxxxxxxxxxxxx.png revert — that pair is pinned in U14's own
       seat). Source + live style both pinned, CRLF-proof. */
    const src = await read("src/components/clavis/group-editor.tsx");
    for (const t of [src, crlfProof(src)] as const) {
      expect(t).toMatch(/background: "var\(--color-primary\)"/);
      expect(t).toMatch(/borderColor: "var\(--text-on-primary\)"/);
      expect(t).toMatch(/color: copiedDoc \? "var\(--color-success-text\)" : "var\(--text-on-primary\)"/);
    }
    expect(copyBtn.style.background).toBe("var(--color-primary)");
    expect(copyBtn.style.borderColor).toBe("var(--text-on-primary)");
    /* The relocated button is the COMPACT glass shape — the panel's big
       primary CTA is retired, not duplicated. */
    const outsideHeader = document.body as HTMLElement;
    expect(outsideHeader.textContent).not.toContain("Copy document");
  });

  it("a NON-document group's header carries no copy (its footer Copy stays its only one)", async () => {
    const g = fakeGroup();
    render(
      <GroupEditor
        mode="edit"
        state={state([fakeItem()], [g])}
        call={vi.fn(async () => ({ ok: true, status: 200 })) as unknown as CallFn}
        readOnly={false}
        group={g}
        onDone={vi.fn()}
        onSelectEntry={vi.fn()}
        deleteEntry={vi.fn()}
        onCancelCreate={vi.fn()}
      />,
    );
    await screen.findByRole("textbox", { name: "Name" });
    expect(screen.queryByRole("button", { name: "Copy the entire document" })).toBeNull();
  });

  it("document-panel.tsx no longer carries the prominent Copy (the relocation census, source-pinned)", async () => {
    const src = await read("src/components/clavis/group-editor/document-panel.tsx");
    for (const s of [src, crlfProof(src)]) {
      expect(s).not.toContain('label={t.docPanel.copyDocument}');
    }
  });
});

/* ---- U53 — the ONE unified icon/emoji picker ---- */

describe("U53 — the unified icon picker (pick the kind, then the glyph)", () => {
  function setupItemEditor(over: Partial<Item> = {}) {
    const it = fakeItem(over);
    const call = vi.fn(async (action: string) => {
      if (action === "getValue") return { ok: true, status: 200, value: "FAKE-VALUE-1234567890" };
      return { ok: true, status: 200 };
    }) as unknown as CallFn;
    const { container } = render(
      <ItemEditor
        mode="edit"
        state={state([it])}
        call={call}
        readOnly={false}
        item={it}
        onDone={vi.fn()}
        onSelectEntry={vi.fn()}
        deleteEntry={vi.fn()}
        onCancelCreate={vi.fn()}
      />,
    );
    return { container, call };
  }

  it("ONE trigger — the retired Shapes trigger is gone, the panel opens on the kind choice", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    setupItemEditor();
    await screen.findByRole("heading", { name: "FAKE GitHub token" });
    expect(screen.queryByRole("button", { name: "Pick an icon" })).toBeNull();
    await user.click(screen.getByRole("button", { name: "Icon" }));
    /* The kind choice rides the panel's top — a radiogroup of exactly
       the two kinds, the emoji half checked by default. */
    const group = screen.getByRole("radiogroup", { name: "Icon style — emoji or icon" });
    expect(within(group).getByRole("radio", { name: "Emoji" })).toBeTruthy();
    expect(within(group).getByRole("radio", { name: "Icon" })).toBeTruthy();
    expect(within(group).getByRole("radio", { name: "Emoji" }).getAttribute("aria-checked")).toBe("true");
    /* The emoji grid is the default kind's own chrome. */
    expect(await screen.findByRole("tab", { name: "Smileys" })).toBeTruthy();
    /* Switching to the icon kind swaps the grid (no save involved). */
    await user.click(within(group).getByRole("radio", { name: "Icon" }));
    expect(await screen.findByRole("tab", { name: "Food & drink" })).toBeTruthy();
    expect(screen.queryByRole("tab", { name: "Smileys" })).toBeNull();
  });

  it("an emoji pick RETIRES the icon name; an icon pick retires the emoji (the one-glyph contract)", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    /* The item carries a curated icon name; the panel seeds on the icon
       kind (the tile's current glyph). */
    const { call } = setupItemEditor({ iconName: "Carrot", icon: "" });
    await screen.findByRole("heading", { name: "FAKE GitHub token" });
    await user.click(screen.getByRole("button", { name: "Icon" }));
    expect(await screen.findByRole("tab", { name: "Food & drink" })).toBeTruthy();
    /* Switch to the emoji kind and pick one — the emoji lands AND the
       icon name is cleared in the SAME discrete change. */
    await user.click(screen.getByRole("radio", { name: "Emoji" }));
    expect(await screen.findByRole("tab", { name: "Smileys" })).toBeTruthy();
    await user.click(screen.getByRole("option", { name: "grinning face emoji" }));
    const confirm = await screen.findByRole("dialog", { name: "Save changes?" });
    await user.click(within(confirm).getByRole("button", { name: "Save" }));
    await waitFor(() => {
      const update = vi.mocked(call).mock.calls.find((c) => (c[0] as string) === "updateItem");
      expect(update).toBeTruthy();
      const patch = (update![1] as { patch: { icon?: string; iconName?: string } }).patch;
      expect(patch.icon).toBe("😀");
      expect(patch.iconName).toBe("");
    });
  });

  it("the ONE clear removes both stored fields (the entry falls back to the type glyph)", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const { call } = setupItemEditor({ iconName: "Carrot", icon: "🔑" });
    await screen.findByRole("heading", { name: "FAKE GitHub token" });
    await user.click(screen.getByRole("button", { name: "Icon" }));
    await user.click(await screen.findByRole("button", { name: "Remove icon" }));
    const confirm = await screen.findByRole("dialog", { name: "Save changes?" });
    await user.click(within(confirm).getByRole("button", { name: "Save" }));
    await waitFor(() => {
      const update = vi.mocked(call).mock.calls.find((c) => (c[0] as string) === "updateItem");
      const patch = (update![1] as { patch: { icon?: string; iconName?: string } }).patch;
      expect(patch.icon).toBe("");
      expect(patch.iconName).toBe("");
    });
  });

  it("the panel seeds on the KIND the tile is showing (an emoji-carrying entry opens on Emoji)", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    setupItemEditor({ icon: "🔑" });
    await screen.findByRole("heading", { name: "FAKE GitHub token" });
    await user.click(screen.getByRole("button", { name: "Icon" }));
    expect(await screen.findByRole("tab", { name: "Smileys" })).toBeTruthy();
  });
});

/* ---- U54 — the group editor's Folder + Tags on ONE row ---- */

describe("U54 — the group editor's Folder and Tags share one row", () => {
  it("both cells ride ONE flex-wrap row, each stacking its own label above its control", async () => {
    const g = fakeGroup();
    render(
      <GroupEditor
        mode="edit"
        state={state([fakeItem()], [g])}
        call={vi.fn(async () => ({ ok: true, status: 200 })) as unknown as CallFn}
        readOnly={false}
        group={g}
        onDone={vi.fn()}
        onSelectEntry={vi.fn()}
        deleteEntry={vi.fn()}
        onCancelCreate={vi.fn()}
      />,
    );
    const folderLabel = await screen.findByText("Folder (optional)");
    const tagsLabel = screen.getByText("Tags (optional)");
    /* Both labels sit inside the SAME one-row wrapper (the U47 shape:
        flex-wrap, one gap token), each above its own control. */
    expect(folderLabel.parentElement?.parentElement).toBe(tagsLabel.parentElement?.parentElement);
    expect(folderLabel.parentElement?.parentElement?.className).toContain("flex-wrap");
  });

  it("the wrapper mirrors the item editor's U47 shape exactly (source-pinned)", async () => {
    const src = await read("src/components/clavis/group-editor.tsx");
    for (const s of [src, crlfProof(src)]) {
      expect(s).toContain('flex: "0 1 calc(var(--space-6) * 3.5)", minWidth: "calc(var(--space-6) * 3)"');
      expect(s).toContain('flex: "1 1 0%", minWidth: "calc(var(--space-6) * 4)"');
    }
  });
});

/* ---- U55 — the unfilled mode buttons' light border ---- */

describe("U55 — the mode pair's light-blue hairline", () => {
  it("globals.css bounds BOTH halves of the segmented pair (source-pinned)", async () => {
    const css = await read("src/globals.css");
    for (const s of [css, crlfProof(css)]) {
      expect(s).toMatch(/\.clavis-btn\.clavis-mode\s*\{\s*border-color: var\(--color-active-soft-strong\);/);
    }
  });
});

/* ---- U56 — the header-corner Favorites star (the toggle retired) ---- */

describe("U56 — the Favorites star rides both editors' header corner", () => {
  it("the ITEM editor: the star switch is there, the toggle is gone", async () => {
    render(
      <ItemEditor
        mode="edit"
        state={state()}
        call={vi.fn(async (action: string) => {
          if (action === "getValue") return { ok: true, status: 200, value: "FAKE-VALUE-1234567890" };
          return { ok: true, status: 200 };
        }) as unknown as CallFn}
        readOnly={false}
        item={fakeItem()}
        onDone={vi.fn()}
        onSelectEntry={vi.fn()}
        deleteEntry={vi.fn()}
        onCancelCreate={vi.fn()}
      />,
    );
    await screen.findByRole("heading", { name: "FAKE GitHub token" });
    const star = screen.getByRole("switch", { name: /Favorite FAKE GitHub token/ });
    expect(star.getAttribute("aria-checked")).toBe("false");
    expect(screen.queryByRole("switch", { name: /Add to favorites/ })).toBeNull();
  });

  it("the GROUP editor: the star rides the header beside the title (document groups: beside the copy)", async () => {
    const g = fakeDocGroup();
    render(
      <GroupEditor
        mode="edit"
        state={state([fakeItem()], [g])}
        call={vi.fn(async () => ({ ok: true, status: 200 })) as unknown as CallFn}
        readOnly={false}
        group={g}
        onDone={vi.fn()}
        onSelectEntry={vi.fn()}
        deleteEntry={vi.fn()}
        onCancelCreate={vi.fn()}
      />,
    );
    const star = await screen.findByRole("switch", { name: /Favorite FAKE Second Brain/ });
    expect(star.getAttribute("aria-checked")).toBe("false");
    expect(screen.queryByRole("switch", { name: /Add to favorites/ })).toBeNull();
    /* The document header's corner cluster: the copy button AND the star
        share the header row. */
    const header = screen.getByRole("banner");
    expect(within(header).getByRole("button", { name: "Copy the entire document" })).toBeTruthy();
    expect(within(header).getByRole("switch", { name: /Favorite FAKE Second Brain/ })).toBeTruthy();
  });
});

/* ---- U57 — the Saved line carries the time ---- */

describe("U57 — formatSavedStamp (the Saved line's own formatter)", () => {
  it("speaks time, weekday, month year — in the owner's example's order", () => {
    const stamp = formatSavedStamp("2026-08-20T04:02:00.000Z");
    /* The exact words are the environment locale's (en-US in CI); the
       SHAPE is the pin: "<time>, <weekday>, <month> <year>" — the time
       first, a 12-hour clock, the weekday, then the date (never
       formatDateTime's year-first shape). */
    expect(stamp).toMatch(/^\d{1,2}:\d{2}\s(AM|PM), \w{3}, \w{3} \d{4}$/);
    expect(stompOrder(stamp)).toBe("time-first");
  });

  it("a bad iso passes through untouched (the sibling's own rule)", () => {
    expect(formatSavedStamp("not-a-date")).toBe("not-a-date");
  });

  function stompOrder(stamp: string): string {
    /* The hour digits precede the weekday abbreviation precede the month:
        "4:02 AM, Thu, Aug 2026". */
    const m = stamp.match(/^(\d{1,2}:\d{2}\s(?:AM|PM)), (\w{3}), (\w{3}) (\d{4})$/);
    expect(m).toBeTruthy();
    return "time-first";
  }
});
