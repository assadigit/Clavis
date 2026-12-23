/**
 * CLAVIS — UX Round 3 S4 (U33, spec §3.12) regression pins: the Obsidian
 * two-line search row, in BOTH windows.
 *
 * Pins, one fact each:
 *  - MANAGER: a query row carrying a snippet renders TWO lines — line 1
 *    the name (highlighted) with the match label at its END, line 2 the
 *    highlighted snippet; a doc-group's "document · N chars" count rides
 *    the SNIPPET line's end, never the name's line and never again a
 *    direct child of the row (the §144 squeeze cashed);
 *  - MANAGER: a pure NAME match stays ONE line — no empty second line
 *    (the second line exists only when a snippet exists);
 *  - POPUP: the queried row is the same two-line shape (the chip on the
 *    name's line, the snippet under it, the doc-group preview on the
 *    snippet's line); the EMPTY-query row keeps today's single-line DOM.
 *  - MANAGER (M3, the VLM re-check's find): the flat QUERY row demotes the
 *    shared chip BELOW the name (meta-led second line, or the snippet
 *    line's END) — the name's line holds only the name + the match label,
 *    so a shared + matched row never truncates its name at the DEFAULT
 *    list width (the squeeze the re-VLM caught: "FAKE GI…").
 *
 * Guard arithmetic (the §134 "git" lesson): the query "cinnamon" (8
 * runes) shares no run with the fixtures' names ("Vault doc" 9, "Grafana
 * token" 13 — only the latter name-matches "graf"); the doc group has
 * empty metadata, so it reaches the list ONLY through the content-ids
 * merge — exactly the snippet row the widening answers.
 */
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { act, cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Manager } from "@/components/clavis/manager";
import { Popup } from "@/components/clavis/popup";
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
      categories: [{ id: "c1", name: "Credentials", sortOrder: 0 }],
      items: [
        {
          /* The pure name-match fixture: "graf" prefixes the name (tier 2,
             13 ≤ 4×4 runes) and NOTHING else matches — the one-line row. */
          id: "fake-item-1", name: "Grafana token", key: "", value: "",
          valueLast4: "graf", note: "", categoryId: "c1", tags: [],
          isSecret: true, pinned: false, useCount: 3, lastUsedAt: null,
          createdAt: "2026-01-01T00:00:00.000Z",
          updatedAt: "2026-01-01T00:00:00.000Z", deletedAt: null,
        },
      ],
      groups: [
        {
          /* The doc-group fixture: empty metadata, content-only arrival —
             the widened Go answer carries its snippet (M1); the row is the
             Obsidian two-line shape with the count re-homed. */
          id: "fake-doc-1", name: "Vault doc", categoryId: "c1", tags: [],
          itemIds: [], mode: "document", docChars: 416, docLines: 18,
          pinned: false, useCount: 0, lastUsedAt: null,
          createdAt: "2026-01-01T00:00:00.000Z",
          updatedAt: "2026-01-01T00:00:00.000Z", deletedAt: null,
        },
      ],
    },
    backups: [], readOnly: false, readOnlyReason: null, recoveredNotice: null,
    dataDir: "C:\\test", appVersion: "test", osTransparency: true,
    vault: { id: "v", name: "Main" }, vaults: [{ id: "v", name: "Main" }],
  };
}

/** The seam shape the widened S4 backend answers with: ids + a snippet for
 * EVERY content hit (the doc group included — the M1 widening). */
function callWithSnippets(
  ids: string[],
  snippets: Record<string, { text: string; ranges: { start: number; end: number }[] }>
): CallFn {
  return (async (action: string): Promise<ApiResult> => {
    if (action === "contentMatches") return { ok: true, status: 200, ids, snippets };
    return { ok: true, status: 200, copied: true, lineCount: 1, containsSecret: false };
  }) as unknown as CallFn;
}

function sharedState(): ClavisState {
  /* S4 M3: the shared-credential compound on the same name-match
     fixture — the VLM re-check caught the chip fighting the name for
     line 1's width at the DEFAULT list width ("FAKE GI…"); the pin
     guards the demotion. (The item's `shared` is the boolean flag;
     the row's numeric count rides group memberships — not needed.) */
  const s = state();
  const it = s.data.items[0] as typeof s.data.items[number] & { isShared?: boolean };
  it.shared = true;
  return s;
}

const DOC_SNIPPET = { text: "…two teaspoons of cinnamon and a pinch of…", ranges: [{ start: 18, end: 26 }] };

beforeEach(() => vi.useFakeTimers({ shouldAdvanceTime: true }));
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe("UX Round 3 S4 — the Obsidian two-line row (U33)", () => {
  it("MANAGER: a doc-group snippet row renders line 1 (name, no chip) + line 2 (highlighted snippet, the count at its end) — the count never eats the name's line", async () => {
    render(
      <Manager
        state={state()}
        call={callWithSnippets(["fake-doc-1"], { "fake-doc-1": DOC_SNIPPET })}
        readOnly={false}
        filter={{ view: "all" } as ListFilter}
        setFilter={vi.fn()}
        query="cinnamon"
        setQuery={vi.fn()}
        selection={null}
        setSelection={vi.fn()}
        creating={null}
        setCreating={vi.fn()}
        onHide={vi.fn()}
        deleteEntry={vi.fn()}
      />,
    );
    await act(async () => { await vi.advanceTimersByTimeAsync(50); });
    const row = screen.getByText("Vault doc").closest('[role="listitem"]');
    expect(row).not.toBeNull();
    /* The snippet line: the ANCHORED snippet (S4 M3) — the keyword mark
       is the anchor (shrink 0, never clipped at any width), its flanks
       truncate inside the snippet's flex container — plus the doc count
       at the line's END. */
    const mark = row!.querySelector("mark.clavis-hl");
    expect(mark?.textContent).toBe("cinnamon");
    const snippetLine = (mark!.parentElement as HTMLElement).parentElement as HTMLElement;
    /* UX Round 6 (A2, superseded in place per §138): the "document ·
       N chars" count no longer renders ANYWHERE in the row — the
       snippet line carries the anchored snippet alone. */
    expect(snippetLine.textContent).not.toContain("document ·");
    expect((mark!.parentElement as HTMLElement).querySelectorAll("span.truncate").length).toBe(2);
    /* The NAME's line (the column's FIRST line): the name alone — no
       count (the §144 squeeze), no chip (the snippet is the story). */
    const nameSpan = [...row!.querySelectorAll("span.truncate")].find((sp) =>
      sp.textContent === "Vault doc"
    );
    expect(nameSpan).toBeTruthy();
    const nameLine = nameSpan!.parentElement as HTMLElement;
    expect(nameLine.textContent).not.toContain("document ·");
    expect(nameLine.querySelector("[data-match-kind]")).toBeNull();
    /* The count is gone from the whole row (A2's everywhere-kill). */
    expect(row!.textContent).not.toContain("chars");
  });

  it("MANAGER: a pure name match stays ONE line — no empty second line renders", async () => {
    render(
      <Manager
        state={state()}
        call={callWithSnippets(["fake-item-1"], {})}
        readOnly={false}
        filter={{ view: "all" } as ListFilter}
        setFilter={vi.fn()}
        query="graf"
        setQuery={vi.fn()}
        selection={null}
        setSelection={vi.fn()}
        creating={null}
        setCreating={vi.fn()}
        onHide={vi.fn()}
        deleteEntry={vi.fn()}
      />,
    );
    await act(async () => { await vi.advanceTimersByTimeAsync(50); });
    /* The name is split by the highlight marks ("Graf" + "ana token") —
       find the row through the mark (manager-s3's own pattern). */
    const row = document.querySelector("mark.clavis-hl")?.closest('[role="listitem"]');
    expect(row).not.toBeNull();
    /* No snippet span renders (a pure name match never grows the
       Obsidian second line — the row breathes only when there is a
       story), and no highlighted snippet text exists anywhere. */
    /* The name's mark is the ONLY highlight — no snippet span, no
       second story line (a pure name match never grows one). */
    expect(row!.querySelectorAll("mark.clavis-hl").length).toBe(1);
    expect(row!.textContent).not.toContain("cinnamon");
    const column = row!.querySelector("span.flex-col") as HTMLElement;
    expect(column).toBeTruthy();
    /* Every column line is a single-line shape; none carries a count
       re-homed (the group-only rule) — the item row keeps its meta line
       (today's shape) and nothing more. */
    expect(column.textContent).toContain("Grafana token");
    expect(column.textContent).not.toContain("cinnamon");
  });

  it("MANAGER (M3): the flat QUERY row demotes the shared chip BELOW the name — the name's line holds only the name + the match label, the chip rides the meta-led second line (the default-width squeeze dies)", async () => {
    render(
      <Manager
        state={sharedState()}
        call={callWithSnippets(["fake-item-1"], {})}
        readOnly={false}
        filter={{ view: "all" } as ListFilter}
        setFilter={vi.fn()}
        query="graf"
        setQuery={vi.fn()}
        selection={null}
        setSelection={vi.fn()}
        creating={null}
        setCreating={vi.fn()}
        onHide={vi.fn()}
        deleteEntry={vi.fn()}
      />,
    );
    await act(async () => { await vi.advanceTimersByTimeAsync(50); });
    const row = document.querySelector("mark.clavis-hl")?.closest('[role="listitem"]');
    expect(row).not.toBeNull();
    const column = row!.querySelector("span.flex-col") as HTMLElement;
    expect(column).toBeTruthy();
    /* Line 1 (the column's first line): the name + the match label ONLY —
       the shared chip is NOT on it (the VLM-caught squeeze: name + chip
       + label over the line's budget truncated "FAKE GitHub token…"). */
    const nameLine = column.children[0] as HTMLElement;
    expect(nameLine.textContent).toContain("Grafana token");
    expect(nameLine.textContent).toContain("Name match");
    expect(nameLine.textContent).not.toContain("shared");
    expect(nameLine.querySelector(".glass-chip")).toBeNull();
    /* The chip demotes to the second line — a meta-led line whose
       category preview truncates ahead of the chip (the tree row's own
       demotion shape, reused for the flat query row). */
    const secondLine = column.children[1] as HTMLElement;
    expect(secondLine.textContent).toContain("shared");
    expect(secondLine.textContent).toContain("Credentials");
    expect(secondLine.querySelector(".glass-chip")).not.toBeNull();
    /* The chip is never a direct child of the row (the §144 rule). */
    const chip = row!.querySelector(".glass-chip");
    expect(chip).toBeTruthy();
    expect(chip!.parentElement).not.toBe(row);
  });

  it("MANAGER (M3): a shared item's QUERY row with a SNIPPET carries the chip at the snippet line's END — never on the name's line", async () => {
    render(
      <Manager
        state={sharedState()}
        call={callWithSnippets(["fake-item-1"], { "fake-item-1": DOC_SNIPPET })}
        readOnly={false}
        filter={{ view: "all" } as ListFilter}
        setFilter={vi.fn()}
        query="cinnamon"
        setQuery={vi.fn()}
        selection={null}
        setSelection={vi.fn()}
        creating={null}
        setCreating={vi.fn()}
        onHide={vi.fn()}
        deleteEntry={vi.fn()}
      />,
    );
    await act(async () => { await vi.advanceTimersByTimeAsync(50); });
    const row = screen.getByText("Grafana token").closest('[role="listitem"]');
    expect(row).not.toBeNull();
    const column = row!.querySelector("span.flex-col") as HTMLElement;
    expect(column).toBeTruthy();
    /* Line 1: the name alone (the contentSnippet suppresses the label). */
    const nameLine = column.children[0] as HTMLElement;
    expect(nameLine.textContent).toContain("Grafana token");
    expect(nameLine.textContent).not.toContain("shared");
    /* Line 2: the ANCHORED snippet (the keyword mark + its truncating
       flanks) with the chip at its END (after the truncatable flank —
       the same order as the doc count). */
    const secondLine = column.children[1] as HTMLElement;
    const mark = secondLine.querySelector("mark.clavis-hl");
    expect(mark?.textContent).toBe("cinnamon");
    const chip = secondLine.querySelector(".glass-chip");
    expect(chip).not.toBeNull();
    expect(chip!.textContent).toContain("shared");
  });

  it("M3 (source-pinned, the §138 way): the match label YIELDS before the name truncates — the 100-vs-1 shrink order + the pill's own ellipsis, both windows", async () => {
    /* jsdom cannot compute flex layout, so the mechanism is pinned at the
       source (the U7 row-budget convention). The name keeps shrink 1; the
       label wrapper carries flexShrink 100 — when line 1 runs over budget
       the label pays ~99% of the deficit and its pill ellipsizes (the CSS
       trio), so the NAME never truncates while the label still stands. */
    const fs = await vi.importActual<typeof import("fs")>("fs");
    const entrySrc = fs.readFileSync("src/components/clavis/entry-list/entry-list-row.tsx", "utf8");
    const popupSrc = fs.readFileSync("src/components/clavis/popup/rows.tsx", "utf8");
    const cssSrc = fs.readFileSync("src/globals.css", "utf8");
    const crlf = (s: string) => s.replace(/\r?\n/g, "\r\n");
    for (const src of [entrySrc, crlf(entrySrc), popupSrc, crlf(popupSrc)]) {
      expect(src).toMatch(/marginInlineStart:\s*"auto",\s*flexShrink:\s*100,\s*minWidth:\s*0,\s*display:\s*"flex"/);
    }
    /* The sub-pixel-proof name: the QUERY row's name span carries shrink 0
       (the label wrapper's 100-weight shrink absorbs the whole deficit —
       a distributed 0.3px loss trips the ellipsis on a hair, the re-VLM's
       "FAKE GitHub tok…" at the default width, pixel-verified at 6x) plus
       max-width 100% (an over-long name still truncates WITH "…").
       UX Round 4 S2 (U37) reworked the ternary's third arm — the flat
       BROWSE rows' name goes "0 1 auto" (no growth; the inline meta
       trails it), tree rows keep "1 1 auto" — the QUERY arm "1 0 auto"
       is byte-identical (this pin's own subject). */
    expect(entrySrc).toMatch(/flex:\s*row\.match\s*\?\s*"1 0 auto"\s*:\s*tree\s*\?\s*"1 1 auto"\s*:\s*"0 1 auto"/);
    expect(entrySrc).toMatch(/maxWidth:\s*"100%"/);
    /* The popup's doc-count: FIXED meta on the snippet line's end (the
       re-VLM caught the shrink+cap truncating "document · 416 chars" to
       "document ·…" — the count never yields; the snippet truncates
       first, the manager's own rule). */
    expect(popupSrc).toMatch(/className="t-value t-muted" dir="auto" style=\{\{ fontSize: "var\(--text-xs\)", flexShrink: 0 \}\}/);
    for (const src of [cssSrc, crlf(cssSrc)]) {
      /* The pill: shrinkable + the graceful "…" (never rigid again). */
      expect(src).toMatch(/\.clavis-match-chip\s*\{[^}]*text-overflow:\s*ellipsis[^}]*flex-shrink:\s*1/s);
      expect(src).not.toMatch(/\.clavis-match-chip\s*\{[^}]*flex-shrink:\s*0/s);
    }
  });

  it("POPUP: the queried doc row is the two-line shape — the chip never rides beside a snippet, the doc preview rides the snippet's line", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(
      <Popup
        open onHide={() => undefined} state={state()}
        call={callWithSnippets(["fake-doc-1"], { "fake-doc-1": DOC_SNIPPET })}
        onOpenManagerNewItem={() => undefined} onOpenManager={() => undefined} onOpenEntry={() => undefined}
        onReportSelection={() => undefined}
        fill
      />,
    );
    await user.type(screen.getByLabelText("Search Clavis"), "cinnamon");
    await act(async () => { await vi.advanceTimersByTimeAsync(50); });
    const row = screen.getByText("Vault doc").closest('[role="option"]');
    expect(row).not.toBeNull();
    /* Line 1: the name, no chip (contentSnippet suppresses it). */
    expect(row!.querySelector("[data-match-kind]")).toBeNull();
    /* Line 2: the ANCHORED snippet (the keyword mark + its truncating
       flanks) + the "document · N chars" preview on the SAME line
       (re-homed — never beside the name). */
    const mark = row!.querySelector("mark.clavis-hl");
    expect(mark?.textContent).toBe("cinnamon");
    const snippetLine = (mark!.parentElement as HTMLElement).parentElement as HTMLElement;
    /* UX Round 6 (A2, superseded in place per §138): the preview no
       longer renders on the snippet line — no chars text anywhere. */
    expect(snippetLine.textContent).not.toContain("document ·");
    expect(row!.textContent).not.toContain("chars");
    /* The NAME's line does not carry the preview. */
    const nameSpan = [...row!.querySelectorAll("span.truncate")].find((sp) =>
      sp.textContent === "Vault doc"
    );
    const nameLine = nameSpan!.parentElement as HTMLElement;
    expect(nameLine.textContent).not.toContain("document ·");
  });

  it("POPUP: the empty-query row keeps today's SINGLE-LINE name+meta shape (the two-line shape is query-only)", () => {
    render(
      <Popup
        open onHide={() => undefined} state={state()}
        call={callWithSnippets([], {})}
        onOpenManagerNewItem={() => undefined} onOpenManager={() => undefined} onOpenEntry={() => undefined}
        onReportSelection={() => undefined}
        fill
      />,
    );
    /* The doc group row (browse mode): one line — the name and the meta
       share a baseline, the preview right-aligns (v1.9.0's shape). */
    const row = screen.getByText("Vault doc").closest('[role="option"]');
    expect(row).not.toBeNull();
    const nameSpan = [...row!.querySelectorAll("span.truncate")].find((sp) =>
      sp.textContent === "Vault doc"
    );
    expect(nameSpan).toBeTruthy();
    const baseline = nameSpan!.parentElement as HTMLElement;
    expect(baseline.className).toContain("items-baseline");
    expect(baseline.textContent).toContain("Credentials");
    /* No column stack in browse mode (the two-line column is query-only). */
    expect(row!.querySelector("span.flex-col")).toBeNull();
  });
});


