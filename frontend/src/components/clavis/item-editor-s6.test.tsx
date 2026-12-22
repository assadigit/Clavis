/**
 * CLAVIS — item editor S6 pins (2026-12-17; MASTER-SPEC "Detail sidebar:
 * quick-view/quick-edit", the Credential section). One fact per test:
 *
 *  - the TITLE is click-to-edit, never a permanent input: idle renders a
 *    quiet button in the same box; Enter COMMITS into the draft (the form's
 *    own Save stays the save path — no auto-save), Escape CANCELS, an
 *    outside click COMMITS like Enter (an edit is never silently lost);
 *    an empty name is refused with the editor's own toast;
 *  - the no-layout-shift mechanism is SOURCE-PINNED (§71 W3 / S5
 *    precedent): globals.css carries ONE shared metrics rule for the
 *    display button and the edit input — same box by construction;
 *  - the VISIBILITY control rides behind a compact disclosure whose
 *    collapsed row names the current mode; expanding shows the full
 *    THREE-state segmented control (never a binary toggle), the same
 *    draft setting updates in place (the persistence path — the save
 *    patch — untouched), and Secret/clipboard behavior is never touched;
 *  - ONE prominent Copy: exactly one clipboard-Copy control — §161
 *    (2026-12-22) rides the OUTLINE treatment beside Save, with the
 *    duplicate-item action beside it behind its own glyph;
 *  - the FULL EDITOR's separate Name input stays (the modal keeps its
 *    static shell title — the inline edit supplements, never replaces).
 *
 * Fake data only (FAKE-* values). Wails runtime mocked. Guard arithmetic
 * not needed here (no engine queries) — the §134 lesson applies to the
 * search pins, not the editor form.
 */
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { readFileSync } from "node:fs";
import { ItemEditor } from "./item-editor";
import { formatSavedStamp } from "./derive";
import type { ClavisState, Item, ItemVisibility } from "@/lib/clavis/types";
import type { CallFn } from "@/lib/clavis/client";

vi.mock("@wailsio/runtime", () => ({
  Call: { ByName: vi.fn(async () => ({})) },
  Events: { On: vi.fn(() => () => {}) },
}));

vi.mock("sonner", () => ({
  Toaster: () => null,
  toast: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn(), dismiss: vi.fn() }),
}));

function item(visibility?: ItemVisibility): Item {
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
    ...(visibility ? { visibility } : {}),
    useCount: 3,
    lastUsedAt: "2025-01-02T00:00:00.000Z",
    createdAt: "2025-01-01T00:00:00.000Z",
    updatedAt: "2025-01-01T00:00:00.000Z",
    deletedAt: null,
  };
}

function state(theItem: Item): ClavisState {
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
      items: [theItem],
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

type SetupOpts = { visibility?: ItemVisibility; readOnly?: boolean };

function setup({ visibility, readOnly = false }: SetupOpts = {}) {
  const theItem = item(visibility);
  const call = vi.fn(async (action: string) => {
    if (action === "getValue") {
      return { ok: true, status: 200, value: "FAKE-VALUE-1234567890", fields: [] };
    }
    return { ok: true, status: 200 } as const;
  }) as unknown as CallFn;
  render(
    <ItemEditor
      mode="edit"
      state={state(theItem)}
      call={call}
      readOnly={readOnly}
      item={theItem}
      onDone={vi.fn()}
      onSelectEntry={vi.fn()}
      deleteEntry={vi.fn()}
      onCancelCreate={vi.fn()}
    />,
  );
  return { call };
}

async function openTitleEdit(user: ReturnType<typeof userEvent.setup>) {
  await screen.findByRole("heading", { name: "FAKE GitHub token" });
  await user.click(screen.getByRole("button", { name: "FAKE GitHub token" }));
  return screen.getByLabelText("Rename") as HTMLInputElement;
}

const globalsCss = readFileSync("src/globals.css", "utf8");

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("S6 — the inline title edit (click-to-edit, never a permanent input)", () => {
  it("idle renders the title as a quiet button carrying the item's name — no input in the DOM", async () => {
    setup();
    /* The heading's accessible name is the item (the pre-S6 query keeps
       working); the title itself is a BUTTON, and no rename input exists. */
    expect(await screen.findByRole("heading", { name: "FAKE GitHub token" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "FAKE GitHub token" }).tagName).toBe("BUTTON");
    expect(screen.queryByLabelText("Rename")).toBeNull();
    /* The hover affordance is a tooltip, never a visible input chrome. */
    expect(screen.getByRole("button", { name: "FAKE GitHub token" }).getAttribute("title")).toBe("Rename");
  });

  it("clicking the title opens the input AUTO-FOCUSED with the whole name selected", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    setup();
    const input = await openTitleEdit(user);
    expect(document.activeElement).toBe(input);
    expect(input.value).toBe("FAKE GitHub token");
    /* select-on-open: the whole name sits selected so typing replaces it. */
    expect(input.selectionStart).toBe(0);
    expect(input.selectionEnd).toBe("FAKE GitHub token".length);
  });

  it("Enter COMMITS into the draft — the header speaks the new name + dirty — but never auto-saves", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const { call } = setup();
    const input = await openTitleEdit(user);
    await user.clear(input);
    await user.type(input, "FAKE Production token");
    await user.keyboard("{Enter}");
    /* Committed into the ONE draft: the header button speaks the new name
       and the form is dirty (Save appears). S7 retired the inline form's
       separate Name input — the title IS the name's readout now (the
       modal's separate input keeps its own pin below). */
    expect(screen.getByRole("button", { name: "FAKE Production token" })).toBeTruthy();
    expect(screen.queryByLabelText("Name")).toBeNull();
    expect(screen.getByRole("button", { name: "Save" })).toBeTruthy();
    /* The commit is NOT a save: the form's own Enter-saves flow must not
       fire from the title input (updateItem never called). */
    expect(call).not.toHaveBeenCalledWith("updateItem", expect.anything());
  });

  it("Escape CANCELS — the pre-edit name stays, the form is not dirty", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const { call } = setup();
    const input = await openTitleEdit(user);
    const { currentStrings } = await import("@/lib/clavis/i18n");
    await user.clear(input);
    await user.type(input, "FAKE Renamed away");
    await user.keyboard("{Escape}");
    expect(screen.getByRole("button", { name: "FAKE GitHub token" })).toBeTruthy();
    /* Not dirty: the quiet Saved status still speaks (never a Save button). */
    expect(screen.getByRole("status").textContent).toBe(
      currentStrings().common.savedAt(formatSavedStamp("2025-01-01T00:00:00.000Z")),
    );
    expect(call).not.toHaveBeenCalledWith("updateItem", expect.anything());
  });

  it("an OUTSIDE CLICK commits like Enter — the edit is never silently lost", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    setup();
    const input = await openTitleEdit(user);
    await user.clear(input);
    await user.type(input, "FAKE Outside-clicked name");
    /* Click anywhere else — U22 retired the Advanced disclosure this
       helper used, so the visibility disclosure's ghost row is the new
       NEUTRAL target (it opens a local disclosure, never touches the
       draft) — blur must still COMMIT. */
    await user.click(screen.getByRole("button", { name: /Value visibility in the app/ }));
    expect(screen.getByRole("button", { name: "FAKE Outside-clicked name" })).toBeTruthy();
    /* S7: the title is the name's one readout in the inline form. */
    expect(screen.queryByLabelText("Name")).toBeNull();
    expect(screen.getByRole("button", { name: "Save" })).toBeTruthy();
  });

  it("an EMPTY name never lands: Enter keeps the edit open with the toast; blur reverts with the toast", async () => {
    const { toast } = await import("sonner");
    const { currentStrings } = await import("@/lib/clavis/i18n");
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    setup();
    /* Enter on empty: refused, still editing (nothing lost, never silent). */
    let input = await openTitleEdit(user);
    await user.clear(input);
    await user.keyboard("{Enter}");
    expect(toast.error).toHaveBeenCalledWith(currentStrings().editorFields.nameRequired);
    expect(screen.getByLabelText("Rename")).toBeTruthy();
    /* Outside-click on empty: reverts (an empty title is not an edit anyone
       can keep) — and the toast says why, so it is never silent. The
       visibility disclosure is the neutral click target (U22 retired the
       Advanced button). */
    await user.click(screen.getByRole("button", { name: /Value visibility in the app/ }));
    expect(screen.getByRole("button", { name: "FAKE GitHub token" })).toBeTruthy();
    expect(toast.error).toHaveBeenCalledTimes(2);
  });

  it("the same-box no-shift mechanism is source-pinned: ONE shared metrics rule for both states", () => {
    /* §71 W3 / S5 precedent — the CSS is the proof: the display button and
       the edit input share ONE rule block (font, line-height, and an
       ALWAYS-1px border-bottom, transparent at idle), so display↔edit
       cannot reflow. \s* separators keep the pin CRLF-proof (the Windows
       CI runner checks out with \r\n — the S5 pins' own convention). */
    const shared = globalsCss.match(/\.clavis-title-display,\s*\.clavis-title-input \{[^}]*\}/);
    expect(shared).not.toBeNull();
    expect(shared![0]).toContain("font: inherit");
    expect(shared![0]).toContain("line-height: var(--leading-tight)");
    expect(shared![0]).toContain("border-bottom: 1px solid transparent");
    /* The idle affordance is the SAME 1px border, recolored — never a
       size change (the S5 reserved-space lesson, applied to a text box). */
    const affordance = globalsCss.match(/\.clavis-title-display:hover,\s*\.clavis-title-display:focus-visible \{[^}]*\}/);
    expect(affordance).not.toBeNull();
    expect(affordance![0]).toContain("border-bottom-color: var(--glass-border)");
    expect(affordance![0]).not.toContain("border-bottom:");
    /* The CRLF proof itself: the same regexes must match a Windows-shaped
       copy of the file (\r\n line endings), or the pin lies on CI. */
    const crlf = globalsCss.replace(/\n/g, "\r\n");
    expect(crlf.match(/\.clavis-title-display,\s*\.clavis-title-input \{[^}]*\}/)).not.toBeNull();
    expect(crlf.match(/\.clavis-title-display:hover,\s*\.clavis-title-display:focus-visible \{[^}]*\}/)).not.toBeNull();
  });

  it("read-only renders today's static heading — no click-to-edit affordance", async () => {
    setup({ readOnly: true });
    /* The pre-S6 shape: a plain h2, no button, no input (editing is
       impossible in read-only vaults — the affordance must not lie). */
    const heading = await screen.findByRole("heading", { name: "FAKE GitHub token" });
    expect(within(heading).queryByRole("button")).toBeNull();
    expect(screen.queryByTitle("Rename")).toBeNull();
  });

  it("the full editor keeps its OWN path: the modal's shell title is static and its Name input stays", async () => {
    const theItem = item();
    const call = vi.fn(async (action: string) => {
      if (action === "getValue") {
        return { ok: true, status: 200, value: "FAKE-VALUE-1234567890", fields: [] };
      }
      return { ok: true, status: 200 } as const;
    }) as unknown as CallFn;
    render(
      <ItemEditor
        mode="edit"
        variant="modal"
        state={state(theItem)}
        call={call}
        readOnly={false}
        item={theItem}
        onDone={vi.fn()}
        onSelectEntry={vi.fn()}
        deleteEntry={vi.fn()}
        onCancelCreate={vi.fn()}
        onClose={vi.fn()}
      />,
    );
    const dialog = await screen.findByRole("dialog");
    /* The modal's title is the shell span — NOT click-to-edit; the separate
       Name input below is the full editor's own field (byte-preserved). */
    const name = within(dialog).getByLabelText("Name") as HTMLInputElement;
    expect(name.value).toBe("FAKE GitHub token");
    expect(within(dialog).queryByTitle("Rename")).toBeNull();
    expect(within(dialog).queryByRole("button", { name: "FAKE GitHub token" })).toBeNull();
  });
});

describe("S6 — the visibility disclosure (three states behind a compact row)", () => {
  it("collapsed by default: the row names the label AND the current mode; the segmented control is NOT in the DOM", async () => {
    setup();
    await screen.findByRole("heading", { name: "FAKE GitHub token" });
    const disclosure = screen.getByRole("button", { name: /Value visibility in the app/ });
    expect(disclosure.getAttribute("aria-expanded")).toBe("false");
    expect(disclosure.textContent).toContain("Masked");
    expect(screen.queryByRole("radiogroup", { name: "Value visibility in the app" })).toBeNull();
  });

  it("a non-default item names ITS mode in the collapsed row (Partial / Full both speak)", async () => {
    setup({ visibility: "partial" });
    await screen.findByRole("heading", { name: "FAKE GitHub token" });
    expect(screen.getByRole("button", { name: /Value visibility in the app/ }).textContent).toContain("Partial");
    /* The editor's own rendering follows the level (the §59 rule, untouched). */
    const ta = await screen.findByLabelText("Content");
    expect((ta as HTMLTextAreaElement).value).toBe("FAKE-VALUE-1234567890");
    expect(screen.queryByRole("button", { name: "Reveal value" })).toBeNull();
  });

  it("expanding shows the full THREE-state control — all three levels, never a binary toggle", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    setup();
    await screen.findByRole("heading", { name: "FAKE GitHub token" });
    await user.click(screen.getByRole("button", { name: /Value visibility in the app/ }));
    const group = screen.getByRole("radiogroup", { name: "Value visibility in the app" });
    const radios = within(group).getAllByRole("radio");
    expect(radios.map((r) => r.textContent)).toEqual(["Masked", "Partial", "Full"]);
    /* Three RADIOS, zero switches — a three-state setting, not a toggle. */
    expect(within(group).queryByRole("switch")).toBeNull();
    expect(screen.getByRole("button", { name: /Value visibility in the app/ }).getAttribute("aria-expanded")).toBe("true");
  });

  it("selecting a mode updates the SAME draft setting in place — U23's confirm asks (never auto-saves); Cancel reverts exactly the pick; Secret and clipboard untouched", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const { call } = setup();
    await screen.findByRole("heading", { name: "FAKE GitHub token" });
    const secretBefore = (screen.getByRole("switch", { name: /Secret/ }) as HTMLInputElement).getAttribute("aria-checked");
    await user.click(screen.getByRole("button", { name: /Value visibility in the app/ }));
    const group = screen.getByRole("radiogroup", { name: "Value visibility in the app" });
    await user.click(within(group).getByRole("radio", { name: "Full" }));
    /* U23 (UX Round 3 S1): the radio is a DISCRETE trigger — the compact
       save-confirm appears right where the change happened; the draft
       behind it carries the flip (in-place, same setting), but nothing
       has saved (an ask, never an auto-save); Secret never moved; no
        clipboard verb fired. */
    const confirm = await screen.findByRole("dialog", { name: "Save changes?" });
    expect(screen.getByRole("button", { name: /Value visibility in the app/ }).textContent).toContain("Full");
    expect(call).not.toHaveBeenCalledWith("updateItem", expect.anything());
    expect(call).not.toHaveBeenCalledWith("copy", expect.anything());
    expect((screen.getByRole("switch", { name: /Secret/ }) as HTMLInputElement).getAttribute("aria-checked")).toBe(secretBefore);
    /* Cancel reverts EXACTLY the discrete change — the row reads Masked
       again (the three-state setting never left the draft's own field). */
    await user.click(within(confirm).getByRole("button", { name: "Cancel" }));
    expect(screen.getByRole("button", { name: /Value visibility in the app/ }).textContent).toContain("Masked");
    expect(screen.queryByRole("dialog", { name: "Save changes?" })).toBeNull();
    /* Collapse + re-expand: the reverted setting reads Masked throughout. */
    await user.click(screen.getByRole("button", { name: /Value visibility in the app/ }));
    await user.click(screen.getByRole("button", { name: /Value visibility in the app/ }));
    const reopened = screen.getByRole("radiogroup", { name: "Value visibility in the app" });
    expect(within(reopened).getByRole("radio", { name: "Masked" }).getAttribute("aria-checked")).toBe("true");
  });

  it("the persistence path is untouched: the confirm's Save lands the level in the save patch exactly as before", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const { call } = setup();
    await screen.findByRole("heading", { name: "FAKE GitHub token" });
    await user.click(screen.getByRole("button", { name: /Value visibility in the app/ }));
    const group = screen.getByRole("radiogroup", { name: "Value visibility in the app" });
    await user.click(within(group).getByRole("radio", { name: "Partial" }));
    /* U23: the confirm's Save runs the SAME save() path. */
    const confirm = await screen.findByRole("dialog", { name: "Save changes?" });
    await user.click(within(confirm).getByRole("button", { name: "Save" }));
    await waitFor(() => {
      expect(call).toHaveBeenCalledWith("updateItem", {
        id: "fake-item-1",
        patch: expect.objectContaining({ visibility: "partial" }),
      });
    });
  });
});

describe("S6 — one prominent Copy (the audit: no identical pair, nothing removed)", () => {
  it("exactly ONE clipboard-Copy control, riding the outline treatment beside Save (§161); Duplicate lives behind the ⋯ overflow", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const { currentStrings } = await import("@/lib/clavis/i18n");
    const { call } = setup();
    await screen.findByRole("heading", { name: "FAKE GitHub token" });
    /* ONE Copy-value control — the audit found the only other Copy-glyph
       button was the DUPLICATE action (a vault copy, not a clipboard copy):
       behavior kept, relocated behind ⋯ after the VLM read the side-by-side
       copy glyphs as two Copy controls (DECISIONS §138). */
    const copies = screen.getAllByTitle(currentStrings().editorFields.copyTitle);
    expect(copies).toHaveLength(1);
    /* §161 (2026-12-22): the Copy rides the outline treatment (glass,
       styled like "Full editor") — Save is the row's ONE filled button. */
    expect(copies[0]!.className).toContain("clavis-btn-glass");
    expect(copies[0]!.className).not.toContain("clavis-btn-primary");
    /* The duplicate action survives untouched — inside the overflow menu. */
    expect(screen.queryByTitle(currentStrings().editorFields.duplicateTitle)).toBeNull();
    await user.click(screen.getByTitle(currentStrings().editorFields.moreActions));
    const dupItem = await screen.findByRole("menuitem", { name: currentStrings().editorFields.duplicateTitle });
    expect(dupItem).toBeTruthy();
    /* The prominent Copy still speaks the backend path (privacy formats,
       one voice — R1b's territory, re-pinned here at the verb level). */
    await user.click(copies[0]!);
    await waitFor(() => {
      expect(call).toHaveBeenCalledWith("copy", { kind: "item", id: "fake-item-1" });
    });
  });

  it("the quiet Saved status replaces the permanent disabled button — and never blocks the Save slot", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const { currentStrings } = await import("@/lib/clavis/i18n");
    setup();
    await screen.findByRole("heading", { name: "FAKE GitHub token" });
    /* Clean: a muted status LINE (no button chrome, no disabled control). */
    const status = screen.getByRole("status");
    /* UX Round 5 (U57): the quiet line carries the save stamp. */
    expect(status.textContent).toBe(
      currentStrings().common.savedAt(formatSavedStamp("2025-01-01T00:00:00.000Z")),
    );
    expect(status.tagName).toBe("SPAN");
    expect(status.className).toContain("t-muted");
    /* Dirty: the Save button takes the slot back. S7: the form dirties
        through the title edit — the name's one affordance in the inline
        form (the separate Name input is retired; see item-editor-s7). */
    await user.click(screen.getByRole("button", { name: "FAKE GitHub token" }));
    await user.type(screen.getByLabelText("Rename"), "X");
    await user.keyboard("{Enter}");
    expect(screen.getByRole("button", { name: "Save" })).toBeTruthy();
    expect(screen.queryByRole("status")).toBeNull();
  });
});
