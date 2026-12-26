/**
 * CLAVIS — the 2026-12-26 artist commission's pins (the empty-state
 * illustration swap): the seven seats, their PNG mapping, the theme
 * contract and the decorative a11y rule.
 *
 * Pins, one fact each:
 *  - MAPPING: every seat renders its OWN art — the welcome (liveCount
 *    === 0) the vault; Recent the clock; Favorites the star; Shared the
 *    two keys; Trash the bin; a queried no-results (list and trash
 *    alike) the magnifier; the tree's empty-rows branch the folder.
 *  - THEME: both variants mount every time (light/ + dark/), the swap
 *    is CSS — html.solid shows the dark file (source-pinned in
 *    globals.css) — so the app's theme STATE picks the art, never a
 *    sniffed surface color.
 *  - A11Y (the brief's contract): the art is decorative — alt="" and
 *    aria-hidden, no role="img" announcement (the muted hint line next
 *    to every seat already carries the same words).
 *  - ASSETS (source-pinned): the sixteen 1024 px PNGs exist under
 *    public/illustrations/{light,dark}/ with the commission's exact
 *    filenames (the enlargement round's masters — the 384 px renders
 *    retired) — the UI-state → filename mapping the app loads.
 *
 * jsdom cannot fetch images: the src strings are the assertion surface
 * (the rendered pixels ride the harness captures, the commission's VLM
 * gate).
 */
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { EntryList } from "./entry-list";
import { EmptyIllustration } from "./empty-illustrations";
import { en } from "@/lib/clavis/locales/en";
import type { ClavisState } from "@/lib/clavis/types";
import type { CallFn } from "@/lib/clavis/client";
import type { ListFilter } from "./app-types";

vi.mock("@wailsio/runtime", () => ({
  Call: { ByName: vi.fn(async () => ({})) },
  Events: { On: vi.fn(() => () => {}) },
}));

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
      ],
      items: [
        {
          id: "i1", name: "FAKE GitHub token", key: "", value: "", valueLast4: "tOKn", note: "",
          categoryId: "c1", tags: ["github"], isSecret: true, pinned: false, useCount: 2,
          shared: true, lastUsedAt: "2025-06-01T00:00:00.000Z",
          createdAt: "2025-01-01T00:00:00.000Z", updatedAt: "2025-01-01T00:00:00.000Z", deletedAt: null,
        },
        {
          id: "i2", name: "FAKE Backup codes", key: "", value: "", valueLast4: "cODs", note: "",
          categoryId: "c1", tags: ["backup"], isSecret: true, pinned: false, useCount: 0,
          lastUsedAt: null,
          createdAt: "2025-01-01T00:00:00.000Z", updatedAt: "2025-01-01T00:00:00.000Z", deletedAt: null,
        },
      ],
      groups: [
        {
          id: "g1", name: "FAKE Deploy set", categoryId: "c1", tags: [],
          itemIds: ["i1", "i2"], pinned: false, useCount: 2, lastUsedAt: "2025-06-02T00:00:00.000Z",
          createdAt: "2025-01-01T00:00:00.000Z", updatedAt: "2025-01-01T00:00:00.000Z", deletedAt: null,
        },
      ],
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

/** The NOTHING-yet fixture (U44's own): entries exist but nothing is
 *  recent, starred or shared — the exact shape each empty seat fires
 *  under (liveCount > 0, its own view empty). */
function bareState(): ClavisState {
  const st = state();
  if (st.data) {
    st.data.items = st.data.items.map((i) => ({ ...i, shared: false, lastUsedAt: null, useCount: 0 }));
    st.data.groups = st.data.groups.map((g) => ({ ...g, lastUsedAt: null, useCount: 0 }));
  }
  return st;
}

/** The empty vault — the welcome seat's fixture (liveCount === 0). */
function emptyState(): ClavisState {
  const st = state();
  if (st.data) {
    st.data.items = [];
    st.data.groups = [];
  }
  return st;
}

function setupList(
  opts: { query?: string; view?: "all" | "category" | "pinned" | "recent" | "shared" | "trash"; categoryId?: string } = {},
  st: ClavisState = state(),
) {
  const call = vi.fn(async () => ({ ok: true, status: 200 })) as unknown as CallFn;
  const view: ListFilter =
    opts.view === "category"
      ? { view: "category", categoryId: opts.categoryId ?? "c1" }
      : ({ view: opts.view ?? "all" } as ListFilter);
  render(
    <EntryList
      state={st}
      query={opts.query ?? ""}
      setQuery={() => {}}
      filter={view}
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

/** The seat's art: the wrapper with BOTH theme variants mounted, the
 *  srcs naming the seat's own file — the mapping's assertion core. */
function seatArt(name: string): { light: HTMLImageElement; dark: HTMLImageElement } {
  const art = document.querySelector(".clavis-empty-art");
  expect(art).toBeTruthy();
  const imgs = Array.from((art as HTMLElement).querySelectorAll("img"));
  expect(imgs.length).toBe(2);
  const light = imgs.find((i) => i.className.includes("clavis-empty-art-light")) as HTMLImageElement;
  const dark = imgs.find((i) => i.className.includes("clavis-empty-art-dark")) as HTMLImageElement;
  expect(light?.getAttribute("src")).toBe(`/illustrations/light/empty-${name}-1024.png`);
  expect(dark?.getAttribute("src")).toBe(`/illustrations/dark/empty-${name}-1024.png`);
  return { light, dark };
}

describe("the commission's component — EmptyIllustration", () => {
  it("mounts BOTH theme variants with the seat's exact filenames (the mapping)", () => {
    render(<EmptyIllustration name="folder" />);
    const { light, dark } = seatArt("folder");
    expect(light.className).toContain("clavis-empty-art-img");
    expect(dark.className).toContain("clavis-empty-art-img");
  });

  it("is decorative (the brief's a11y contract): alt empty, hidden, no announcement", () => {
    render(<EmptyIllustration name="all" />);
    for (const img of document.querySelectorAll(".clavis-empty-art img")) {
      expect(img.getAttribute("alt")).toBe("");
      expect(img.getAttribute("aria-hidden")).toBe("true");
      expect(img.getAttribute("role")).toBeNull();
    }
    expect(screen.queryByRole("img")).toBeNull();
  });

  it("the default slot is the enlargement round's 264px step (the owner's 2.5-3x directive, 2.75x)", () => {
    render(<EmptyIllustration name="search" />);
    const art = document.querySelector(".clavis-empty-art") as HTMLElement;
    expect(art.style.width).toBe("264px");
    expect(art.style.height).toBe("264px");
  });

  it("the welcome seat's hero rides the 352px step (128 × 2.75)", () => {
    render(<EmptyIllustration name="all" px={352} />);
    const art = document.querySelector(".clavis-empty-art") as HTMLElement;
    expect(art.style.width).toBe("352px");
    expect(art.style.height).toBe("352px");
  });

  it("the right panel's no-selection hero mounts at the pack's top suggestion (180px)", () => {
    render(<EmptyIllustration name="nothing-selected" px={180} />);
    const { light, dark } = seatArt("nothing-selected");
    expect(light.getAttribute("alt")).toBe("");
    expect(dark.getAttribute("aria-hidden")).toBe("true");
    const art = document.querySelector(".clavis-empty-art") as HTMLElement;
    expect(art.style.width).toBe("180px");
    expect(art.style.height).toBe("180px");
  });
});

describe("the commission's seats — every empty view renders its own art", () => {
  it("the empty vault (liveCount === 0) renders the VAULT (IL-01, the first-run seat)", () => {
    setupList({ view: "all" }, emptyState());
    seatArt("all");
    /* the welcome's own words stay (layout + copy untouched). */
    expect(screen.getByText(en.welcome.listTitle)).toBeTruthy();
  });

  it("the Recent view with nothing used renders the CLOCK (IL-02)", () => {
    setupList({ view: "recent" }, bareState());
    seatArt("recent");
  });

  it("the Favorites view with zero starred renders the STAR (IL-03)", () => {
    setupList({ view: "pinned" }, bareState());
    seatArt("favorites");
  });

  it("the Shared view with nothing shared renders the TWO KEYS (IL-04)", () => {
    setupList({ view: "shared" }, bareState());
    seatArt("shared");
  });

  it("the empty Trash renders the BIN; a queried trash the MAGNIFIER (IL-06 + IL-07)", () => {
    setupList({ view: "trash" }, state());
    seatArt("trash");
    cleanup();
    setupList({ view: "trash", query: "zzzz" }, state());
    seatArt("search");
  });

  it("a queried list with zero hits renders the MAGNIFIER (IL-07 — the most-shown seat)", () => {
    setupList({ query: "zzzz" }, bareState());
    seatArt("search");
  });

  it("the tree's empty-rows branch renders the FOLDER (IL-05 — the open-folder empty)", () => {
    /* The branch's own firing shape: a category view whose folder is
       gone (deleted while viewed) — the same condition tree.ts returns
       [] under, the sidebar's reset only arriving after. */
    setupList({ view: "category", categoryId: "gone" }, state());
    seatArt("folder");
    expect(screen.getByText(en.tree.nothingYet)).toBeTruthy();
  });
});

describe("the commission's theme contract (source-pinned)", () => {
  it("globals.css carries the html.solid swap — the theme STATE picks the art, never a color sniff", async () => {
    const fs = await vi.importActual<typeof import("fs")>("fs");
    const css = fs.readFileSync("src/globals.css", "utf8");
    for (const src of [css, css.replace(/\r?\n/g, "\r\n")]) {
      expect(src).toMatch(/\.clavis-empty-art-img\s*\{[^}]*object-fit:\s*contain;/);
      expect(src).toMatch(/\.clavis-empty-art-dark\s*\{\s*display:\s*none;\s*\}/);
      expect(src).toMatch(/html\.solid \.clavis-empty-art-light\s*\{\s*display:\s*none;\s*\}/);
      expect(src).toMatch(/html\.solid \.clavis-empty-art-dark\s*\{\s*display:\s*block;\s*\}/);
    }
  });

  it("the sixteen 1024px masters exist under the commission's exact filenames (the 384px renders retired)", async () => {
    const fs = await vi.importActual<typeof import("fs")>("fs");
    for (const name of ["all", "recent", "favorites", "shared", "folder", "trash", "search", "nothing-selected"]) {
      for (const theme of ["light", "dark"]) {
        const p = `public/illustrations/${theme}/empty-${name}-1024.png`;
        expect(fs.existsSync(p), p).toBe(true);
      }
    }
    for (const name of ["all", "recent", "favorites", "shared", "folder", "trash", "search"]) {
      for (const theme of ["light", "dark"]) {
        const p = `public/illustrations/${theme}/empty-${name}-384.png`;
        expect(fs.existsSync(p), `the retired render must be gone: ${p}`).toBe(false);
      }
    }
  });
});
