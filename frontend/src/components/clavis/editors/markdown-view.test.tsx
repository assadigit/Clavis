/**
 * CLAVIS — the styled Markdown view test (markdown-import-and-preview.md §6,
 * session S2). Pins: every §6 must-render (headings, inline formatting, the
 * three list families, quotes, tables, inline code, fenced code with its own
 * copy seam, rules), the two must-HOLDS (raw XML-style tags stay VISIBLE
 * escaped text — never elements; no network — images and links render text
 * stand-ins, never img/anchor elements, no preload link), remark-breaks
 * single-newline <br>, per-block dir="auto" with fenced code pinned ltr, the
 * front-matter Properties box, and the className passthrough. FAKE data
 * only; no Wails mock — the copy seam arrives as a plain vi.fn `call` prop.
 *
 * FRONT-MATTER NOTE (the lead's split contract): the Properties-box tests
 * were written against splitFrontMatter's CONTRACT, never its stub — the
 * view consumes front/body exactly as the shape promises (front: the block
 * between the fences | null; body: byte-exact rest). Sub-agent A's real
 * splitFrontMatter landed while this suite was being built, so both
 * front-matter tests pass against the shipped implementation today.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ApiResult, CallFn } from "@/lib/clavis/client";
import { MarkdownView } from "./markdown-view";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

/** The editor's call() seam as a plain prop — "copyText" answers the way the
 *  Go verb's envelope does, so the copy button's ✓ beat resolves. */
function fakeCall(): CallFn {
  return vi.fn(async () => ({ ok: true, status: 200, copied: true }) as ApiResult) as unknown as CallFn;
}

describe("MarkdownView — the §6 render rules", () => {
  it("renders headings, inline formatting and both list families", () => {
    const { container } = render(
      <MarkdownView
        text={
          "# FAKE Heading\n\n## Second FAKE Heading\n\n**bold words** *italic words* ~~struck words~~\n\n- FAKE one\n- FAKE two\n\n1. FAKE first\n2. FAKE second"
        }
      />,
    );
    expect(screen.getByRole("heading", { level: 1, name: "FAKE Heading" })).toBeTruthy();
    expect(screen.getByRole("heading", { level: 2, name: "Second FAKE Heading" })).toBeTruthy();
    expect(container.querySelector("strong")?.textContent).toBe("bold words");
    expect(container.querySelector("em")?.textContent).toBe("italic words");
    expect(container.querySelector("del")?.textContent).toBe("struck words");
    for (const item of ["FAKE one", "FAKE two", "FAKE first", "FAKE second"]) {
      expect(screen.getByText(item).tagName).toBe("LI");
    }
  });

  it("renders task lists as checkboxes with their checked state", () => {
    const { container } = render(<MarkdownView text={"- [x] FAKE done task\n- [ ] FAKE open task"} />);
    const boxes = container.querySelectorAll('input[type="checkbox"]');
    expect(boxes.length).toBe(2);
    expect((boxes[0] as HTMLInputElement).checked).toBe(true);
    expect((boxes[1] as HTMLInputElement).checked).toBe(false);
    /* remark-gfm renders task checkboxes disabled — the view is read-only. */
    expect(boxes[0].hasAttribute("disabled")).toBe(true);
    expect(screen.getByText("FAKE done task")).toBeTruthy();
    expect(screen.getByText("FAKE open task")).toBeTruthy();
  });

  it("renders quotes, tables, horizontal rules and inline code", () => {
    const { container } = render(
      <MarkdownView
        text={"> FAKE quoted words\n\n| FAKE A | FAKE B |\n| --- | --- |\n| FAKE 1 | FAKE 2 |\n\n---\n\ninline `FAKE-CODE-123` here"}
      />,
    );
    expect(container.querySelector("blockquote")?.textContent).toContain("FAKE quoted words");
    const ths = [...container.querySelectorAll("th")].map((th) => th.textContent);
    expect(ths).toEqual(["FAKE A", "FAKE B"]);
    const tds = [...container.querySelectorAll("td")].map((td) => td.textContent);
    expect(tds).toEqual(["FAKE 1", "FAKE 2"]);
    expect(container.querySelector("hr")).toBeTruthy();
    const inline = container.querySelector("code");
    expect(inline?.textContent).toBe("FAKE-CODE-123");
    /* Inline code stays a chip, never inside a fenced block. */
    expect(inline?.closest("pre")).toBeNull();
  });

  /* THE spec's loudest must-hold: prompts carry XML-style tags and every rune
     of them stays visible. Without rehype-raw the tags arrive as ESCAPED
     TEXT — these pins keep that from ever regressing. */
  it("keeps raw XML-style tags as VISIBLE text — never script/style/instructions elements", () => {
    const { container } = render(
      <MarkdownView text={"<instructions>Act as a FAKE senior reviewer</instructions>\n\n<script>FAKE_PAYLOAD()</script>"} />,
    );
    expect(screen.getByText("<instructions>Act as a FAKE senior reviewer</instructions>")).toBeTruthy();
    expect(screen.getByText("<script>FAKE_PAYLOAD()</script>")).toBeTruthy();
    /* The characters are TEXT, not elements: nothing was parsed into DOM. */
    expect(container.querySelector("instructions")).toBeNull();
    expect(container.querySelector("script")).toBeNull();
    expect(container.querySelector("style")).toBeNull();
  });

  it("renders single line breaks as <br> (remark-breaks)", () => {
    const { container } = render(<MarkdownView text={"FAKE line one\nFAKE line two"} />);
    const p = container.querySelector("p");
    /* remark-rehype emits the <br> plus a newline text node beside it (the
       browser collapses that whitespace; the br is the visible break). */
    expect(p?.querySelector("br")).toBeTruthy();
    expect(p?.textContent).toBe("FAKE line one\nFAKE line two");
  });

  it("renders fenced code left-to-right with the raw code; no copy button without a call", () => {
    const { container } = render(<MarkdownView text={"```ts\nconst FAKE = 1;\nlet FAKE_MORE = 2;\n```"} />);
    const pre = container.querySelector("pre");
    expect(pre?.getAttribute("dir")).toBe("ltr");
    /* The block's raw text, byte-exact — fence interior with its newline. */
    expect(pre?.querySelector("code")?.textContent).toBe("const FAKE = 1;\nlet FAKE_MORE = 2;\n");
    /* Read-only seats (the side panel) pass no call — no button to ride it. */
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("rides the call seam for the fenced block's own copy button", async () => {
    const user = userEvent.setup();
    const call = fakeCall();
    const { container } = render(
      <MarkdownView text={"```ts\nconst FAKE = 1;\n```"} call={call} />,
    );
    const pre = container.querySelector("pre");
    expect(pre?.getAttribute("dir")).toBe("ltr");
    await user.click(screen.getByRole("button", { name: "Copy code" }));
    expect(call).toHaveBeenCalledWith("copyText", { text: "const FAKE = 1;\n", secret: false });
  });

  it("shows the image stand-in — never an img element, never a preload link", () => {
    const { container } = render(<MarkdownView text={"See ![the alt text](https://example.com/x.png) now"} />);
    expect(container.querySelector("img")).toBeNull();
    expect(screen.getByText("[image: the alt text]")).toBeTruthy();
    /* No image resource was ever declared to the document. */
    expect(document.querySelector('link[rel="preload"]')).toBeNull();
    expect(document.querySelector("link")).toBeNull();
  });

  it("shows the link's address beside its text — never an anchor element", () => {
    const { container } = render(<MarkdownView text={"See [FAKE link text](https://example.com/page) now"} />);
    expect(container.querySelector("a")).toBeNull();
    expect(screen.queryByRole("link")).toBeNull();
    expect(container.textContent).toContain("FAKE link text (https://example.com/page)");
  });

  it("does not print a bare autolink's address twice", () => {
    const { container } = render(<MarkdownView text={"Visit https://example.com/auto now"} />);
    expect(container.querySelector("a")).toBeNull();
    expect(container.textContent).toContain("https://example.com/auto");
    expect(container.textContent).not.toContain("(https://example.com/auto)");
  });

  it("gives every block dir=auto; the fenced block stays ltr", () => {
    const { container } = render(
      <MarkdownView text={"این یک متن آزمایشی است.\n\n```json\n{\"key\": \"FAKE\"}\n```"} />,
    );
    const p = container.querySelector("p");
    expect(p?.textContent).toContain("این یک متن آزمایشی است");
    expect(p?.getAttribute("dir")).toBe("auto");
    expect(container.querySelector("pre")?.getAttribute("dir")).toBe("ltr");
  });

  it("renders a mixed Persian/English document in full", () => {
    const { container } = render(
      <MarkdownView text={"# FAKE Mixed Heading\n\nاین یک متن آزمایشی است.\n\nEnglish paragraph FAKE-123."} />,
    );
    expect(screen.getByRole("heading", { level: 1, name: "FAKE Mixed Heading" })).toBeTruthy();
    expect(container.textContent).toContain("این یک متن آزمایشی است.");
    expect(container.textContent).toContain("English paragraph FAKE-123.");
  });

  it("passes className through to the root", () => {
    const { container } = render(<MarkdownView text={"# FAKE Heading"} className="FAKE-PANEL-CLASS" />);
    const root = container.firstElementChild as HTMLElement;
    expect(root.className).toBe("clavis-md FAKE-PANEL-CLASS");
  });

  it("renders nothing but the root for an empty document", () => {
    const { container } = render(<MarkdownView text={""} />);
    expect(container.firstElementChild?.className).toBe("clavis-md");
    expect(container.querySelector("p")).toBeNull();
    expect(container.querySelector("pre")).toBeNull();
  });
});

describe("MarkdownView — the front-matter Properties box (§6)", () => {
  it("renders the leading --- block as a Properties box above the body", () => {
    const { container } = render(
      <MarkdownView text={"---\ntitle: FAKE prompt\n---\n\n# FAKE Heading"} />,
    );
    expect(screen.getByText("Properties")).toBeTruthy();
    const box = container.querySelector(".clavis-md-front-box") as HTMLElement | null;
    expect(box).toBeTruthy();
    expect(box?.textContent).toContain("title: FAKE prompt");
    /* The box holds the block BETWEEN the fences — never the fences. */
    expect(box?.textContent).not.toContain("---");
    /* The body renders below, byte-exact rest included. */
    expect(screen.getByRole("heading", { level: 1, name: "FAKE Heading" })).toBeTruthy();
  });

  it("shows no Properties box when the document has no leading front matter", () => {
    render(<MarkdownView text={"# FAKE plain document\n\nJust FAKE body text."} />);
    expect(screen.queryByText("Properties")).toBeNull();
    expect(screen.getByRole("heading", { level: 1, name: "FAKE plain document" })).toBeTruthy();
  });
});
