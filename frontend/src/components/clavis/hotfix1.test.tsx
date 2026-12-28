/**
 * CLAVIS — HOTFIX 1 pins (2026-12-22, DECISIONS §160 — v1.35.1):
 *
 * U58 (the tree rows' headings sit level): every tree row is ONE line —
 * the retired demotion second line (U7's count/chip home, U49's whisper
 * home) reserved its space below the name, so the two-line block centered
 * on the row's cross axis and the name rode ~8px ABOVE the icon tile's
 * midline (measured live in the harness: −7.88px group rows, −11.19px a
 * shared item; folder rows and tag-less item rows measured 0). The count
 * rides INLINE after the name (the folder rows' "· N entries" idiom),
 * the meta rides inline (U37's flat idiom), the shared chip rides the
 * name line (the flat rows' own shape) — every heading centers on its
 * icon's midline BY CONSTRUCTION, the owner's 447.png find answered.
 *
 * U59 (the copy toast stops hanging): every copy-confirmation toast
 * carries its own { duration: 1600 } — the app's copied-feedback rhythm
 * (the popup's 1600ms copied-state beat, the row buttons' 1400ms ✓ beat)
 * instead of the manager Toaster's 4000ms default.
 *
 * Pins, one fact each:
 *  - U58 (DOM): a TREE row of EVERY kind (group, doc group, item with
 *    meta, shared item) renders its column with exactly ONE line span —
 *    the whisper spans live ON the name's line, never below it.
 *  - U58 (source): the inline count speaks the folder idiom — nowrap,
 *    shrink 0, the middot aria-hidden; the tree meta's whisper is
 *    conditional on `tree` (the flat inline meta stays bare).
 *  - U59 (source): all nine copy-confirmation call sites carry
 *    { duration: 1600 }; nothing else rides a custom duration.
 *
 * jsdom cannot compute layout (§138): the midline geometry rides this
 * hotfix's harness captures (docs/assets/2026-12-22-hf1-*); these pins
 * hold the structure and the sweep.
 */
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { cleanup, render, within } from "@testing-library/react";
import { EntryListRow } from "./entry-list/entry-list-row";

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

/* ---- fake data (FAKE-* only) ---- */

/** Mount one row in TREE mode; the column's line count is the contract. */
function mountTreeRow(row: Parameters<typeof EntryListRow>[0]["row"]) {
  render(
    <EntryListRow
      row={row}
      index={0}
      selected={false}
      readOnly={false}
      registerRef={() => {}}
      onSelect={() => {}}
      copyEntry={vi.fn(async () => true)}
      togglePin={() => {}}
      tree={{ level: 2, indent: 1 }}
    />,
  );
  const el = document.querySelector('[role="treeitem"]');
  expect(el).toBeTruthy();
  return el as HTMLElement;
}

/* ---- U58 — the tree rows' headings sit level ---- */

describe("U58 — every tree row is ONE line (the name centers on the icon's midline)", () => {
  it("a GROUP row: the column renders exactly ONE line span; the '· N items' count rides it inline, whispered", () => {
    const row = mountTreeRow({
      kind: "group",
      id: "fake-group-1",
      name: "FAKE Deploy set",
      meta: "",
      isSecret: false,
      pinned: false,
      shared: 0,
      memberCount: 3,
      isDocument: false,
      docChars: undefined,
    });
    const column = within(row).getByText("FAKE Deploy set").closest("span.flex.flex-col") as HTMLElement;
    expect(column.children.length).toBe(1);
    const nameLine = column.firstElementChild as HTMLElement;
    /* The count rides the name's line, in the folder rows' own voice. */
    const count = within(nameLine).getByText("3 items");
    expect(count.className).toContain("clavis-row-meta");
    expect(nameLine.textContent).toContain("3 items");
  });

  it("a DOCUMENT group row rides the ONE line with NO character meta (UX Round 6 A2 — the 'document · N chars' text dies everywhere)", () => {
    const row = mountTreeRow({
      kind: "group",
      id: "fake-doc-1",
      name: "FAKE Second Brain",
      meta: "",
      isSecret: false,
      pinned: false,
      shared: 0,
      memberCount: undefined,
      isDocument: true,
      docChars: 533,
    });
    const column = within(row).getByText("FAKE Second Brain").closest("span.flex.flex-col") as HTMLElement;
    expect(column.children.length).toBe(1);
    expect(column.firstElementChild?.textContent).not.toContain("document ·");
    expect(column.firstElementChild?.textContent).not.toContain("chars");
  });

  it("an ITEM row with meta: the meta rides the ONE line inline, whispered (the flat rows' meta stays bare)", () => {
    const row = mountTreeRow({
      kind: "item",
      id: "fake-item-1",
      name: "FAKE GitHub token",
      meta: "Credentials · github",
      isSecret: true,
      pinned: false,
      shared: 0,
    });
    const column = within(row).getByText("FAKE GitHub token").closest("span.flex.flex-col") as HTMLElement;
    expect(column.children.length).toBe(1);
    const nameLine = column.firstElementChild as HTMLElement;
    const meta = within(nameLine).getByText("Credentials · github");
    /* The whisper is the TREE's meta treatment; the flat inline meta
       renders the same span shape without the class (ux-round5's pin). */
    expect(meta.className).toContain("clavis-row-meta");
  });

  it("a SHARED item row: the chip rides the ONE line, always visible (never whispered below)", () => {
    const row = mountTreeRow({
      kind: "item",
      id: "fake-item-1",
      name: "FAKE GitHub token",
      meta: "github",
      isSecret: true,
      pinned: false,
      shared: 0,
      isShared: true,
    });
    const column = within(row).getByText("FAKE GitHub token").closest("span.flex.flex-col") as HTMLElement;
    expect(column.children.length).toBe(1);
    const nameLine = column.firstElementChild as HTMLElement;
    expect(within(nameLine).getByText("shared")).toBeTruthy();
    /* The chip is an active state — its own element, never inside the
       whisper span. */
    const chip = within(nameLine).getByText("shared").closest("span");
    expect(chip?.className).not.toContain("clavis-row-meta");
  });

  it("the inline count speaks the folder rows' idiom (source-pinned)", async () => {
    const src = await read("src/components/clavis/entry-list/entry-list-row.tsx");
    for (const s of [src, crlfProof(src)]) {
      /* The count never yields: nowrap + shrink 0, the folder row's own
         guards (tree-row.tsx's count span mirrored). */
      expect(s).toMatch(/className="t-muted clavis-row-meta"[\s\S]{0,400}?whiteSpace: "nowrap"/);
      /* The middot is punctuation only, aria-hidden like the folder's. */
      expect(s).toMatch(/<span aria-hidden>·<\/span>\{" "\}/);
      /* The meta's whisper is the TREE's treatment alone — the flat
         inline meta keeps U37's bare class. */
      expect(s).toContain('className={`truncate t-muted${tree ? " clavis-row-meta" : ""}`}');
    }
  });
});

/* ---- U59 — the copy toast stops hanging ---- */

describe("U59 — every copy-confirmation toast carries the 1600ms rhythm", () => {
  it("all nine call sites ride { duration: 1600 }; nothing else in the tree carries a custom duration", async () => {
    /* The sweep census: manager (the row copy — "Copied Clavis."), the
       group editor (copy block, copy document, copy markdown), the item
       editor (copy item), the member row + the popup (secret-note copy)
       and the full document editor (formatted + its fallback). */
    const census: [string, number][] = [
      ["src/components/clavis/manager.tsx", 1],
      ["src/components/clavis/group-editor.tsx", 3],
      ["src/components/clavis/item-editor.tsx", 1],
      ["src/components/clavis/group-editor/group-member-row.tsx", 1],
      ["src/components/clavis/popup.tsx", 1],
      ["src/components/clavis/group-editor/document-full-editor.tsx", 2],
    ];
    let total = 0;
    for (const [rel, want] of census) {
      const src = await read(rel);
      const n = src.split("{ duration: 1600 }").length - 1;
      expect(n, rel).toBe(want);
      total += n;
    }
    expect(total).toBe(9);
    /* The duration lives on the COPY confirmations only — errors and
       every other toast keep the Toaster's own defaults (4000 manager /
       2500 popup), unchanged this hotfix. */
    for (const [rel] of census) {
      const src = await read(rel);
      expect(src.split("{ duration:").length - 1, rel).toBe(
        src.split("{ duration: 1600 }").length - 1,
      );
    }
  });

  it("the Toaster mounts keep their defaults — the short beat is per-toast, not global (source-pinned)", async () => {
    const manager = await read("src/manager-entry.tsx");
    const popupRoot = await read("src/components/clavis/popup-root.tsx");
    for (const s of [manager, crlfProof(manager)]) {
      expect(s).toContain('<Toaster position="bottom-center" duration={4000} />');
    }
    /* The security protocol added the popup's locked branch — a third
     * mount (the lock screen paints its own Toaster for the unlock
     * error toasts); the at-rest round (S2) added the key-loss branch —
     * a fourth (the recovery flow's error toasts). The pin counts 4. */
    for (const s of [popupRoot, crlfProof(popupRoot)]) {
      expect(s.match(/<Toaster position="bottom-center" duration=\{2500\} \/>/g)?.length).toBe(4);
    }
  });
});
