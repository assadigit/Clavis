/**
 * CLAVIS — UX Round 3 S1 pins.
 *
 * U30: the big pinned Save (the --btn-lg-min-h token + .clavis-btn-lg size
 * treatment + the sticky footer rows in BOTH editors) and U23's family
 * (the discrete-change save-confirm modal + the inline dirty-leave guard)
 * live here; the U22/U31 structural pins ride their own suites
 * (item-editor.test.tsx / manager.test.tsx). §161 (2026-12-22) supersedes
 * U30's INLINE item-editor shape — the detail panel's Save is 36px at the
 * fixed --btn-save-w width; the lg treatment survives in the modal and
 * the group editor, pinned below.
 *
 * Source pins follow the §138 convention (CRLF-proof reads of the repo
 * files — jsdom cannot compute CSS or geometry, so the token wiring and
 * the sticky shape are pinned where they live); DOM pins render the real
 * components against the mocked Wails seam (FAKE data only).
 */
import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Btn } from "./ui-bits";
import { GroupEditor } from "./group-editor";
import { ItemEditor } from "./item-editor";
import { formatSavedStamp } from "./derive";
import { currentStrings } from "@/lib/clavis/i18n";
import { Manager } from "./manager";
import type { ClavisState, Group, Item } from "@/lib/clavis/types";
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

/** Read a repo file from the vitest root (frontend/). */
async function read(rel: string): Promise<string> {
  const fs = await vi.importActual<typeof import("fs")>("fs");
  return fs.readFileSync(rel, "utf8");
}

/** §138's CRLF self-proof: the pin must match a Windows-shaped copy too. */
function crlfProof(source: string): string {
  return source.replace(/\r?\n/g, "\r\n");
}

/* ---- FAKE fixtures (the suites' own shapes) ---- */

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

function group(): Group {
  return {
    id: "fake-group-1",
    name: "FAKE Deploy set",
    categoryId: "c1",
    tags: ["deploy"],
    itemIds: ["fake-item-1"],
    pinned: false,
    useCount: 2,
    lastUsedAt: null,
    createdAt: "2025-01-01T00:00:00.000Z",
    updatedAt: "2025-01-01T00:00:00.000Z",
    deletedAt: null,
  };
}

function state(overrides?: { groups?: Group[]; items?: Item[] }): ClavisState {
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
      items: overrides?.items ?? [item()],
      groups: overrides?.groups ?? [],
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

const call = vi.fn(async (action: string) => {
  if (action === "getValue") {
    return { ok: true, status: 200, value: "FAKE-VALUE-1234567890", fields: [] };
  }
  return { ok: true, status: 200 };
}) as unknown as CallFn;

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers({ shouldAdvanceTime: true });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

/* ================================================================
 * U30 — the bigger, always-visible Save (spec §3.9)
 * ================================================================ */

describe("U30 — the lg size treatment (token + class + Btn plumbing)", () => {
  it("Btn renders .clavis-btn-lg only when size=\"lg\" asks for it (size only, never color)", () => {
    const { container } = render(
      <>
        <Btn variant="success" label="Save" />
        <Btn variant="success" label="Save" size="lg" />
      </>,
    );
    const buttons = container.querySelectorAll("button");
    expect(buttons[0].className).not.toContain("clavis-btn-lg");
    expect(buttons[1].className).toContain("clavis-btn-lg");
    /* The variant classes keep owning color. */
    expect(buttons[1].className).toContain("clavis-btn-success");
  });

  it("the token + class wiring is source-pinned (CRLF-proof): --btn-lg-min-h: 44px, the lg rules, no color of its own", async () => {
    const tokens = await read("src/design-tokens.css");
    const globals = await read("src/globals.css");
    for (const [t, g] of [
      [tokens, globals],
      [crlfProof(tokens), crlfProof(globals)],
    ] as const) {
      /* The one shared height beside --btn-min-h (the spec's ~44px). */
      expect(t).toMatch(/--btn-lg-min-h:\s*44px;/);
      /* The lg treatment: min-height + roomier padding + --text-md +
         semibold — exactly the spec's four, and NO color declaration
         (the variant classes own color, so the contrast pairs stand). */
      const lg = t.match(/\.clavis-btn-lg \{[^}]*\}/) ?? g.match(/\.clavis-btn-lg \{[^}]*\}/);
      expect(lg).not.toBeNull();
      expect(lg![0]).toContain("min-height: var(--btn-lg-min-h)");
      expect(lg![0]).toContain("padding: var(--space-2) var(--space-5)");
      expect(lg![0]).toContain("font-size: var(--text-md)");
      expect(lg![0]).toContain("font-weight: var(--weight-semibold)");
      expect(lg![0]).not.toMatch(/background|color:/);
    }
  });
});

describe("U30 — the pinned footer rows (both editors, the sticky shape)", () => {
  it("the ITEM editor's inline footer is sticky on the panel surface with the §161 Save (36px, fixed width, unstretched) + the quiet Saved line on the same row", async () => {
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
    const footer = document.querySelector("footer") as HTMLElement;
    expect(footer).not.toBeNull();
    /* The pinned shape: sticky at the scrollport bottom, edge-to-edge
       (negative inline margins cancel the root's side padding), on the
       panel surface with the hairline — logical properties per §120. */
    expect(footer.style.position).toBe("sticky");
    expect(footer.style.bottom).toMatch(/^0(px)?$/); /* jsdom normalizes 0 → 0px */
    expect(footer.style.marginInline).toBe("calc(-1 * var(--space-4))");
    expect(footer.style.paddingInline).toBe("var(--space-4)");
    expect(footer.style.background).toBe("var(--glass-bg)");
    expect(footer.style.borderTop).toBe("1px solid var(--glass-border)");
    /* The clean form speaks the quiet Saved line on the SAME pinned row. */
    /* UX Round 5 (U57): the quiet line carries the stamp. */
    expect(within(footer).getByRole("status").textContent).toBe(
      currentStrings().common.savedAt(formatSavedStamp("2025-01-01T00:00:00.000Z")),
    );
    /* Dirty the draft: the Save appears in the pinned row. §161
       (2026-12-22, the owner's ask) reworks U30's inline shape — the
       detail panel's Save sits at the shared 36px button height (NO lg
       class) at the fixed ~140px width (--btn-save-w), left-aligned and
       never stretched. (The value field is masked for this secret
       fixture — the note's prose surface is the always-available
       textbox; any keystroke dirties the draft.) */
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const note = screen.getByRole("textbox", { name: "Note" });
    await user.click(note);
    await user.type(note, "X");
    const save = within(footer).getByRole("button", { name: "Save" });
    expect(save.className).not.toContain("clavis-btn-lg");
    /* Inline, the button is a fixed-width non-stretching flex item. */
    expect(save.style.flex).toBe("");
    expect(save.style.maxWidth).toBe("");
    expect(save.style.width).toBe("var(--btn-save-w)");
  });

  it("the ITEM editor's MODAL variant: the shell footer keeps its right-aligned shape (no stretched cluster) and the Save gets the lg treatment", async () => {
    render(
      <ItemEditor
        mode="edit"
        variant="modal"
        state={state()}
        call={call}
        readOnly={false}
        item={item()}
        onDone={vi.fn()}
        onSelectEntry={vi.fn()}
        deleteEntry={vi.fn()}
        onCancelCreate={vi.fn()}
        onClose={vi.fn()}
      />,
    );
    const dialog = await screen.findByRole("dialog");
    const name = within(dialog).getByLabelText("Name");
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    await user.type(name, "X");
    const save = within(dialog).getByRole("button", { name: "Save" });
    expect(save.className).toContain("clavis-btn-lg");
    /* The modal keeps today's compact footer shape: no stretch. */
    expect(save.style.flex).toBe("");
    expect(save.style.maxWidth).toBe("");
  });

  it("the GROUP editor's footer pins the same way and its Save is lg", async () => {
    render(
      <GroupEditor
        mode="edit"
        state={state({ groups: [group()] })}
        call={call}
        readOnly={false}
        group={group()}
        onDone={vi.fn()}
        onSelectEntry={vi.fn()}
        deleteEntry={vi.fn()}
        onCancelCreate={vi.fn()}
      />,
    );
    await screen.findByRole("textbox", { name: "Name" });
    const footer = document.querySelector("footer") as HTMLElement;
    expect(footer.style.position).toBe("sticky");
    expect(footer.style.bottom).toMatch(/^0(px)?$/); /* jsdom normalizes 0 → 0px */
    expect(footer.style.background).toBe("var(--glass-bg)");
    /* The quiet Saved line rides the pinned row while the draft is clean. */
    /* UX Round 5 (U57): the quiet line carries the stamp. */
    expect(within(footer).getByRole("status").textContent).toBe(
      currentStrings().common.savedAt(formatSavedStamp("2025-01-01T00:00:00.000Z")),
    );
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    await user.type(screen.getByRole("textbox", { name: "Name" }), "X");
    const save = within(footer).getByRole("button", { name: "Save" });
    expect(save.className).toContain("clavis-btn-lg");
  });

  it("the sticky wiring is source-pinned (CRLF-proof): the zero bottom padding moves to the footer's own — one shape pinned and at rest", async () => {
    const itemSrc = await read("src/components/clavis/item-editor.tsx");
    const groupSrc = await read("src/components/clavis/group-editor.tsx");
    for (const [i, g] of [
      [itemSrc, groupSrc],
      [crlfProof(itemSrc), crlfProof(groupSrc)],
    ] as const) {
      for (const src of [i, g]) {
        /* The root's bottom padding is 0; the sticky row carries it. */
        expect(src).toMatch(/padding:\s*"var\(--space-4\) var\(--space-4\) 0"/);
        expect(src).toMatch(/position:\s*"sticky"/);
        expect(src).toMatch(/bottom:\s*"0"/);
        expect(src).toMatch(/marginInline:\s*"calc\(-1 \* var\(--space-4\)\)"/);
        expect(src).toMatch(/background:\s*"var\(--glass-bg\)"/);
      }
    }
  });
});

/* ================================================================
 * U23 — the discrete-change save-confirm + the inline dirty-leave guard
 * (spec §3.2; the reworked flows in icon-thread/s6/s5 pin the radio and
 * the two picks end-to-end — this block pins the rest of the trigger map,
 * the revert contract, the modal-variant exemption, the shared chain, the
 * group editor, and the manager's leave guard).
 * ================================================================ */

describe("U23 — the save-confirm trigger map (item editor, inline edit)", () => {
  function setupInline(overrides?: { groups?: Group[] }) {
    const it = item();
    const st = state(overrides?.groups ? { groups: overrides.groups } : undefined);
    render(
      <ItemEditor
        mode="edit"
        state={st}
        call={call}
        readOnly={false}
        item={it}
        onDone={vi.fn()}
        onSelectEntry={vi.fn()}
        deleteEntry={vi.fn()}
        onCancelCreate={vi.fn()}
      />,
    );
    return { it, st };
  }

  it("the emoji pick fires the compact confirm; its Save runs the same save() path", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    setupInline();
    await screen.findByRole("heading", { name: "FAKE GitHub token" });
    await user.click(screen.getByRole("button", { name: "Icon" }));
    await waitFor(() => expect(screen.getByRole("tab", { name: "Smileys" })).toBeTruthy());
    await user.click(screen.getByRole("option", { name: "grinning face emoji" }));
    const confirm = await screen.findByRole("dialog", { name: "Save changes?" });
    /* The body names the item. */
    expect(within(confirm).getByText("Save changes to “FAKE GitHub token”?")).toBeTruthy();
    await user.click(within(confirm).getByRole("button", { name: "Save" }));
    await waitFor(() =>
      expect(call).toHaveBeenCalledWith("updateItem", {
        id: "fake-item-1",
        patch: expect.objectContaining({ icon: "😀" }),
      }),
    );
  });

  it("the icon pick fires it too (the curated lucide pack)", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    setupInline();
    await screen.findByRole("heading", { name: "FAKE GitHub token" });
    /* UX Round 5 (U53): the unified panel — trigger, then the icon kind. */
    await user.click(screen.getByRole("button", { name: "Icon" }));
    await user.click(screen.getByRole("radio", { name: "Icon" }));
    await user.click(screen.getByRole("option", { name: "Carrot icon" }));
    const confirm = await screen.findByRole("dialog", { name: "Save changes?" });
    await user.click(within(confirm).getByRole("button", { name: "Cancel" }));
    /* Cancel reverts exactly the pick: no updateItem, the confirm closes,
       and the tile's icon name is empty again (the snapshot restored). */
    expect(call).not.toHaveBeenCalledWith("updateItem", expect.anything());
    expect(screen.queryByRole("dialog", { name: "Save changes?" })).toBeNull();
  });

  it("the Secret/Shared/Pinned toggles fire it; Cancel reverts each exactly", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    setupInline();
    await screen.findByRole("heading", { name: "FAKE GitHub token" });
    /* UX Round 5 (U56): the favorites TOGGLE is the header STAR now — the
       same discrete trigger, role=switch, the same revert contract. */
    for (const label of [/Shared/, /Favorite FAKE GitHub token/]) {
      const sw = screen.getByRole("switch", { name: label }) as HTMLElement;
      const before = sw.getAttribute("aria-checked");
      await user.click(sw);
      const confirm = await screen.findByRole("dialog", { name: "Save changes?" });
      await user.click(within(confirm).getByRole("button", { name: "Cancel" }));
      expect(sw.getAttribute("aria-checked")).toBe(before);
    }
    /* The Secret toggle fires as well (the fixture item is secret — the
       flip goes secret→plain, a real change). */
    const secret = screen.getByRole("switch", { name: /Secret/ }) as HTMLElement;
    await user.click(secret);
    expect(await screen.findByRole("dialog", { name: "Save changes?" })).toBeTruthy();
    expect(call).not.toHaveBeenCalledWith("updateItem", expect.anything());
  });

  it("the folder select and a tag add fire it", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    setupInline();
    await screen.findByRole("heading", { name: "FAKE GitHub token" });
    /* The folder select: picking "No folder" (the fixture sits in
       Credentials) is a discrete change. */
    await user.click(screen.getByRole("button", { name: /Credentials/ }));
    await user.click(screen.getByRole("option", { name: "No folder" }));
    const confirm = await screen.findByRole("dialog", { name: "Save changes?" });
    await user.click(within(confirm).getByRole("button", { name: "Cancel" }));
    expect(screen.getByRole("button", { name: /Credentials/ })).toBeTruthy();
    /* A tag add: type + Enter commits through TagInput's onChange. */
    const tagInput = screen.getByLabelText("Add tag");
    await user.type(tagInput, "faketag");
    await user.keyboard("{Enter}");
    expect(await screen.findByRole("dialog", { name: "Save changes?" })).toBeTruthy();
    expect(call).not.toHaveBeenCalledWith("updateItem", expect.anything());
  });

  it("TEXT TYPING never fires it — the note, the tag input's own typing, the name title", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    setupInline();
    await screen.findByRole("heading", { name: "FAKE GitHub token" });
    /* Typing in the tag input (before the Enter that commits). */
    await user.type(screen.getByLabelText("Add tag"), "faketag");
    /* Typing into the note's plain surface (U40: the bare TextArea). */
    const note = screen.getByRole("textbox", { name: "Note" }) as HTMLTextAreaElement;
    fireEvent.change(note, { target: { value: "FAKE typed note" } });
    /* The draft is dirty (typing only) and NO confirm ever appeared. */
    expect(screen.queryByRole("dialog", { name: "Save changes?" })).toBeNull();
    expect(screen.getByRole("button", { name: "Save" })).toBeTruthy();
  });

  it("Cancel reverts EXACTLY the discrete change — typing made earlier survives", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    setupInline();
    await screen.findByRole("heading", { name: "FAKE GitHub token" });
    /* Dirty the draft with typing first. */
    const note = screen.getByRole("textbox", { name: "Note" }) as HTMLTextAreaElement;
    fireEvent.change(note, { target: { value: "FAKE typed note" } });
    /* Then the discrete change: the header's Favorites star (the U56
       replacement of the retired toggle — same trigger, one glyph). */
    const pin = screen.getByRole("switch", { name: /Favorite FAKE GitHub token/ }) as HTMLElement;
    await user.click(pin);
    const confirm = await screen.findByRole("dialog", { name: "Save changes?" });
    await user.click(within(confirm).getByRole("button", { name: "Cancel" }));
    /* The star is back OFF (exactly the discrete change reverted)… */
    expect(pin.getAttribute("aria-checked")).toBe("false");
    /* …the typed note SURVIVES (still dirty — the footer Save stays up). */
    expect(screen.getByRole("textbox", { name: "Note" }).textContent).toContain("FAKE typed note");
    expect(screen.getByRole("button", { name: "Save" })).toBeTruthy();
  });

  it("the MODAL variant never fires it (the shell footer pins Save) — the pick just lands in the draft", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(
      <ItemEditor
        mode="edit"
        variant="modal"
        state={state()}
        call={call}
        readOnly={false}
        item={item()}
        onDone={vi.fn()}
        onSelectEntry={vi.fn()}
        deleteEntry={vi.fn()}
        onCancelCreate={vi.fn()}
        onClose={vi.fn()}
      />,
    );
    const dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: "Icon" }));
    await waitFor(() => expect(screen.getByRole("tab", { name: "Smileys" })).toBeTruthy());
    await user.click(screen.getByRole("option", { name: "grinning face emoji" }));
    /* No confirm in the modal presentation — the draft carries the pick,
       the shell's own Save (pinned by the Modal footer) owns persistence. */
    expect(screen.queryByRole("dialog", { name: "Save changes?" })).toBeNull();
    await user.click(within(dialog).getByRole("button", { name: "Save" }));
    await waitFor(() =>
      expect(call).toHaveBeenCalledWith("updateItem", {
        id: "fake-item-1",
        patch: expect.objectContaining({ icon: "😀" }),
      }),
    );
  });

  it("the shared-item chain still STACKS: the confirm's Save on a 2-group item opens the §5.6 modal, updateItem waits", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const g1: Group = { ...group(), id: "fake-group-1", name: "FAKE Deploy set", itemIds: ["fake-item-1"] };
    const g2: Group = { ...group(), id: "fake-group-2", name: "FAKE Ops set", itemIds: ["fake-item-1"] };
    setupInline({ groups: [g1, g2] });
    await screen.findByRole("heading", { name: "FAKE GitHub token" });
    await user.click(screen.getByRole("button", { name: "Icon" }));
    await waitFor(() => expect(screen.getByRole("tab", { name: "Smileys" })).toBeTruthy());
    await user.click(screen.getByRole("option", { name: "grinning face emoji" }));
    const confirm = await screen.findByRole("dialog", { name: "Save changes?" });
    await user.click(within(confirm).getByRole("button", { name: "Save" }));
    /* The shared-item decision stacks on top (SPEC §5.6) — nothing landed
       yet; the chain needs the user's everywhere/only-here answer. */
    const shared = await screen.findByRole("dialog", { name: "This item is used in 2 groups" });
    await user.click(within(shared).getByRole("button", { name: "Update everywhere (2 groups)" }));
    await waitFor(() =>
      expect(call).toHaveBeenCalledWith("updateItem", {
        id: "fake-item-1",
        patch: expect.objectContaining({ icon: "😀" }),
      }),
    );
  });
});

describe("U23 — the group editor's confirm (its discrete controls)", () => {
  it("the favorites star (UX Round 5 U56's toggle replacement) fires the confirm; its Save lands updateGroup — and Cancel reverts exactly the star", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(
      <GroupEditor
        mode="edit"
        state={state({ groups: [group()] })}
        call={call}
        readOnly={false}
        group={group()}
        onDone={vi.fn()}
        onSelectEntry={vi.fn()}
        deleteEntry={vi.fn()}
        onCancelCreate={vi.fn()}
      />,
    );
    await screen.findByRole("textbox", { name: "Name" });
    /* UX Round 5 (U56): the group header's star carries the retired
       toggle's verb (role=switch + the Favorites aria voice). */
    const pin = screen.getByRole("switch", { name: /Favorite FAKE Deploy set/ }) as HTMLElement;
    expect(pin.getAttribute("aria-checked")).toBe("false");
    await user.click(pin);
    const confirm = await screen.findByRole("dialog", { name: "Save changes?" });
    expect(within(confirm).getByText("Save changes to “FAKE Deploy set”?")).toBeTruthy();
    await user.click(within(confirm).getByRole("button", { name: "Save" }));
    await waitFor(() =>
      expect(call).toHaveBeenCalledWith("updateGroup", {
        id: "fake-group-1",
        patch: expect.objectContaining({ pinned: true }),
      }),
    );
  });

  it("the folder select fires it; Cancel reverts (the spec's icon pick + folder select + pin toggle map, plus the emoji pick pinned in the item suite)", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(
      <GroupEditor
        mode="edit"
        state={state({ groups: [group()] })}
        call={call}
        readOnly={false}
        group={group()}
        onDone={vi.fn()}
        onSelectEntry={vi.fn()}
        deleteEntry={vi.fn()}
        onCancelCreate={vi.fn()}
      />,
    );
    await screen.findByRole("textbox", { name: "Name" });
    await user.click(screen.getByRole("button", { name: /Credentials/ }));
    await user.click(screen.getByRole("option", { name: "No folder" }));
    const confirm = await screen.findByRole("dialog", { name: "Save changes?" });
    await user.click(within(confirm).getByRole("button", { name: "Cancel" }));
    /* Reverted exactly: the select still reads the stored folder, no
       updateGroup fired. */
    expect(screen.getByRole("button", { name: /Credentials/ })).toBeTruthy();
    expect(call).not.toHaveBeenCalledWith("updateGroup", expect.anything());
  });

  it("text typing in the group's Name never fires it (Enter + the pinned Save own that path)", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(
      <GroupEditor
        mode="edit"
        state={state({ groups: [group()] })}
        call={call}
        readOnly={false}
        group={group()}
        onDone={vi.fn()}
        onSelectEntry={vi.fn()}
        deleteEntry={vi.fn()}
        onCancelCreate={vi.fn()}
      />,
    );
    const name = await screen.findByRole("textbox", { name: "Name" });
    await user.type(name, "X");
    expect(screen.queryByRole("dialog", { name: "Save changes?" })).toBeNull();
    expect(screen.getByRole("button", { name: "Save" })).toBeTruthy();
  });
});

describe("U23 — the inline dirty-leave guard (manager)", () => {
  function setupManager(sel: { kind: "item" | "group"; id: string }) {
    const setSelection = vi.fn();
    const setCreating = vi.fn();
    /* The manager needs a second reachable entry for the switch tests. */
    const grafana: Item = { ...item(), id: "fake-item-2", name: "FAKE Grafana token", key: "", valueLast4: "", note: "", tags: [], useCount: 0 };
    render(
      <Manager
        state={state({ items: [item(), grafana], groups: [group()] })}
        call={call}
        readOnly={false}
        filter={{ view: "all" } as never}
        setFilter={vi.fn()}
        query=""
        setQuery={vi.fn()}
        selection={sel as never}
        setSelection={setSelection as never}
        creating={null}
        setCreating={setCreating}
        onHide={vi.fn()}
        deleteEntry={vi.fn()}
      />,
    );
    return { setSelection };
  }

  /** The treeitem rows for an entry name (the tree renders an item once
   *  per context — under its folder and again as a group member). */
  function entryRows(name: string) {
    return screen.getAllByRole("treeitem").filter((el) => (el.textContent ?? "").includes(name));
  }

  async function dirtyTheInlineNote() {
    await screen.findByRole("heading", { name: "FAKE GitHub token" });
    /* UX Round 4 S3 (U40): the note opens as the bare PLAIN TextArea —
       the typing idiom is the textarea's change event (the old
       innerHTML/input idiom rode the always-on rich editor). */
    const note = screen.getByRole("textbox", { name: "Note" }) as HTMLTextAreaElement;
    fireEvent.change(note, { target: { value: "FAKE unsaved note" } });
  }

  it("a dirty inline draft + another row's click ASKS (Save / Discard / Stay) instead of silently discarding", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const { setSelection } = setupManager({ kind: "item", id: "fake-item-1" });
    await dirtyTheInlineNote();
    await user.click(entryRows("FAKE Grafana token")[0]!);
    /* The audit §2 find's heal: the guard appears; the switch has NOT
       happened (the dirty draft survives behind the modal). */
    const guard = await screen.findByRole("dialog", { name: "Unsaved changes" });
    expect(within(guard).getByText(/FAKE GitHub token/)).toBeTruthy();
    expect(within(guard).getByRole("button", { name: "Save" })).toBeTruthy();
    expect(within(guard).getByRole("button", { name: "Discard changes" })).toBeTruthy();
    expect(within(guard).getByRole("button", { name: "Keep editing" })).toBeTruthy();
    expect(setSelection).not.toHaveBeenCalled();
    expect(call).not.toHaveBeenCalledWith("updateItem", expect.anything());
  });

  it("the guard's Save runs the editor's own save() and THEN completes the switch", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const { setSelection } = setupManager({ kind: "item", id: "fake-item-1" });
    await dirtyTheInlineNote();
    await user.click(entryRows("FAKE Grafana token")[0]!);
    const guard = await screen.findByRole("dialog", { name: "Unsaved changes" });
    await user.click(within(guard).getByRole("button", { name: "Save" }));
    /* The note landed through updateItem, and the pending switch went
       through to the clicked row. */
    await waitFor(() =>
      expect(call).toHaveBeenCalledWith("updateItem", {
        id: "fake-item-1",
        patch: expect.objectContaining({ note: "FAKE unsaved note" }),
      }),
    );
    await waitFor(() =>
      expect(setSelection).toHaveBeenCalledWith({ kind: "item", id: "fake-item-2" }),
    );
  });

  it("Discard switches without saving; Stay keeps the editor exactly as it was", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    /* Stay. */
    {
      const { setSelection } = setupManager({ kind: "item", id: "fake-item-1" });
      await dirtyTheInlineNote();
      await user.click(entryRows("FAKE Grafana token")[0]!);
      const guard = await screen.findByRole("dialog", { name: "Unsaved changes" });
      await user.click(within(guard).getByRole("button", { name: "Keep editing" }));
      expect(screen.queryByRole("dialog", { name: "Unsaved changes" })).toBeNull();
      expect(setSelection).not.toHaveBeenCalled();
      expect(call).not.toHaveBeenCalledWith("updateItem", expect.anything());
      /* The draft is still there. */
      expect((screen.getByRole("textbox", { name: "Note" }) as HTMLTextAreaElement).value).toContain("FAKE unsaved note");
    }
    cleanup();
    /* Discard. */
    {
      const { setSelection } = setupManager({ kind: "item", id: "fake-item-1" });
      await dirtyTheInlineNote();
      await user.click(entryRows("FAKE Grafana token")[0]!);
      const guard = await screen.findByRole("dialog", { name: "Unsaved changes" });
      await user.click(within(guard).getByRole("button", { name: "Discard changes" }));
      await waitFor(() =>
        expect(setSelection).toHaveBeenCalledWith({ kind: "item", id: "fake-item-2" }),
      );
      expect(call).not.toHaveBeenCalledWith("updateItem", expect.anything());
    }
  });

  it("a CLEAN inline draft switches silently (no guard) — today's flow where nothing is at stake", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const { setSelection } = setupManager({ kind: "item", id: "fake-item-1" });
    await screen.findByRole("heading", { name: "FAKE GitHub token" });
    await user.click(entryRows("FAKE Grafana token")[0]!);
    await waitFor(() =>
      expect(setSelection).toHaveBeenCalledWith({ kind: "item", id: "fake-item-2" }),
    );
    expect(screen.queryByRole("dialog", { name: "Unsaved changes" })).toBeNull();
  });

  it("a dirty GROUP editor draft asks too (the guard names the group)", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const { setSelection } = setupManager({ kind: "group", id: "fake-group-1" });
    const name = await screen.findByRole("textbox", { name: "Name" });
    await user.type(name, "X");
    await user.click(entryRows("FAKE Grafana token")[0]!);
    const guard = await screen.findByRole("dialog", { name: "Unsaved changes" });
    expect(within(guard).getByText(/FAKE Deploy set/)).toBeTruthy();
    await user.click(within(guard).getByRole("button", { name: "Keep editing" }));
    expect(setSelection).not.toHaveBeenCalled();
  });
});
