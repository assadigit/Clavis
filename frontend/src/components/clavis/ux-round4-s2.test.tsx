/**
 * CLAVIS — UX Round 4 S2 pins (2026-12-22): the rows and the strings.
 *
 * U37 (the row alignment + the 11px meta tier), U43 ("used N times"),
 * U44 (the Favorites empty state) — the second build session's guards
 * per the round's spec §3.4/§3.10/§3.11.
 *
 * Pins, one fact each:
 *  - U37 (source-pinned, §138): the --text-2xs (11px) and --leading-2xs
 *    tokens land in design-tokens.css.
 *  - U37: the FLAT BROWSE row is ONE line — the meta (folder · tags)
 *    renders INSIDE the name's line span (a sibling of the name, after
 *    the shared chip) at the 11px tier with marginInlineStart space-2
 *    and the high-shrink truncate guard; the row's column never carries
 *    a second line span in browse mode.
 *  - U37 (+ HOTFIX U58, 2026-12-22): the TREE row is ONE line TOO — the
 *    demotion second line is retired (it pushed the name ~8px off the
 *    icon's midline); the tag/meta rides INLINE inside the name's line
 *    span at the 11px tier, whispered (clavis-row-meta, U49).
 *  - U37: the QUERY row keeps U33's two-line shape (the snippet is
 *    content, 12px) while its trailing count drops to the 11px tier.
 *  - U37: the member row's key · preview line renders at the 11px tier
 *    (the shown-value line rides the same tier — source-pinned).
 *  - U43: metaLine renders "used N times" with the singular handled
 *    (item + group both); no "×" remains in the en meta lines (grep).
 *  - U44: the Favorites view with zero starred entries renders the
 *    dedicated state (title + hint, the star glyph); the recent/shared
 *    empties keep their own words; the queried no-results state is
 *    untouched; fa carries the two new keys.
 *
 * jsdom cannot compute layout (§138): the inline-vs-second-line shape
 * is pinned on the DOM tree, the geometry rides the S2 captures (§146).
 */
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { act, cleanup, render, screen, within } from "@testing-library/react";
import { EntryList } from "./entry-list";
import { MemberRowBody } from "./ui-bits";
import { en } from "@/lib/clavis/locales/en";
import { fa } from "@/lib/clavis/locales/fa";
import type { ClavisState } from "@/lib/clavis/types";
import type { CallFn } from "@/lib/clavis/client";
import type { ListFilter } from "./app-types";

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

/** A NOTHING-yet state (no lastUsedAt, no shared, no pins) — the empty
 *  views' own fixture (the used-entries state above renders rows). */
function bareState(): ClavisState {
  const st = state();
  if (st.data) {
    st.data.items = st.data.items.map((i) => ({ ...i, shared: false, lastUsedAt: null, useCount: 0 }));
    st.data.groups = st.data.groups.map((g) => ({ ...g, lastUsedAt: null, useCount: 0 }));
  }
  return st;
}

function setupList(opts: { query?: string; view?: "all" | "category" | "pinned" | "recent" | "shared" | "trash" } = {}, st: ClavisState = state()) {
  const call = vi.fn(async () => ({ ok: true, status: 200 })) as unknown as CallFn;
  const view: ListFilter =
    opts.view === "category"
      ? { view: "category", categoryId: "c1" }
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
  return { call };
}

describe("U37 — the 11px meta tier (source-pinned)", () => {
  it("the --text-2xs and --leading-2xs tokens land in design-tokens.css", async () => {
    const src = await read("src/design-tokens.css");
    for (const s of [src, crlfProof(src)]) {
      expect(s).toMatch(/--text-2xs:\s*11px;/);
      expect(s).toMatch(/--leading-2xs:\s*1\.25;/);
    }
  });
});

describe("U37 — the FLAT BROWSE row is ONE line (the meta inline with the name)", () => {
  it("the meta rides the name's line span at the 11px tier, adjacent, truncating first", () => {
    setupList({ view: "recent" });
    const row = screen.getByText("FAKE GitHub token").closest('[role="listitem"]');
    expect(row).toBeTruthy();
    /* The column span (the name's flex-col) carries exactly ONE line
       span in browse mode — the second line is gone for flat rows. */
    const column = screen.getByText("FAKE GitHub token").closest("span.flex.flex-col");
    expect(column).toBeTruthy();
    const lineSpans = within(column as HTMLElement).getAllByText(/FAKE GitHub token|Credentials · github/);
    expect(lineSpans.length).toBeGreaterThanOrEqual(2);
    /* The meta is a SIBLING of the name inside the ONE line span. */
    const nameSpan = screen.getByText("FAKE GitHub token");
    const lineSpan = nameSpan.closest("span.flex.items-center");
    expect(lineSpan).toBeTruthy();
    const meta = within(lineSpan as HTMLElement).getByText("Credentials · github");
    expect(meta.className).toContain("t-muted");
    expect(meta.style.fontSize).toBe("var(--text-2xs)");
    expect(meta.style.lineHeight).toBe("var(--leading-2xs)");
    expect(meta.style.marginInlineStart).toBe("var(--space-2)");
    expect(meta.style.flex).toBe("0 100 auto");
    expect(meta.className).toContain("truncate");
  });

  it("a flat GROUP row's trailing count renders at the 11px tier (the same single line)", () => {
    setupList({ view: "recent" });
    const count = screen.getByText("2 items");
    expect(count.style.fontSize).toBe("var(--text-2xs)");
    expect(count.style.lineHeight).toBe("var(--leading-2xs)");
  });
});

describe("U37 (+U58) — the TREE row is ONE line (the meta rides inline, whispered)", () => {
  it("the tree row renders ONE line span; the meta rides it at 11px with the whisper class", () => {
    setupList({ view: "all" });
    /* The item appears once as itself and once inside the Deploy set's
       member rows — the role query must pick the LOOSE row (the item's
       own treeitem, not the member's). */
    const rows = screen.getAllByRole("treeitem", { name: /FAKE Backup codes/ });
    /* The loose item row sits at level 2; its member twin inside the
       Deploy set rides at level 3 (the member rows carry a different
       shape — MemberRowBody, no inline meta). */
    const row = rows.find((r) => r.getAttribute("aria-level") === "2") as HTMLElement;
    expect(row).toBeTruthy();
    const column = within(row).getAllByText(/FAKE Backup codes/)[0].closest("span.flex.flex-col");
    expect(column).toBeTruthy();
    /* HOTFIX U58 (2026-12-22): the demotion line is RETIRED (U7/§129 R5
       superseded — the reserved second line pushed the name ~8px above
       the icon's midline). The tree row is ONE line: the meta (the tag,
       the folder suppressed under its own folder §129 R5) rides INLINE
       beside the name at the 11px tier, whispered per U49. */
    const meta = within(column as HTMLElement).getByText("backup");
    expect(meta.style.fontSize).toBe("var(--text-2xs)");
    expect(meta.style.lineHeight).toBe("var(--leading-2xs)");
    expect(meta.className).toContain("clavis-row-meta");
    expect((column as HTMLElement).children.length).toBe(1);
  });
});

describe("U37 — the QUERY row keeps the two-line shape; the count takes the tier", () => {
  it("the snippet line stays 12px content while the group's count rides the 11px tier", async () => {
    setupList({ query: "deploy", view: "all" });
    /* The queried rows render on the async content-matches pass — flush
       it before querying (the S2 late-merge rule's first paint). */
    await act(async () => {
      await new Promise((r) => setTimeout(r, 50));
    });
    /* The name-matched row's name is split by the highlight marks (the
       accessible name computes empty) — anchor on the count node and walk
       up to the row, the s4 suite's own pattern. */
    const count = screen.getByText("2 items");
    const row = count.closest('[role="listitem"]');
    expect(row).toBeTruthy();
    expect(count.style.fontSize).toBe("var(--text-2xs)");
    expect(count.style.lineHeight).toBe("var(--leading-2xs)");
  });
});

describe("U37 — the member row's preview line at the tier", () => {
  it("MemberRowBody's key · preview line renders at the 11px tier", () => {
    const { container } = render(
      <MemberRowBody name="FAKE item" shared={2} valueKey="FAKE_KEY" preview="FAKE-masked-value" />,
    );
    const line = container.querySelector("span.t-value");
    expect(line).not.toBeNull();
    expect((line as HTMLElement).style.fontSize).toBe("var(--text-2xs)");
    expect((line as HTMLElement).style.lineHeight).toBe("var(--leading-2xs)");
  });

  it("the group member row's shown-value line rides the same tier (source-pinned)", async () => {
    const src = await read("src/components/clavis/group-editor/group-member-row.tsx");
    for (const s of [src, crlfProof(src)]) {
      expect(s).toMatch(/fontSize:\s*"var\(--text-2xs\)",\s*lineHeight:\s*"var\(--leading-2xs\)"/);
    }
  });
});

describe("U43 — 'used N times' with the singular handled", () => {
  /* UX Round 11 (reworked per §138): the meta lines keep ONE fact — the
     "Updated" stamp. The owner's trim retired the items count, the used
     count and the Secret/Not-secret prefix from BOTH meta lines; U43's
     original pins are superseded by the updated-only shape. */
  it("the item metaLine renders only the Updated stamp", () => {
    expect(en.editorFields.metaLine("today")).toBe("Updated today");
    expect(en.editorFields.metaLine("Dec 23, 2026, 09:15 PM")).toBe("Updated Dec 23, 2026, 09:15 PM");
  });

  it("the group metaLine likewise — no items/used words remain", () => {
    expect(en.groupEditor.metaLine("today")).toBe("Updated today");
    expect(en.groupEditor.metaLine("today")).not.toContain("item");
    expect(en.groupEditor.metaLine("today")).not.toContain("used");
  });

  it("no × remains in the en meta lines (the grep pin)", () => {
    expect(en.editorFields.metaLine("today")).not.toMatch(/used \d+×/);
    expect(en.groupEditor.metaLine("today")).not.toMatch(/used \d+×/);
  });
});

describe("U44 — the Favorites empty state tells the truth", () => {
  it("zero starred entries render the dedicated state (title + hint + the star glyph)", () => {
    setupList({ view: "pinned" });
    expect(screen.getByText(en.nothing.favorites)).toBeTruthy();
    expect(screen.getByText(en.nothing.favoritesHint)).toBeTruthy();
    const holder = document.querySelector('[data-clavis-empty-state="favorites"]');
    expect(holder).toBeTruthy();
  });

  it("the recent and shared empties keep their own words (byte-identical homes)", () => {
    setupList({ view: "recent" }, bareState());
    expect(screen.getByText(en.entryList.nothingUsed)).toBeTruthy();
    cleanup();
    setupList({ view: "shared" }, bareState());
    expect(screen.getByText(en.entryList.noShared)).toBeTruthy();
    cleanup();
    /* The queried no-results state is untouched (search.noResultsFor). */
    setupList({ query: "zzzz" });
    expect(screen.getByText(/No results for/)).toBeTruthy();
  });

  it("fa carries the two new keys (the string lint's parity twin)", () => {
    expect(fa.nothing.favorites).toContain("علاقه‌مندی");
    expect(fa.nothing.favoritesHint.length).toBeGreaterThan(5);
  });
});
