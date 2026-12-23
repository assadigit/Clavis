/**
 * CLAVIS — UX Round 3 S2 pins (M2, U27 — the modern value font).
 *
 * The --font-value token (the --font-ui mirror, Vazirmatn in the U16
 * position) replaces --font-mono at every USER-FACING value site; mono
 * survives only in the non-value seams (the byte-exact document editors,
 * the dotenv syntax surfaces, paths/filenames/folder chips).
 *
 * Source pins follow the §138 convention (CRLF-proof reads of the repo
 * files — jsdom cannot compute CSS, so the token wiring is pinned where
 * it lives); DOM pins render the real components (FAKE data only).
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { TextArea, TextInput } from "./ui-bits";
import { MemberRowBody } from "./ui/member-row";
import { ValueField } from "./editors/value-field";
import { GroupEditor } from "./group-editor";
import type { ClavisState, Group } from "@/lib/clavis/types";
import type { CallFn } from "@/lib/clavis/client";

vi.mock("@wailsio/runtime", () => ({
  Call: { ByName: vi.fn(async () => ({})) },
  Events: { On: vi.fn(() => () => {}) },
}));

vi.mock("sonner", () => ({
  Toaster: () => null,
  toast: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn(), dismiss: vi.fn() }),
}));

vi.mock("@/lib/clavis/client", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/clavis/client")>();
  return { ...actual, downloadExport: vi.fn(async () => {}) };
});

afterEach(() => {
  cleanup();
});

/** Read a repo file from the vitest root (frontend/). */
async function read(rel: string): Promise<string> {
  const fs = await import("fs");
  return fs.readFileSync(rel, "utf8");
}

/** §138's CRLF self-proof: the pin must match a Windows-shaped copy too. */
function crlfProof(source: string): string {
  return source.replace(/\r?\n/g, "\r\n");
}

/* ── the token wiring ─────────────────────────────────────────────────── */

describe("U27 — the --font-value token (source-pinned, CRLF-proof)", () => {
  it("the chain mirrors --font-ui with Vazirmatn in the U16 position (after the Latin families, before the system fallbacks)", async () => {
    const tokens = await read("src/design-tokens.css");
    for (const t of [tokens, crlfProof(tokens)] as const) {
      expect(t).toMatch(
        /--font-value:\s*"Inter Variable", "Inter", "Vazirmatn Variable", "Vazirmatn", "Segoe UI Variable", "Segoe UI", system-ui, sans-serif;/,
      );
      /* The chain sits beside the survivors, not instead of them. */
      expect(t).toMatch(/--font-ui:\s*"Inter Variable", "Inter", "Vazirmatn Variable", "Vazirmatn"/);
      expect(t).toMatch(
        /--font-mono:\s*"JetBrains Mono", "Cascadia Mono", Consolas, "Vazirmatn Variable", "Vazirmatn", monospace;/,
      );
    }
  });

  it("the fa locale swaps --font-value to the Vazirmatn-first chain (the --font-ui rule, values included)", async () => {
    const tokens = await read("src/design-tokens.css");
    for (const t of [tokens, crlfProof(tokens)] as const) {
      expect(t).toMatch(
        /html\[lang="fa"\]\s*\{[^}]*--font-value:\s*"Vazirmatn Variable", "Vazirmatn", "Segoe UI Variable", "Segoe UI", system-ui, sans-serif;/s,
      );
    }
  });

  it("globals.css carries the .t-value helper (and keeps .t-mono for the non-value seams)", async () => {
    const globals = await read("src/globals.css");
    for (const g of [globals, crlfProof(globals)] as const) {
      expect(g).toMatch(/\.t-value\s*\{\s*font-family:\s*var\(--font-value\);\s*\}/);
      expect(g).toMatch(/\.t-mono\s*\{\s*font-family:\s*var\(--font-mono\);\s*\}/);
    }
  });
});

/* ── the value-site sweep (source-pinned: mono is gone from every
     user-facing VALUE site, alive only in the named seams) ─────────────── */

describe("U27 — the value-site sweep", () => {
  const SWEPT = [
    "src/components/clavis/editors/value-field.tsx",
    "src/components/clavis/item-editor.tsx",
    "src/components/clavis/ui/member-row.tsx",
    "src/components/clavis/group-editor/quick-add-form.tsx",
    "src/components/clavis/popup/rows.tsx",
    "src/components/clavis/group-editor/group-member-row.tsx",
    "src/components/clavis/manage-items-modal.tsx",
    "src/components/clavis/shared-duplicates.tsx",
    "src/components/clavis/manual-copy-modal.tsx",
  ];

  it("no swept VALUE site still references --font-mono / t-mono (CRLF-proof)", async () => {
    for (const rel of SWEPT) {
      const s = await read(rel);
      expect(s.includes("--font-mono"), `${rel} still references --font-mono`).toBe(false);
      expect(s.includes("t-mono"), `${rel} still carries t-mono`).toBe(false);
    }
  });

  it("the mono SURVIVORS are exactly the non-value seams (CRLF-proof)", async () => {
    /* Round 8 (the owner's font ask) SUPERSEDES the §129 W6 parity: the
       document editors (panel + full + the create doc paste) render the
       VALUE stack — prose surfaces, same family the rich editor wears;
       only the dotenv SYNTAX paste keeps mono. */
    for (const rel of [
      "src/components/clavis/group-editor/document-panel.tsx",
      "src/components/clavis/group-editor/document-full-editor.tsx",
    ]) {
      const s = await read(rel);
      expect(s.includes('font="value"'), `${rel} lost its value seam`).toBe(true);
      expect(s.includes('font="mono"'), `${rel} kept a stale mono seam`).toBe(false);
    }
    const groupEditor = await read("src/components/clavis/group-editor.tsx");
    expect(groupEditor.match(/font="mono"/g)?.length).toBe(1); /* the dotenv paste only */
    expect(groupEditor.match(/font="value"/g)?.length).toBe(1); /* the doc paste */
    /* Paths, filenames and key/identifier chips keep their seams. */
    const settings = await read("src/components/clavis/settings-view.tsx");
    expect(settings.includes("t-mono")).toBe(true);
    const vaultManage = await read("src/components/clavis/vault-manage-modal.tsx");
    expect(vaultManage.includes("t-mono")).toBe(true);
  });
});

/* ── the plumbing + the DOM shape ─────────────────────────────────────── */

describe("U27 — the input plumbing (font: ui | mono | value)", () => {
  it("TextInput/TextArea map each stack to its token (default ui)", () => {
    const { container } = render(
      <>
        <TextInput aria-label="a" />
        <TextInput aria-label="b" font="mono" />
        <TextInput aria-label="c" font="value" />
        <TextArea aria-label="d" />
        <TextArea aria-label="e" font="mono" />
        <TextArea aria-label="f" font="value" />
      </>,
    );
    const [iUi, iMono, iValue, tUi, tMono, tValue] = [...container.querySelectorAll<HTMLElement>("input, textarea")];
    expect(iUi.style.fontFamily).toBe("var(--font-ui)");
    expect(iMono.style.fontFamily).toBe("var(--font-mono)");
    expect(iValue.style.fontFamily).toBe("var(--font-value)");
    expect(tUi.style.fontFamily).toBe("var(--font-ui)");
    expect(tMono.style.fontFamily).toBe("var(--font-mono)");
    expect(tValue.style.fontFamily).toBe("var(--font-value)");
  });

  it("the value field's PLAIN mode wears the value stack; the MASKED preview wears .t-value", () => {
    function Harness(props: { secret: boolean; value: string }) {
      return (
        <ValueField
          isEdit={props.secret}
          secret={props.secret}
          value={props.value}
          onChange={() => {}}
          onValueChange={() => {}}
          onStripRequest={() => {}}
          disabled={false}
          showLast4
        />
      );
    }
    /* Plain mode, no secret: the byte-exact value TextArea is the modern chain. */
    const { rerender, container } = render(<Harness secret={false} value="FAKE-value-1234567890" />);
    const area = container.querySelector("textarea");
    expect(area?.style.fontFamily).toBe("var(--font-value)");
    /* Masked (edit-mode secret): the masked preview line is .t-value. */
    rerender(<Harness secret={true} value="FAKE-value-1234567890" />);
    const masked = container.querySelector("span.t-value");
    expect(masked).not.toBeNull();
    expect(container.querySelector("span.t-mono")).toBeNull();
  });

  it("the member row's key · preview line wears .t-value", () => {
    const { container } = render(
      <MemberRowBody name="FAKE item" shared={2} valueKey="FAKE_KEY" preview="FAKE-masked-value" />,
    );
    const line = container.querySelector("span.t-value");
    expect(line).not.toBeNull();
    expect(container.querySelector("span.t-mono")).toBeNull();
    expect(line?.textContent).toContain("FAKE_KEY");
    expect(line?.textContent).toContain("FAKE-masked-value");
  });
});

/* ── U29: the document panel's direct mini editor ─────────────────────── */

function docGroup(partial?: Partial<Group>): Group {
  return {
    id: "fake-doc-group-1",
    name: "FAKE Credentials file",
    categoryId: null,
    tags: [],
    itemIds: [],
    mode: "document",
    isSecret: true,
    docChars: 57,
    docLines: 3,
    pinned: false,
    useCount: 5,
    lastUsedAt: null,
    createdAt: "2025-01-01T00:00:00.000Z",
    updatedAt: "2025-01-01T00:00:00.000Z",
    deletedAt: null,
    ...partial,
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
      groups: [],
      items: [],
      categories: [],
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

function setupDoc(document: string, opts?: { readOnly?: boolean }) {
  const call = vi.fn(async (action: string) => {
    if (action === "getGroupDocument") {
      return { ok: true, status: 200, document };
    }
    return { ok: true, status: 200 };
  }) as unknown as CallFn;
  const base = state();
  base.data.groups = [docGroup(document === "" ? { docChars: 0, docLines: 0 } : {})];
  render(
    <GroupEditor
      mode="edit"
      state={base}
      call={call}
      readOnly={opts?.readOnly ?? false}
      group={base.data.groups[0]}
      onDone={vi.fn()}
      onSelectEntry={vi.fn()}
      deleteEntry={vi.fn()}
      onManageItems={vi.fn()}
      onCancelCreate={vi.fn()}
    />,
  );
  return { call };
}

describe("U29 — the document panel opens with its editor VISIBLE", () => {
  it("the fetch is the panel's own mount effect — the editor renders with no click, and the reveal affordance is GONE", async () => {
    const { call } = setupDoc("FAKE doc line 1\nFAKE doc line 2");
    const editor = await screen.findByLabelText("Document content — paste the whole file here");
    expect((editor as HTMLTextAreaElement).value).toContain("FAKE doc line 1");
    /* The mount fetch — exactly one per mount (no reveal click existed). */
    await waitFor(() => {
      const fetches = vi.mocked(call).mock.calls.filter(([a]) => a === "getGroupDocument");
      expect(fetches.length).toBe(1);
    });
    /* The retired ghost reveal: neither its label nor its aria exists. */
    expect(screen.queryByRole("button", { name: "Edit document" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Replace the stored document" })).toBeNull();
    /* The options stay above and the mode toggle renders with the editor. */
    expect(screen.getByRole("button", { name: "Copy the entire document" })).toBeTruthy();
    expect(screen.getByRole("radio", { name: "Plain text" })).toBeTruthy();
  });

  it("an EMPTY document group opens READY TO PASTE — the caret waits in the empty editor, the placeholder speaks", async () => {
    setupDoc("");
    const editor = await screen.findByLabelText("Document content — paste the whole file here");
    expect((editor as HTMLTextAreaElement).value).toBe("");
    expect(editor.getAttribute("placeholder")).toContain("Paste the whole file");
    /* The caret waits: the empty plain editor took the focus. */
    await waitFor(() => expect(document.activeElement).toBe(editor));
  });

  it("Cancel resets the draft to the stored baseline — the editor STAYS OPEN (U29's edit-in-place)", async () => {
    const user = userEvent.setup();
    setupDoc("FAKE stored document body");
    const editor = await screen.findByLabelText("Document content — paste the whole file here");
    await user.type(editor, " + typed tail");
    expect((editor as HTMLTextAreaElement).value).toContain(" + typed tail");
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect((editor as HTMLTextAreaElement).value).toBe("FAKE stored document body"));
    /* The editor never unmounts; the draft is clean again (Save disabled). */
    expect(screen.getByLabelText("Document content — paste the whole file here")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Save document" })).toBeTruthy();
    expect((screen.getByRole("button", { name: "Save document" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("read-only renders the CAPPED PREVIEW (round 7: the first 300 chars, no editor, no scroll) — no save/cancel row, no mode pair", async () => {
    /* Round 7 (the owner's ask): a read-only doc is a PREVIEW, not a
       disabled editor — the first 300 plain characters render at natural
       height (never a scroll box); the Full editor stays the way to the
       whole document. The old disabled-editor pin died with it. */
    setupDoc("FAKE stored document body", { readOnly: true });
    await waitFor(() => {
      expect(screen.getByText(/FAKE stored document body/)).toBeTruthy();
    });
    expect(screen.queryByLabelText("Document content — paste the whole file here")).toBeNull();
    expect(screen.queryByRole("button", { name: "Save document" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Cancel" })).toBeNull();
    expect(screen.queryByRole("radio", { name: "Rich text" })).toBeNull();
  });
});
