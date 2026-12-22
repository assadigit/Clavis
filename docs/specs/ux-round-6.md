# Clavis UX Round 6 — the owner's ten-ask round (SPEC)

**Date:** 2026-12-22 · **Repo:** `assadigit/Clavis` (desktop, primary) + `assadigit/Clavis-mobile` (the applicable mirrors)
**Provenance:** the owner's message with ten asks + five screenshots (`fffs.png`, `nnn.png`, `b.png`, `g.png`, `hhhhhhhhh.png`, analyzed; the PNGs stay OUT of git per the standing convention — the findings live in this spec).
**Status:** spec only — the round is BUILT AND FLOWN by a future session from this document. Open the round per the repo's standing convention (audit first, then build; read `AGENTS.md` before touching anything).

**The next session's opening steps:** (1) read `AGENTS.md` + the latest `DECISIONS.md`/`HANDOFF.md` entries to learn the current § and gate numbers; (2) take BEFORE captures of every surface this spec names (the manager tree row, the document panel, the editor toolbar, the note section, the search row, the button families — both themes); (3) build the asks in the order below (A4's panel rework is the riskiest; A9/A10's string sweeps are mechanical); (4) run the full gate set; (5) ledger + flight per the release section.

---

## Round summary

| # | Ask (the owner's words, compressed) | Primary surface | Mobile |
|---|---|---|---|
| A1 | copy icon → conventional (two overlapping squares), ~20 % bigger | tree row's instant-copy (manager main view) | audit the copy glyph |
| A2 | remove "document · 721 chars" even on hover | tree row meta | likely N/A |
| A3 | editor options in ONE row, never two | rich-text editor toolbar | audit the sheet toolbar |
| A4 | stats behind the heading (lighter, lower opacity); Plain/Rich next to Full editor; Full editor gets a border; Secret below the editor | document panel + group editor heading | layout differs — own audit |
| A5 | remove the "Rich text — formatting is kept…" helper text | document panel (two render spots) | the string exists — mirror |
| A6 | every button gets a border (Cancel included — make sure ALL have it) | all `Btn` variants, both themes | audit the phone's buttons |
| A7 | optional note container only when it has content; otherwise behind a toggle | note field (inline editor) | audit the note field |
| A8 | long documents: max 300 characters inline; full text only in Full editor | document panel | audit the doc view |
| A9 | "Value" keyword → "Content" | item editor / value field labels (en+fa) | mirror the rename |
| A10 | search placeholder "search @ # …" → just "Search" | manager search box | phone's placeholder already simple — owner's call |

---

## A1 — the copy glyph goes conventional, and ~20 % bigger

**Today:** the instant-copy affordance renders lucide `ClipboardCopy` (a clipboard glyph) at `size="sm"` (`var(--text-md)`) in three places:
- `frontend/src/components/clavis/entry-list/entry-list-row.tsx:51,477` — the tree row's copy button (the owner's "main view" screenshot);
- `frontend/src/components/clavis/editors/copy-text-button.tsx:21,84` — the detail bar's icon-only Copy;
- `frontend/src/components/clavis/popup/rows.tsx:46,505` — the popup's per-row copy.

**Change:** swap the glyph to lucide `Copy` — the conventional "squares inside each other" — in **all three** (one family, one swap, no half-changed surfaces), keeping the `Check` ✓-beat feedback state unchanged. The glyph renders **~20 % larger** than today: the icon box must measure 1.15–1.25× the previous rendered size on all three surfaces. Implement inside the token system (`frontend/src/components/clavis/icons.tsx:13-18` — the `SIZES` map is token-derived; add a size step or a derived token; **no hard-coded px**, the token lint enforces this).

**Acceptance:** all three surfaces show the new glyph at the bigger size; the copied-✓ beat, aria labels (`t.listRow.copyAria*`) and tooltips untouched; both themes captured; a pin asserting the glyph component + the size token wiring.

## A2 — "document · N chars" dies everywhere, hover included

**Today:** the tree row's meta line — `t.listRow.docCount`: ``document · ${chars} chars`` (`frontend/src/lib/clavis/locales/en.ts:72`, the `fa.ts` sibling) — rides inline after the name, hover-whispered per U49/U58.

**Change:** the per-item character meta is **removed entirely** — not rendered at idle, not on hover, not on selection. The meta span and its whisper styling die; the row keeps its one-line 36 px shape and the shared chip / folder count (see Open questions #3 — the folder rows' "· N entries" count is **not** in this ask and stays by default).

**Acceptance:** no "document ·" or "chars" text anywhere in a tree row in any state; row height and alignment unchanged; the U49/U58-era pins that assert the meta are reworked in place (recorded supersessions); `en.ts`/`fa.ts` keys retired per the string-lint rules; captures at idle + hover.

## A3 — the editor options: ONE row, never two

**Today:** the rich-text toolbar (`frontend/src/components/clavis/editors/rich-text-editor.tsx` — B/I/U/S, the three aligns, the two lists, the emoji trigger, `undo`/`redo`/`removeFormat` at lines 87–89) **wraps onto a second row** at the inline panel's width (the owner's `nnn.png`/`b.png`: the emoji/undo/redo/eraser cluster falls to row 2).

**Change:** the toolbar renders as a **single non-wrapping row** — `flex-wrap: nowrap` enforced, compacted paddings/gaps/icon steps so every control fits and stays reachable at the detail column's minimum supported width. Nothing is removed — all controls stay. The emoji popover anchoring (§120's above/below flip) must stay correct on the compacted toolbar.

**Acceptance:** at the narrowest supported detail column AND wide, the toolbar is one row with all controls visible/reachable (no clipping, no scroll-hidden tools); popover anchors still open on the right side; captures at narrow + wide; a pin asserting the nowrap + the full control count in one row.

## A4 — the document panel rework (four moves, one panel)

**Today** (`frontend/src/components/clavis/group-editor/document-panel.tsx`): the stats row is a `glass-row` with `FileText` + `t.doc.stats(docChars, docLines)` ("721 characters · 30 lines") at the left and the `DocModeToggle` (Plain/Rich) at its right end (~lines 181–200); the Secret `Toggle` sits ABOVE the editor (~lines 202–208); the Full editor `Btn` is `variant="ghost"` — borderless (~lines 229–242); the editor (`TextArea`/`RichTextEditor`, `rows={12}`) follows; the Save/Cancel row is last.

**Change, four moves:**
1. **The stats go behind the heading.** The "N characters · M lines" meta leaves the panel's glass-row and rides the **group editor's heading line** — the `InlineTitle` cluster (`frontend/src/components/clavis/group-editor.tsx:407`), trailing the title on the same row as metadata: smaller (`--text-xs` family), **lighter weight and reduced opacity** (the whisper family — noticeably dimmer than the title, both themes), never a second line. The stats glass-row dies.
2. **Plain/Rich moves next to Full editor.** The `DocModeToggle` joins the Full editor button on ONE options row above the editor (they are both editor-scoped controls; the row reads `[Plain text | Rich text] [⤢ Full editor]`).
3. **Full editor gets a border.** The button leaves `ghost` for the **glass/outline family** — a visible hairline border in both themes, styled like the detail-bar's outlined Copy (v1.36.0's treatment). It keeps its icon, verb, privacy seam and title.
4. **The Secret toggle moves below the editor.** It renders directly UNDER the editor area (between the editor and the Save/Cancel row), keeping its label + `docSecretNote` caption and its `updateGroup` verb.

**Resulting panel order:** heading (title + dim stats) → options row (mode pair + bordered Full editor) → the one-row toolbar (A3) → the editor → Secret toggle → Save/Cancel.

**Acceptance:** the heading line carries title + trailing stats on one line, stats clearly dimmer; the options row holds the mode pair + bordered Full editor; the Secret toggle renders under the editor; both themes captured; axe gate green (the heading meta must not break the title's accessible name — keep the stats outside the title's aria); the pins for U38 (the mode switch's label-line home) and the U17/§161-era detail-bar pins reworked in place where the layout moved.

## A5 — the rich-text helper caption dies

**Today:** `t.doc.richHint` — "Rich text — formatting is kept in Clavis. 'Copy document' pastes plain text; 'Copy formatted' keeps the styling." (`en.ts:172`, `fa.ts:140`) — renders in TWO spots in `document-panel.tsx`: the panel-level hint row (~line 180, when the editor area does not render) and the `FieldHint` under the editor (~line 271, rich mode).

**Change:** the quoted sentence is removed from **both** render spots and the `doc.richHint` locale keys retire (en+fa) per the string-lint rules. **Scope default:** ONLY the quoted sentence dies. The plain-mode notes (`t.docPanel.storedVerbatim`, `t.docPanel.overwriteNote`) and the VALUE field's sibling caption (`value-field.tsx:156`, `t.valueField.richHint` — a different sentence) **stay** unless the owner confirms otherwise at round open (Open question #1).

**Acceptance:** the sentence appears nowhere in the UI (both themes, both modes); the two render spots render their remaining content correctly; string lint green; tests asserting the sentence updated; captures.

## A6 — every button gets a border

**Today:** `.clavis-btn-ghost` is transparent with **no border** (`frontend/src/globals.css:518-521`); the Cancel button (`document-panel.tsx:279`, `variant="ghost"`) and the strip-modal's ghost buttons render borderless; the filled variants (`primary` :455, `success` :479, `dangerSolid` :511, `danger` :498) and `glass` (:486) each need an audited border state.

**Change — the sweep:** every **labeled** action button in the app — every `Btn` variant (`primary`, `success`, `danger`, `dangerSolid`, `glass`, `ghost`) and any button-shaped link — renders a **visible border in both themes**: the filled variants get a tone-matched border (one step darker than their fill); `ghost` gains the hairline (the same family as `glass`'s outline). Produce the audit table as part of the round's ledger: every `Btn` render site (grep `<Btn`) with variant / border-before / border-after, both themes — the owner said "make sure ALL have it", so the table is the proof.

**Scope default (Open question #2):** the rule covers **labeled** buttons; icon-only affordances (the tree row's copy/star/expand, the toolbar glyphs — tools, not action buttons) stay borderless. If the owner wants those too, it is a one-line CSS extension after confirmation.

**Acceptance:** no labeled button renders borderless anywhere (manager, popup, modals, editors, menus' trigger buttons included in the audit table); the AA contrast gate stays green (borders are non-text UI — 3:1 against adjacent colors, WCAG 1.4.11); both themes captured for the Cancel, Full editor, strip-modal, and a representative set.

## A7 — the optional note hides behind a toggle when empty

**Today:** the inline note field (`frontend/src/components/clavis/editors/note-field.tsx`) always renders its label line + the compact textarea; the MODAL variant already has the U31 "Note · Optional" disclosure row.

**Change:** when the note has **no content** (no stored note AND no current draft), the inline editor renders the collapsed disclosure row (the modal's U31 shape: "Note · Optional" + chevron) instead of the always-open container; tapping it reveals the editor to write one. Once the note has content (stored or in-draft), the container renders expanded as today. The mode switch keeps its label-line home. Collapsing never discards an in-flight draft (a non-empty draft keeps the section open until saved or cleared).

**Acceptance:** empty note → one collapsed row, no textarea; content → today's container; the toggle round-trips (collapse → expand keeps the draft); pins for the empty/collapsed, the with-content, and the draft-preservation paths; captures.

## A8 — long documents cap at 300 characters inline

**Today:** the document panel renders the full document inline (`rows={12}` editor) — a long document makes the detail column very tall ("lots of scroll", the owner's words).

**Change:** when the stored document's **plain text** (the `richPlainText` of the rich doc, or the raw plain string) exceeds **300 characters**, the inline panel renders a **capped, read-only preview: the first 300 characters + an ellipsis** — no inline editing, no toolbar, no mode pair, no Save/Cancel for the long doc; the bordered Full editor button (A4) is the way to see and edit the whole document. Documents **≤ 300 characters** keep today's full inline editing unchanged. The heading's stats meta (A4) still reports the true full size. The strip-formatting guard and its modal apply only in editable mode.

**Threshold rule:** measured on the plain text, never on the rich HTML or the sentinel; locale number formatting does not affect the count.

**Acceptance:** a > 300-char document shows exactly ≤ 300 characters + "…" inline with no tall scroll, and everything visible in the Full editor (plain and rich docs both); a ≤ 300-char document edits inline exactly as today; the 300/301 boundary pinned on both sides; captures.

## A9 — "Value" → "Content"

**Today:** the label renders "Value" at `en.ts:215` (`editorFields.value`), `en.ts:240` (`fieldValuePlaceholder`), `en.ts:478` (`ariaLabel`); `fa.ts:175` renders "مقدار".

**Change:** every **user-facing** "Value" label, placeholder and aria label becomes **"Content"** (fa: **"محتوا"**) — the item editor's field label, the value field's label/placeholder/aria, and any other surface the sweep finds (column headers, empty states, tests' string assertions). Code identifiers (`ValueField`, `getValue`, the Go verbs) stay unchanged — only display strings move. Both locales, one sweep, the string lint + the fa seam walk prove it.

**Acceptance:** no user-facing "Value"/"مقدار" label remains anywhere in the UI (grep the locales for display uses; keep technical terms); tests updated; captures.

## A10 — the search placeholder becomes "Search"

**Today:** the manager's search box renders `t.search.placeholderTags` — "Search… (try #tag or @folder)" (`frontend/src/components/clavis/entry-list.tsx:388`; `en.ts` search section ~line 110) — the "search @ # …" the owner quoted.

**Change:** that placeholder becomes **"Search"** (fa: **"جستجو"**). The search's @/# semantics are untouched (this is wording only). **Scope default (Open question #5):** the scoped siblings — "Search trash…", the pickers' own search fields, the manage-items search — keep their words; the aria label keeps its descriptive sentence. The `placeholderTags` key is replaced/retired per the string-lint rules.

**Acceptance:** the manager's search box shows "Search" / "جستجو"; search behavior unchanged (scope hints, chips, match labels all still correct); captures.

---

## Mobile applicability (the `Clavis-mobile` repo — the applicable mirrors)

The phone round opens with its **own audit** per its standing convention (its own captures against its own baseline, never the desktop's), builds only what applies, and records its own DECISIONS entry + its own flight (the next lane after v0.36.0/vc42/bn42; gates: typecheck ×4, vitest, ESLint, token lint, AA 34/34, check:version). Per ask:

- **A1** — the phone's copy affordances (`CompactCopyButton` family — `packages/app/src/ui/EditorSheet.tsx`, `EntryDetail.tsx`; the glyph lives in the phone's icon set): if the phone renders the same clipboard-glyph family, mirror the conventional copy glyph + the size bump on the phone's own scale; if it already uses a different glyph, record the divergence and leave it (the owner's screenshot is the desktop's row).
- **A2** — the phone's rows do not carry the doc-chars meta (the tree shape is desktop-only) — expected **N/A**; the audit confirms and records it.
- **A3** — audit the EditorSheet's editor-options row(s): if any options row wraps to two, apply the same one-row rule on the phone's widths.
- **A4** — the phone's editor/detail layout differs (its own shapes); the audit decides which of the four moves map. Default: mirror only the *principles* the phone already shares (meta as dim trailing metadata, bordered buttons) — never a pixel-for-paste of the desktop panel.
- **A5** — **applies:** the phone carries the same sentence (`packages/strings/src/index.ts:74`, `packages/app/src/strings.ts:907`; the `richPlaceholder` sibling at :913 stays). Remove it wherever it renders under the phone's doc editor; same scope default (only the quoted sentence).
- **A6** — audit the phone's labeled buttons for the same borderless-ghost family; mirror the every-labeled-button-border rule within the phone's token system + its AA gate.
- **A7** — audit the phone's note field (if the phone renders an always-open empty note container, apply the hide-behind-a-toggle rule with the phone's own disclosure idiom).
- **A8** — audit the phone's document view: if the phone renders a long document in full with a tall scroll, apply the same 300-character cap + full-editor-only rule.
- **A9** — **applies:** the phone's editor carries the Value field; rename to Content/محتوا in `packages/strings` (+ the app strings mirror), same sweep discipline.
- **A10** — the phone's placeholder is "Search Clavis…" (`packages/strings/src/index.ts:33`) — already simple and NOT the "@ #" wording the owner quoted; **default: unchanged** (flagged for the owner — if they want the desktop's plain "Search" on the phone too, it is a two-line change).

Anything the audit marks N/A gets recorded as such in the phone's ledger — no silent skips.

---

## Process, gates, release

- **Audit-first:** BEFORE captures of every named surface, both themes, before any code (the standing convention; the owner's five screenshots stay out of git).
- **Strings:** every change en+fa; the fa seam walk; the string lint stays green; superseded keys retired per the repo's rules.
- **Desktop gates (the exact stamped tree):** `tsc`+`vite` build, vitest (678/678 → grows with the new pins), `lint:tokens`, `check:contrast` (53/53 — the border pairs join the audit), string lint, zero Go files beyond any stamp constant (CI's Windows leg covers the Go gates).
- **Pins:** new suites for A1 (glyph+size), A3 (one row), A4 (panel order/heading meta), A6 (the border sweep table as assertions), A7 (disclosure paths), A8 (300/301 boundary); the superseded U38/U49/U58/U31/U17-era pins reworked in place per the §138 convention.
- **Desktop flight:** the five-place version stamp (`app.go` AppVersion, `clavis.nsi` VERSION, winres file/product version, `types.ts` APP_VERSION — the tag the fifth) via the §125 byte-safe pattern → **v1.37.0**; CI green; annotated tag; Release workflow; both installers re-downloaded and byte-verified against GitHub's digests; `releases/latest` → v1.37.0; release notes in the owner's voice carrying the what's-new + the device checklist (the spot checks: the new copy glyph + size, the clean rows, the one-row toolbar, the panel order, the bordered buttons, the capped long-doc preview, the Content label, the Search placeholder) + the honest notes (any contrast trades the borders introduce, the 300-char preview's read-only nature).
- **Ledger:** the round's DECISIONS entry (the next § in sequence — read `DECISIONS.md`'s tail for the number), the HANDOFF session block, the CHANGELOG entry, the BUILD_LOG close.

## Open questions — defaults chosen, confirm at round open

1. **A5's siblings** (the plain-mode notes + the VALUE field's `richHint`): default **stay**. Remove too only on the owner's confirm.
2. **A6's icon-only exclusion** (row copy/star/expand, toolbar glyphs): default **excluded** from the border rule. One-line CSS extension if the owner wants them bordered too.
3. **A2's folder count** ("· N entries"): default **stays** (not in the ask).
4. **A8's threshold:** default = **plain-text 300**, the inline preview **read-only**; ≤ 300 keeps inline editing.
5. **A10's scoped placeholders** (trash, pickers, manage-items, the phone's "Search Clavis…"): default **unchanged**.

The defaults are the spec's instructions to the building session; the owner's answer at round open overrides any of them — record the answer either way.
