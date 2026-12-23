/**
 * CLAVIS — UX Round 4 S1 pins (2026-12-22): the chrome polish session.
 *
 * U34 (the centered toast), U35 (the equal header heights), U36 (the
 * one-line button labels) — three asks, one session, per the round's
 * spec §3.1–§3.3.
 *
 * Pins, one fact each:
 *  - U34 (source-pinned, the §138 convention): the sonner restyle block
 *    carries the screen-center viewport override ([data-sonner-toaster]
 *    pinned top/left 50% + translate(-50%,-50%)) and the toast's own
 *    composed transform (sonner's --y animation var + the half-height
 *    downward shift that centers the card on the anchor line); the three
 *    <Toaster> mounts stay byte-identical bottom-center (the presentation
 *    change is CSS-only — the popup's dismiss-on-hide rides their mount).
 *  - U35: the labeled trigger's label span (Menu + Btn both) carries the
 *    new .clavis-btn-label line-height:1 class, and the source pins the
 *    class bytes + the untouched --btn-min-h floor on the base; the
 *    header's three buttons render as the one clavis-btn family.
 *  - U36 (source-pinned): the .clavis-btn base gains white-space: nowrap
 *    (a button label is one line everywhere) and the label span owns the
 *    min-width:0 + ellipsis guard for rows that cannot spare the width.
 *
 * jsdom cannot compute layout (the §138 lesson): every byte that decides
 * geometry is pinned where it lives — the CSS source — and the rendered
 * DOM is pinned for the class wiring. The pixel truth rides the S1
 * captures (the §146 discipline).
 */
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import { Btn } from "./ui-bits";
import { Menu } from "./ui/menu";
import { EntryList } from "./entry-list";
import type { ClavisState } from "@/lib/clavis/types";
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

beforeEach(() => vi.clearAllMocks());
afterEach(() => cleanup());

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
          shared: true, lastUsedAt: null,
          createdAt: "2025-01-01T00:00:00.000Z", updatedAt: "2025-01-01T00:00:00.000Z", deletedAt: null,
        },
      ],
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

function setupList() {
  const call = vi.fn(async () => ({ ok: true, status: 200 })) as unknown as CallFn;
  render(
    <EntryList
      state={state()}
      query=""
      setQuery={() => {}}
      filter={{ view: "all" } as const}
      selection={null}
      onSelect={() => {}}
      onCreate={() => {}}
      onOpenSettings={() => {}}
      readOnly={false}
      copyEntry={vi.fn(async () => true)}
      togglePin={() => {}}
      call={call}
    />,
  );
}

describe("U34 — the toaster pinned to the screen's center (source-pinned CSS)", () => {
  it("the sonner restyle block pins the viewport on BOTH axes and composes the toast's shift", async () => {
    const src = await read("src/globals.css");
    for (const s of [src, crlfProof(src)]) {
      expect(s).toMatch(
        /\[data-sonner-toaster\]\s*\{[^}]*top:\s*50%\s*!important;[^}]*left:\s*50%\s*!important;[^}]*bottom:\s*auto\s*!important;[^}]*transform:\s*translate\(-50%,\s*-50%\)\s*!important;/s,
      );
      expect(s).toMatch(/\[data-sonner-toast\]\s*\{[^}]*transform:\s*translateY\(50%\)\s*var\(--y\)\s*!important;/s);
    }
  });

  it("the three <Toaster> mounts stay byte-identical bottom-center — the change is CSS-only", async () => {
    for (const rel of [
      "src/manager-entry.tsx",
      "src/components/clavis/popup-root.tsx",
      "src/dev-harness-entry.tsx",
    ]) {
      const src = await read(rel);
      expect(src).toContain('<Toaster position="bottom-center"');
    }
  });
});

describe("U35 — the labeled trigger sits at the shared floor like its icon-only neighbors", () => {
  it("the .clavis-btn-label class owns line-height 1 (the line box fix) and the flex-context guard", async () => {
    const src = await read("src/globals.css");
    for (const s of [src, crlfProof(src)]) {
      expect(s).toMatch(
        /\.clavis-btn-label\s*\{[^}]*line-height:\s*1;[^}]*min-width:\s*0;[^}]*overflow:\s*hidden;[^}]*text-overflow:\s*ellipsis;/s,
      );
    }
  });

  it("the base keeps the min-height floor and gains nothing global beyond U36's nowrap", async () => {
    const src = await read("src/globals.css");
    for (const s of [src, crlfProof(src)]) {
      expect(s).toMatch(/\.clavis-btn\s*\{[^}]*min-height:\s*var\(--btn-min-h\);[^}]*white-space:\s*nowrap;/s);
    }
  });

  it("the header's three buttons render as the one clavis-btn family, the New trigger's label span carrying the class", () => {
    setupList();
    const newBtn = screen.getByRole("button", { name: "New" });
    expect(newBtn.className).toContain("clavis-btn");
    expect(newBtn.className).toContain("clavis-btn-primary");
    const span = within(newBtn).getByText("New");
    expect(span.className).toBe("clavis-btn-label");
    /* The icon-only neighbors ride the same family — the shared floor is
       what equalizes them once the label's line box stops pushing past it. */
    const collapse = screen.getByRole("button", { name: "Collapse all" });
    const sort = screen.getByRole("button", { name: /Sort/ });
    for (const b of [collapse, sort]) {
      expect(b.className).toContain("clavis-btn");
      expect(b.querySelector(".clavis-btn-label")).toBeNull();
    }
  });

  it("the Btn label span carries the class too (the shared spelling)", () => {
    const { container } = render(<Btn variant="glass" label="Full editor" />);
    const span = container.querySelector("button span");
    expect(span?.className).toBe("clavis-btn-label");
    expect(span?.textContent).toBe("Full editor");
  });

  it("the Menu trigger's label span carries the class (rendered, not just the header's instance)", () => {
    const { container } = render(
      <Menu triggerLabel="Choose" align="end">
        <div />
      </Menu>,
    );
    const span = container.querySelector("button span");
    expect(span?.className).toBe("clavis-btn-label");
  });
});

describe("U36 — a button label is one line everywhere", () => {
  it("the base gains white-space: nowrap (source-pinned, the global guard)", async () => {
    const src = await read("src/globals.css");
    for (const s of [src, crlfProof(src)]) {
      expect(s).toMatch(/\.clavis-btn\s*\{[^}]*white-space:\s*nowrap;/s);
    }
  });

  it("the label span rides the nowrap (it never undoes the base's guard)", async () => {
    const src = await read("src/globals.css");
    for (const s of [src, crlfProof(src)]) {
      /* The class owns line-height/min-width/overflow/ellipsis — and
         deliberately NOT a white-space declaration that would break the
         inheritance of the base's nowrap. */
      expect(s).not.toMatch(/\.clavis-btn-label\s*\{[^}]*white-space/s);
    }
  });
});
