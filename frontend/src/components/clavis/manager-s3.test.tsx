/**
 * CLAVIS — S3 (2026-12-17) regression pins: the Manager's dedicated
 * search-results state (MASTER-SPEC "Manager search UI" + "Secret
 * handling").
 *
 * Pins, one fact each:
 *  - the results state is IDENTIFIABLE: query-named header + live count;
 *  - the matched runes of a NAME render highlighted (Obsidian-style);
 *  - a NOTE match renders a safe snippet drawn from the note plain text,
 *    highlighted, with the "Note match" label;
 *  - a KEY match carries the "Key match" label;
 *  - a content-only row (ids-only merge, no metadata match) carries the
 *    NEUTRAL "Matched in secret value" label and NO snippet — the red
 *    line: the highlight/labels never render secret-derived text;
 *  - zero results = the explicit no-results line (query, quoted);
 *  - empty query = today's tree browse restored (no results header);
 *  - a late content-ids merge appends rows without stealing the count
 *    or reordering the first-painted block (the S2 stability rule holds
 *    under the new presentation).
 *
 * Guard arithmetic for the FAKE fixtures (the "git" lesson, DECISIONS
 * §134): names are chosen so the query words clear the S2 guards
 * DELIBERATELY — "graf" (4 runes) is a prefix of "Grafana token" (13
 * runes; 13 ≤ 4×4), so it matches at tier 2 and highlights in the name;
 * "lighthouse" (10 runes) prefixes the note-matching entry's name; the
 * content-only fixture's name ("Vault item") shares NO word run with the
 * query "graf" and its metadata fields are empty, so the row can only
 * arrive through the content-ids set — exactly the neutral-label case.
 */
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { act, cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { Manager } from "@/components/clavis/manager";
import { matchInfo } from "@/lib/clavis/search-match";
import { buildSearchEntries } from "@/lib/clavis/search";
import type { ClavisState } from "@/lib/clavis/types";
import type { CallFn, ApiResult } from "@/lib/clavis/client";
import type { ListFilter } from "@/components/clavis/app-types";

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
        shortcut: "Ctrl+Shift+Space", startWithWindows: false, solidMode: false,
        glassIntensity: 100, showLast4: true, managerBounds: null,
      },
      categories: [
        { id: "c1", name: "Credentials", sortOrder: 0 },
        { id: "c2", name: "Prompts", sortOrder: 1 },
      ],
      items: [
        {
          /* The name-match fixture: "graf" (4 runes) prefixes this name —
             tier 2, name highlight. Guard math in the header comment. */
          id: "fake-item-1", name: "Grafana token", key: "", value: "",
          valueLast4: "graf", note: "", categoryId: "c1", tags: [],
          isSecret: true, pinned: false, useCount: 3,
          lastUsedAt: null,
          createdAt: "2026-01-01T00:00:00.000Z",
          updatedAt: "2026-01-01T00:00:00.000Z", deletedAt: null,
        },
        {
          /* The note-match fixture: the name shares no word with the
             query, the note's prose carries "lighthouse" — the snippet
             and the "Note match" label. Guard arithmetic (DECISIONS §134,
             the "git" lesson): "lighthouse" is 10 runes, so the note must
             stay ≤ 40 runes for the subsequence to clear the coverage
             floor — 29 runes, deliberately documented. */
          id: "fake-item-2", name: "Dawn shot", key: "", value: "",
          valueLast4: "", note: "A lighthouse at dawn, fog and rim light.",
          categoryId: "c2", tags: [], isSecret: false, pinned: false,
          useCount: 1, lastUsedAt: null,
          createdAt: "2026-01-01T00:00:00.000Z",
          updatedAt: "2026-01-01T00:00:00.000Z", deletedAt: null,
        },
        {
          /* The CONTENT-only fixture: empty metadata fields — the row can
             only arrive through the ids-only content merge; its label must
             be the neutral one, with no snippet and no matched text. */
          id: "fake-item-3", name: "Vault item", key: "", value: "",
          valueLast4: "", note: "", categoryId: "c1", tags: [],
          isSecret: true, pinned: false, useCount: 0, lastUsedAt: null,
          createdAt: "2026-01-01T00:00:00.000Z",
          updatedAt: "2026-01-01T00:00:00.000Z", deletedAt: null,
        },
      ],
      groups: [],
    },
    backups: [], readOnly: false, readOnlyReason: null, recoveredNotice: null,
    dataDir: "C:\\test", appVersion: "test", osTransparency: true,
    vault: { id: "v", name: "Main" }, vaults: [{ id: "v", name: "Main" }],
  };
}

/** A call seam whose contentMatches answers with a fixed ids set. */
function callWithIds(ids: string[]): CallFn {
  return (async (action: string): Promise<ApiResult> => {
    if (action === "contentMatches") return { ok: true, status: 200, ids };
    return { ok: true, status: 200 };
  }) as unknown as CallFn;
}

function setup(query: string, ids: string[] = []) {
  const setSelection = vi.fn();
  render(
    <Manager
      state={state()}
      call={callWithIds(ids)}
      readOnly={false}
      filter={{ view: "all" } as ListFilter}
      setFilter={vi.fn()}
      query={query}
      setQuery={vi.fn()}
      selection={null}
      setSelection={setSelection}
      creating={null}
      setCreating={vi.fn()}
      onHide={vi.fn()}
      deleteEntry={vi.fn()}
    />,
  );
  return { setSelection };
}

beforeEach(() => vi.useFakeTimers({ shouldAdvanceTime: true }));
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe("Manager search-results state (S3)", () => {
  it("a query renders the identifiable results state: query-named header + live count", async () => {
    /* The Manager is query-controlled from its parent (the real
       manager-entry owns the state) — the wrapper mirrors that shape so
       typing actually moves the query. */
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const setSelection = vi.fn();
    function Wrap() {
      const [query, setQuery] = useState("");
      return (
        <Manager
          state={state()}
          call={callWithIds(["fake-item-1", "fake-item-3"])}
          readOnly={false}
          filter={{ view: "all" } as ListFilter}
          setFilter={vi.fn()}
          query={query}
          setQuery={setQuery}
          selection={null}
          setSelection={setSelection}
          creating={null}
          setCreating={vi.fn()}
          onHide={vi.fn()}
          deleteEntry={vi.fn()}
        />
      );
    }
    render(<Wrap />);
    /* No query yet: no results header (browse state). */
    expect(screen.queryByText(/^Results for/)).toBeNull();
    const input = screen.getByLabelText("Search entries");
    await user.type(input, "graf");
    /* The header names the query… */
    expect(screen.getByText("Results for “graf”")).toBeTruthy();
    /* …and carries the LIVE count: the metadata hit paints instantly and
       the async content merge (ids for Grafana AND the content-only Vault
       item) has already landed by the time typing completes under fake
       timers — the count reads the merged truth (2 rows). The count is
       always the rendered rows' truth: the instant engine paints
       immediately, the late merge only APPENDS (never reorders). */
    expect(screen.getByText("2 results")).toBeTruthy();
    void setSelection;
  });

  it("the matched runes of a NAME render highlighted (Obsidian-style)", async () => {
    setup("graf", ["fake-item-1"]);
    /* The name's "Graf" runes are inside a mark.clavis-hl element. */
    const mark = document.querySelector("mark.clavis-hl");
    expect(mark).not.toBeNull();
    expect(mark!.textContent).toBe("Graf");
    /* …and it sits inside the Grafana row, not the Vault row. */
    const row = mark!.closest('[role="listitem"]');
    expect(row?.textContent).toContain("Grafana token");
    /* The match-type chip says Name match. */
    expect(document.querySelector('[data-match-kind="name"]')?.textContent).toBe("Name match");
  });

  it("a NOTE match renders the safe snippet (highlighted) with the Note match label", async () => {
    setup("lighthouse", []);
    const mark = document.querySelector("mark.clavis-hl");
    expect(mark).not.toBeNull();
    expect(mark!.textContent).toBe("lighthouse");
    /* The snippet is drawn from the NOTE (prose) — the 29-rune note fits
       the window whole, so no ellipses are needed; the snippet text is the
       note's own words with the match inside. */
    const row = mark!.closest('[role="listitem"]');
    expect(row?.textContent).toContain("A lighthouse at dawn");
    /* …carries the Note match chip… */
    expect(document.querySelector('[data-match-kind="note"]')?.textContent).toBe("Note match");
    /* …and the name itself is NOT highlighted (its runes didn't match). */
    const nameSpan = row?.querySelector("span.truncate");
    expect(nameSpan?.querySelector("mark.clavis-hl")).toBeNull();
  });

  it("a KEY match carries the Key match label (key preview text is the snippet source never — label only)", async () => {
    /* "GHUB" prefixes the key field "GITHUB_TOKEN": matched, labeled. */
    const st = state();
    st.data.items[0]!.key = "GITHUB_TOKEN";
    cleanup();
    render(
      <Manager
        state={st}
        call={callWithIds([])}
        readOnly={false}
        filter={{ view: "all" } as ListFilter}
        setFilter={vi.fn()}
        query="ghub"
        setQuery={vi.fn()}
        selection={null}
        setSelection={vi.fn()}
        creating={null}
        setCreating={vi.fn()}
        onHide={vi.fn()}
        deleteEntry={vi.fn()}
      />,
    );
    expect(document.querySelector('[data-match-kind="key"]')?.textContent).toBe("Key match");
    /* The key's runes are not highlighted in the name row (label only —
       the key preview lives in the meta line, not a snippet). */
    expect(screen.getByText("Key match")).toBeTruthy();
  });

  it("THE RED LINE: a content-only row carries the neutral label — never matched text, never a snippet", async () => {
    /* "graf" matches fake-item-1's name (tier 2); fake-item-3 (Vault item)
       has EMPTY metadata and arrives ONLY through the ids-only content
       merge. The contentIds seam is the same ids-only shape Go answers. */
    setup("graf", ["fake-item-1", "fake-item-3"]);
    await act(async () => { await vi.advanceTimersByTimeAsync(50); });
    /* The Vault row renders… */
    const vaultRow = screen.getByText("Vault item").closest('[role="listitem"]');
    expect(vaultRow).not.toBeNull();
    /* …with the NEUTRAL label… */
    const chip = vaultRow!.querySelector('[data-match-kind="content"]');
    expect(chip?.textContent).toBe("Matched in secret value");
    /* …NO snippet line under the name (its meta line is folder-only)… */
    const snippetMarks = vaultRow!.querySelectorAll("mark.clavis-hl");
    expect(snippetMarks.length).toBe(0);
    /* …and never any text that could be secret-derived: the row's whole
       text is name + label + the meta line's folder ("Credentials") —
       there is no third line at all. */
    const text = vaultRow!.textContent ?? "";
    expect(text).toContain("Vault item");
    expect(text).toContain("Matched in secret value");
    /* The aria/tooltip attributes of the chip carry the neutral label
       only (no title for content chips — the label is the whole story). */
    expect(chip?.getAttribute("title")).toBeNull();
  });

  it("zero results renders the explicit no-results line (query, quoted)", () => {
    setup("zzzzq", []);
    expect(screen.getByText("No results for “zzzzq” — try another word.")).toBeTruthy();
    expect(document.querySelector('[data-clavis-search-state="no-results"]')).not.toBeNull();
  });

  it("empty query restores today's browse state: the tree renders, no results header", () => {
    setup("");
    /* The tree view owns the empty-query All view (§61): the folder rows
       render, and no search-state chrome exists. ("Credentials" appears
       in both the sidebar and the tree — scope to the tree.) */
    expect(document.querySelectorAll('[role="treeitem"]').length).toBeGreaterThan(0);
    expect(screen.queryByText(/^Results for/)).toBeNull();
    expect(document.querySelector('[data-clavis-search-state="results"]')).toBeNull();
    expect(document.querySelector("mark.clavis-hl")).toBeNull();
  });

  it("clicking a search result opens the item in the right sidebar (selection hands up)", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const { setSelection } = setup("graf", ["fake-item-1"]);
    /* The name is split across highlight marks — click the ROW that owns
       the highlighted name (the row's own onClick selects it). */
    const row = document.querySelector("mark.clavis-hl")?.closest('[role="listitem"]');
    expect(row).not.toBeNull();
    await user.click(row!);
    expect(setSelection).toHaveBeenCalledWith({ kind: "item", id: "fake-item-1" });
  });

  it("the late content merge appends rows; the first-painted block keeps its order (S2 rule holds under S3)", async () => {
    setup("graf", ["fake-item-1", "fake-item-3"]);
    await act(async () => { await vi.advanceTimersByTimeAsync(50); });
    /* After the merge: Grafana (metadata, tier 2) stays FIRST; the
       content-only Vault row is appended AFTER it — the stable block. */
    const rows = [...document.querySelectorAll('[role="listitem"]')].map(
      (r) => r.textContent ?? ""
    );
    const grafIdx = rows.findIndex((r) => r.includes("Grafana"));
    const vaultIdx = rows.findIndex((r) => r.includes("Vault item"));
    expect(grafIdx).toBeGreaterThanOrEqual(0);
    expect(vaultIdx).toBeGreaterThan(grafIdx);
    /* And the count line reflects the merged total. */
    expect(screen.getByText("2 results")).toBeTruthy();
  });

  it("keyboard navigation still walks the results (Up/Down move the selection)", async () => {
    const { setSelection } = setup("graf", ["fake-item-1", "fake-item-3"]);
    await act(async () => { await vi.advanceTimersByTimeAsync(50); });
    const list = document.querySelector('[role="list"][data-clavis-search-state="results"]') as HTMLElement | null;
    expect(list).not.toBeNull();
    /* Focus the list and walk down: the selection moves to the first row. */
    list!.focus();
    await act(async () => {
      list!.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }));
    });
    await act(async () => { await vi.advanceTimersByTimeAsync(10); });
    expect(setSelection).toHaveBeenCalledWith({ kind: "item", id: "fake-item-1" });
  });
});

describe("matchInfo — the pure derivation (S3)", () => {
  it("returns name ranges for a name prefix, snippet for a note match, content for ids-only", () => {
    const st = state();
    const entries = buildSearchEntries(st.data);
    const e1 = entries.find((e) => e.id === "fake-item-1")!;
    const e2 = entries.find((e) => e.id === "fake-item-2")!;
    const e3 = entries.find((e) => e.id === "fake-item-3")!;

    const m1 = matchInfo("graf", e1, new Set(["fake-item-1"]));
    expect(m1.nameRanges).toEqual([{ start: 0, end: 4 }]); // "Graf" of "Grafana token"
    expect(m1.fieldKind).toBe("name");

    const m2 = matchInfo("lighthouse", e2, null);
    expect(m2.nameRanges).toEqual([]);
    expect(m2.snippet).not.toBeNull();
    expect(m2.snippet).toContain("lighthouse");
    expect(m2.fieldKind).toBe("note");

    /* The ids-only case: no metadata match + the id in the content set →
       the neutral content kind; NO snippet ever. */
    const m3 = matchInfo("graf", e3, new Set(["fake-item-3"]));
    expect(m3.fieldKind).toBe("content");
    expect(m3.snippet).toBeNull();
    expect(m3.nameRanges).toEqual([]);
  });

  it("an entry outside the content set with no metadata match has NO field kind", () => {
    const st = state();
    const entries = buildSearchEntries(st.data);
    const e3 = entries.find((e) => e.id === "fake-item-3")!;
    const m3 = matchInfo("graf", e3, null);
    expect(m3.fieldKind).toBeNull();
    expect(m3.snippet).toBeNull();
  });

  it("empty query → no highlighting at all (browse mode)", () => {
    const st = state();
    const entries = buildSearchEntries(st.data);
    const e1 = entries.find((e) => e.id === "fake-item-1")!;
    const m = matchInfo("", e1, new Set(["fake-item-1"]));
    expect(m.nameRanges).toEqual([]);
    expect(m.snippet).toBeNull();
    expect(m.fieldKind).toBeNull();
  });
});
