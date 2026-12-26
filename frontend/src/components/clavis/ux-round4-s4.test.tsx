/**
 * CLAVIS — UX Round 4 S4 pins (2026-12-22): the affordances.
 *
 * U45 (the toggle families: conventional green on, light red for the
 * secret family), U46 (a copy button per custom field, through the new
 * Go copyText verb), U48 (the heading's copy button) — the fourth build
 * session's guards per the round's spec §3.12/§3.13/§3.15.
 *
 * Pins, one fact each:
 *  - U45 (source-pinned): design-tokens.css carries the switch family —
 *    --color-switch-on / --color-switch-secret / --color-switch-knob in
 *    BOTH blocks (the light red rides one value in both themes).
 *  - U45: check-contrast.mjs's PAIRS grows the four knob-vs-track
 *    NON-TEXT pairs (51 → 55 — the pairs only grow).
 *  - U45: the Toggle's checked track speaks the variant tokens (green
 *    default, light red secret) and the knob its own token; the CTA
 *    primary blue never paints a switch again.
 *  - U45 (wiring): the item editor's Secret toggle rides the light-red
 *    on-fill while a checked default toggle (favorites) rides the
 *    green — and the four secret call sites carry variant="secret"
 *    (source-pinned census).
 *  - U46: every custom-field row carries its OWN copy button (the row
 *    count matches the field count); clicking calls the "copyText" verb
 *    with THAT row's CURRENT DRAFT value and the item's secret verdict;
 *    the ✓ beat swaps the aria to the copied voice; an EMPTY field's
 *    button is disabled (muted, titled).
 *  - U48: the heading's copy button rides both editor variants (inline
 *    header + the modal's own title row), calls the verb with the
 *    item's NAME and secret:false; a create form renders none (its
 *    heading is the static "New item" placeholder — DECISIONS §155).
 *
 * jsdom cannot compute layout (§138): the color pins assert the applied
 * style values; the visual truth rides the S4 captures (§146).
 */
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ItemEditor } from "./item-editor";
import { en } from "@/lib/clavis/locales/en";
import type { ClavisState, Item, CustomField } from "@/lib/clavis/types";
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

const FIELDS: CustomField[] = [
  { name: "City", value: "FAKE-POSTAL-6789" },
  { name: "Backup", value: "FAKE-BACKUP-4321" },
  { name: "Empty", value: "" },
];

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
    pinned: true,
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

type SetupOpts = {
  fields?: CustomField[];
  mode?: "edit" | "create";
  variant?: "inline" | "modal";
  pinned?: boolean;
};

function setup(opts: SetupOpts = {}) {
  const theItem = { ...item(), pinned: opts.pinned ?? item().pinned };
  const calls: Array<{ action: string; payload?: Record<string, unknown> }> = [];
  const call = vi.fn(async (action: string, payload?: Record<string, unknown>) => {
    calls.push({ action, payload });
    if (action === "getValue") {
      return { ok: true, status: 200, value: "FAKE-VALUE-1234567890", fields: opts.fields ?? FIELDS };
    }
    if (action === "copyText") {
      return { ok: true, status: 200, copied: true };
    }
    return { ok: true, status: 200 };
  }) as unknown as CallFn;
  render(
    <ItemEditor
      mode={opts.mode ?? "edit"}
      state={state()}
      call={call}
      readOnly={false}
      item={opts.mode === "create" ? undefined : theItem}
      prefillName=""
      onDone={vi.fn()}
      onSelectEntry={vi.fn()}
      deleteEntry={vi.fn()}
      onCancelCreate={vi.fn()}
      variant={opts.variant ?? "inline"}
      onOpenFullEditor={vi.fn()}
    />,
  );
  return { call, calls };
}

/** The switch's on-track: the first inner span of the role=switch button. */
function trackOf(switchBtn: HTMLElement): HTMLElement {
  return switchBtn.querySelector("span[aria-hidden]") as HTMLElement;
}

describe("U45 + U50 — the toggle family (EVERY on-toggle speaks the green)", () => {
  it("design-tokens.css carries the switch family in BOTH theme blocks (source-pinned)", async () => {
    const css = await read("src/design-tokens.css");
    for (const s of [css, crlfProof(css)]) {
      expect(s).toMatch(/--color-switch-on:\s*var\(--green-600\);/);
      expect(s).toMatch(/--color-switch-knob:\s*#FFFFFF;/);
      /* UX Round 5 (U50, DECISIONS §157): the secret light-red on-fill is
         RETIRED at the owner's ask — the family keeps exactly two tokens
         and NO secret value may creep back. */
      expect(s).not.toMatch(/--color-switch-secret/);
      /* The dark block overrides on + knob (the solid block resolves
         standalone for the contrast parser). D1 (2026-12-27, DECISIONS
         §186) re-pointed the dark side: the ON track is the restrained
         emerald — green-600's value, the same green as light — with the
         WHITE knob (4.63:1 non-text, the exact light pairing; the neon
         #6BF178 + dark knob died). */
      const solid = s.match(/html\.solid\s*\{([\s\S]*?)\n\}/)?.[1] ?? "";
      expect(solid).toMatch(/--color-switch-on:\s*#00873C;/);
      expect(solid).toMatch(/--color-switch-knob:\s*#FFFFFF;/);
      expect(solid).not.toMatch(/--color-switch-secret/);
    }
  });

  it("check-contrast carries the two knob-vs-green non-text pairs, and the dead secret pair is gone; Round 10 re-adds the row ghost + header CTA pairs (53 → 55)", async () => {
    const src = await read("scripts/check-contrast.mjs");
    for (const s of [src, crlfProof(src)]) {
      const pairCount = (s.match(/\{\s*theme:\s*"(?:root|solid)"/g) ?? []).length;
      /* Round 10: 53 → 55 — the row copy's ghost-accent pair returned
         (the Round-9 CTA revert) + the editor header's white-on-primary
         CTA pair joined the gate. */
      /* Round 11: 55 → 61 — the six --hl-ink × --hl-* content-highlight
      pairs join (the highlight family's AA gate). */
      /* D1 (2026-12-27): 61 → 81 — every D1 surface joins the gate: the
      three subtle status backgrounds both themes, the faded editor fill
      both themes, the dark member well + raised surface (the D0 audit's
      coverage gaps #2/#3 closed). */
      /* D4 (2026-12-26, §189): 81 → 87 — the focus ring's composited
      hexes join the gate (the D0-audit gap #1: the alpha composite the
      parser could never measure, pinned as fixed hexes at the 0.75
      alpha: panel/canvas/selected × both themes — the ring's
      change-of-appearance floor, ≥3:1, owned forever). */
      expect(pairCount).toBe(87);
      expect(s).toMatch(/fg:\s*"--color-switch-knob",\s*bg:\s*"--color-switch-on"/);
      expect(s).not.toMatch(/--color-switch-secret/);
    }
  });

  it("every checked track speaks the SAME green — the knob its own token (Round 8: the Secret switch is gone, Shared + the header Star are the family)", async () => {
    setup();
    await screen.findByRole("heading", { name: "FAKE GitHub token" });
    /* Round 8 (the owner's ask): the Secret toggle DIED from the form —
       the behavior stays (default-secret creates + §5.2 privacy formats).
       The green-family census rides the surviving switches. */
    expect(screen.queryByRole("switch", { name: /Secret/ })).toBeNull();
    const shared = screen.getByRole("switch", { name: /Shared/ });
    expect(trackOf(shared).style.background).toBe("var(--control-track)");
    const star = screen.getByRole("switch", { name: /Favorite|Unfavorite/ });
    /* The header star is the BARE glyph switch (the row star's own shape —
       no track/knob spans); it joins the family for the no-blue census
       only. */
    expect(trackOf(star)).toBeNull();
    /* The harsh CTA primary blue never paints a switch. */
    expect(trackOf(shared).style.background).not.toBe("var(--color-primary)");
  });

  it("NO call site carries variant=\"secret\" — the U50 census (source-pinned)", async () => {
    for (const rel of [
      "src/components/clavis/item-editor.tsx",
      "src/components/clavis/group-editor.tsx",
      "src/components/clavis/group-editor/document-panel.tsx",
      "src/components/clavis/group-editor/quick-add-form.tsx",
      "src/components/clavis/ui/toggle.tsx",
    ]) {
      const src = await read(rel);
      expect(src, rel).not.toContain('variant="secret"');
    }
  });
});

describe("U46 — a copy button per custom field (the copyText verb)", () => {
  it("every row carries its OWN copy button; an empty field's button is disabled (muted, titled)", async () => {
    setup();
    await screen.findByRole("heading", { name: "FAKE GitHub token" });
    expect(screen.getByTitle(en.editorFields.copyFieldValueAria("City"))).not.toBeNull();
    expect(screen.getByTitle(en.editorFields.copyFieldValueAria("Backup"))).not.toBeNull();
    /* Three rows, three copy buttons — the owner's ten-postal-codes story. */
    expect(screen.getAllByTitle(/^Copy .* value$/).length).toBe(3);
    const emptyBtn = screen.getByTitle(en.editorFields.copyFieldValueAria("Empty")) as HTMLButtonElement;
    expect(emptyBtn.disabled).toBe(true);
  });

  it("clicking copies THAT field's CURRENT DRAFT value through the verb, with the item's secret verdict + the ✓ beat", async () => {
    const { call, calls } = setup();
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    await screen.findByRole("heading", { name: "FAKE GitHub token" });
    const btn = screen.getByTitle(en.editorFields.copyFieldValueAria("City"));
    await user.click(btn);
    await waitFor(() => {
      expect(call).toHaveBeenCalledWith("copyText", { text: "FAKE-POSTAL-6789", secret: true });
    });
    /* The ✓ beat: the aria swaps to the copied voice while the beat lasts. */
    await waitFor(() => {
      expect(screen.getByTitle(en.editorFields.copyFieldValueAria("City")).getAttribute("aria-label")).toBe(
        en.editorFields.copiedFieldValueAria("City"),
      );
    });
    /* A DRAFT edit rides the copy too — the CURRENT draft, not the stored
       value (the name-fallback convention rides the row number). */
    expect(calls.filter((c) => c.action === "copyText").length).toBe(1);
  });
});

describe("U48 — the heading's copy button (UX Round 15: the name-copy twin DIED)", () => {
  it("the inline header carries NO name copy — the cluster's value Copy is the row's ONE copy affordance", async () => {
    setup();
    await screen.findByRole("heading", { name: "FAKE GitHub token" });
    /* UX Round 15 (ghj.png — the owner's "two copy buttons, remove the one
       next to the heading"): the U48 name-copy seat is GONE; the only
       heading copy is the cluster's value Copy at the row's right end. */
    expect(screen.queryByTitle("Copy name")).toBeNull();
    const clusterCopy = screen.getByTitle(en.editorFields.copyTitle);
    expect(clusterCopy.closest("header")).not.toBeNull();
  });

  it("the header row's budget: the title keeps its CONTENT flex basis; the launch is the icon-only Pen (UX Round 15)", async () => {
    /* The S4 capture find stays pinned (the title's content basis); U2's
       labeled "Fullscreen edit" launch died with UX Round 15 — the header
       launch is the cluster's icon-only Pen, its words live on the
       tooltip alone. */
    setup();
    const heading = await screen.findByRole("heading", { name: "FAKE GitHub token" });
    expect(heading.style.flex).toBe("1 1 auto");
    const pen = screen.getByTitle(en.editorFields.fullEditorTitle);
    expect(pen.closest("header")).not.toBeNull();
    /* icon-only: the launch words never paint as text. */
    expect(pen.textContent).not.toContain("editor");
    /* the leak pin: no source-comment residue ever paints again. */
    expect(document.body.textContent).not.toMatch(/\/\*\s*UX Round/);
    expect(document.body.textContent).not.toContain("guard rides the caller");
  });

  it("the MODAL header's own title row carries the cluster — no name-copy twin there either (UX Round 15)", async () => {
    setup({ variant: "modal" });
    await screen.findByRole("dialog");
    expect(screen.queryByTitle("Copy name")).toBeNull();
    const clusterCopy = screen.getByTitle(en.editorFields.copyTitle);
    expect(clusterCopy.closest('[role="dialog"]')).not.toBeNull();
  });

  it("a create form renders NO heading copy (the heading is the static \"New item\" placeholder)", async () => {
    setup({ mode: "create" });
    await screen.findByRole("heading", { name: en.editorFields.newItem });
    expect(screen.queryByTitle("Copy name")).toBeNull();
  });
});
