/**
 * CLAVIS — UX Round 3 S1 pins.
 *
 * U30: the big pinned Save (the --btn-lg-min-h token + .clavis-btn-lg size
 * treatment + the sticky footer rows in BOTH editors) and U23's family
 * (the discrete-change save-confirm modal + the inline dirty-leave guard)
 * live here; the U22/U31 structural pins ride their own suites
 * (item-editor.test.tsx / manager.test.tsx).
 *
 * Source pins follow the §138 convention (CRLF-proof reads of the repo
 * files — jsdom cannot compute CSS or geometry, so the token wiring and
 * the sticky shape are pinned where they live); DOM pins render the real
 * components against the mocked Wails seam (FAKE data only).
 */
import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Btn } from "./ui-bits";
import { GroupEditor } from "./group-editor";
import { ItemEditor } from "./item-editor";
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
  it("the ITEM editor's inline footer is sticky on the panel surface with the lg Save + the quiet Saved line on the same row", async () => {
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
    expect(within(footer).getByRole("status").textContent).toBe("Saved");
    /* Dirty the draft: the lg Save appears in the pinned row. (The value
       field is masked for this secret fixture — the note's prose surface
       is the always-available textbox; any keystroke dirties the draft.) */
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const note = screen.getByRole("textbox", { name: "Note" });
    await user.click(note);
    await user.type(note, "X");
    const save = within(footer).getByRole("button", { name: "Save" });
    expect(save.className).toContain("clavis-btn-lg");
    /* Inline, the big button also stretches into the row (capped). */
    expect(save.style.flex).toBe("1 1 auto");
    expect(save.style.maxWidth).toBe("calc(var(--space-6) * 9)");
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
    expect(within(footer).getByRole("status").textContent).toBe("Saved");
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
