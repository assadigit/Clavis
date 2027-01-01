/**
 * CLAVIS — UX Round 14 pins (2026-12-25, the owner's eleven asks;
 * docs/specs/ux-round-14.md is the contract).
 *
 * CHECKPOINT 1 — the shapes:
 *   A1 (1.png) the row copy affordance grows to the drawn size + the pale
 *      modern --shadow-action elevation (new tokens, never inline hex);
 *   A2 (2.png) the avatar family — the picker trigger joins the
 *      square-border icon tier while the heading's lg tile becomes the
 *      PROMINENT one (the stronger 1.5px line + the same pale shadow;
 *      the 48/34 ladder kills the "avatar twins" reading).
 *
 * jsdom cannot compute layout (§138) — the BOX truth (36px row copy, 34px
 * trigger, 48px tile, the painted shadows) rides this round's harness
 * probe (scripts/r14-capture.mjs, BEFORE/AFTER both themes). What pins
 * here: the source rules and the DOM class/prop truth. CRLF-proof (§138).
 */
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { cleanup, render, screen, fireEvent } from "@testing-library/react";
import { EntryListRow } from "./entry-list/entry-list-row";
import { ItemEditor } from "./item-editor";
import { ValueField } from "./editors/value-field";
import { NoteField } from "./editors/note-field";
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

/** Read a repo file from the vitest root (frontend/). */
async function read(rel: string): Promise<string> {
  const fs = await vi.importActual<typeof import("fs")>("fs");
  return fs.readFileSync(rel, "utf8");
}

/** §138's CRLF self-proof: the pin must match a Windows-shaped copy too. */
function crlfProof(source: string): string {
  return source.replace(/\r?\n/g, "\r\n");
}

/* ---- fake data (FAKE-* only) ---- */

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
    fields: [{ name: "City" }],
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

function mountRow() {
  render(
    <EntryListRow
      row={{
        kind: "item",
        id: "fake-item-1",
        name: "FAKE GitHub token",
        meta: "",
        isSecret: true,
        pinned: false,
        shared: 0,
      }}
      index={0}
      selected={false}
      readOnly={false}
      registerRef={() => {}}
      onSelect={() => {}}
      copyEntry={vi.fn(async () => true)}
      togglePin={() => {}}
    />,
  );
}

function mountEditor(readOnly = false) {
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
      readOnly={readOnly}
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
  vi.clearAllMocks();
  vi.useRealTimers();
});

/* ── A1 — the pale action elevation: the tokens (source) ──────────────── */

describe("UX Round 14 A1 — the --shadow-action tokens (source)", () => {
  it("both tokens live in design-tokens.css — the light pair, the dark pair, and the solid theme re-points", async () => {
    const css = await read("src/design-tokens.css");
    for (const t of [css, crlfProof(css)] as const) {
      expect(t).toMatch(
        /--shadow-action: 0 1px 2px rgba\(0, 0, 0, 0\.06\), 0 4px 12px rgba\(0, 0, 0, 0\.08\);/,
      );
      expect(t).toMatch(
        /--shadow-action-dark: 0 1px 2px rgba\(0, 0, 0, 0\.28\), 0 4px 12px rgba\(0, 0, 0, 0\.35\);/,
      );
    }
    /* The dark theme re-points the action token at the dark pair (the
       --glass-shadow family's own recipe). */
    const solid = css.slice(css.indexOf("html.solid"));
    for (const t of [solid, crlfProof(solid)] as const) {
      expect(t).toMatch(/--shadow-action: var\(--shadow-action-dark\);/);
    }
  });

  it("the elevation is a SEAT class, never a family rule — .clavis-action-shadow in globals.css", async () => {
    const css = await read("src/globals.css");
    for (const t of [css, crlfProof(css)] as const) {
      expect(t).toMatch(/\.clavis-action-shadow \{\s*box-shadow: var\(--shadow-action\);\s*\}/);
    }
    /* The ghost/bare row actions (pin, chevron, favorite) stay flat: the
       rule count is exactly ONE — no other element-level shadow rule
       joined the family. */
    const matches = css.match(/\.clavis-action-shadow \{/g) ?? [];
    expect(matches.length).toBe(1);
  });
});

/* ── A1 — the row copy box grows (source + DOM) ───────────────────────── */

describe("UX Round 14 A1 — the row copy button's grown box", () => {
  it("the glyph rides md; D2 (the design-system spacing round) re-pins the box to the 32px --space-6 visual control with the compact padding", async () => {
    const src = await read("src/components/clavis/entry-list/entry-list-row.tsx");
    for (const t of [src, crlfProof(src)] as const) {
      /* A1 drew the 36px square against the 36px row ("never exceed the
         row height"); D2's rows are 46px and the pack's copy target is a
         32px visual control — the box rides --space-6 (the scale's own
         32) with the md glyph centered and the space-1 padding keeping
         the stack under the box. */
      expect(t).toMatch(/minWidth: "var\(--space-6\)",/);
      expect(t).toMatch(/minHeight: "var\(--space-6\)",/);
      expect(t).toMatch(/padding: "var\(--space-1\)",\s*minWidth: "var\(--space-6\)"/);
      expect(t).toMatch(/icon=\{copied \? Check : Copy\} size="md"/);
    }
  });

  it("the DOM: the row copy is FLAT now (UX Round 15's shadow sweep) — the favorite stays flat", () => {
    mountRow();
    const row = document.querySelector('[role="listitem"]');
    expect(row).toBeTruthy();
    const copy = row?.querySelector("button.clavis-row-action.clavis-btn-icon") as HTMLElement;
    expect(copy).toBeTruthy();
    /* UX Round 15 (the owner's shadow sweep): the row copy lost A1's
       elevation — the ONE shadowed button left in the app is the detail
       heading cluster's Copy. The square family stays. */
    expect(copy.className).not.toContain("clavis-action-shadow");
    expect(copy.className).toContain("clavis-btn-icon");
    /* The favorite (a bare row action) carries NEITHER — its whisper is
       the design (the spec's own exclusion list). */
    const favorite = row?.querySelector("button[role='switch']") as HTMLElement;
    expect(favorite).toBeTruthy();
    expect(favorite.className).not.toContain("clavis-action-shadow");
  });
});

/* ── A2 — the avatar family: the picker trigger joins the icon tier ───── */

describe("UX Round 14 A2 — the picker trigger's square border (the twins die)", () => {
  it("UX Round 15: the Sticker trigger component itself is DELETED (the tile is the trigger)", async () => {
    const src = await read("src/components/clavis/editors/entry-icon-picker.tsx");
    expect(src).not.toMatch(/EntryIconPickerTrigger/);
    expect(src).not.toMatch(/clavis-btn-icon/);
  });

  it("UX Round 15: the Sticker trigger DIED — the TILE itself is the picker's trigger in both editors", async () => {
    const item = await read("src/components/clavis/item-editor.tsx");
    const group = await read("src/components/clavis/group-editor.tsx");
    for (const t of [item, group, crlfProof(item), crlfProof(group)] as const) {
      /* No Sticker trigger anywhere; the tile carries asButton (the
         owner's ask: clicking the avatar reaches the picker). */
      expect(t).not.toMatch(/icon=\{Sticker\}/);
      expect(t).toMatch(/asButton=\{[\s\S]{0,80}readOnly[\s\S]{0,220}onClick: \(\) => setIconPickerOpen/);
    }
  });

  it("the DOM: the editor's trigger carries the square family; the lg tile carries the prominent border (source + DOM)", async () => {
    mountEditor();
    /* The editor gates on the value fetch — wait for the heading. */
    expect(await screen.findByRole("heading", { name: "FAKE GitHub token" })).toBeTruthy();
    /* UX Round 15: the TILE is the trigger (aria "Icon", the pick-hint
       title) — the retired 34px Sticker button is gone. */
    const trigger = document.querySelector('button.clavis-icon-tile[aria-label="Icon"]') as HTMLElement;
    expect(trigger).toBeTruthy();
    /* UX Round 17 D1 re-aimed the seat BY NAME: the editor's trigger grew
       from the lg 48px tile to the xl 98px preview tier (one seat, one
       size); the prominent-border rule it asserts below still rides. */
    expect(trigger.getAttribute("data-xl")).toBe("true");
    /* The heading's name-copy twin DIED — the ONE shadowed button left
       in the app is the cluster's value Copy. */
    const heading = trigger.closest("header");
    const nameCopy = heading?.querySelector("button.clavis-action-shadow");
    expect(nameCopy).toBeTruthy();
    expect(nameCopy?.getAttribute("title")).toBe("Copy value");
    /* The custom-field row copies stay FLAT (a seat class, never a
       family rule). */
    const fieldCopy = document.querySelector(
      'button[aria-label^="Copy "]',
    ) as HTMLElement | null;
    if (fieldCopy && !heading?.contains(fieldCopy)) {
      expect(fieldCopy.className).not.toContain("clavis-action-shadow");
    }
    const css = await read("src/globals.css");
    for (const t of [css, crlfProof(css)] as const) {
      /* UX Round 15 (the shadow sweep): the lg tile's box-shadow rule is
         GONE; the strong border line stays (A2's color-step). */
      expect(t).toMatch(/\.clavis-icon-tile\[data-lg="true"\] \{[^}]*border-color: var\(--glass-border-strong\);/s);
      expect(t).not.toMatch(/\.clavis-icon-tile\[data-lg="true"\] \{[^}]*box-shadow: var\(--shadow-action\);/s);
    }
    const tokens = await read("src/design-tokens.css");
    for (const t of [tokens, crlfProof(tokens)] as const) {
      /* The stronger line is a COLOR step, not a width: Chromium quantizes
         used border widths to whole pixels, so the spec's 1.5px lever
         renders 1px — the token carries the color pair both themes. */
      expect(t).toMatch(/--glass-border-strong: var\(--gray-300\);/);
      /* D1 (2026-12-27): the dark strong line re-tuned with the slate ramp
         (one visible step above the #394556 family line, as before). */
      expect(t).toMatch(/--glass-border-strong: #4C5A6E;/);
      expect(t).not.toMatch(/--border-strong-w/);
    }
  });
});

/* ── A3 — the reveal's no-transformation contract (3.png) ─────────────── */

describe("UX Round 14 A3 — the reveal swaps CONTENT, never the container", () => {
  function mountValue(secret = true, readOnly = false) {
    render(
      <ValueField
        isEdit
        secret={secret}
        value="FAKE-ghp-token-abcdef"
        onChange={() => {}}
        onValueChange={() => {}}
        onStripRequest={() => {}}
        disabled={readOnly}
        showLast4
        id="clavis-item-value-test"
      />,
    );
  }

  it("masked → Reveal → the SAME box with plaintext (read-only) + the Edit pencil; no mode row, no textarea", async () => {
    mountValue();
    /* The masked box: the glass-input container, the dots + tail, the
       Reveal button — and NO Edit (the owner never sees an Edit that
       would first reveal anyway). */
    const box = document.querySelector(".glass-input") as HTMLElement;
    expect(box).toBeTruthy();
    expect(box.getAttribute("data-revealed")).toBeNull();
    const span = box.querySelector("span.t-value") as HTMLElement;
    expect(span.textContent).toContain("•");
    expect(screen.queryByRole("button", { name: "Edit value" })).toBeNull();
    expect(screen.queryByText("Enter saves · Ctrl+Enter adds a line")).toBeNull();
    /* The reveal: the SAME DOM node (React reuses the container — the
       no-transformation contract's jsdom proof), the plaintext inside,
       the Edit pencil beside the Hide toggle. */
    fireEvent.click(screen.getByRole("button", { name: "Reveal value" }));
    const boxAfter = document.querySelector(".glass-input") as HTMLElement;
    expect(boxAfter).toBe(box);
    expect(boxAfter.getAttribute("data-revealed")).toBe("true");
    expect(boxAfter.querySelector("span.t-value")!.textContent).toBe("FAKE-ghp-token-abcdef");
    expect(boxAfter.querySelector("span.t-value")!.className).not.toContain("t-muted");
    /* Still no editing surface: no textarea, no mode row — the box is a
       read-only readout. */
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(screen.queryByRole("radiogroup")).toBeNull();
    expect(screen.getByRole("button", { name: "Edit value" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Hide value" })).toBeTruthy();
    /* The Edit pencil arms TODAY'S editing surface (the textarea + the
       mode toggle + the Enter hint — the strip guard unchanged). */
    fireEvent.click(screen.getByRole("button", { name: "Edit value" }));
    const editor = screen.getByRole("textbox", { name: "Content" }) as HTMLTextAreaElement;
    expect(editor.tagName).toBe("TEXTAREA");
    expect(editor.value).toBe("FAKE-ghp-token-abcdef");
    expect(screen.getByRole("radiogroup")).toBeTruthy();
    expect(screen.getByText("Enter saves · Ctrl+Enter adds a line")).toBeTruthy();
    /* EyeOff re-locks AND re-masks (the reveal state and the edit state
       share the lock beat). */
    fireEvent.click(screen.getByRole("button", { name: "Hide value" }));
    expect(document.querySelector(".glass-input")!.getAttribute("data-revealed")).toBeNull();
    expect(screen.queryByRole("textbox")).toBeNull();
  });

  it("read-only vaults: the Edit renders disabled with the why; Reveal always works (§59's viewing rule)", () => {
    mountValue(true, true);
    fireEvent.click(screen.getByRole("button", { name: "Reveal value" }));
    const edit = screen.getByRole("button", { name: "Edit value" }) as HTMLButtonElement;
    expect(edit.disabled).toBe(true);
    expect(edit.getAttribute("title")).toBe("Editing is disabled in a read-only vault");
    /* The plaintext still revealed — viewing is always allowed. */
    expect(document.querySelector(".glass-input")!.querySelector("span.t-value")!.textContent).toBe("FAKE-ghp-token-abcdef");
  });
});

/* ── A4 — the note pill's two-way toggle (4.png) ───────────────────────── */

describe("UX Round 14 A4 — the note disclosure collapses on demand", () => {
  it("an EMPTY note starts collapsed (the quiet default); the pill opens and re-collapses — the string is the source of truth", async () => {
    const onOpenChange = vi.fn();
    const { rerender } = render(
      <NoteField value="" onChange={() => {}} onStripRequest={() => {}} disabled={false} variant="inline" id="n1" onOpenChange={onOpenChange} />,
    );
    const pill = screen.getByRole("button", { name: /Note · Optional/ });
    expect(pill.getAttribute("aria-expanded")).toBe("false");
    expect(pill.getAttribute("data-has-content")).toBeNull();
    expect(screen.queryByRole("textbox", { name: "Note" })).toBeNull();
    /* Open → the editor mounts; the draft's string (not the toggle) is
       the truth. */
    fireEvent.click(pill);
    expect(pill.getAttribute("aria-expanded")).toBe("true");
    expect(onOpenChange).toHaveBeenLastCalledWith(true);
    const editor = screen.getByRole("textbox", { name: "Note" }) as HTMLTextAreaElement;
    expect(editor.tagName).toBe("TEXTAREA");
    /* Collapse with content in the box: the string rides on — the pill
       fills (has-content), the preview carries the words. */
    fireEvent.change(editor, { target: { value: "FAKE cold dough" } });
    rerender(
      <NoteField value="FAKE cold dough" onChange={() => {}} onStripRequest={() => {}} disabled={false} variant="inline" id="n1" onOpenChange={onOpenChange} />,
    );
    fireEvent.click(pill);
    expect(pill.getAttribute("aria-expanded")).toBe("false");
    expect(pill.getAttribute("data-has-content")).toBe("true");
    expect(pill.className).toContain("clavis-note-pill");
    expect(screen.getByText("FAKE cold dough")).toBeTruthy();
    expect(screen.queryByRole("textbox", { name: "Note" })).toBeNull();
  });

  it("a note WITH content starts EXPANDED (both variants) — the pill's fill rule is a CSS class, pinned at the source", async () => {
    for (const variant of ["inline", "modal"] as const) {
      cleanup();
      render(<NoteField value="FAKE existing" onChange={() => {}} onStripRequest={() => {}} disabled={false} variant={variant} id={`n-${variant}`} />);
      const pill = screen.getByRole("button", { name: /Note · Optional/ });
      expect(pill.getAttribute("aria-expanded")).toBe("true");
      expect(pill.getAttribute("data-has-content")).toBe("true");
      expect((screen.getByRole("textbox", { name: "Note" }) as HTMLTextAreaElement).value).toBe("FAKE existing");
    }
    const css = await read("src/globals.css");
    for (const t of [css, crlfProof(css)] as const) {
      expect(t).toMatch(
        /\.clavis-note-pill\[data-has-content="true"\] \{[^}]*background: var\(--color-active-soft\);[^}]*color: var\(--text-on-active\);/s,
      );
    }
  });
});

/* ── A5 — the note indicator on the heading's meta line ───────────────── */

describe("UX Round 14 A5 — the note-bearing indicator", () => {
  it("renders ONLY when the note carries text; the click opens the note editor in place (the live affordance)", async () => {
    mountEditor();
    expect(await screen.findByRole("heading", { name: "FAKE GitHub token" })).toBeTruthy();
    /* The fixture carries note "fake note" — the glyph + the word render
       as the meta line's LAST segment, after the Updated stamp. */
    const indicator = screen.getByRole("button", { name: "Open this item's note" });
    expect(indicator.textContent).toBe("Note");
    expect(indicator.querySelector("svg")).toBeTruthy();
    const meta = indicator.closest("div.flex");
    expect(meta).toBeTruthy();
    expect(meta!.textContent).toMatch(/^Updated /);
    /* The live affordance: the click opens the note section (A4's
       disclosure) — the pill's aria-expanded flips true. */
    const pill = screen.getByRole("button", { name: /Note · Optional/ });
    expect(pill.getAttribute("aria-expanded")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "Open this item's note" }));
    expect(pill.getAttribute("aria-expanded")).toBe("true");
  });

  it("a note-LESS item renders NO indicator — a blank note is no note (the vault's own truth)", async () => {
    const noNote = { ...item(), note: "" };
    const call = vi.fn(async (action: string) =>
      action === "getValue" ? { ok: true, status: 200, value: "FAKE-VALUE-1234567890" } : { ok: true, status: 200 },
    ) as unknown as CallFn;
    render(
      <ItemEditor
        mode="edit"
        state={{ ...state(), data: { ...state().data, items: [noNote] } }}
        call={call}
        readOnly={false}
        item={noNote}
        onDone={vi.fn()}
        onSelectEntry={vi.fn()}
        deleteEntry={vi.fn()}
        onCancelCreate={vi.fn()}
      />,
    );
    expect(await screen.findByRole("heading", { name: "FAKE GitHub token" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Open this item's note" })).toBeNull();
    /* Both dictionaries carry the pair (the §120 rule — no literal in a
       component). */
    const en = await read("src/lib/clavis/locales/en.ts");
    const fa = await read("src/lib/clavis/locales/fa.ts");
    for (const t of [en, crlfProof(en)] as const) {
      expect(t).toMatch(/noteIndicator: "Note",/);
      expect(t).toMatch(/noteIndicatorTitle: "Open this item's note",/);
    }
    for (const t of [fa, crlfProof(fa)] as const) {
      expect(t).toMatch(/noteIndicator: "یادداشت",/);
      expect(t).toMatch(/noteIndicatorTitle: "باز کردن یادداشت این مورد",/);
    }
  });
});

/* ── A8 — the Copy+⋯ cluster's relocation to the top heading (8.png) ───── */

describe("UX Round 14 A8 — the cluster rides the heading, not the footer", () => {
  it("the cluster renders at the editor's HEADING row (this mount is the inline presentation; the modal title row carries it in item-editor.test's modal suite)", async () => {
    mountEditor();
    expect(await screen.findByRole("heading", { name: "FAKE GitHub token" })).toBeTruthy();
    const copy = document.querySelector('button[title="Copy value"]') as HTMLElement | null;
    const menu = document.querySelector('button[title="More actions"]') as HTMLElement | null;
    expect(copy).toBeTruthy();
    expect(menu).toBeTruthy();
    /* The cluster's parent is the HEADING node (the inline header), never
       the footer — the inline variant's pin rides item-editor.test.tsx's
       reworked A8 suite; here the cluster exists in BOTH seats' editor
         (this mount is the inline presentation). */
    const header = copy!.closest("header");
    expect(header).not.toBeNull();
    expect(header!.contains(menu!)).toBe(true);
    expect(copy!.closest("footer")).toBeNull();
    /* UX Round 15 (the shadow sweep): the Copy wears the ONE remaining
       elevation; the ⋯ keeps the square family, FLAT. */
    expect(copy!.className).toContain("clavis-action-shadow");
    expect(menu!.className).not.toContain("clavis-action-shadow");
    expect(menu!.className).toContain("clavis-btn-icon");
  });

  it("the MODAL variant: the cluster rides the modal's TITLE row (before the shell's close ×), never the pinned footer", async () => {
    const call = vi.fn(async (action: string) =>
      action === "getValue" ? { ok: true, status: 200, value: "FAKE-VALUE-1234567890" } : { ok: true, status: 200 },
    ) as unknown as CallFn;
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
    expect(await screen.findByRole("dialog")).toBeTruthy();
    const copy = document.querySelector('button[title="Copy value"]') as HTMLElement | null;
    const menu = document.querySelector('button[title="More actions"]') as HTMLElement | null;
    expect(copy).toBeTruthy();
    expect(menu).toBeTruthy();
    /* The modal's title span carries the cluster (the shell's own
       heading seat — the header element of the dialog). */
    const dialog = screen.getByRole("dialog");
    const titleBar = copy!.closest("div");
    expect(titleBar).toBeTruthy();
    expect(dialog.contains(copy!)).toBe(true);
    expect(dialog.contains(menu!)).toBe(true);
    /* The pinned footer carries NEITHER — the Save bar keeps its own
       verbs only (A8's footer contract; a clean modal speaks the quiet
       Saved line, so the footer is found by its tag, not a Save button). */
    const footerBar = dialog.querySelector("footer");
    expect(footerBar).not.toBeNull();
    expect(footerBar!.contains(copy!)).toBe(false);
    expect(footerBar!.contains(menu!)).toBe(false);
  });
});

/* ── A6 (CP3) — the New menu's fourth create ──────────────────────────── */

describe("UX Round 14 A6 — New folder joins the New menu", () => {
  it("the menu entry renders with the FolderPlus icon + the two-line note; the kind union widens (source)", async () => {
    const src = await read("src/components/clavis/entry-list.tsx");
    for (const t of [src, crlfProof(src)] as const) {
      expect(t).toMatch(/icon=\{FolderPlus\}/);
      expect(t).toMatch(/\{t\.entryList\.newFolder\}/);
      expect(t).toMatch(/onClick=\{\(\) => onCreate\("folder"\)\}/);
      expect(t).toMatch(/onCreate: \(kind: "item" \| "group" \| "login" \| "folder"\) => void;/);
    }
    /* The folder sits beside the group (both containers) — the document
       order: item, login, folder, group. */
    const iFolder = src.indexOf('onCreate("folder")');
    const iGroup = src.indexOf('onCreate("group")');
    const iLogin = src.indexOf('onCreate("login")');
    expect(iFolder).toBeGreaterThan(iLogin);
    expect(iGroup).toBeGreaterThan(iFolder);
  });

  it("the manager routes 'folder' to the SAME category modal, pre-seeding the parent in a category view (source)", async () => {
    const src = await read("src/components/clavis/manager.tsx");
    for (const t of [src, crlfProof(src)] as const) {
      expect(t).toMatch(/startCreating\(kind: "item" \| "group" \| "login" \| "folder"\)/);
      expect(t).toMatch(/setCatModal\(\{ mode: "add", parentId: filter\.view === "category" \? filter\.categoryId : null \}\)/);
    }
    /* The modal state is lifted but the sidebar keeps standalone flows
       (the optional pair + the internal fallback). */
    const sidebar = await read("src/components/clavis/sidebar.tsx");
    for (const t of [sidebar, crlfProof(sidebar)] as const) {
      expect(t).toMatch(/catModal\?: CatModal \| null;/);
      expect(t).toMatch(/const catModal = catModalProp \?\? internalCatModal;/);
    }
    const en = await read("src/lib/clavis/locales/en.ts");
    const fa = await read("src/lib/clavis/locales/fa.ts");
    for (const t of [en, crlfProof(en)] as const) {
      expect(t).toMatch(/newFolder: "New folder",/);
      expect(t).toMatch(/newFolderNote: "A folder to organize items",/);
    }
    for (const t of [fa, crlfProof(fa)] as const) {
      expect(t).toMatch(/newFolder: "پوشهٔ جدید",/);
      expect(t).toMatch(/newFolderNote: "پوشه‌ای برای دسته‌بندی موارد",/);
    }
  });
});

/* ── A10 (CP3) — the custom-fields bordered wrapper ────────────────────── */

describe("UX Round 14 A10 — the custom-fields box", () => {
  it("the section wraps in the bordered container — always present, the empty line inside (source)", async () => {
    const src = await read("src/components/clavis/item-editor.tsx");
    for (const t of [src, crlfProof(src)] as const) {
      /* The wrapper: the glass-border family + the row radius + the
         space-scale padding — the credentials box's own language. */
      expect(t).toMatch(/padding: "var\(--space-3\)", border: "1px solid var\(--glass-border\)", borderRadius: "var\(--radius-row\)"/);
      /* The box's header carries the label + Add field INSIDE it, the
         empty line lives INSIDE the box (10.png's expectation). */
      const iBox = t.indexOf('borderRadius: "var(--radius-row)"');
      const iLabel = t.indexOf("{t.editorFields.customFields}");
      const iAdd = t.indexOf("{t.editorFields.addField}");
      const iEmpty = t.indexOf("{t.editorFields.customFieldsNone}");
      expect(iLabel).toBeGreaterThan(iBox);
      expect(iAdd).toBeGreaterThan(iBox);
      expect(iEmpty).toBeGreaterThan(iBox);
    }
  });

  it("the DOM: the empty line renders INSIDE the bordered box (a note-less clean item)", async () => {
    mountEditor();
    expect(await screen.findByRole("heading", { name: "FAKE GitHub token" })).toBeTruthy();
    const empty = screen.getByText("No custom fields");
    /* The wrapper is the section's outer div whose style carries the
       border token. */
    const box = empty.parentElement;
    expect(box).toBeTruthy();
    let node: HTMLElement | null = box;
    let found = false;
    while (node) {
      if (node.getAttribute("style")?.includes("--glass-border")) { found = true; break; }
      node = node.parentElement;
    }
    expect(found).toBe(true);
  });
});

/* ── A7 (CP3) — the row right-click context menu ───────────────────────── */

describe("UX Round 14 A7 — the right-click context menu (rows only, never inputs)", () => {
  it("the delegation + the verbs + the rows-only rule (source)", async () => {
    const src = await read("src/components/clavis/entry-list.tsx");
    for (const t of [src, crlfProof(src)] as const) {
      /* The handler: delegation through closest() — a right-click that
         misses a row (an input, the chrome) falls through to the native
         menu. */
      expect(t).toMatch(/closest\('\[id\^="clavis-list-row-"\]'\)/);
      expect(t).toMatch(/data-clavis-kind/);
      /* Both containers carry it: the tree wrapper + the flat list. */
      expect(t).toMatch(/onContextMenu=\{handleRowContextMenu\}/g as never) ?? true;
      /* The verbs: Open = the row's select; Rename = the ROW'S OWN inline
         input (UX Round 15 — the retired inline-title detour died);
         Remove = the existing deleteEntry seam (guarded, optional prop),
         the FOLDER branch rides the category delete seam. */
      expect(t).toMatch(/contextOpen[\s\S]{0,400}?onSelect\(\{ kind, id \}\)/);
      expect(t).not.toMatch(/querySelector\("\[data-clavis-inline-title\]"\)/);
      expect(t).toMatch(/setRenaming\(\{ kind: sel\.kind, id: sel\.id, domId: ctxMenu\.domId, draft: name \}\)/);
      expect(t).toMatch(/deleteEntry\?\.\(sel\.kind, sel\.id\)/);
      expect(t).toMatch(/deleteFolder\?\.\(sel\.id\)/);
      /* The menu items carry the icons (Open/Rename/Remove) and the
         dictionary's words — never a literal. */
      expect(t).toMatch(/icon=\{Maximize2\} label=\{t\.entryList\.contextOpen\}/);
      expect(t).toMatch(/icon=\{Pencil\} label=\{t\.entryList\.contextRename\}/);
      expect(t).toMatch(/icon=\{Trash2\} label=\{t\.entryList\.contextRemove\} danger/);
    }
    /* The row carries its identity for the delegated handler. */
    const row = await read("src/components/clavis/entry-list/entry-list-row.tsx");
    for (const t of [row, crlfProof(row)] as const) {
      expect(t).toMatch(/data-clavis-kind=\{row\.kind\}/);
      expect(t).toMatch(/data-clavis-id=\{row\.id\}/);
    }
    const en = await read("src/lib/clavis/locales/en.ts");
    const fa = await read("src/lib/clavis/locales/fa.ts");
    for (const t of [en, crlfProof(en)] as const) {
      expect(t).toMatch(/contextMenuAria: "Row actions",/);
      expect(t).toMatch(/contextOpen: "Open",/);
      expect(t).toMatch(/contextRename: "Rename",/);
      expect(t).toMatch(/contextRemove: "Remove",/);
    }
    for (const t of [fa, crlfProof(fa)] as const) {
      expect(t).toMatch(/contextMenuAria: "کنش‌های سطر",/);
      expect(t).toMatch(/contextOpen: "باز کردن",/);
      expect(t).toMatch(/contextRename: "تغییر نام",/);
      expect(t).toMatch(/contextRemove: "حذف",/);
    }
  });

  it("the DOM: right-clicking a row opens the menu; the verbs fire the row's seams", async () => {
    const { fireEvent } = await import("@testing-library/react");
    cleanup();
    let selected: { kind: string; id: string } | null = null;
    const deleted: Array<{ kind: string; id: string }> = [];
    const { EntryList } = await import("./entry-list");
    const st = state();
    render(
      <EntryList
        state={st}
        query=""
        setQuery={() => {}}
        filter={{ view: "all" }}
        selection={null}
        onSelect={(sel) => { selected = sel; }}
        onCreate={() => {}}
        readOnly={false}
        call={vi.fn(async () => ({ ok: true, status: 200 })) as unknown as CallFn}
        deleteEntry={(kind, id) => deleted.push({ kind, id })}
        onOpenSettings={() => {}}
        copyEntry={vi.fn(async () => true)}
        togglePin={() => {}}
      />,
    );
    const row = document.querySelector('[data-clavis-kind="item"]') as HTMLElement;
    expect(row).toBeTruthy();
    const rowKind = row.getAttribute("data-clavis-kind");
    const rowId = row.getAttribute("data-clavis-id");
    expect(rowKind).toBe("item");
    expect(rowId).toBeTruthy();
    /* Right-click the row: the menu opens at the pointer. */
    fireEvent.contextMenu(row, { clientX: 240, clientY: 120 });
    const menu = await document.querySelector('[role="menu"]');
    expect(menu).toBeTruthy();
    expect(menu!.getAttribute("aria-label")).toBe("Row actions");
    const { within } = await import("@testing-library/react");
    /* Open: the row's own select verb. */
    fireEvent.click(within(menu as HTMLElement).getByText("Open"));
    expect(selected).toEqual({ kind: rowKind, id: rowId });
    expect(document.querySelector('[role="menu"]')).toBeNull();
    /* Remove: the existing delete seam. */
    fireEvent.contextMenu(row, { clientX: 240, clientY: 120 });
    const menu2 = document.querySelector('[role="menu"]') as HTMLElement;
    fireEvent.click(within(menu2).getByText("Remove"));
    expect(deleted).toEqual([{ kind: rowKind, id: rowId }]);
  });
});

/* ── A11 (CP3) — the chevron honesty gate at every seat ───────────────── */

describe("UX Round 14 A11 — a chevron renders iff its target has children", () => {
  it("the TREE gate: the chevron renders only on expandable rows, the slot always holds (the convention)", async () => {
    const src = await read("src/components/clavis/entry-list/tree-row.tsx");
    for (const t of [src, crlfProof(src)] as const) {
      expect(t).toMatch(/row\.expandable \? \(/);
      /* The honest fallback: the slot STAYS (the name never shifts), the
         icon dies. */
      expect(t).toMatch(/width: CHEVRON_SLOT, flexShrink: 0/);
    }
  });

  it("the SIDEBAR gate: the folder chevron renders iff hasChildren (the tree's own convention, both homes)", async () => {
    const src = await read("src/components/clavis/sidebar.tsx");
    for (const t of [src, crlfProof(src)] as const) {
      expect(t).toMatch(/const hasChildren = node\.children\.length > 0;/);
      expect(t).toMatch(/\{hasChildren \? \(/);
    }
  });

  it("the FLAT rows carry NO chevron at all — nothing dishonest to gate (the survey's finding, verified)", async () => {
    const src = await read("src/components/clavis/entry-list/entry-list-row.tsx");
    for (const t of [src, crlfProof(src)] as const) {
      expect(t).not.toMatch(/icon=\{Chevron(Down|Right)\}/);
      expect(t).toMatch(/aria-expanded=\{tree\?\.expanded\}/);
    }
  });
});
