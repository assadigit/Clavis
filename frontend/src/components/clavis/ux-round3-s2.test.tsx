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
import { describe, expect, it } from "vitest";
import { render } from "@testing-library/react";
import { TextArea, TextInput } from "./ui-bits";
import { MemberRowBody } from "./ui/member-row";
import { ValueField } from "./editors/value-field";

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
    /* The byte-exact document editors (panel + full) and the create-mode
       dotenv/doc paste surfaces keep the mono TextArea — the §129 W6
       documented parity (the document editor keeps mono). */
    for (const rel of [
      "src/components/clavis/group-editor/document-panel.tsx",
      "src/components/clavis/group-editor/document-full-editor.tsx",
    ]) {
      const s = await read(rel);
      expect(s.includes('font="mono"'), `${rel} lost its mono seam`).toBe(true);
    }
    const groupEditor = await read("src/components/clavis/group-editor.tsx");
    expect(groupEditor.match(/font="mono"/g)?.length).toBe(2); /* dotenv + doc paste */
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
    const [iUi, iMono, iValue, tUi, tMono, tValue] = [...container.querySelectorAll("input, textarea")];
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
