/**
 * CLAVIS — the Markdown document's view switch (docs/specs/
 * markdown-import-and-preview.md §5, session S2; DECISIONS §217): the side
 * panel's [Preview | Source] pair and the full editor's [Edit | Preview]
 * pair (D2: "Edit is raw text, Preview is styled"). One dumb control in
 * the DocModeToggle's own shape (editors/doc-mode-toggle.tsx) — the quiet
 * segmented .clavis-mode-group radiogroup — so both seats share one seam.
 *
 * The pair prop picks the halves AND their order: the panel reads
 * [Preview | Source] (the preview half first), the full editor reads
 * [Edit | Preview] (the preview half second). Over-limit documents pass
 * altPreviewLabel (t.markdown.showPreview) so the preview half speaks §6's
 * "Show preview" affordance instead of the plain "Preview" label — one
 * control, no dual paths.
 *
 * The view is display state owned by the caller; nothing here ever touches
 * the draft's bytes (D4: styling is display only, and D2: switching never
 * changes or saves the text).
 */
"use client";

import { useStrings } from "@/lib/clavis/i18n";
import type { JSX } from "react";

/** The side panel's pair (§5: "A Preview | Source switch, Preview by
 *  default, beside the Full editor button"). */
export type MdPanelView = "preview" | "source";
/** The full editor's pair (§5: "Edit | Preview switch"; D5: opens on
 *  Preview for a Markdown document). */
export type MdEditorView = "edit" | "preview";

/** The union of the two pairs' halves (the "preview" half is shared). */
export type MdViewValue = MdPanelView | MdEditorView;

export function MdViewToggle<V extends MdViewValue>({
  view,
  onChange,
  pair,
  disabled,
  altPreviewLabel,
}: {
  view: V;
  onChange: (view: V) => void;
  pair: "panelView" | "editorView";
  disabled?: boolean;
  /** The over-limit case (§6: "above a tested size, open in Source with a
   *  'Show preview' button") — replaces the preview half's label. */
  altPreviewLabel?: string;
}): JSX.Element {
  const t = useStrings();
  const previewLabel = altPreviewLabel ?? t.markdown.preview;
  /* The pair picks the halves and their ORDER: the panel reads
     [Preview | Source], the full editor reads [Edit | Preview]. */
  const halves: { value: MdViewValue; label: string }[] =
    pair === "panelView"
      ? [
          { value: "preview", label: previewLabel },
          { value: "source", label: t.markdown.source },
        ]
      : [
          { value: "edit", label: t.markdown.edit },
          { value: "preview", label: previewLabel },
        ];
  return (
    <div
      className="clavis-mode-group"
      role="radiogroup"
      aria-label={pair === "panelView" ? t.markdown.panelViewAria : t.markdown.editorViewAria}
    >
      {halves.map((half) => (
        <button
          key={half.value}
          type="button"
          role="radio"
          aria-checked={view === half.value}
          disabled={disabled}
          /* Sound despite the cast: the pair only ever offers its own two
             halves, and the caller's V is exactly those halves (the
             overload-free generic cannot express "V = this pair's halves"). */
          onClick={() => onChange(half.value as V)}
          className="clavis-btn clavis-btn-ghost clavis-mode"
        >
          <span className="clavis-btn-label">{half.label}</span>
        </button>
      ))}
    </div>
  );
}
