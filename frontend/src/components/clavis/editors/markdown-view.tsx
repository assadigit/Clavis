/**
 * CLAVIS — the styled Markdown view (docs/specs/markdown-import-and-preview.md
 * §6, session S2; DECISIONS §217). One display-only renderer for a document's
 * bytes: headings, bold/italic/strikethrough, ordered, unordered and task
 * lists, quotes, tables, inline code, fenced code (monospace, scrolls
 * sideways, its own copy button), horizontal rules — and the leading front
 * matter as a quiet "Properties" box above the rendered body. The stored text
 * is NEVER converted or rewritten (the spec's D4: styling is display only);
 * this component is pure paint over the bytes the caller hands it, and it
 * never caps its own height — the caller owns the scroll container (spec §5).
 *
 * THE RENDERER STACK (pinned, DECISIONS §217): react-markdown 10.1.0 +
 * remark-gfm 4.0.1 (tables, task lists, strikethrough) + remark-breaks 4.0.0
 * (single line breaks render as line breaks).
 *
 * THE TWO SAFETY RULES, PROBED BEFORE THIS FILE EXISTED (verified by running
 * the exact pinned stack, DECISIONS §217 — do not re-derive):
 *  - NO rehype-raw, EVER. Without it, raw XML-style tags (<instructions>…)
 *    arrive as VISIBLE ESCAPED TEXT — the spec's "prompts depend on this".
 *    react-markdown itself does the escaping; nothing here escapes anything
 *    on its own, and dangerouslySetInnerHTML never appears.
 *  - NO network. The `img` and `a` overrides below emit quiet text stand-ins
 *    (never an element, so no image is fetched and no anchor can navigate),
 *    and the urlTransform empties every url attribute it sees. One measured
 *    deviation from the lead's `urlTransform={() => ""}` sketch: the
 *    transform runs BEFORE the components render, so an emptied href would
 *    blank the very address the spec orders links to SHOW (§6: "links show
 *    their address") — probed: under the empty transform the `a` component
 *    receives href="". The href alone therefore passes through; it only ever
 *    feeds the muted text stand-in, and because no <a> element exists nothing
 *    can navigate or fetch. Every other url attribute (src, srcset, poster,
 *    …) still empties.
 *
 * Front matter (§6): the leading `---` block from splitFrontMatter()
 * (./markdown-detect — the detection layer's public contract, DECISIONS
 * §217). `front` renders as the quiet Properties box; `body` is the
 * byte-exact rest that goes through ReactMarkdown.
 */
"use client";

import { isValidElement, useMemo, type JSX, type ReactNode } from "react";
import ReactMarkdown from "react-markdown";
import type { Components } from "react-markdown";
import remarkBreaks from "remark-breaks";
import remarkGfm from "remark-gfm";
import { useStrings } from "@/lib/clavis/i18n";
import type { CallFn } from "@/lib/clavis/client";
import { splitFrontMatter } from "./markdown-detect";
import { CopyTextButton } from "./copy-text-button";
import "./markdown-view.css";

/**
 * The no-network URL gate (see the header). One exception, measured: href
 * passes through so the link stand-in can show the address — no anchor
 * element ever exists to carry it anywhere.
 */
function markdownUrlTransform(url: string, key: string): string {
  return key === "href" ? url : "";
}

/** The raw text inside a rendered node — a recursive walk over the React
 *  children (strings, arrays, element `.props.children`). The fenced code
 *  block's copy button needs the RAW CODE TEXT, byte-exact, not a re-join of
 *  whatever styling the renderer applied. */
function childText(node: ReactNode): string {
  if (node === null || node === undefined || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(childText).join("");
  if (isValidElement(node)) return childText((node.props as { children?: ReactNode }).children);
  return "";
}

export function MarkdownView({ text, call, className }: { text: string; call?: CallFn; className?: string }): JSX.Element {
  const t = useStrings();
  const { front, body } = splitFrontMatter(text);

  /* The components map closes over `call` and the locale strings, so it is
     rebuilt only when those change. react-markdown hands every component a
     hast `node` prop — it is destructured off below and NEVER spread onto a
     DOM element (spreading it would leak a non-DOM prop to React). */
  const components = useMemo<Components>(() => {
    /* Every BLOCK element rides dir="auto" so a Persian paragraph and an
       English paragraph each lay out from their own first strong rune
       (§6: "each block uses dir=auto"). Code blocks are always ltr (below). */
    const map: Components = {
      p: ({ node, children, ...rest }) => (
        <p {...rest} dir="auto">{children}</p>
      ),
      h1: ({ node, children, ...rest }) => (
        <h1 {...rest} dir="auto">{children}</h1>
      ),
      h2: ({ node, children, ...rest }) => (
        <h2 {...rest} dir="auto">{children}</h2>
      ),
      h3: ({ node, children, ...rest }) => (
        <h3 {...rest} dir="auto">{children}</h3>
      ),
      h4: ({ node, children, ...rest }) => (
        <h4 {...rest} dir="auto">{children}</h4>
      ),
      h5: ({ node, children, ...rest }) => (
        <h5 {...rest} dir="auto">{children}</h5>
      ),
      h6: ({ node, children, ...rest }) => (
        <h6 {...rest} dir="auto">{children}</h6>
      ),
      ul: ({ node, children, ...rest }) => (
        <ul {...rest} dir="auto">{children}</ul>
      ),
      ol: ({ node, children, ...rest }) => (
        <ol {...rest} dir="auto">{children}</ol>
      ),
      blockquote: ({ node, children, ...rest }) => (
        <blockquote {...rest} dir="auto">{children}</blockquote>
      ),
      table: ({ node, children, ...rest }) => (
        <table {...rest} dir="auto">{children}</table>
      ),
      li: ({ node, children, ...rest }) => (
        <li {...rest} dir="auto">{children}</li>
      ),

      /* Fenced code — ALWAYS left-to-right (even inside a Persian document),
         monospace, scrolling sideways. The wrapper (not the scrolling pre)
         anchors the block's own copy button at the top-end corner so it
         stays pinned while the code scrolls under it; the button rides the
         caller's call() seam via CopyTextButton and only exists when the
         caller passed a call (the read-only panel has none). The copied
         payload is the block's RAW CODE TEXT, byte-exact. */
      pre: ({ node, children, ...rest }) => (
        <div className="clavis-md-code">
          {call ? (
            <CopyTextButton
              call={call}
              text={childText(children)}
              secret={false}
              label={t.markdown.copyCode}
              copiedLabel={t.markdown.copiedCode}
              title={t.markdown.copyCode}
              className="clavis-md-code-copy"
            />
          ) : null}
          <pre {...rest} dir="ltr">{children}</pre>
        </div>
      ),

      /* Images — NO img element, NO fetch: just the quiet stand-in
         "[image]" / "[image: the alt words]" (§6: "images show their alt
         text"). No img element means no image resource is ever declared —
         and no <link rel="preload"> can be emitted for one either. */
      img: ({ alt }) => (
        <span className="clavis-md-img">[{t.markdown.image}{alt ? `: ${alt}` : ""}]</span>
      ),

      /* Links — NO anchor element, NO navigation: the link's children, then
         the address in muted parentheses (§6: "links show their address and
         do not navigate the app"). A bare autolink's children already ARE
         the address — the parenthetical is skipped so it is not printed
         twice. */
      a: ({ children, href }) => {
        const address = href ?? "";
        const shown = childText(children);
        return (
          <span className="clavis-md-link">
            {children}
            {address && shown !== address ? <span className="clavis-md-addr"> ({address})</span> : null}
          </span>
        );
      },
    };
    return map;
  }, [call, t]);

  return (
    <div className={`clavis-md${className ? " " + className : ""}`}>
      {/* The quiet front-matter Properties box — only when the document
          carries one (skip when front is null/empty). The raw lines ride a
          mono box, left-to-right like code: front matter is machine syntax
          (title: …), not prose. */}
      {front ? (
        <section className="clavis-md-front">
          <div className="clavis-md-front-label">{t.markdown.properties}</div>
          <pre className="clavis-md-front-box" dir="ltr">{front}</pre>
        </section>
      ) : null}
      <ReactMarkdown remarkPlugins={[remarkGfm, remarkBreaks]} urlTransform={markdownUrlTransform} components={components}>
        {body}
      </ReactMarkdown>
    </div>
  );
}
