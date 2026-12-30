/**
 * CLAVIS — the Markdown detection test (markdown-import-and-preview.md §6,
 * DECISIONS §217). Pins the §6 "Is Markdown" rule order (rich → KEY=value
 * block → heading → fence → two-of-five signs), the .env carve-out, the
 * image/setext non-signs, and the byte-exact front-matter split. Pure
 * synthetic strings only — no fixtures, no secrets.
 */
import { describe, expect, it } from "vitest";
import {
  MARKDOWN_PREVIEW_LIMIT_BYTES,
  isEnvStyleBlock,
  isMarkdownDoc,
  splitFrontMatter,
} from "./markdown-detect";

describe("MARKDOWN_PREVIEW_LIMIT_BYTES", () => {
  it("is the measured 100 KB instant line (102_400 bytes)", () => {
    expect(MARKDOWN_PREVIEW_LIMIT_BYTES).toBe(100 * 1024);
  });
});

describe("isMarkdownDoc — headings (§6 rule 3)", () => {
  it("one ATX heading is enough", () => {
    expect(isMarkdownDoc("# T")).toBe(true);
    expect(isMarkdownDoc("###### t")).toBe(true);
    expect(isMarkdownDoc("   # T")).toBe(true); // up to 3 leading spaces
  });

  it("a hash without a space, or seven hashes, is not a heading", () => {
    expect(isMarkdownDoc("#nospace")).toBe(false);
    expect(isMarkdownDoc("####### seven")).toBe(false);
    expect(isMarkdownDoc("    # four spaces")).toBe(false); // 4 spaces: beyond the allowance
  });

  it("a setext underline is not a heading (only ATX counts, per §6)", () => {
    expect(isMarkdownDoc("Title\n=====")).toBe(false);
  });
});

describe("isMarkdownDoc — fenced code (§6 rule 4)", () => {
  it("a fenced code block is Markdown, backticks or tildes", () => {
    expect(isMarkdownDoc("```js\nconst x = 1;\n```")).toBe(true);
    expect(isMarkdownDoc("~~~\nplain code\n~~~")).toBe(true);
  });

  it("KEY=value lines inside a fence are still Markdown (the fence wins)", () => {
    expect(isMarkdownDoc("```env\nKEY=value\nOTHER=2\n```")).toBe(true);
    expect(isMarkdownDoc("# Config\n\n```env\nKEY=value\n```")).toBe(true);
  });
});

describe("isMarkdownDoc — two different signs are enough (§6 rule 5)", () => {
  it("list + bold", () => {
    expect(isMarkdownDoc("- item with **bold**\n- plain item")).toBe(true);
  });

  it("quote + table", () => {
    expect(isMarkdownDoc("> a quoted line\n\n| a | b |\n| - | - |")).toBe(true);
  });

  it("link + quote", () => {
    expect(isMarkdownDoc("> see the [docs](https://example.com)")).toBe(true);
  });

  it("bold + table", () => {
    expect(isMarkdownDoc("**note**: see the table\n\n| a | b |\n| --- | --- |")).toBe(true);
  });

  it("ordered markers count as the list sign", () => {
    expect(isMarkdownDoc("1. first step\n2. second step")).toBe(false); // still one sign
    expect(isMarkdownDoc("1) first step\n\n> a quote")).toBe(true); // list + quote
  });
});

describe("isMarkdownDoc — one sign alone is not enough", () => {
  it("each of the five signs alone is not Markdown", () => {
    expect(isMarkdownDoc("- one\n- two\n- three")).toBe(false); // list only
    expect(isMarkdownDoc("A line with **bold** words.")).toBe(false); // bold only
    expect(isMarkdownDoc("> first quoted line\n> second quoted line")).toBe(false); // quote only
    expect(isMarkdownDoc("| a | b |\n| --- | --- |\n| 1 | 2 |")).toBe(false); // table only
    expect(isMarkdownDoc("Please read the [docs](https://example.com).")).toBe(false); // link only
  });

  it("an image is not a link sign — it carries no styling weight", () => {
    expect(isMarkdownDoc("![alt text](https://example.com/img.png)")).toBe(false);
    /* A text link beside an image is still ONE sign (link), not two. */
    expect(
      isMarkdownDoc("![img](https://example.com/a.png) and [text](https://example.com/b.png)"),
    ).toBe(false);
  });
});

describe("isMarkdownDoc — the .env case (§6 rule 2)", () => {
  it("a dotenv block (keys, comments, blanks) is not Markdown", () => {
    expect(isMarkdownDoc("# database settings\nHOST=localhost\n\nPORT=5432")).toBe(false);
  });

  it("a dotenv with indented keys is still env-style", () => {
    expect(isMarkdownDoc("  # indented comment\n  HOST=localhost\n  PORT=5432")).toBe(false);
  });

  it("a CRLF dotenv is still env-style", () => {
    expect(isMarkdownDoc("# note\r\nHOST=localhost\r\nPORT=5432\r\n")).toBe(false);
  });

  it("a single KEY=value line, alone or with prose, is not a block", () => {
    expect(isMarkdownDoc("KEY=value")).toBe(false); // needs at least 2 key lines
    expect(isMarkdownDoc("KEY=value\njust some prose here")).toBe(false);
  });
});

describe("isMarkdownDoc — never Markdown", () => {
  it("rich documents, plain prose and the empty string", () => {
    expect(isMarkdownDoc("<!--clavis-rich--><div>x</div>")).toBe(false);
    expect(isMarkdownDoc("This is just a plain sentence.\nAnother plain line.")).toBe(false);
    expect(isMarkdownDoc("")).toBe(false);
  });
});

describe("isEnvStyleBlock — the §6 KEY=value block", () => {
  it("keys + comments + blanks form an env block", () => {
    expect(isEnvStyleBlock("# database\nHOST=localhost\n\nPORT=5432")).toBe(true);
    expect(isEnvStyleBlock("HOST=localhost\nPORT=5432")).toBe(true);
  });

  it("leading whitespace before keys is allowed", () => {
    expect(isEnvStyleBlock("  KEY=value\n\tOTHER=2")).toBe(true);
  });

  it("a prose line breaks the block", () => {
    expect(isEnvStyleBlock("KEY=value\njust some prose\nOTHER=2")).toBe(false);
  });

  it("a fence line breaks the block (so embedded KEY=value stays Markdown)", () => {
    expect(isEnvStyleBlock("```env\nKEY=value\nOTHER=2\n```")).toBe(false);
  });

  it("fewer than two key lines is not a block", () => {
    expect(isEnvStyleBlock("KEY=value")).toBe(false);
  });

  it("comments alone are not a block (no key lines)", () => {
    expect(isEnvStyleBlock("# just comments\n# no keys at all")).toBe(false);
  });
});

describe("splitFrontMatter", () => {
  it("splits a simple block: front between the fences, body after them", () => {
    expect(splitFrontMatter("---\ntitle: x\n---\n\n# H")).toEqual({
      front: "title: x",
      body: "\n# H",
    });
  });

  it("no opening fence: null + the whole text", () => {
    const text = "# Just a doc\n\nSome text.";
    expect(splitFrontMatter(text)).toEqual({ front: null, body: text });
  });

  it("an unclosed --- block is not front matter: null + the whole text", () => {
    const text = "---\ntitle: x\nnever closes";
    expect(splitFrontMatter(text)).toEqual({ front: null, body: text });
  });

  it("empty front (fences directly on each other) reads as null", () => {
    expect(splitFrontMatter("---\n---\n# H")).toEqual({ front: null, body: "# H" });
  });

  it("preserves a CRLF body byte-exact (\\r inside lines survives)", () => {
    expect(splitFrontMatter("---\r\ntitle: x\r\n---\r\nline one\r\nline two\r")).toEqual({
      front: "title: x\r",
      body: "line one\r\nline two\r",
    });
  });

  it("a --- line after a paragraph is not an opening fence", () => {
    const text = "Some intro\n---\nmore text";
    expect(splitFrontMatter(text)).toEqual({ front: null, body: text });
  });

  it("the closing fence may be padded (a line that trims to ---)", () => {
    expect(splitFrontMatter("---\ntitle: x\n  ---  \nbody")).toEqual({
      front: "title: x",
      body: "body",
    });
  });
});
