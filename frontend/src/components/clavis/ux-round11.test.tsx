/**
 * CLAVIS — UX Round 11 pins (2026-12-24, the owner's six-ask round):
 *
 * 1. the highlight family (the rich editor's six-color text highlight),
 * 2. the value field's richHint sentence retired,
 * 3. the document Secret toggle + its clipboard-history exclusion GONE
 *    (UI seats AND the Go verdict),
 * 4. the content editors' faint-blue frame (--editor-border),
 * 5. the meta lines keep only "Updated …" and the doc stats keep only
 *    "N characters",
 * 6. every bordered icon-only button is the rounded square shape.
 *
 * The highlight UI's behavioral pins live in the reworked
 * rich-text-editor.test.tsx / rich-text.test.ts / locales.test.ts suites;
 * the meta-line and stats shape pins ride the reworked ux-round4-s2 /
 * item-editor / group-editor / document-full-editor suites. This file
 * holds the ROUND-level wiring pins: the removals' absence, the Go
 * verdict's shape, and the icon-square sweep. jsdom cannot compute
 * layout (§138): the visual truth rides this round's captures; these
 * pins hold the structure. Source pins are CRLF-proof (§138).
 */
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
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

/* ---- ask 3 — the Secret toggle and the exclusion are GONE ---- */

describe("Round 11 — the document Secret toggle and its exclusion die", () => {
  it("the document panel renders NO Secret switch and never patches updateGroup's isSecret", async () => {
    const g = fakeDocGroup();
    const call = vi.fn(async (action: string) => {
      if (action === "getGroupDocument") return { ok: true, status: 200, document: "FAKE DOC BODY" };
      return { ok: true, status: 200 };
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
    await screen.findByRole("textbox", { name: "Document content — paste the whole file here" });
    await waitFor(() => expect(screen.queryByText(/Loading…/)).toBeNull());
    /* The toggle's label word survives elsewhere (the quick-add form's own
       Secret switch for member items) — the pin is the PANEL has none. */
    const panel = screen.getByLabelText("Stored document");
    expect(within(panel).queryByRole("switch", { name: "Secret" })).toBeNull();
    expect(within(panel).queryByText("Copies stay out of clipboard history")).toBeNull();
    expect(call).not.toHaveBeenCalledWith(
      "updateGroup",
      expect.objectContaining({ patch: expect.objectContaining({ isSecret: expect.anything() }) }),
    );
  });

  it("the create path stores isSecret: false and carries no docSecret state", async () => {
    const src = await read("src/components/clavis/group-editor.tsx");
    for (const t of [src, crlfProof(src)] as const) {
      expect(t).not.toMatch(/docSecret/);
      expect(t).toMatch(/isSecret: false, text: docText/);
    }
  });

  it("the Go store's document copy NEVER carries the §5.2 verdict (the function behind the toggle)", async () => {
    const src = await read("../internal/store/store.go");
    for (const t of [src, crlfProof(src)] as const) {
      expect(t).toMatch(/ContainsSecret: false/);
    }
    expect(src).toMatch(/UX Round 11/);
  });
});

/* ---- ask 2 — the value field's rich hint is retired ---- */

describe("Round 11 — the value field's richHint seat", () => {
  it("rich mode renders no caption; the plain mode keeps the Enter hint; the keys are swept", async () => {
    const src = await read("src/components/clavis/editors/value-field.tsx");
    for (const t of [src, crlfProof(src)] as const) {
      expect(t).not.toMatch(/richHint/);
      expect(t).toMatch(/mode === "plain" \? <FieldHint>\{t\.valueField\.hint\}<\/FieldHint> : null/);
    }
    for (const locale of ["src/lib/clavis/locales/fa.ts", "src/lib/clavis/locales/en.ts"]) {
      expect(await read(locale)).not.toMatch(/richHint/);
    }
  });
});

/* ---- ask 5 — the one-fact meta lines and stats ---- */

describe("Round 11 — the meta lines and stats carry one fact", () => {
  it("the group editor passes ONLY the date to the meta line and ONE number to the stats", async () => {
    const src = await read("src/components/clavis/group-editor.tsx");
    for (const t of [src, crlfProof(src)] as const) {
      expect(t).toMatch(/t\.groupEditor\.metaLine\(formatDateTime\(group\.updatedAt\)\)/);
      expect(t).not.toMatch(/t\.doc\.stats\([^)]*,/);
    }
    const itemSrc = await read("src/components/clavis/item-editor.tsx");
    for (const t of [itemSrc, crlfProof(itemSrc)] as const) {
      expect(t).toMatch(/t\.editorFields\.metaLine\(formatDateTime\(item\.updatedAt\)\)/);
    }
    const full = await read("src/components/clavis/group-editor/document-full-editor.tsx");
    expect(full).not.toMatch(/\.lines\)/);
  });
});

/* ---- ask 4 — the faint-blue editor frame ---- */

describe("Round 11 — the content editors' faint-blue frame", () => {
  it("the rich area + the plain frame class ride the ONE --editor-border token, both themes", async () => {
    const tokens = await read("src/design-tokens.css");
    expect(tokens).toMatch(/--editor-border: #CFDFF7;/);
    /* D1 (2026-12-27): the dark frame re-tuned with the slate ramp
       (#31405F — still the one blue-tinted frame token). */
    expect(tokens).toMatch(/--editor-border: #31405F;/);
    const css = await read("src/globals.css");
    for (const t of [css, crlfProof(css)] as const) {
      expect(t).toMatch(/border: 1px solid var\(--editor-border\)/);
      expect(t).toMatch(/\.clavis-editor-frame \{\s*border-color: var\(--editor-border\);/);
    }
    /* The five plain content seats carry the frame class. */
    const seats: Array<[string, string]> = [
      ["panel", "src/components/clavis/group-editor/document-panel.tsx"],
      ["full", "src/components/clavis/group-editor/document-full-editor.tsx"],
      ["value", "src/components/clavis/editors/value-field.tsx"],
      ["note", "src/components/clavis/editors/note-field.tsx"],
      ["group", "src/components/clavis/group-editor.tsx"],
    ];
    for (const [name, file] of seats) {
      expect(await read(file), name).toContain('className="clavis-editor-frame"');
    }
  });
});

/* ---- ask 6 — the icon-square sweep ---- */

describe("Round 11 — every bordered icon-only button is the rounded square", () => {
  it("the swept seats carry clavis-btn-icon; the remove-field family keep their shape rules", async () => {
    const seats: Array<[string, string, RegExp]> = [
      /* UX Round 14 (A8): the item-editor Copy moved to the heading and
         wears the action elevation beside its square family. */
      ["item-editor copy", "src/components/clavis/item-editor.tsx", /void copyItem\(\)\} title=\{t\.editorFields\.copyTitle\} disabled=\{readOnly\} className="clavis-btn-icon clavis-action-shadow"/],
      ["group-editor copy", "src/components/clavis/group-editor.tsx", /title=\{t\.groupEditor\.copyGroupTitle\}[\s\S]{0,400}?className="clavis-btn-icon"/],
      ["entry-list collapse-all", "src/components/clavis/entry-list.tsx", /icon=\{ChevronsDownUp\}[\s\S]{0,400}?className="clavis-btn-icon"/],
      ["entry-list sort trigger", "src/components/clavis/entry-list.tsx", /triggerIcon=\{ArrowDownUp\}[\s\S]{0,300}?triggerClassName="clavis-btn-icon"/],
      ["category-select plus", "src/components/clavis/ui/category-select.tsx", /className="clavis-btn clavis-btn-glass clavis-btn-icon"/],
      ["modal close", "src/components/clavis/ui/modal.tsx", /className="clavis-btn clavis-btn-ghost clavis-btn-icon"/],
      ["member-row squares", "src/components/clavis/group-editor/group-member-row.tsx", /clavis-row-action clavis-btn-icon/],
      ["sortable-member-row arrows", "src/components/clavis/manage-items/sortable-member-row.tsx", /clavis-row-action clavis-btn-icon/],
      ["login-editor remove-website", "src/components/clavis/editors/login-editor.tsx", /icon=\{Trash2\}[\s\S]{0,300}?className="clavis-btn-icon"/],
      ["header CTA rides the family", "src/components/clavis/group-editor.tsx", /className="clavis-btn-icon"/],
    ];
    for (const [name, file, re] of seats) {
      const src = await read(file);
      expect(re.test(src), name).toBe(true);
    }
  });
});
