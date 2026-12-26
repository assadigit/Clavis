/**
 * CLAVIS — UX Round 2 S2 pins (2026-12-19): the list & sidebar session's
 * guards. U3 (Collapse all), U4 (the sidebar counts line retired), and
 * U7 (the tree row budget: the indent step, the leaf leading cluster,
 * the meta demotion). Fake data only (the FAKE-* convention) — the Wails
 * runtime is mocked like every suite in this tree.
 *
 * HOTFIX U58 (2026-12-22, DECISIONS §160) REWORKED the demotion pins in
 * place (the §138 convention): U7's second-line demotion is RETIRED —
 * every tree row is ONE line now (the reserved second line pushed the
 * name ~8px off the icon's midline, the owner's 447.png find), so the
 * counts/chips/meta pins below assert the INLINE shape instead.
 */
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { EntryList } from "./entry-list";
import { Sidebar } from "./sidebar";
import type { ClavisState } from "@/lib/clavis/types";
import type { CallFn } from "@/lib/clavis/client";

vi.mock("@wailsio/runtime", () => ({
  Call: { ByName: vi.fn(async () => ({})) },
  Events: { On: vi.fn(() => () => {}) },
}));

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
          /* UX Round 2 S2 M3 fixture data: a shared credential — the tree
             row's U7 demotion pin needs a row that carries the shared
             chip in BOTH tree contexts (the loose row and the member). */
          shared: true,
          lastUsedAt: null,
          createdAt: "2025-01-01T00:00:00.000Z", updatedAt: "2025-01-01T00:00:00.000Z", deletedAt: null,
        },
        {
          id: "i2", name: "FAKE Backup codes", key: "", value: "", note: "",
          categoryId: "c1", tags: [], isSecret: true, pinned: false, useCount: 0,
          lastUsedAt: null,
          createdAt: "2025-01-01T00:00:00.000Z", updatedAt: "2025-01-01T00:00:00.000Z", deletedAt: null,
        },
        {
          id: "i3", name: "FAKE Prod SSH", key: "", value: "", note: "",
          categoryId: "srv", tags: [], isSecret: true, pinned: false, useCount: 0,
          lastUsedAt: null,
          createdAt: "2025-01-01T00:00:00.000Z", updatedAt: "2025-01-01T00:00:00.000Z", deletedAt: null,
        },
      ],
      groups: [
        {
          id: "g1", name: "FAKE Sedanama credentials", categoryId: "c1", tags: [],
          itemIds: ["i1", "i2"], pinned: false, useCount: 0, lastUsedAt: null,
          createdAt: "2025-01-01T00:00:00.000Z", updatedAt: "2025-01-01T00:00:00.000Z", deletedAt: null,
        },
        {
          id: "g3", name: "FAKE Doc group", categoryId: "srv", tags: [], itemIds: [],
          mode: "document", docChars: 120, docLines: 3,
          pinned: false, useCount: 0, lastUsedAt: null,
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

function setupList(opts: { query?: string; view?: "all" | "category" | "pinned" | "trash" } = {}) {
  const call = vi.fn(async () => ({ ok: true, status: 200 })) as unknown as CallFn;
  const view =
    opts.view === "category"
      ? ({ view: "category", categoryId: "w" } as const)
      : opts.view === "pinned"
        ? ({ view: "pinned" } as const)
        : opts.view === "trash"
          ? ({ view: "trash" } as const)
          : ({ view: "all" } as const);
  render(
    <EntryList
      state={state()}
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
    />
  );
  return { call };
}

describe("U3 — Collapse all in the list header", () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(() => cleanup());

  it("the trigger renders in the tree header between New and Sort, labeled 'Collapse all'", () => {
    setupList();
    /* The header carries New (menu trigger), the collapse trigger, and
       Sort — the owner's [New][Collapse][Sort] sketch. Accessible name
       reads the live state (anything expanded → Collapse all). */
    const btn = screen.getByRole("button", { name: "Collapse all" });
    expect(btn.getAttribute("title")).toBe("Collapse all");
    expect(btn.className).toContain("clavis-btn-glass");
  });

  it("one click flattens every expanded folder and group to depth 0; the label flips to 'Expand all'", async () => {
    const user = userEvent.setup();
    setupList();
    expect(screen.getAllByText("FAKE GitHub token").length).toBeGreaterThan(0);
    await user.click(screen.getByRole("button", { name: "Collapse all" }));
    /* Depth 0: folders only — every entry row and member is gone. */
    expect(screen.queryByText("FAKE GitHub token")).toBeNull();
    expect(screen.queryByText("FAKE Prod SSH")).toBeNull();
    expect(screen.getByText("Credentials")).toBeTruthy();
    expect(screen.getByText("Work")).toBeTruthy();
    /* The folder rows carry aria-expanded=false now. */
    const creds = screen.getByRole("treeitem", { name: /Credentials/ });
    expect(creds.getAttribute("aria-expanded")).toBe("false");
    /* The label reads the new truth. */
    expect(screen.getByRole("button", { name: "Expand all" })).toBeTruthy();
  });

  it("the second click restores the previous expansion set (the tree re-appears)", async () => {
    const user = userEvent.setup();
    setupList();
    await user.click(screen.getByRole("button", { name: "Collapse all" }));
    expect(screen.queryByText("FAKE GitHub token")).toBeNull();
    await user.click(screen.getByRole("button", { name: "Expand all" }));
    expect(screen.getAllByText("FAKE GitHub token").length).toBeGreaterThan(0);
    expect(screen.getByRole("button", { name: "Collapse all" })).toBeTruthy();
  });

  it("the restore honors a hand-collapsed folder: the pre-collapse set comes back exactly", async () => {
    const user = userEvent.setup();
    setupList();
    /* Hand-collapse Work first (its chevron), then collapse-all, then
       expand-all: Work must STAY collapsed — the snapshot is the set as
       it was, not "everything expanded". */
    await user.click(screen.getByRole("button", { name: "Collapse Work" }));
    expect(screen.queryByText("FAKE Prod SSH")).toBeNull();
    expect(screen.getAllByText("FAKE GitHub token").length).toBeGreaterThan(0);
    await user.click(screen.getByRole("button", { name: "Collapse all" }));
    expect(screen.queryByText("FAKE GitHub token")).toBeNull();
    await user.click(screen.getByRole("button", { name: "Expand all" }));
    expect(screen.queryByText("FAKE Prod SSH")).toBeNull();
    expect(screen.getAllByText("FAKE GitHub token").length).toBeGreaterThan(0);
  });

  it("the collapse state is session-only: no vault verb fires (per-device, never in the vault)", async () => {
    const user = userEvent.setup();
    const { call } = setupList();
    await user.click(screen.getByRole("button", { name: "Collapse all" }));
    await user.click(screen.getByRole("button", { name: "Expand all" }));
    expect((call as ReturnType<typeof vi.fn>).mock.calls.every((c) => c[0] === "contentMatches")).toBe(true);
  });

  it("hidden in search-results mode (rows are flat there) and in the trash", () => {
    setupList({ query: "github" });
    expect(screen.queryByRole("button", { name: "Collapse all" })).toBeNull();
    cleanup();
    setupList({ view: "trash" });
    expect(screen.queryByRole("button", { name: "Collapse all" })).toBeNull();
  });

  it("hidden when nothing can expand (a flat fresh vault: folders with no entries and no nesting)", () => {
    const fresh = state();
    fresh.data.items = [];
    fresh.data.groups = [];
    /* The flat starter shape — three top-level folders, nothing nested,
       nothing held: no row can expand, so the trigger hides. */
    fresh.data.categories = [
      { id: "c1", name: "Credentials", sortOrder: 0 },
      { id: "c2", name: "Prompts", sortOrder: 1 },
      { id: "c3", name: "Notes", sortOrder: 2 },
    ];
    render(
      <EntryList
        state={fresh}
        query=""
        setQuery={() => {}}
        filter={{ view: "all" }}
        selection={null}
        onSelect={() => {}}
        onCreate={() => {}}
        onOpenSettings={() => {}}
        readOnly={false}
        copyEntry={vi.fn(async () => true)}
        togglePin={() => {}}
        call={vi.fn(async () => ({ ok: true })) as unknown as CallFn}
      />
    );
    expect(screen.queryByRole("button", { name: "Collapse all" })).toBeNull();
  });
});

describe("U3 — the keyboard path keeps its owner: the tree's own toggles", () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(() => cleanup());

  it("the folder chevron still collapses one folder beside the header's collapse-all", async () => {
    const user = userEvent.setup();
    setupList();
    await user.click(screen.getByRole("button", { name: "Collapse Credentials" }));
    /* The whole folder subtree hides — its entries AND its group. */
    expect(screen.queryByText("FAKE GitHub token")).toBeNull();
    expect(screen.queryByText("FAKE Sedanama credentials")).toBeNull();
    /* The other folder's contents stay. */
    expect(screen.getAllByText("FAKE Prod SSH").length).toBeGreaterThan(0);
    /* The header's collapse-all still owns the rest. */
    expect(screen.getByRole("button", { name: "Collapse all" })).toBeTruthy();
  });
});

describe("U4 — the sidebar's counts line retired", () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(() => cleanup());

  it("the sidebar footer renders no 'N items · M groups' line anymore", () => {
    render(
      <Sidebar
        state={state()}
        call={vi.fn(async () => ({ ok: true, status: 200 })) as unknown as CallFn}
        readOnly={false}
        filter={{ view: "all" }}
        setFilter={() => {}}
        onSwitchVault={async () => undefined}
        onCreateVault={async () => true}
        onManageVaults={() => {}}
      />
    );
    /* The retired sentence, in the fixture's shape ("3 items · 2 groups")
       and in any count-bearing shape — the whole status div is gone. */
    expect(screen.queryByText(/3 items · 2 groups/)).toBeNull();
    expect(screen.queryByText(/items ·/)).toBeNull();
    /* The Settings row above it stays the column's last row. */
    expect(screen.getByText("Settings")).toBeTruthy();
    /* The sidebar still counts its sections (each NavRow carries its own
       count chip — the redundancy the owner pointed at). */
    expect(screen.getByText("All")).toBeTruthy();
  });
});

describe("U58 — the tree rows are ONE line (the count/chip/meta ride the name line)", () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(() => cleanup());

  it("a tree group row's member count rides the NAME line inline: '· 2 items' beside the name, no second line (HOTFIX U58)", () => {
    setupList();
    /* U7's demotion second line is retired (the reserved space below the
       name pushed it ~8px off the icon's midline — the owner's 447.png).
       The count rides INLINE after the name (the folder rows' own idiom),
       whispered: the span carries clavis-row-meta (U49 semantics). */
    const groupRow = screen.getByRole("treeitem", { name: /FAKE Sedanama credentials/ });
    const nameLine = within(groupRow).getByText("FAKE Sedanama credentials").parentElement as HTMLElement;
    expect(nameLine.textContent).toContain("2 items");
    const countSpan = within(groupRow).getByText("2 items");
    expect(countSpan.className).toContain("clavis-row-meta");
    /* The column owns exactly ONE line span — no second line exists. */
    const column = nameLine.parentElement as HTMLElement;
    expect(column.children.length).toBe(1);
    expect(nameLine).toBe(column.firstElementChild);
  });

  it("a tree document group carries NO character meta anymore (UX Round 6 A2 — superseded in place per §138)", () => {
    setupList();
    /* The doc size rides nowhere: no "document ·", no "chars", any state. */
    const docRow = screen.getByRole("treeitem", { name: /FAKE Doc group/ });
    const nameLine = within(docRow).getByText("FAKE Doc group").parentElement as HTMLElement;
    expect(nameLine.textContent).not.toContain("document ·");
    expect(nameLine.textContent).not.toContain("chars");
    const column = nameLine.parentElement as HTMLElement;
    expect(column.children.length).toBe(1);
  });

  it("a tree shared item rides its chip ON the name line in BOTH tree contexts (an active state is information)", () => {
    setupList();
    /* The shared item renders twice in the tree (the loose row under its
       folder + the member row under the group) — every context carries
       the chip on the name line now (HOTFIX U58; the flat rows' own
       shape since S2, the pinned star's always-visible rule). */
    const rows = screen.getAllByRole("treeitem", { name: /FAKE GitHub token/ });
    expect(rows.length).toBe(2);
    for (const row of rows) {
      const nameLine = within(row).getByText("FAKE GitHub token").parentElement as HTMLElement;
      expect(nameLine.textContent).toContain("shared");
      expect(nameLine.className).toContain("items-center");
    }
  });
});

describe("U7 — the flat rows keep today's shapes (the inline idiom is browse-wide)", () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(() => cleanup());

  it("a flat search row demotes its shared chip BELOW the name (UX Round 3 S4 M3 superseded the on-line chip)", () => {
    setupList({ query: "github" });
    /* UX Round 2 S2 kept the chip ON the flat query row's name line
       (byte-identical flat shape). UX Round 3 S4 M3 SUPERSEDED that:
       name + shared chip + match label over the line's budget
       truncated the name at the DEFAULT list width ("FAKE GI…" — the
       live §144-family squeeze the re-VLM caught) — the chip now rides
       the SECOND line, below the name (the tree row's own demotion
       shape; pinned in ux-round3-s4.test.tsx). This pin guards the
       residual truth here: the chip's line is never the name's line. */
    const mark = document.querySelector("mark.clavis-hl");
    expect(mark).not.toBeNull();
    const nameLine = (mark!.parentElement as HTMLElement).parentElement as HTMLElement;
    expect(nameLine.textContent).toContain("FAKE GitHub token");
    expect(nameLine.textContent).not.toContain("shared");
    const chip = screen.getByText("shared");
    /* D5 (§190): the chip's label gained its own truncate span (the
        shared-row name-zero-width fix) — "shared" is no longer the
        glass-chip's direct text child; resolve the chip's line through
        the .glass-chip element itself. */
    const chipLine = (chip.closest(".glass-chip") as HTMLElement).parentElement as HTMLElement;
    expect(chipLine.textContent).toContain("shared");
    expect(chipLine.textContent).not.toContain("FAKE GitHub token");
    /* The chip's line is the name column's SECOND line — same column,
       below the name's line (never a sibling of the name span). */
    expect(chipLine.parentElement).toBe(nameLine.parentElement);
  });

  it("a browse group row carries its count on the NAME's line (the flat QUERY shape is S4's, pinned separately)", () => {
    /* Today's flat shape: the group's count trails on the row's main
       line — a DIRECT child of the row div, outside the name column.
       UX Round 3 S4 (U33) SUPERSEDED this for QUERY rows (a match
       context present): the count re-homes to the second line's end,
       never beside the match label (the §144 squeeze) — pinned in
       ux-round3-s4.test.tsx. This pin guards the residual: the browse
       All view renders the tree (§61) and the tree row's INLINE count
       rides the name's line (HOTFIX U58's middot idiom). */
    setupList();
    const count = screen.getByText("2 items");
    const row = count.closest('[role="treeitem"]') ?? count.closest('[role="listitem"]');
    expect(row).toBeTruthy();
    /* The tree row's inline count speaks the folder rows' own voice:
       "· 2 items" (the middot is aria-hidden punctuation beside it). */
    expect(count.closest("span")?.textContent).toContain("2 items");
    expect(count.closest("span")?.className).toContain("clavis-row-meta");
  });
});

describe("U7 — the row-budget levers (source-pinned, jsdom-safe the §138 way)", () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(() => cleanup());

  /** Read a repo file from the vitest root (frontend/). */
  async function read(rel: string): Promise<string> {
    const fs = await vi.importActual<typeof import("fs")>("fs");
    return fs.readFileSync(rel, "utf8");
  }

  /** §138's CRLF self-proof: the pin must match a Windows-shaped copy too. */
  function crlfProof(source: string): string {
    return source.replace(/\r?\n/g, "\r\n");
  }

  it("the indent step halves (space-1 per level) with a depth-3 floor, on entry rows AND folder rows", async () => {
    const entrySrc = await read("src/components/clavis/entry-list/entry-list-row.tsx");
    const treeSrc = await read("src/components/clavis/entry-list/tree-row.tsx");
    /* The owner's U7 lever (a): `calc(var(--space-3) + min(depth, 3) *
       var(--space-1))` — the halved step, the depth-3 floor, both row
       kinds. jsdom cannot compute CSS, so the formula is pinned at the
       source (the §71 W3 / S8 convention). */
    const entryStep = /Math\.min\(tree\.indent, 3\)\}\s*\*\s*var\(--space-1\)/;
    const folderStep = /Math\.min\(row\.depth, 3\)\}\s*\*\s*var\(--space-1\)/;
    for (const src of [entrySrc, crlfProof(entrySrc)]) {
      expect(src).toMatch(entryStep);
      expect(src).not.toMatch(/tree\.indent\}\s*\*\s*var\(--space-2\)/);
    }
    for (const src of [treeSrc, crlfProof(treeSrc)]) {
      expect(src).toMatch(folderStep);
      expect(src).not.toMatch(/row\.depth\}\s*\*\s*var\(--space-2\)/);
    }
  });

  it("the leaf rows' grip overlays the empty chevron slot (the leading cluster's cost halves)", async () => {
    const treeSrc = await read("src/components/clavis/entry-list/tree-row.tsx");
    /* The owner's U7 lever (b): leaves have no chevron, so the grip's
       negative inline-start margin pulls it over the reserved-but-empty
       slot — CHEVRON_SLOT wide, spelled flat, logical so RTL mirrors. */
    const overlay = /marginInlineStart:\s*"calc\(\(var\(--text-md\)\s*\+\s*2\s*\*\s*var\(--space-1\)\)\s*\*\s*-1\)"/;
    for (const src of [treeSrc, crlfProof(treeSrc)]) {
      expect(src).toMatch(overlay);
      expect(src).toMatch(/overlaySlot=\{!row\.expandable\}/);
    }
  });

  it("the inline branches guard `tree` correctly; the demotion branch is GONE (HOTFIX U58)", async () => {
    const entrySrc = await read("src/components/clavis/entry-list/entry-list-row.tsx");
    /* The reworked guards: the shared chip rides the name line in every
       BROWSE home (flat + tree — only the QUERY rows demote, via
       !row.match); the tree group's INLINE count whispers beside the
       name; the flat row's trailing count stays flat-only; and U7's
       demotion second-line branch (tree && group/isShared) must not
       return — the tree is ONE line. */
    for (const src of [entrySrc, crlfProof(entrySrc)]) {
      expect(src).toMatch(/row\.isShared && !row\.match/);
      expect(src).toMatch(/tree && row\.kind === "group"/);
      expect(src).toMatch(/row\.kind === "group" && !tree/);
      expect(src).not.toMatch(/tree && \(row\.kind === "group" \|\| row\.isShared\)/);
    }
  });
});
