/**
 * CLAVIS — the Markdown document's side-panel wiring test
 * (markdown-import-and-preview.md §5, session S2, sub-agent C; DECISIONS
 * §217). Pins the panel's half of the split: a Markdown document opens on
 * Preview (D1) with the [Preview | Source] radiogroup beside the Full
 * editor button (the whole document styled, no editor, no Save/Cancel, no
 * Plain/Rich pair); Source is today's raw editor at any length; a switch
 * never calls setGroupDocument; a dirty draft renders styled in Preview;
 * <instructions> tags stay visible end to end; a mixed Persian/English
 * document renders in full; the .env-style block, a Rich document and a
 * long Plain document keep today's panel unchanged (no switch, the capped
 * Read-more preview intact); an over-limit document opens on Source with
 * the "Show preview" affordance; a read-only document shows the styled
 * whole document. FAKE data only. Wails runtime mocked.
 */
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DocumentPanel } from "./document-panel";
import type { Group } from "@/lib/clavis/types";
import type { CallFn } from "@/lib/clavis/client";

vi.mock("@wailsio/runtime", () => ({
  Call: { ByName: vi.fn(async () => ({})) },
  Events: { On: vi.fn(() => () => {}) },
}));

/* A FAKE Markdown document exercising the renderer's whole vocabulary —
 * a heading (detection's rule 3), bold, a list, a fenced block. */
const FAKE_MD_DOC = `# FAKE heading

A **bold** word and an *italic* one.

- FAKE list item one
- FAKE list item two

\`\`\`json
{"key": "FAKE"}
\`\`\`
`;

function docGroup(): Group {
  return {
    id: "fake-md-group-1",
    name: "FAKE Markdown doc",
    categoryId: null,
    tags: [],
    itemIds: [],
    mode: "document",
    isSecret: false,
    docChars: [...FAKE_MD_DOC].length,
    docLines: FAKE_MD_DOC.split("\n").length,
    pinned: false,
    useCount: 1,
    lastUsedAt: null,
    createdAt: "2025-01-01T00:00:00.000Z",
    updatedAt: "2025-01-01T00:00:00.000Z",
    deletedAt: null,
  };
}

function setup(doc: string, opts: { readOnly?: boolean } = {}) {
  const call = vi.fn(async (action: string) => {
    if (action === "getGroupDocument") {
      return { ok: true, status: 200, document: doc };
    }
    return { ok: true, status: 200 };
  }) as unknown as CallFn;
  const onOpenFullEditor = vi.fn();
  const { container } = render(
    <DocumentPanel
      group={docGroup()}
      call={call}
      readOnly={opts.readOnly ?? false}
      onOpenFullEditor={onOpenFullEditor}
    />,
  );
  return { call, onOpenFullEditor, container };
}

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("DocumentPanel — a Markdown document's Preview | Source (S2 §5)", () => {
  it("opens on Preview: the whole doc styled, the pair beside the Full editor button, no editor controls", async () => {
    const { container } = setup(FAKE_MD_DOC);
    const pair = await screen.findByRole("radiogroup", { name: "Document view" });
    expect(within(pair).getByRole("radio", { name: "Preview" }).getAttribute("aria-checked")).toBe("true");
    expect(within(pair).getByRole("radio", { name: "Source" }).getAttribute("aria-checked")).toBe("false");
    /* The row reads [Preview | Source] [⤢ Full editor] — the pair BEFORE
     * the button (the button's accessible name is its ariaLabel). */
    const fullEditor = screen.getByRole("button", { name: "Open the full document editor" });
    expect(
      Boolean(pair.compareDocumentPosition(fullEditor) & Node.DOCUMENT_POSITION_FOLLOWING),
    ).toBe(true);
    /* The styled content: the heading, the bold run, the list, the fenced
     * block with its own copy button (the panel's call seam). */
    expect(screen.getByRole("heading", { level: 1, name: "FAKE heading" })).toBeTruthy();
    expect(container.querySelector("strong")?.textContent).toBe("bold");
    expect(container.querySelector("em")?.textContent).toBe("italic");
    expect(screen.getByText("FAKE list item one").tagName).toBe("LI");
    expect(screen.getByRole("button", { name: "Copy code" })).toBeTruthy();
    /* The raw editor, the Plain/Rich pair, Save and Cancel: none render. */
    expect(screen.queryByLabelText("Document content — paste the whole file here")).toBeNull();
    expect(screen.queryByRole("radiogroup", { name: "Editor mode" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Save document" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Cancel" })).toBeNull();
  });

  it("switches to Source: the raw TextArea, the Plain/Rich pair, Save/Cancel — and never calls setGroupDocument", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const { call } = setup(FAKE_MD_DOC);
    await screen.findByRole("radiogroup", { name: "Document view" });
    await user.click(screen.getByRole("radio", { name: "Source" }));
    /* The raw editable text carries the document's exact bytes. */
    const editor = screen.getByLabelText("Document content — paste the whole file here") as HTMLTextAreaElement;
    expect(editor.value).toBe(FAKE_MD_DOC);
    /* The Plain/Rich switch appears only inside Source (§5). */
    expect(screen.getByRole("radiogroup", { name: "Editor mode" })).toBeTruthy();
    expect(screen.getByRole("radio", { name: "Plain text" })).toBeTruthy();
    expect(screen.getByRole("radio", { name: "Rich text" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Save document" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Cancel" })).toBeTruthy();
    /* The styled view is gone. */
    expect(screen.queryByRole("heading", { level: 1 })).toBeNull();
    /* The round trip back to Preview — the verb is never called by the
     * whole dance (D2: switching never changes or saves the text). */
    await user.click(screen.getByRole("radio", { name: "Preview" }));
    expect(screen.getByRole("heading", { level: 1, name: "FAKE heading" })).toBeTruthy();
    expect(screen.queryByLabelText("Document content — paste the whole file here")).toBeNull();
    expect(call).not.toHaveBeenCalledWith("setGroupDocument", expect.anything());
  });

  it("a dirty draft renders styled in Preview — a Source edit then a switch shows the edited text", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    setup("# FAKE heading\n\nFAKE body paragraph.");
    await screen.findByRole("heading", { level: 1, name: "FAKE heading" });
    await user.click(screen.getByRole("radio", { name: "Source" }));
    const editor = screen.getByLabelText("Document content — paste the whole file here") as HTMLTextAreaElement;
    await user.clear(editor);
    await user.type(editor, "# FAKE edited heading\n\nFAKE edited body.");
    /* Switch to Preview: the panel's OWN draft state renders — unsaved. */
    await user.click(screen.getByRole("radio", { name: "Preview" }));
    expect(screen.getByRole("heading", { level: 1, name: "FAKE edited heading" })).toBeTruthy();
    expect(screen.getByText("FAKE edited body.")).toBeTruthy();
  });

  it("keeps <instructions> tags VISIBLE as literal characters in the panel's preview", async () => {
    const { container } = setup(
      "# FAKE heading\n\n<instructions>FAKE rules</instructions>\n\nFAKE closing paragraph.",
    );
    await screen.findByRole("heading", { level: 1, name: "FAKE heading" });
    /* The tag arrives as escaped TEXT — never an element (§6's must-hold,
     * end to end through the panel). */
    expect(screen.getByText("<instructions>FAKE rules</instructions>")).toBeTruthy();
    expect(container.querySelector("instructions")).toBeNull();
  });

  it("renders a mixed Persian/English document in full in the preview", async () => {
    const { container } = setup(
      "# FAKE mixed heading\n\nاین یک متن آزمایشی فارسی است.\n\nEnglish paragraph FAKE-123.",
    );
    await screen.findByRole("heading", { level: 1, name: "FAKE mixed heading" });
    expect(container.textContent).toContain("این یک متن آزمایشی فارسی است.");
    expect(container.textContent).toContain("English paragraph FAKE-123.");
  });

  it("a KEY=value block: no switch, no styling — and a LONG one keeps today's capped Read-more preview", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    /* The short .env-shaped doc: today's plain editor, zero new controls. */
    const shortEnv = "# FAKE env file\nFAKE_HOST=FAKE-one.example\nFAKE_PORT=FAKE-8080";
    setup(shortEnv);
    expect(await screen.findByLabelText("Document content — paste the whole file here")).toBeTruthy();
    expect(screen.queryByRole("radiogroup", { name: "Document view" })).toBeNull();
    expect(screen.queryByRole("heading", { level: 1 })).toBeNull();
    cleanup();
    /* The long one (> 300 runes): the 2-paragraph capped preview + Read
     * more, exactly as before — the cap never applies to a Markdown doc,
     * and this doc is not one. Three sections, so the third sits behind
     * the Read more. */
    const longEnv = [
      "# FAKE env file — a long header comment to pass the 300-character cap",
      "FAKE_KEY_ONE=FAKE-value-0001-with-a-long-padded-FAKE-payload-string",
      "FAKE_KEY_TWO=FAKE-value-0002-with-a-long-padded-FAKE-payload-string",
      "",
      "# FAKE second section with its own long comment to pad the preview",
      "FAKE_KEY_FIVE=FAKE-value-0005-with-a-long-padded-FAKE-payload-string",
      "",
      "# FAKE third section — the part behind the Read more button",
      "FAKE_KEY_THREE=FAKE-value-0003-with-a-long-padded-FAKE-payload-string",
      "FAKE_KEY_FOUR=FAKE-value-0004-with-a-long-padded-FAKE-payload-string",
    ].join("\n");
    expect([...longEnv].length).toBeGreaterThan(300);
    setup(longEnv);
    expect(await screen.findByText(/FAKE_KEY_ONE/)).toBeTruthy();
    expect(screen.queryByText(/FAKE_KEY_THREE/)).toBeNull();
    expect(screen.getByRole("button", { name: "Read more" })).toBeTruthy();
    expect(screen.queryByRole("radiogroup", { name: "Document view" })).toBeNull();
    expect(screen.queryByRole("heading", { level: 1 })).toBeNull();
    /* Read more still expands to the whole text. */
    await user.click(screen.getByRole("button", { name: "Read more" }));
    expect(screen.getByText(/FAKE_KEY_THREE/)).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Show less" }));
    expect(screen.queryByText(/FAKE_KEY_THREE/)).toBeNull();
  });

  it("a Rich document is unchanged: no switch, the rich editor renders as today", async () => {
    const { container } = setup(
      "<!--clavis-rich--><div><b>FAKE</b> launch brief</div><div>line two</div>",
    );
    expect(await screen.findByRole("textbox", { name: "Document content" })).toBeTruthy();
    expect(screen.queryByRole("radiogroup", { name: "Document view" })).toBeNull();
    expect(screen.queryByRole("heading", { level: 1 })).toBeNull();
    expect(container.querySelector(".clavis-md")).toBeNull();
  });

  it("an over-limit Markdown document opens on Source with the 'Show preview' affordance", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const longPara = "FAKE paragraph sentence repeated for the over-limit threshold case. ";
    const bigDoc = "# FAKE heading\n\n" + longPara.repeat(2200);
    expect(new TextEncoder().encode(bigDoc).length).toBeGreaterThan(102400);
    setup(bigDoc);
    /* Opens on SOURCE — the raw TextArea, not the styled view. */
    const editor = await screen.findByLabelText("Document content — paste the whole file here") as HTMLTextAreaElement;
    expect(editor.value).toBe(bigDoc);
    expect(screen.queryByRole("heading", { level: 1 })).toBeNull();
    /* The switch renders, and the preview half speaks the affordance
     * (§6: "open in Source with a 'Show preview' button"). */
    const pair = screen.getByRole("radiogroup", { name: "Document view" });
    expect(within(pair).getByRole("radio", { name: "Show preview" }).getAttribute("aria-checked")).toBe("false");
    expect(within(pair).getByRole("radio", { name: "Source" }).getAttribute("aria-checked")).toBe("true");
    expect(within(pair).queryByRole("radio", { name: "Preview" })).toBeNull();
    /* Clicking it still switches to the styled preview (one control, no
     * dual paths — the affordance is the preview half itself). */
    await user.click(within(pair).getByRole("radio", { name: "Show preview" }));
    expect(screen.getByRole("heading", { level: 1, name: "FAKE heading" })).toBeTruthy();
    expect(screen.queryByLabelText("Document content — paste the whole file here")).toBeNull();
  });

  it("a read-only Markdown document shows the styled whole document with no editor", async () => {
    const { container } = setup(FAKE_MD_DOC, { readOnly: true });
    expect(await screen.findByRole("heading", { level: 1, name: "FAKE heading" })).toBeTruthy();
    expect(screen.getByText("FAKE list item one")).toBeTruthy();
    expect(container.querySelector("pre")).toBeTruthy();
    /* No editor in the read path — and the Full editor button stays. */
    expect(screen.queryByLabelText("Document content — paste the whole file here")).toBeNull();
    expect(screen.queryByRole("button", { name: "Save document" })).toBeNull();
    expect(screen.getByRole("button", { name: "Open the full document editor" })).toBeTruthy();
  });
});
