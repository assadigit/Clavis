/**
 * CLAVIS — UX Round 12 pins (2026-12-24, the owner's ff.png report):
 *
 * THE ONE ASK: every text editor — regardless of the item's TYPE/kind —
 * wears the faint-blue border (--editor-border), so all editors read as
 * one family with depth and contrast. Round 11 painted the frame
 * seat-by-seat (the rich area + five plain content boxes); every editor
 * NOT on that list kept the neutral gray and the owner kept reporting
 * the misses (login fields, item names, custom fields, quick-add, the
 * env paste box, tags, search…).
 *
 * THE FIX IS STRUCTURAL, not another seat list: the .glass-input family
 * rule itself moves to the --editor-border token, and TextInput /
 * TextArea emit .glass-input by construction — so every present AND
 * future text box carries the frame. This file pins the three layers:
 *   1. the token (both themes) + the family rule in globals.css,
 *   2. the components' unconditional glass-input emission (inputs.tsx),
 *   3. the owner's reported seats rendered in jsdom — the inputs carry
 *      the family class (jsdom cannot compute layout, §138: the visual
 *      truth rides this round's captures).
 * Source pins are CRLF-proof (§138).
 */
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { LoginEditor } from "./editors/login-editor";
import { QuickAddForm } from "./group-editor/quick-add-form";
import { ItemEditor } from "./item-editor";
import { GroupEditor } from "./group-editor";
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
    value: "ghp_FAKE123",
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

function family(input: Element | HTMLTextAreaElement | HTMLInputElement): string {
  return (input as HTMLElement).className;
}

/* ---- layer 1 — the token + the family rule ---- */

describe("Round 12 — the faint-blue frame is the WHOLE input family's", () => {
  it("the --editor-border token lives in both themes (light unchanged; dark re-tuned by D1)", async () => {
    const tokens = await read("src/design-tokens.css");
    for (const t of [tokens, crlfProof(tokens)] as const) {
      expect(t).toMatch(/--editor-border: #CFDFF7;/);
      /* D1 (2026-12-27): re-tuned to the new slate — still the blue-tinted
         input-family frame, one clear blue step off the #394556 neutral. */
      expect(t).toMatch(/--editor-border: #31405F;/);
    }
  });

  it("the .glass-input family rule itself carries the faint-blue border (the structural fix)", async () => {
    const css = await read("src/globals.css");
    for (const t of [css, crlfProof(css)] as const) {
      /* The family block: border rides --editor-border, NOT the gray. */
      expect(t).toMatch(/\.glass-input \{[^}]*border: 1px solid var\(--editor-border\);[^}]*\}/);
      expect(t).not.toMatch(/\.glass-input \{[^}]*--glass-border[^}]*\}/);
    }
  });

  it("the rich area and the Round 11 frame class keep the same token (one family, no split)", async () => {
    const css = await read("src/globals.css");
    for (const t of [css, crlfProof(css)] as const) {
      expect(t).toMatch(/\.clavis-rich-area \{[^}]*border: 1px solid var\(--editor-border\);/);
      expect(t).toMatch(/\.clavis-editor-frame \{\s*border-color: var\(--editor-border\);/);
    }
  });

  it("the button families keep the neutral border (the frame is the INPUTS' language, not the buttons')", async () => {
    const css = await read("src/globals.css");
    for (const t of [css, crlfProof(css)] as const) {
      expect(t).toMatch(/\.clavis-btn-glass \{[^}]*border-color: var\(--glass-border\);/);
      expect(t).toMatch(/\.clavis-btn-ghost \{[^}]*border-color: var\(--glass-border\);/);
    }
  });
});

/* ---- layer 2 — the components emit the family by construction ---- */

describe("Round 12 — every TextInput/TextArea IS a glass-input (the no-miss construction)", () => {
  it("the shared components stamp glass-input unconditionally, className only ADDS", async () => {
    const src = await read("src/components/clavis/ui/inputs.tsx");
    for (const t of [src, crlfProof(src)] as const) {
      expect(t).toMatch(/className=\{`glass-input \$\{className \?\? ""\}`\}/);
      expect(t).toMatch(/className=\{`glass-input clavis-scroll \$\{className \?\? ""\}`\}/);
    }
  });

  it("the bespoke editor surfaces ride the family class too (manual copy, tag input, the masked value box)", async () => {
    const seats: Array<[string, string]> = [
      ["manual-copy textarea", "src/components/clavis/manual-copy-modal.tsx"],
      ["tag input", "src/components/clavis/ui/tag-input.tsx"],
      ["masked value box", "src/components/clavis/editors/value-field.tsx"],
      ["search field", "src/components/clavis/ui/search-field.tsx"],
    ];
    for (const [name, file] of seats) {
      const src = await read(file);
      expect(src, name).toMatch(/className="glass-input/);
    }
  });
});

/* ---- layer 3 — the owner's reported seats, rendered ---- */

describe("Round 12 — the reported editors carry the family in jsdom", () => {
  it("the LOGIN editor's every field rides the family (the owner's 'regardless of the kind' seat)", () => {
    const call = vi.fn(async () => ({ ok: true, status: 200 })) as unknown as CallFn;
    render(<LoginEditor state={state()} call={call} readOnly={false} onDone={vi.fn()} onCancel={vi.fn()} />);
    for (const label of ["Item name", "Username", "Password", "Authenticator key (optional)", "Website 1"]) {
      expect(family(screen.getByLabelText(label)), label).toContain("glass-input");
    }
  });

  it("the QUICK-ADD pair rides the family (the group view's always-visible form)", () => {
    const call = vi.fn(async () => ({ ok: true, status: 200, id: "n1" })) as unknown as CallFn;
    render(<QuickAddForm groupId="fake-group-1" call={call} readOnly={false} />);
    expect(family(screen.getByLabelText("Item name"))).toContain("glass-input");
    expect(family(screen.getByLabelText("Item value"))).toContain("glass-input");
  });

  it("the CREATE-GROUP items-mode ENV paste box rides the family (Round 11's miss)", async () => {
    const call = vi.fn(async () => ({ ok: true, status: 200 })) as unknown as CallFn;
    render(
      <GroupEditor
        mode="create"
        state={state([fakeItem()], [])}
        call={call}
        readOnly={false}
        onDone={vi.fn()}
        onSelectEntry={vi.fn()}
        deleteEntry={vi.fn()}
        onCancelCreate={vi.fn()}
      />,
    );
    const env = await screen.findByRole("textbox", {
      name: "Paste your credentials — one per line (KEY=value, Name: value, bullets — all fine)",
    });
    expect(family(env)).toContain("glass-input");
  });

  it("the ITEM editor's name, custom fields, value and note all ride the family (the credential kind)", async () => {
    /* A NON-secret item: the value TextArea renders directly (a secret
       would sit behind the masked box, itself a glass-input div). */
    const item = fakeItem({
      value: "",
      isSecret: false,
      fields: [{ name: "Username" }],
    });
    const call = vi.fn(async (action: string) => {
      /* getValue carries the value AND the custom fields (the state
         snapshot is redacted — the once-per-mount read is their only
         ride into the editor). */
      if (action === "getValue")
        return { ok: true, status: 200, value: "", fields: [{ name: "Username", value: "alice@example.com" }] };
      return { ok: true, status: 200 };
    }) as unknown as CallFn;
    render(
      <ItemEditor
        mode="edit"
        variant="modal"
        state={state([item])}
        call={call}
        readOnly={false}
        item={item}
        onDone={vi.fn()}
        onSelectEntry={vi.fn()}
        deleteEntry={vi.fn()}
        onCancelCreate={vi.fn()}
        onClose={vi.fn()}
      />,
    );
    /* the modal variant rides the Name input (showNameField). */
    await waitFor(() => {
      expect(family(screen.getByLabelText("Name"))).toContain("glass-input");
    });
    /* the custom-field pair — Round 11's gray survivors. */
    expect(family(screen.getByLabelText("Custom field 1 name"))).toContain("glass-input");
    expect(family(screen.getByLabelText("Custom field Username value"))).toContain("glass-input");
    /* the content boxes keep BOTH markers: the family + the Round 11
       frame (plain value rides the content TextArea). */
    const content = await screen.findByLabelText("Content");
    expect(family(content)).toContain("glass-input");
    expect(family(content)).toContain("clavis-editor-frame");
    /* the note rides behind the U31 disclosure — open it, then the
       family + the frame must both be on the note TextArea. */
    fireEvent.click(screen.getByRole("button", { name: /Note · Optional/ }));
    const note = await screen.findByLabelText("Note");
    expect(family(note)).toContain("glass-input");
    expect(family(note)).toContain("clavis-editor-frame");
  });
});
