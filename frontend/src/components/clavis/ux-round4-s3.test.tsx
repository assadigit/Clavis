/**
 * CLAVIS — UX Round 4 S3 pins (2026-12-22): the editor cluster.
 *
 * U38 (the mode switch on the label line), U40 (the plain-default
 * note), U41 (the optional labels), U47 (the Folder+Tags one row) —
 * the third build session's guards per the round's spec §3.5/§3.7/
 * §3.8/§3.14.
 *
 * Pins, one fact each:
 *  - U38: the value field opens with ONE line of chrome above the box —
 *    the FieldLabel and the compact mode switch (radiogroup) are siblings
 *    inside one flex row; the fff.png dedicated right-aligned toggle row
 *    is gone (no div between the label line and the box owns only the
 *    toggle). The switch itself is the quiet segmented pair (source-
 *    pinned CSS) — no toolbar chrome, the 11px tier.
 *  - U40: a NEW note renders no toolbar in BOTH editor variants until
 *    Rich is engaged; engaging Rich swaps the RichTextEditor WITH its
 *    toolbar; an EXISTING rich note opens rich (the stored-rich pin in
 *    item-editor.test.tsx carries the sentinel half); the strip guard
 *    modal exists for the note (a lossy flip is never silent).
 *  - U41: the labels render "Folder (optional)" / "Tags (optional)"
 *    (en) and the fa mirrors — the string lint's parity twin.
 *  - U47: the Folder cell and the Tags cell share ONE row (the two
 *    controls are children of one flex-wrap row, each cell stacking its
 *    own label above its control) with token-based min-widths and the
 *    wrap fallback (source-pinned — jsdom cannot compute the wrap).
 *
 * jsdom cannot compute layout (§138): the one-line shapes are pinned on
 * the DOM tree + the CSS source; the pixel truth rides the S3 captures.
 */
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { cleanup, render, screen, within, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ItemEditor } from "./item-editor";
import { en } from "@/lib/clavis/locales/en";
import { fa } from "@/lib/clavis/locales/fa";
import type { ClavisState } from "@/lib/clavis/types";
import type { Item } from "@/lib/clavis/types";
import type { CallFn } from "@/lib/clavis/client";

vi.mock("@wailsio/runtime", () => ({
  Call: { ByName: vi.fn(async () => ({})) },
  Events: { On: vi.fn(() => () => {}) },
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

function setup(opts: { note?: string; modal?: boolean; secret?: boolean } = {}) {
  /* The NON-secret item keeps the value field UNMASKED — the edit branch
     renders the label line + the mode switch (a masked secret hides the
     toggle until Reveal; that state has its own pins elsewhere). */
  const theItem = { ...item(), note: opts.note ?? item().note, isSecret: opts.secret ?? false };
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
      item={theItem}
      onDone={vi.fn()}
      onSelectEntry={vi.fn()}
      deleteEntry={vi.fn()}
      onCancelCreate={vi.fn()}
    />,
  );
  return { call };
}

describe("U38 — the mode switch joins the Value label's line", () => {
  it("the label and the switch are siblings on one flex row — no dedicated toggle row above the box", async () => {
    setup();
    await screen.findByRole("heading", { name: "FAKE GitHub token" });
    const label = screen.getByText(en.editorFields.value, { selector: "label" });
    const line = label.parentElement as HTMLElement;
    /* ONE flex row holds the label AND the radiogroup (with the optional
       Hide control between them in this masked state). */
    expect(line.className).toContain("justify-between");
    const group = within(line).getByRole("radiogroup", { name: en.docMode.aria });
    expect(group.className).toContain("clavis-mode-group");
    /* The box follows directly: the radiogroup's next sibling line is the
       editor's own column, not another chrome row (the fff.png waste is
       gone by construction). */
    expect(line.nextElementSibling).not.toBeNull();
    expect(within(line.nextElementSibling as HTMLElement).queryByRole("radiogroup")).toBeNull();
  });

  it("the switch is the quiet segmented pair — no toolbar chrome, the 11px tier (source-pinned)", async () => {
    const css = await read("src/globals.css");
    for (const s of [css, crlfProof(css)]) {
      expect(s).toMatch(/\.clavis-mode-group\s*\{[^}]*display:\s*inline-flex;[^}]*gap:\s*var\(--space-1\);/s);
      expect(s).toMatch(/\.clavis-mode\s*\{[^}]*padding:\s*calc\(var\(--space-1\) \/ 2\)\s*var\(--space-1\);[^}]*font-size:\s*var\(--text-2xs\);[^}]*line-height:\s*var\(--leading-2xs\);/s);
    }
    const toggleSrc = await read("src/components/clavis/editors/doc-mode-toggle.tsx");
    for (const s of [toggleSrc, crlfProof(toggleSrc)]) {
      expect(s).toContain('className="clavis-mode-group"');
      expect(s).not.toContain("clavis-tool-bar");
    }
  });

  it("the radiogroup semantics survive the re-home (role/aria on both radios)", async () => {
    setup();
    await screen.findByRole("heading", { name: "FAKE GitHub token" });
    const plain = screen.getAllByRole("radio", { name: en.docMode.plain });
    const rich = screen.getAllByRole("radio", { name: en.docMode.rich });
    expect(plain.length).toBeGreaterThanOrEqual(2); /* the value's + the note's */
    expect(rich.length).toBeGreaterThanOrEqual(2);
    for (const r of [...plain, ...rich]) {
      expect(r.getAttribute("aria-checked")).not.toBeNull();
    }
  });
});

describe("U40 — the note starts plain; the toolbar appears only when rich is engaged", () => {
  it("a NEW note renders no toolbar in the inline variant until Rich is engaged", async () => {
    setup({ note: "" });
    await screen.findByRole("heading", { name: "FAKE GitHub token" });
    expect(screen.queryByRole("toolbar", { name: en.richText.toolbarAria })).toBeNull();
    /* UX Round 6 (A7, reworked per §138): an empty note renders the
       collapsed "Note · Optional" disclosure — expand it to reach the
       editor (the old always-open container is the superseded shape). */
    await userEvent.click(screen.getByRole("button", { name: /Note · Optional/i }));
    const note = screen.getByRole("textbox", { name: en.editorFields.note }) as HTMLTextAreaElement;
    expect(note.tagName).toBe("TEXTAREA");
    /* Engaging Rich swaps in the RichTextEditor WITH its toolbar — the
       NOTE's own switch. UX Round 14 (A4, reworked per §138): the note's
       FieldLabel retired with the unified pill — the mode switch rides
       the PILL's line now. */
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const pill = screen.getByRole("button", { name: /Note · Optional/i });
    const noteLine = pill.parentElement?.parentElement as HTMLElement;
    await user.click(within(noteLine).getByRole("radio", { name: en.docMode.rich }));
    const richNote = screen.getByRole("textbox", { name: en.editorFields.note }) as HTMLDivElement;
    expect(richNote.className).toContain("clavis-rich-area");
    expect(screen.getByRole("toolbar", { name: en.richText.toolbarAria })).toBeTruthy();
  });

  it("an existing PLAIN note keeps the bare TextArea (no toolbar) — it never mounts one", async () => {
    setup({ note: "plain words only" });
    await screen.findByRole("heading", { name: "FAKE GitHub token" });
    expect(screen.queryByRole("toolbar", { name: en.richText.toolbarAria })).toBeNull();
    const note = screen.getByRole("textbox", { name: en.editorFields.note }) as HTMLTextAreaElement;
    expect(note.value).toBe("plain words only");
  });

  it("a rich note with formatting that flips to plain ASKS first — the strip guard modal exists for the note", async () => {
    const sentinelNote = "<!--clavis-rich--><div><b>bold words</b></div>";
    setup({ note: sentinelNote });
    await screen.findByRole("heading", { name: "FAKE GitHub token" });
    /* The rich note opens rich (the derived mode). */
    expect(screen.getByRole("toolbar", { name: en.richText.toolbarAria })).toBeTruthy();
    /* Flipping to plain with formatting present asks; the note stays rich
       until the modal's Remove formatting commits. UX Round 14 (A4):
       the mode switch rides the pill's line (the FieldLabel retired). */
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const pill = screen.getByRole("button", { name: /Note · Optional/i });
    const noteLine = pill.parentElement?.parentElement as HTMLElement;
    await user.click(within(noteLine).getByRole("radio", { name: en.docMode.plain }));
    expect(screen.getByRole("dialog", { name: en.valueField.stripTitle })).toBeTruthy();
    expect(screen.getByRole("textbox", { name: en.editorFields.note }).className).toContain("clavis-rich-area");
    await user.click(within(screen.getByRole("dialog", { name: en.valueField.stripTitle })).getByRole("button", { name: en.valueField.stripConfirm }));
    const note = screen.getByRole("textbox", { name: en.editorFields.note }) as HTMLTextAreaElement;
    expect(note.tagName).toBe("TEXTAREA");
    expect(note.value).toBe("bold words");
  });

  it("the note's plain typing rides the TextArea's change (the inline dirty seam)", async () => {
    setup();
    await screen.findByRole("heading", { name: "FAKE GitHub token" });
    const note = screen.getByRole("textbox", { name: en.editorFields.note }) as HTMLTextAreaElement;
    fireEvent.change(note, { target: { value: "typed plain" } });
    expect(note.value).toBe("typed plain");
  });
});

describe("U41 — the optional labels", () => {
  it("the labels render 'Folder (optional)' and 'Tags (optional)'", async () => {
    setup();
    await screen.findByRole("heading", { name: "FAKE GitHub token" });
    expect(screen.getByText("Folder (optional)")).toBeTruthy();
    expect(screen.getByText("Tags (optional)")).toBeTruthy();
  });

  it("fa mirrors the optional suffixes (the parity twin)", () => {
    expect(fa.editorFields.category).toBe("پوشه (اختیاری)");
    expect(fa.editorFields.tags).toBe("برچسب‌ها (اختیاری)");
  });
});

describe("U47 — Folder and Tags share one row", () => {
  it("the two controls live on ONE flex-wrap row, each cell stacking its own label above its control", async () => {
    setup();
    await screen.findByRole("heading", { name: "FAKE GitHub token" });
    const catLabel = screen.getByText("Folder (optional)");
    const tagsLabel = screen.getByText("Tags (optional)");
    /* The two CELLS are siblings inside one flex-wrap row. */
    const catCell = catLabel.parentElement as HTMLElement;
    const tagsCell = tagsLabel.parentElement as HTMLElement;
    const row = catCell.parentElement as HTMLElement;
    expect(row).toBe(tagsCell.parentElement);
    expect(row.className).toContain("flex-wrap");
    expect(row.className).toContain("flex");
    /* Each cell stacks its own label + control (gap col). */
    expect(catCell.className).toContain("flex-col");
    expect(tagsCell.className).toContain("flex-col");
    /* The controls themselves: the CategorySelect's trigger + the tag input. */
    expect(within(catCell).getByRole("button", { name: "Credentials" })).toBeTruthy();
    expect(within(tagsCell).getByLabelText("Add tag")).toBeTruthy();
  });

  it("the cells carry token-based min-widths and the wrap fallback (source-pinned)", async () => {
    const src = await read("src/components/clavis/item-editor.tsx");
    for (const s of [src, crlfProof(src)]) {
      expect(s).toMatch(/flex:\s*"0 1 calc\(var\(--space-6\) \* 3\.5\)",\s*minWidth:\s*"calc\(var\(--space-6\) \* 3\)"/);
      expect(s).toMatch(/flex:\s*"1 1 0%",\s*minWidth:\s*"calc\(var\(--space-6\) \* 4\)"/);
    }
  });
});
