## Session 2026-12-19 — UX Round 3 S3 "fluid layout & the active palette" COMPLETE (U26 the pastel active modes, U24 the favorited star's pastel blue, U25 the resizable columns) — the round's third build session done; the columns answer to the user and the active states read professional

**Goal (written before coding, AGENTS §2.6):** run UX Round 3's third build session per `docs/specs/ux-round-3.md` §4 S3 (with §3.3, §3.4, §3.5) and the audit's §3/§4/§5 blocks — **M1 (U26, the active-state pastel blue):** new tokens in one brand hue per theme (`--color-active-soft` surface fill, `--color-active-soft-strong` hover, the on-active text pair; tinted, desaturated, lighter than brand-600) and the MODES switch to it: the Settings tabs, the shortcut preset chips, the shortcutOpens pair, the language selector, the category-select active options, the DocModeToggle pressed state, the favorite star fill (the M2 seam); high-impact CTAs, accent text, the selected-row bar and focus rings KEEP the main blue (selection is not a mode); every new pair lands in `check:contrast` (text 4.5:1, the star's non-text 3:1) and the count grows from 45. **M2 (U24, the star):** the favorited star's fill swaps from `--color-accent-text` to the round's pastel active token at entry-list-row.tsx:355 — both themes, the fill mechanism itself stays (the §143 lucide fill trap). **M3 (U25, the resizable columns):** the sidebar/list boundary becomes a drag-resizable divider — a ~6px hit strip on the logical side (§120) with col-resize cursor, a centered GripVertical affordance on hover/focus + the §129 tooltip ("Drag to resize · double-click to reset"); pointer events (mouse/touch/pen, RTL auto-inverting) with live re-layout; keyboard ±8px arrows, Home/End = min/max; clamps sidebar 140–280 / list 240–560 with defaults exactly today's (the F-009 floor stands; a pin asserts no horizontal scroll at the 800px window min); persistence rides ADDITIVE per-device settings fields (`sidebarWidth`/`listWidth`, normalize defaults, old vaults clean, the ManagerBounds precedent — Go store + frontend, no schemaVersion bump); double-click resets both widths; the U7 two-word-name criterion re-measured at the new max. Rules: commit+push every verified sub-milestone; new keys en+fa, removed keys swept from both; never regress the §134 envelope, the popup suites, RTL/fa, the a11y gate, or S1+S2's pins (562 tests); the full gate set on the final tree; no version bump (v1.33.0 is S5's). VLM both themes (the drag mid-flight + the hover affordance + the RTL mirror, the tabs/presets/star in the new blue, the fa capture). If anything blocks a milestone, ship nothing for it and report honestly.

**Status: DONE — all three milestones, committed and pushed.** **M1 (92296fe)** — U26: the five-token pastel family (soft #D8E6FB/#2E4266, strong #C6D9F8/#3A5180, the on-active text pair brand-700/#C9DDFB + brand-800/#D3E2FC, icon #5B8AE4/#79A1E9) + the `.clavis-btn-active` variant carrying the MODES (tabs, preset chips, shortcutOpens, language, the category select's aria-selected row + its Check inheriting, the DocModeToggle's pressed half); primary CTAs/accent text/the selected-row bar/focus rings keep the main blue; +6 contrast pairs → **51/51** (the star's non-text 3:1 rides the large flag, now documented for WCAG 1.4.11). **M2 (1b53f11)** — U24: the star's fill + stroke swap to `--color-active-icon` (the §143 mechanism untouched — the fill prop only when set); the copy verb and the sidebar's Pin keep the accent blue (boundaries recorded); the U5/U8 pins reworked. **M3 (415355e)** — U25: two shared drag handles (sidebar|list owning sidebarWidth, list|detail owning listWidth), the ~6px zero-layout strip (negative inline margins over the border it straddles, §120 logical), the GripVertical chip on hover/focus/drag, the §129 tooltip (keys en+fa), role=separator + the clamp aria values, physical ±8px arrows (RTL-flipped) + Home/End; the logical pointer delta auto-inverts in RTL (pinned + live-proven: physical right in fa shrank 224→140 at the clamp); live re-layout through the manager's state with userSelect-none mid-drag. **Defaults 224/416 — the spec's 168/312 was an arithmetic slip** (a 24px space-6 gloss over the real 32px; today's real widths are 224/416 and F-009's own verdict is 416 — DECISIONS §151 records the correction). The 800px contract holds by construction (list flex-shrink toward its 240 floor + the detail's new 160 floor token; 280+240+160 = 680 ≤ 800) — **verified live at the worst case** (both maxed at an 800 viewport: 280+360+160 = 800 exactly, scrollWidth = clientWidth, no horizontal scroll) and U7's two-word name re-measured at the 560 max (w=need=103, untruncated). Persistence: additive per-device `sidebarWidth`/`listWidth` (omitempty 0-default, normalize clamps on load, the patch clamps on write, the reset writes 0s and the keys DROP — old vaults byte-clean, no schemaVersion bump; +3 store pins +1 dispatch pin, gofmt/vet/test 9/9 incl. GOOS=windows); the 400ms debounced beat reads a latest-ref (the caught stale-closure bug). The axe region rule caught the naked handles between landmarks — the manager's column row became `role=main` (the markup cause, the S1 banner lesson). **Gates on the final tree:** tsc+vite clean, vitest **590/590** (was 562, +28), token lint clean, contrast **51/51**, string lint **100/0**; Go green (host + Windows vet). No version bump — **v1.33.0 is S5's**. VLM captures in `docs/assets/2026-12-19-s3-*` (the drag mid-flight light/dark/fa-RTL, the hover affordance light/dark, the 800px maxed contract, the list at its 560 max, the tabs/presets dark + fa-RTL + light-fa — the pastel active tab + the grip chip confirmed; the star's "a touch saturated" read is the 3:1 non-text floor working, honestly noted). **Known issues at the session's close:** (1) the sidebar's pinned-folder PIN still fills accent blue (the spec named the star only — a matching pastel is a follow-up ask); (2) the light-theme M1/M2 captures landed in the fa locale (EN rendering pinned at the DOM level); (3) the standing pre-existing levers unchanged (the §144 trailing-count width budget, the §145 snippet eligibility — both are S4's row and compound with U25's fluid widths; the mobile's iconName catch-up §142; the CMD-window live confirmation). Credentials for the pushes: used, not stored.

**Next session:** UX Round 3's S4 — the Obsidian search (U33 — the deliberate §134 widening to secret + document-group snippets, the two-line rows in manager + popup, the §144 squeeze fixed; re-VLM the squeeze at default AND max list width) per `docs/specs/ux-round-3.md` §4 S4 (with §3.12 and the audit's §12); the copy-ready prompt is at the end of this session's report.

## Session 2026-12-20 — UX Round 3 S2 "the editing surfaces" COMPLETE (U28 the de-styled paste, U27 the modern value font, U29 the document group's direct mini editor) — the round's second build session done; what you paste arrives clean, what you read is modern, and document groups edit in place

**Goal (written before coding, AGENTS §2.6):** run UX Round 3's second build session per `docs/specs/ux-round-3.md` §4 S2 (with §3.6, §3.7, §3.8) and the audit's §6/§7/§8/§13 blocks — **M1 (U28, the paste boundary):** one `onPaste` on the shared `RichTextEditor` (rich-text-editor.tsx) — `preventDefault()`, read `text/plain` from the clipboard, insert via `execCommand("insertText")` so the paste inherits the editor's formatting context and every source style (colors, backgrounds, fonts, the dark-mode spans) dies at the boundary; ONE component heals every rich surface (inline + modal value, both note variants, the document editor); plain textareas strip natively (no change); jsdom paste pins (events carrying `text/html` + `text/plain` payloads — only plain lands, the change still emits through `onChange`); VLM both themes (a styled HTML paste landing clean). **M2 (U27, the value font):** a new `--font-value` token (the modern UI chain — the `--font-ui` mirror with Vazirmatn in the U16 position, plus the fa-locale Vazirmatn-first override) replaces `--font-mono` at every user-facing VALUE site (value-field.tsx:107,130, the custom field value inputs, member-row.tsx:44 — plus the same rule's remaining value-preview seams: the popup row preview, the group member row's shown value, the manage-items candidate preview, the shared-duplicates masked last-4, the manual-copy modal's text) — mono survives only in non-value seams (paths, filenames, folder chips, the dotenv syntax hint, the document editors' plain mode); Farsi values render Vazirmatn exactly as today; VLM both themes + a fa value capture. **M3 (U29, the document panel):** the `DocumentPanel` opens with its editor VISIBLE — the fetch-on-open becomes the panel's own mount effect (request-id guarded), the toolbar + editor render immediately, save/cancel right under it, the "Edit document" ghost reveal RETIRED; an EMPTY document group opens ready to paste (cursor waiting, placeholder visible); the §57 mode toggle + the byte-exact save contract untouched; the reveal-button tests rework; `docPanel.editDocument` + `docPanel.replaceDocument` swept from BOTH dictionaries. Rules: commit+push every verified sub-milestone; new keys en+fa (none expected — watch for any), removed keys swept from both; never regress the §134 envelope, the popup suites, RTL/fa, the a11y gate, or S1's new pins (the confirm modal, the leave guard, the sticky footers, 544 tests); the full gate set on the final tree (the v1.32.0 baseline: tsc+vite, vitest 544/544 growing, lint:tokens, contrast 45/45, string lint 98/0 — the count double-walks the scan roots per §147); no Go changes and no version bump this session (v1.33.0 is S5's). VLM-capture both themes (the clean paste, values in the new font, the document editor open on selection; fa/RTL where relevant). If anything blocks a milestone, ship nothing for it and report honestly.

**Status: DONE — all three milestones, committed and pushed, CI green on the first and final pushes (the M2 push's CI wobble and its fix are recorded below).** **M1 (adedc6d)** — U28: the one `onPaste` (preventDefault always — even a text/plain-less clipboard, so Chromium's verbatim-HTML and image paste die at the boundary; `insertText` inserts the words inside the editor's own formatting context — a bold caret pastes bold; the disabled editor returns before preventDefault). One component heals every rich surface (the inline + modal value, both note variants, the document editor); plain textareas strip natively; +5 jsdom pins (only plain rides `insertText`, the change still emits through `onChange`, the no-plain clipboard eats the default and inserts nothing, the multi-line payload, the disabled no-op). Live-verified through the dev harness: a synthetic dark-mode HTML paste dispatched on the note editor lands DOM-clean (`innerHTML` inspected: zero spans, zero inline styles) and pixel-clean in both themes (`docs/assets/2026-12-20-s2-u28-*`), zero page errors. **M2 (3e5c21a)** — U27: `--font-value` (the `--font-ui` mirror, Vazirmatn in the U16 position) + `.t-value` + the tri-state `font` prop on TextInput/TextArea (ui | mono | value) replace `--font-mono` at EVERY user-facing value site: value-field.tsx:107,130 (the masked display + the plain mode), the custom field value inputs, the quick-add value input, member-row.tsx:44 — PLUS the value-preview seams the spec's rule names but its list elides (the popup row preview, the group member row's shown value, the manage-items candidate preview, the shared-duplicates masked last-4, the manual-copy modal's text). The mono survivors are exactly the non-value seams (pinned by name in `ux-round3-s2.test.tsx`): the byte-exact document editors (§129 W6 parity), the create-mode dotenv/doc paste areas, the settings paths/filenames, the vault-manage folder chip, the env syntax hint + key chips. The fa locale swaps `--font-value` to the Vazirmatn-first chain (the `--font-ui` rule — no family flash); Farsi values render Vazirmatn exactly as today — proven live by a width probe (the chain's pure-Arabic run measures byte-identically to pure Vazirmatn Variable). +8 pins (the CRLF-proof token chain + fa override + class, the sweep + survivors, the plumbing, the value field's plain + masked DOM, the member row line). VLM both themes + fa-RTL (`docs/assets/2026-12-20-s2-u27-*`): the Farsi value reads proportional modern sans (not the DOS-look mono), rounded Vazirmatn-class in the English UI; the fa UI's chrome + values share one face. **M3 (174a4a2)** — U29: the fetch is the panel's own MOUNT effect (request-id guarded; the manager's `key={id-updatedAt}` remount re-runs it on every group change and every save, so the baseline stays honest); the toolbar + editor + save/cancel render immediately (read-only shows the editor disabled with its content, no action row); the reveal button + the `editing` state are GONE (`docPanel.editDocument` + `docPanel.replaceDocument` swept from both dictionaries); the §56 launch keeps its exact semantics (the carry moves the session up, the inline panel resets to baseline — now visible as edit-in-place); the §57 mode toggle + the byte-exact save contract untouched (the S7 tricky-bytes round-trip test rides on, minus the reveal click); an EMPTY document group opens ready to paste (autoFocus only when empty and not read-only — jsdom-pinned; the live-harness case is unreachable because the store refuses creating/saving empty documents, honestly noted); a FAILED fetch degrades to the reveal era's closed panel (Copy/stats/toggle + the stored hint), never a dead editor. +4 U29 pins, the S7 hint-dedupe rework (pinned both ways: loaded → the editor's own hint only; failed → the stored hint returns), and the reveal-era tests reworked (the hand-off, the dual-mode trio, the byte-exact round-trip, the manager full-editor flow). VLM both themes (`docs/assets/2026-12-20-s2-u29-*`): the editor + Save/Cancel + the Full editor launch render on selection with the pencil gone — verified live at the DOM level too; zero page errors. **Gates on the final tree:** tsc+vite clean, vitest **562/562** (was 544, +18: +5 paste, +8 font, +5 doc-panel — the hint-dedupe suite doubled), token lint clean, contrast **45/45**, string lint **98/0**; zero Go changes (the Go tree byte-identical to v1.32.0's — CI's Go matrix green on every green push). No version bump, no release — session 2 of 5; **v1.33.0 is S5's**. DECISIONS §150 records the session's calls (the paste-boundary rules, the value-font scope + the fa swap + the width-prove, the mono survivors, the mount-fetch shape, the Cancel-resets semantics, the empty-doc honesty, the CI-wobble lesson). **Known issues at the session's close:** (1) the M2 push's CI caught type errors in the new test file (the local build gate ran before the file was written — the fix landed in M3's commit and the final tree's CI is green; the process lesson is recorded in §150); (2) a dirty DOCUMENT draft is still discarded silently when a group FIELD changes (the secret toggle/rename bumps updatedAt → the remount) — parity with today's editing-mode behavior, recorded in §150 beside §149's create-form and view-switch boundaries; (3) the standing pre-existing levers unchanged (the §144 trailing-count width budget, the §145 snippet eligibility, the mobile's iconName catch-up §142, the CMD-window live confirmation pending the owner's machine, the mirrored-chevron sweep). Credentials for the pushes: used, not stored.

**Next session:** UX Round 3's S3 — fluid layout & the active palette (U25 the resizable columns, U26 the pastel active modes, U24 the favorited star's blue fill) per `docs/specs/ux-round-3.md` §4 S3 (with §3.3/§3.4/§3.5 and the audit's §3/§4/§5); the copy-ready prompt is at the end of this session's report.

## Session 2026-12-19 — UX Round 3 S1 "the editor form & its save flow" COMPLETE (U22 the Advanced/Key removal, U31 the modal's collapsed Note, U30 the big pinned Save, U23 the save-confirm modal + the inline dirty-leave guard) — the round's first build session done; the audit's silent-discard hole closed

**Goal (written before coding, AGENTS §2.6):** run UX Round 3's first build session per `docs/specs/ux-round-3.md` §4 S1 (with §3.1, §3.2, §3.9, §3.10) and the audit's §1/§2/§9/§10 blocks — **M1 (structure):** U22 — remove the Advanced disclosure and the Key input completely from item-editor.tsx (safe per audit §1: group copies and exports auto-key from the name — store.go:2068/2223; the vault keeps the `key` field, only the editing UI goes; sweep `editorFields.advanced` + `editorFields.key` from BOTH dictionaries and rework the two test files that use the button — item-editor.test.tsx ~242, item-editor-s6.test.tsx ~200-221) + U31 — the FULL editor's Note rides behind a collapsed disclosure ("Note · Optional" + chevron, the S6 visibility pattern; a one-line muted preview when the note has content; the inline variant keeps its compact editor). **M2 (U30):** the green Save becomes size-lg (~44px min-height, `--text-md`, semibold, roomier padding) AND the editors' footer row pins sticky to the bottom of the detail column — both editors, both variants; the quiet "Saved" line rides the same pinned row. **M3 (U23):** the compact save-confirm modal ("Save changes to <name>?" — Save primary / Cancel ghost) firing when a DISCRETE control changes the INLINE edit draft (the emoji pick, the icon pick, the Secret/Shared/Pinned toggles, the category select, the visibility radios, tag add/remove; text typing NEVER fires it; Save runs the same save() path with the shared-item chain intact; Cancel reverts exactly that discrete change) + the dirty-leave guard (a dirty inline draft + selection change asks Save / Discard / Stay instead of the silent manager.tsx remount discard — audit §2's find) + the group editor's same treatment (its discrete controls). Rules: commit+push every verified sub-milestone; new keys en+fa, removed keys swept from both (string-gate parity); never regress the §134 envelope, the popup suites, RTL/fa or the a11y gate; the full gate set on the final tree (the v1.32.0 baseline: tsc+vite, vitest 516/516 growing, lint:tokens, contrast 45/45, string lint 98/0 — the count double-walks the scan roots per §147); no Go changes and no version bump this session (v1.33.0 is S5's); VLM-capture both themes (the collapsed note row + preview, the pinned Save row mid-form, the confirm modal on an emoji pick; fa/RTL where the layout changes). If anything blocks a milestone, ship nothing for it and report honestly.

**Status: DONE — all three milestones, committed and pushed, CI green on every push (frontend + the Go matrix on the Windows runner; zero Go files changed).** **M1 (142f714)** — U22: the `advanced` state, `showKeyField`, the ghost button and the Key input all removed from item-editor.tsx; the DRAFT and every save() patch keep carrying the stored `key` byte-identically (pinned: a modal save from an editor with no key input still sends `key: "GITHUB_TOKEN"` — existing keys keep riding group copies/exports); `editorFields.advanced` + `editorFields.key` swept from BOTH dictionaries, SPEC.md's key paragraph updated, the three old-affordance pins re-aimed (item-editor.test, manager.test ×2 — now assert the absence), the S6 blur-commit helper re-targeted on the visibility ghost row. U31: the modal's Note behind the collapsed "Note · Optional" disclosure (aria-expanded, collapsed per mount, the S6 pattern), the one-line muted `richPlainText` preview on the collapsed row (dir=auto), the toggle ENABLED in read-only (it reveals content), the inline variant byte-unchanged; new key en+fa `editorFields.noteOptional`; +4 pins. **M2 (bf4bc67)** — U30: `--btn-lg-min-h: 44px` + `.clavis-btn-lg` (size only, never color — the contrast pairs stand) + the additive `Btn size="lg"`; the Save CTAs lg in both editors/variants (inline stretches capped at `calc(var(--space-6) * 9)`; the modal keeps its right-aligned shell footer) + the sticky pinned footer rows (edge-to-edge via logical negative margins, panel surface + hairline, NO z-index so the z-60/100 dropdowns keep clearing the bar, the root's bottom padding moved into the row so pinned and at-rest are one shape); the quiet "Saved" rides the pinned row; +6 pins (class mapping, CRLF-proof wiring, both editors' sticky DOM shapes, the modal no-stretch, CRLF-proof source pins). **M3 (3c34384)** — U23: one `applyDiscrete` gate for every discrete control (typing never passes through; the confirm fires only when the change moved a field AND the draft is dirty; Cancel reverts exactly the snapshot; Save runs the same save() path — the §5.6 shared chain stacks, pinned); `save()` → `Promise<boolean>` (landed / needs-the-user / failed); the dirty-leave guard through `editors/inline-guard.ts` (the editors publish {dirty, name, save} via a latest-ref, nulled on unmount) — the manager asks Save / Discard / Stay on list clicks, row expands, New-item/group and the editors' own selection links; a dirty inline draft also joins the §53 vault-switch guard; the pending closure rides a REF + flag (a function passed to a state setter runs as React's updater mid-render — the first draft's caught bug, stack-traced to `basicStateReducer`); the group editor's same treatment (emoji/icon picks, folder select, tags, pin toggle); new keys en+fa `saveConfirm.*` (buttons reuse common/editorDirty); the Modal shell's title row → DIV (an implicit-banner collision with the manager's title bar, a latent axe violation the new gate case exposed — fixed at the markup cause); +2 axe cases (the confirm open, the guard open); +16 U23 pins + 5 reworked flows (icon-thread, s5's iconName + embed source pin, s6's two visibility tests, the level test — all drive the confirm's Save, the intended change). **Captures (673bb92)** — 10 VLM-verified (`docs/assets/2026-12-19-s1-*`): the collapsed note row light/dark/fa-RTL (the fa first-pass preview flag was 13px OCR noise — disproven by the 2×-zoomed re-read per §146; the chevron note is the S6 pattern's app-wide convention, recorded in §149), the pinned Save row mid-form light/dark/fa-RTL (44px CTA, edge-to-edge bar, content behind), the confirm on an emoji pick light/dark (the still-lucide tile is U21's render order working), the leave guard light/dark (the first dark shot was mid-theme-flip; re-shot and verified against the computed #202733). The harness fixture gained fake-item-7's English note. **Gates on the final tree:** tsc+vite clean, vitest **544/544** (was 516, +28), token lint clean, contrast **45/45**, string lint **98/0**; zero Go changes (the Go tree byte-identical to v1.32.0's — CI's Windows leg green on every push). No version bump, no release — session 1 of 5; **v1.33.0 is S5's**. DECISIONS §149 records the session's calls (the key-rides-the-patch removal shape, the read-only note toggle, the size-only lg token, the one-gate trigger rule, the boolean save contract, the ref-not-state lesson, the scope boundaries, the banner-landmark fix, the capture lessons). **Known issues at the session's close:** (1) the create-form draft is still silently discarded on a selection change (the guard covers the inline EDIT editors per the audit's find — a create-form ask is a named follow-up, §149); (2) the Sidebar → Trash/Settings view switches still unmount a dirty inline editor unguarded (the spec names selection change; recorded in §149); (3) the collapsed disclosures' chevron points right in RTL (the S6 pattern's own convention, byte-shared — a mirrored-chevron sweep would be its own ask); (4) the standing pre-existing levers unchanged (the §144 trailing-count width budget, the §145 snippet eligibility, the mobile's iconName catch-up §142, the CMD-window live confirmation pending the owner's machine). Credentials for the pushes: used, not stored.

**Next session:** UX Round 3's S2 — the editing surfaces (U28 the de-styled paste, U27 the modern value font, U29 the document group's direct mini editor) per `docs/specs/ux-round-3.md` §4 S2 (with §3.6/§3.7/§3.8 and the audit's §6/§7/§8); the copy-ready prompt is at the end of this session's report.

## Session 2026-12-19 — UX Round 3 PLANNING "the editors, the layout, the search, and the taskbar" COMPLETE (the audit + spec + §148; building starts in S1)

**Goal (written before coding, AGENTS §2.6):** plan UX Round 3 per AGENTS §3 — the owner's 2026-12-19 message (twelve asks, U22–U33, two screenshots filed at `docs/assets/2026-12-19-ux-round-3-1-search-before.png` and `-2-obsidian-search-reference.png`) became the audit `docs/audits/2026-12-19-ux-round-3.md` (the code facts per ask: the Key-field safety proof, the missing inline dirty-leave guard, the fixed-column widths, the active-blue site list, the mono-font chain, the paste gap, the document panel's reveal button, the §145 squeeze history, the tray-rebuild mechanics) and the master spec `docs/specs/ux-round-3.md` — five sessions S1–S5 closing in **v1.33.0**: S1 the editor form & save flow (U22 remove Advanced/Key, U30 big pinned Save, U31 collapsed note in full editor, U23 the save-confirm modal + the dirty-leave guard); S2 the editing surfaces (U28 paste de-styled, U27 the modern value font, U29 the document group's direct mini editor); S3 fluid layout & active palette (U25 resizable columns, U26 the pastel active blue, U24 the star fill); S4 the Obsidian search (U33 — the deliberate §134 widening to secret + document-group snippets, the two-line rows, the §144 squeeze fix); S5 the taskbar heal + the release (U32's log + coalescer + takeover ordering, the five-place stamp, byte-verified artifacts, the owner's checklist). The round's defaults are recorded in DECISIONS §148 (the envelope widening is the sharpest one — owner-ordered "exactly this", bounded window, redact toggle intact, ranking unchanged). No code changed this session; building starts in S1 with the spec's §4.

## Session 2026-12-19 — UX Round 2 S5 "the icon pack + the v1.32.0 release" COMPLETE (U21 the curated lucide icon pack, the five-place stamp flown, the round's ledger closed) — the round's fifth and final build session done; the 21 asks all live in v1.32.0

**Goal (written before coding, AGENTS §2.6):** run UX Round 2's fifth and final build session per `docs/specs/ux-round-2.md` §4 S5 (with §3.16) and the audit's §15 block — M1 the curated lucide icon pack (U21): the additive `iconName` field (old builds and the mobile ignore it cleanly), the ~120–150-icon picker grid in ~10 categories (the EmojiPanel pattern) with search + clear, EntryTile render order iconName → picked emoji → type glyph, unknown names falling back to the type glyph, both windows, both themes, RTL; M2 the release: the five-place version stamp to 1.32.0 (app.go, clavis.nsi, winres info.json, types.ts APP_VERSION, the git tag), the full gate set on the stamped tree, tag → Release workflow → byte-verify both artifacts against GitHub's digests → releases/latest with the descriptive title + full notes (the §125/§141 pattern), and the owner asked to confirm on their machine that the CMD window is gone during a live self-update (the S4 flag is test-pinned only); M3 the round's ledger close — CHANGELOG, DECISIONS, HANDOFF, the known-issues update (the §144/§145 levers), and the next-round prompt if the owner has further asks. Rules: commit+push every verified sub-milestone; new keys en+fa (outside the mobile's vendored seam); the mobile does not fly this round; never regress the §134/S3 envelope, the popup suites, or RTL/fa; the full gate set on the final tree (the S4 baseline: vitest 494/494, contrast 45/45, string lint 96/0); VLM-capture the picker and the icon-rendering rows in both themes (+ fa where relevant); the PAT is used, not stored. If anything blocks a milestone, ship nothing for it and report honestly.

**Status: DONE — all three milestones, committed and pushed, CI green on every push; v1.32.0 LIVE and byte-verified.** **M1-Go (e0eb3a0)** — the additive `iconName` field on Item and Group (verbatim, never trimmed, omitempty — the §88 Icon rule) riding every write verb (NewItem/NewGroup + both patches + all three group creates + createItemInGroup + splitItemForGroup; duplicate carries it by struct copy), the normalize load path (a stray name rides verbatim — the vault never launders; the frontend falls back), the service dispatch end-to-end; +12 store pins +5 dispatch pins, `go test ./internal/...` 9/9 fresh. **M1-FE (1e940f0)** — the generated pack: `scripts/generate-icon-pack.mjs` curates **142 lucide names in the spec's ten categories** and validates every one against the INSTALLED package's exports (the §144 lesson; the `Map`-shadows-the-global trap caught and aliased `Map as MapIcon`); the `IconPicker` panel (the EmojiPanel's chrome — search + category tabs + grid, the new `iconPicker` dictionary block en+fa, 19 keys); EntryTile order **iconName → emoji → type glyph** with unknown names falling back through the chain (the `resolveIconGlyph` gate shared by the tile, the member row, the popup rows); threaded through every consumer; the Shapes trigger (`pickTitle` "Pick an icon" — never colliding with the emoji trigger's "Icon" for screen readers; one picker open at a time, the panel staying open on a pick for live preview). **M1 fixes (ba0fdb4, 234b8e0)** — the live capture protocol caught TWO things the jsdom suite could not: (1) the TREE's own row builders (tree.ts itemRow/groupRow) were not carrying iconName — the manager's tree stayed silent while the flat rows rendered; (2) a PRE-EXISTING v1.29.0 W5 bug: both editors' emoji panels anchored to the initial containing block (`position:absolute` with no positioned ancestor → `top:100%` = below the window) — the picker has been INVISIBLE in both the inline and the modal editors since v1.29.0. The `data-embed` variant renders both pickers IN FLOW; the heal + the tree wiring are pinned. **Captures (4375524)** — 7 VLM-verified (`docs/assets/2026-12-19-s5-*.png`): the icon rows light/dark/fa-RTL (the fork-knife, the octocat, the ECG line, the rocket) + the picker light/dark/car-search/fa-RTL (the Farsi category tabs); the fa rows' full-size "no icons" flag was a 13px glyph misread, disproven by the 2×-zoomed re-read (the §146 zoom rule). **Gates on the final tree:** tsc+vite clean, vitest **516/516** (was 494, +22), token lint clean, contrast **45/45**, string lint **98/0** (the count double-walks the scan roots — one new component file, icon-picker.tsx); gofmt clean, `go vet ./internal/...` + `GOOS=windows go vet .` clean (go 1.27.5 re-fetched per §143), `go test ./internal/...` 9/9 fresh. **M2 (137a9b4 + the tag)** — the five-place stamp to 1.32.0 (the diff byte-exact), the full gate set green on the stamped tree, CI green on every push of the session (runs 50425836949 · 50428142109 · 50428381939 · 50429703099 · 50429922329), the annotated tag v1.32.0 → the **Release workflow GREEN (run 50430273248)** → **Release 488699059 live** with both artifacts re-downloaded and byte-verified against GitHub's own digests (Clavis-Portable-1.32.0.exe 14,538,752 bytes sha256 01c206b7…1dcf; Clavis-Setup-1.32.0.exe 8,016,894 bytes sha256 9b5fed0a…978a), **releases/latest → v1.32.0**, the descriptive title + full notes patched via the API (the device checklist carrying the CMD-window live-confirmation ask — the S4 flag stays test-pinned only until the owner's machine speaks). **M3** — the round's ledger close: the CHANGELOG S5 entry, DECISIONS §147 (the generated-and-validated pack, the render-order gate, the no-validation storage rule, the trigger-label split, the embed heal, the lint-count fact), this HANDOFF block, and the known-issues state below. **The round is COMPLETE: all 21 asks live in v1.32.0.** **Known issues at the round's close:** (1) the flat-row width squeeze on the 399px middle pane (the §144 trailing-count lever — unchanged, its named session when the owner wants it); (2) the §145 snippet-eligibility lever + the group-snippet follow-up (both stand, owner's call); (3) the mobile ignores `iconName` until its own catch-up round (§142); (4) the CMD-window no-console hand-off is test-pinned only — the release checklist asks the owner to confirm it live; (5) the pre-existing fa OCR-noise threshold at 13px (§146, the zoom rule covers it). Credentials for the pushes: used, not stored.

**Next session:** nothing queued — the round is complete and v1.32.0 is live. Any new ask opens its own AGENTS §3 round (audit + spec first). The standing follow-up levers are recorded above (the §144 trailing-count width budget, the §145 snippet eligibility, the mobile's iconName catch-up) — each is a named session if the owner asks for it.

---

## Session 2026-12-19 — UX Round 2 S4 "Settings & system" COMPLETE (U6 the color system, U10 the solid-red erase, U11 the GitHub link, U12 the green update state, U13 the update progress modal + CREATE_NO_WINDOW, U16 Vazirmatn everywhere, U17 the tabbed Settings) — the round's fourth build session done; next is S5 "the icon pack + the v1.32.0 release"

**Goal (written before coding, AGENTS §2.6):** run UX Round 2's fourth build session per `docs/specs/ux-round-2.md` §4 S4 (with §3.6, §3.9, §3.10, §3.11, §3.13, §3.14) and the audit's §6/§9/§10/§11/§13/§14 blocks — M1 the token work: the `success` Btn variant (green fill) for the Save-family CTAs, the green update-available state (U12), the near-white surface pair #FCFCFD on #F3F6F9 with the hardcoded-white sweep (U6), the §143 member-row copy sweep S1 left for this session, and every new color pair landing in check-contrast; M2 the tabbed Settings (U17 — General / Data / About, role=tablist with arrow-key traversal, remembered per device, every existing card moves wholesale, nothing deleted) with the solid-red erase trigger (U10), the GitHub link button (U11), and the S3 preset chips + shortcutOpens pair carried into the General tab; M3 Vazirmatn appended to BOTH font chains, locale-independent (U16) + the update progress modal on the existing clavis:update-progress seam (U13) with CREATE_NO_WINDOW added to spawn_windows.go's flags (a Go test pins the flag set; the Windows runtime is honestly reported as test-pinned only). Rules: commit+push every verified sub-milestone; new keys en+fa; Go changes run go test locally (go 1.27.5 re-fetched, DECISIONS §143) + CI; never regress the §134/S3 envelope, the S4–S7 pins, the popup suites, or RTL/fa; run the full gate set on the final tree (the S3 baseline: vitest 466/466, contrast 36/36 plus the new pairs, string lint 94/0); no version stamp — v1.32.0 is S5's; VLM-capture both themes (+ fa where relevant) for the tabs, the erase button, the update states and the Farsi-font capture in an English-locale UI; if anything blocks a milestone, ship nothing for it and report honestly.

**Status: DONE — all three milestones, committed and pushed, CI green on every push.** **M1 (820013d)** — the token work: the `success` Btn variant (green fill `--color-success-fill` #0C8018 light / #6BF178 dark, hover deepens/lightens, `--text-on-success` mirrors `--text-on-primary` per theme) applied to the FIVE Save-family CTAs (item editor Save, group editor save, both document editors' Save document, Settings' Save shortcut — the sweep's full list; the item editor's Copy verb stays primary blue, `variant="primary" icon={Copy}` pinned); U12's green update-available state (the status line t-accent → t-success + the Update-to button success); U6's near-white sweep as a ONE-TOKEN change — `--surface-card: #FCFCFD` (light) with `--glass-bg: var(--surface-card)` (the app had zero hardcoded surface whites outside the token; dark mirrors at #202733), canvas stays #F3F6F9; the `dangerSolid` variant plumbing (resting `--color-danger-fill` + `--text-on-primary`, hover `--color-danger-fill-strong` #951B2A light / #E56E7F dark); the §143 member-row copy sweep (idle accent blue like the entry rows, the copied beat keeps success green — S1's deferred call, made); +9 contrast pairs → **45/45** (success fill/strong ×2 themes, the three near-white card text pairs, danger-solid hover ×2 themes; the old danger-fill pair relabeled as the solid resting state). +10 pins (ux-round2-s4.test.tsx: variant mapping + render, CRLF-proof source pins on tokens/globals/the five saves/the pair list, the UpdateCard available/up-to-date render pins, the member-row color pin). **M2 (4c01eb5)** — the tabbed Settings: General (Shortcut incl. the S3 preset chips + shortcutOpens pair, Appearance incl. language + Start with Windows) / Data (export/import family, backups, data folder, Start from scratch) / About (aboutLine, versionLine, UpdateCard, the GitHub link) — `role=tablist` with roving tabindex, direction-aware arrow traversal (Left/Right reverse in the fa/RTL mirror, Home/End jump — verified live in the browser, not just pinned), the last tab remembered per device (`clavis.settingsTab` localStorage, corrupt values fall back to General — the clavis.locale rule), every pre-tab card moved WHOLESALE inside `.clavis-settings-card` outlined section cards (nothing deleted — the moved-cards pin walks all three tabs); U10 the solid-red erase (the trigger + the modal's final confirm both `dangerSolid`, class-pinned against the pastel); U11 the GitHub link (lucide `Github` + `githubRepo` label through the §40 `platform.openUrl` seam, REPO_URL as the click-target constant). New keys en+fa (six). settings-view.test.tsx adapted to the tabs (+1 test, 25 total) + 7 new tab pins (17 total in the s4 file). **M3 (bb6eda1)** — U16: Vazirmatn appended to BOTH chains locale-independent (`--font-ui` after Inter before Segoe, `--font-mono` after Consolas before monospace; the fa locale's Vazirmatn-first chain unchanged) — PROVEN at the DOM level, not just by eye: a space-free Farsi probe measures byte-equal widths in both field chains vs a Vazirmatn-only reference (133.9 = 133.9) and ≠ the system fallback (144.7); the earlier deltas were the SPACE/ZWNJ glyphs correctly coming from JetBrains Mono (the bundled webfont ships NO Arabic subset — the letters always reach Vazirmatn). U13: the app-level `UpdateProgressModal` on the existing `clavis:update-progress` seam (Manager-mounted, opens itself on events incl. a failure after a mid-flow close; preparing → downloading with the determinate green bar → installing + the restart line; the failure panel with Try again (installUpdate) + Release page (openUrl); closable while downloading/failed, refused during the installing exit beat) — the card keeps its inline status, its failed toast RETIRED (one reporter per event); both bars green (`--color-success-fill`, one flow one color). CREATE_NO_WINDOW (0x08000000) added to the hand-off spawn flags with the set moved to `spawn_flags.go` (shared, no build tag) so `spawn_flags_test.go` pins all four flags + the exact combination on EVERY host — the Windows runtime itself is honestly test-pinned only (the standing §143 limit; live-verified on the owner's machine at S5). The harness gained a real Events registry + the FAKE self-update seam (CheckUpdate → available 9.9.9, InstallUpdate → the mirrored stage stream) + the simulate controls + the "FAKE Persian notes" fixture. New keys en+fa (three; the failed line reuses failedToast). **Captures (8692fe8):** 17 in `docs/assets/2026-12-19-s4-*.png` — the tabs (General/Data/About × light/dark + the fa/RTL mirror + the Language-row supplemental), the erase trigger + modal (both themes), the green available state (both themes), the modal's downloading/installing/failed beats (both themes), the Farsi Value/Note fields in an English-locale UI — all VLM-verified (the fa full-size "garbled" flag was OCR noise at 13px: the 2× zoomed re-read PASSes with the exact dictionary strings read back; the light General Language-row miss was the below-fold scroll, closed by the supplemental). **Gates on the final tree:** tsc+vite clean, vitest **494/494** (was 466), token lint clean, contrast **45/45** (was 36), string lint **96/0** (two new component files); gofmt clean, `go vet ./internal/...` + `GOOS=windows go vet .` clean (go 1.27.5 re-fetched per §143), `go test ./internal/...` 9/9 fresh. **CI green on every push** (50419019858 the goal · 50419630406 M1 · 50420274569 M2 · 50421106844 M3 · 50421909574 the captures). DECISIONS §146 records the session's calls. No version bump, no release — session 4 of 5; **v1.32.0 is S5's**. Credentials for the pushes: used, not stored.

**Next session:** UX Round 2's S5 — the icon pack (U21) + the v1.32.0 release per `docs/specs/ux-round-2.md` §4 S5; the copy-ready prompt is at the end of this session's report.

---

## Session 2026-12-19 — UX Round 2 S3 "Search & shortcut" COMPLETE (U18/U19 the honest content snippets, U9 the presets, U20 the shortcutOpens choice) — the round's third build session done; next is S4 "Settings & system"

**Goal (written before coding, AGENTS §2.6):** run UX Round 2's third build session per `docs/specs/ux-round-2.md` §4 S3 (with §3.15 and §3.8) and the audit's §1 root-cause block — M1 the Go content-snippet extension (U18/U19): `ContentMatches` grows a bounded (~64 runes) server-derived snippet for NON-SECRET, non-masked items only (secrets keep the id with no snippet, the neutral label stays; the searchRedact toggle keeps killing the whole content pass), with the envelope tests written FIRST: no snippet for secrets, nothing when redact is ON, snippet bounded never the whole value; M2 the frontend split rendering — the Manager rows and the popup rows render the highlighted snippet only when one exists, content-only secret hits keep "Matched in secret value"; M3 the shortcut presets (U9: Ctrl+Shift+Space / Ctrl+Alt+Space / Ctrl+Alt+V / Ctrl+Shift+K, validated through RegisterShortcut's error path) + the `shortcutOpens: "popup"|"manager"` setting (U20) with the Go hotkey routing; additive field, normalized default "popup". Rules: commit+push every verified sub-milestone; new keys en+fa; Go changes run go test locally (go 1.27.5 re-fetched, DECISIONS §143) + CI; never regress the §134 envelope, the S4–S7 pins, the popup suites, or RTL/fa; the full gate set on the final tree (baseline: vitest 454/454, contrast 36/36, string lint 94/0); no version stamp — v1.32.0 is S5's; VLM-capture both themes where visual; if anything blocks a milestone, ship nothing for it and report honestly.

**Status: DONE — all three milestones, committed and pushed, CI green on all seven pushes of the session.** **M1 (99ae5ae)** — the Go content-snippet extension, envelope tests FIRST: `ContentMatches` answers `[]ContentMatch` (id always + the snippet when the item qualifies — NOT secret AND visibility partial/full, the spec's own rule per SPEC §5.2's visibility table; a secret flagged full-visibility still gets NO snippet — the flag wins). The window is hard-bounded (±32 runes around the first match, rune-range highlights, ellipses) with deliberately NO word-walking (the note snippet's space-walk would swallow a space-less token whole — pinned). Groups never snippet (the spec's item-only derivation). 13 pins in `internal/search/snippet_test.go` + the service dispatch re-pinned at the WIRE shape ({ok, ids, snippets} — exactly three keys, the secret/masked ids carry no snippet entry, JSON round-trip) + the S3 server-side redact gate (searchRedact ON → the service answers NOTHING on its seam; pinned live ON→empty→OFF). The ids NEVER changed with eligibility — the old content_test pins all still pass, adapted to the richer type. **M2 (76335ce, captures 10418c0)** — the frontend split rendering: the hook is `useContentMatches`, ONE atomic {ids, snippets} answer per query; `matchInfo` takes the Go snippet map + answers the `contentSnippet` flag; a non-secret content-only hit renders the highlighted snippet INSTEAD of the chip (both windows — the Manager's two-line row, the popup's compact slot), a secret/masked hit keeps "Matched in secret value" byte-for-byte. The red line holds by construction: Go sends nothing for those rows, the frontend derives nothing — `search-match.ts`'s header now documents the S3-extended envelope. The dev harness's fake backend mirrors the S3 answer (`buildContentSnippet` — the TS twin of snippet.go) + the "FAKE Recipe box" fixture. +7 pins; 6 VLM captures verified (Manager light/dark/fa-RTL — the English snippet reads LTR inside the mirrored RTL row — popup light/dark, the secret side's neutral label). **M3 (b04acfb + 39d3e15, captures 97d4317)** — U9: the four preset chips (Alt+Space deliberately absent — the Windows system-menu combo) applying through the SAME updateSettings → RegisterShortcut path, a busy combination surfacing `shortcutError` (the backend's rollback message); U20: `shortcutOpens` in the §59 visibility stored form ("" = popup = never written; only "manager" persists — the first draft wrongly stored "popup" and the round-trip test caught it BEFORE push), a Settings radio pair, and the Go routing (manager → ShowManager show+focus, never a hide-trap; popup → today's toggle). New keys en+fa (six); SHORTCUT_PRESETS lives in hotkey.ts (hardware strings, the Esc precedent). +4 store +1 service +5 settings pins; 2 VLM captures (light fresh-state, dark applied-state). **Gates on the final tree:** gofmt clean, `go vet ./internal/...` + `GOOS=windows go vet .` clean (go 1.27.5 re-fetched per §143), `go test ./internal/...` 9/9 fresh; tsc+vite clean, vitest **466/466** (was 454), token lint clean, contrast **36/36**, string lint **94/0**. **CI green on every push** (50410756503 the goal · 50411610829 M1 · 50412897152 M2 · 50413656402 M2 captures · 50413979210 M3 Go · 50414322534 M3 FE · 50414409359 M3 captures). **Known issue (pre-existing, found by this session's VLM gate, measured byte-identical on the pre-S3 tree 900394c):** on the 399px middle pane, a flat search row carrying BOTH the 154px neutral chip and a doc-group's trailing "document · N chars" (both flexShrink: 0) collapses the name to ~0 and the chip paints over the trailing count — the §144 trailing-count lever's territory, left for its named session with the capture on file. DECISIONS §145 records the session's calls (the eligibility rule + the owner's one-function lever, the no-word-walk bound, the atomic answer, the stored form + the caught first draft, the manager-never-hides rule, the presets' home, the known issue). No version bump, no release — session 3 of 5. Credentials for the pushes: used, not stored.

**Next session:** UX Round 2's S4 — Settings & system (U6 the color system tokens, U10 the solid-red erase, U11 the GitHub link, U12 the green update state, U13 the update progress modal + CREATE_NO_WINDOW, U16 Vazirmatn everywhere, U17 the tabbed Settings) per `docs/specs/ux-round-2.md` §4 S4; the copy-ready prompt is at the end of this session's report.

---

## Session 2026-12-19 — UX Round 2 S1's closeout + S2 "List & sidebar" COMPLETE (U3 collapse-all, U4 the counts line gone, U7 the two-word-name rebalance) — the round's second build session done; next is S3 "Search & shortcut"

**Goal (written before coding, AGENTS §2.6):** finish S1's remainder — VLM-verify both themes through the dev harness (`?mode=manager`, FAKE fixtures only) for the six built asks (U5/U8 filled star/pin, U15 the T glyph, U14 blue row copy, U1 the Value Plain/Rich toggle + strip guard, U2 the labeled Fullscreen edit button), file the captures in `docs/assets/`, write the S1 ledgers (HANDOFF block, CHANGELOG entry, DECISIONS §143); then run S2 per spec §4 — M1 the Collapse-all header trigger (U3), M2 the sidebar counts line removed + both dictionaries swept (U4), M3 the name-visibility rebalance (U7) whose done-criterion is a 14-char two-word name at depth 1 fully visible at 1000×680, VLM-verified. Commit+push every verified sub-milestone; the full gate set on the final tree (vitest ≥ 436/436, contrast 36/36, string lint 94/0); no version stamp (v1.32.0 is S5's).

**Status: DONE — both halves, all milestones, committed and pushed (frontend-only; no Go change, no token change, no new keys in S2 M3).** S1's closeout landed the owed artifacts: the 8 VLM captures (`docs/assets/2026-12-18-s1-{rows,editor,valuerich,stripguard}-{light,dark}.png` — both themes, FAKE fixtures, controls bar hidden, pointer parked, zero page errors; the harness fixture gained a pinned FAKE item + folder so the U5/U8 ACTIVE states render), the CHANGELOG S1 entry, DECISIONS §143 (the fill-prop-only-when-set black-glyph trap, U14's member-row ghost kept for S4, the Go-toolchain fetch — go 1.27.5 in the sandbox, `go vet ./internal/...` + gofmt + `go test ./internal/...` 9/9 green fresh on this tree, contrast 36/36 re-run). **S2: M1 (b6ee675)** the Collapse-all trigger in the list header between New and Sort (ChevronsDownUp — the spec's glyph does not exist in lucide 0.525, its own fallback), the label reading the live state, one click flattens everything to depth 0, the second click restores the pre-collapse snapshot (hand-collapsed folders stay collapsed), session-only never in the vault, hidden in query/trash/flat-fresh; the collapsed Set moved UP into EntryList (the header owns the state; TreeView receives it); new keys en+fa `entryList.collapseAll/expandAll`; +8 pins. **M2 (8fd72ad)** the sidebar's counts line removed whole with the `sidebar.countsLine` key swept from both dictionaries (+ the locales guard pin). **M3 (0d15757)** the name-visibility rebalance, tree rows only, flat shapes byte-identical: the indent step halves with a depth-3 floor (`Math.min(depth,3)` × `--space-1`, entry + folder rows, logical §120); the leaf grip overlays the reserved-empty chevron slot (negative inline-start margin — the leading cluster's cost ~56px → ~34px, zero layout shift); the group count / document size / shared chip demote to a muted second line under the name. **The done-criterion VERIFIED at the default 1000×680:** the harness fixture gained "FAKE Mainframe" (two words, 14 chars, depth 1) — DOM-measured untruncated (w=need=103px) and VLM-verified in three captures `docs/assets/2026-12-19-s2-u7-{light,dark,fa-rtl}.png` (both themes + the fa/RTL mirror proof; the only truncations left are the 24-char Lighthouse name and window-edge cuts, the accepted residue). +8 pins in ux-round2-s2.test.tsx (3 demotion behavior pins, 2 flat-shape pins, 3 §138 CRLF-proof source pins). **Gates on the final tree:** tsc+vite clean, vitest **454/454** (was 446), token lint clean, contrast **36/36**, string lint **94 files / 0 findings**. DECISIONS §144 records the session's calls (the glyph fallback, the state-owner move, the floor at 3, the overlay-over-removal, the second line over hover-only, the trailing shared-count keep, the 1000×680 capture protocol). **CI green on every push of the session** (runs 50397045415 M1 · 50397369087 M2 · 50403348953 M3 · 50403693195 the ledgers — the full matrix, frontend + Go, Windows runner). No version bump, no release — session 2 of 5. Credentials for the pushes: used, not stored.

**Next session:** UX Round 2's S3 — Search & shortcut (U18/U19 the honest content snippets, U9 the presets, U20 the mini-vs-full choice) per `docs/specs/ux-round-2.md` §4 S3; the copy-ready prompt is at the end of this session's report.

---

## Session 2026-12-18 (planning) — UX Round 2: the 21-request audit + master spec, no building (the round's S1 prompt ready)

**Goal:** per AGENTS §3, turn the owner's 2026-12-18 message (~21 requests, two screenshots — the Manager sidebar/editor and the Settings wall) into the audit + the master spec + the S1 prompt, without building.

**Status: DONE (planning).** The audit (`docs/audits/2026-12-18-ux-round-2.md`) locates every touchpoint with file:line, numbers the requests U1–U21, and settles the two bugs' root causes: the search "over-securing" (U18/U19) is the S3 presentation choice — the neutral "Matched in secret value" chip applies to EVERY content-only hit, secret or not, and the §134 redaction envelope means the frontend never has content text to snippet; the fix is a Go-side, non-secret-only, bounded snippet. The "pink" erase button is the pastel `--danger-soft-bg` resting state (`.clavis-btn-danger`, globals.css:344). The "unfilled" favorite star is lucide's hardcoded `fill="none"` beating the button's CSS fill (`entry-list-row.tsx:280-295`). The Farsi "arial" is the mono chain having no Arabic glyphs (`--font-mono` = JetBrains → Cascadia → Consolas) plus Vazirmatn's locale gate. The CMD flash is `cmd.exe /c` spawned without `CREATE_NO_WINDOW` (spawn_windows.go). The spec (`docs/specs/ux-round-2.md`) maps U1–U21 → 5 sessions: S1 editors & rows · S2 list & sidebar · S3 search & shortcut · S4 settings & system · S5 icon pack + the v1.32.0 release (stair-step; the mobile does not fly — no mobile changes, §142). The owner's screenshots filed to `docs/assets/2026-12-18-ux-round-2-{1-manager,2-settings}.png` (they carry real item names + a Windows username — private repo, kept as-is per the owner's own precedent). DECISIONS §142 records the plan's defaults (the sentinel convention for rich values, the curated lucide icon pack with an additive `iconName` field, presets list, tabbed settings choice, the near-white surface pair). Nothing was built, nothing shipped; the tree is at the program-complete v1.31.0 HEAD (eacb555).

**Next session:** UX Round 2's S1 — Editors & rows (U1 rich Value, U2 Fullscreen edit button, U5/U8 filled stars/pins, U14 blue copy, U15 the "T" note icon) per `docs/specs/ux-round-2.md` §4 S1; the copy-ready prompt is at the end of this session's report.

---

## Session 2026-12-19 — S10 the program's close: the unused-key sweep, the FINAL ACCEPTANCE, the v1.31.0 lockstep release, the package archived, the rules retired — the UI/UX refinement program COMPLETE

**Goal:** the 10-session roadmap's final session per MASTER-SPEC "Final acceptance": M1 the unused-key sweep (the standing list, both repos); M2 the final acceptance walk + the full gate set + the known-issues report; M3 the v1.31.0 lockstep release closing the pair with the mobile's live v0.31.0 (+ the sweep's v0.31.1); M4 the end-of-program housekeeping (the tracker at 100%, the folder's long-term home, the agent-rules question — both owner-answered: Archive it / Retire and codify).

**Status: DONE and verified live — the program is complete.** M1 — the sweep: the desktop's five unused dictionary keys (`savedNoChanges`/`noChangesYet`/`export.containsValue`/`customFieldsHint`/`customFieldsEmpty`) removed from en+fa and the unused `--text-faint` token removed from design-tokens.css; the S8 no-consumers walk re-aimed to pin the definition's absence; a new S10 sweep pin guards the five key paths; the S6/S7 surfaces re-verified by their pins (49/49); the mobile's two keys removed from the app seam and flown as v0.31.1/vc37 (its own arming push, its own §134 record). M2 — the acceptance walked item by item with evidence (search correct across both windows; Mini-mode's four preserved invariants; the audit-first Copy record; the three-state disclosure; Light/Dark; Android's own baseline; the suites green — 421/421 frontend + the Go suite CI-green; the S1 findings closed; VLM complete; the known-issues report delivered — the tracker's Known-issues section is the permanent record). M3 — v1.31.0: the five-place stamp byte-safe, gates green on the stamped tree, CI green on every push of the round (runs 205–208), the annotated tag at the ledger tree → the Release workflow GREEN (run 50354302376) → **Release 488273874 live** with both artifacts re-downloaded and byte-verified against GitHub's own digests (Clavis-Portable-1.31.0.exe 14,438,400 bytes sha256 c6ee9765…ff11; Clavis-Setup-1.31.0.exe 7,995,501 bytes sha256 930849a6…3538), releases/latest → v1.31.0, the title + full notes (device checklist + the no-vault-change note) patched via the API. **The lockstep pair closed: v1.31.0 + v0.31.0 (+ v0.31.1).** M4 — the tracker at 100%/program-complete; the whole package (`Clavis-UIUX-Refinement/` + the original zip) archived to `docs/archive/uiux-refinement/`; the agent-rules question settled retire + codify — the AGENTS.md §8 program-packages amendment (the package's AGENT-RULES.md is now inert history); DECISIONS §141 carries the decisions. **The known-issues report:** (1) long names truncate in the tree rows / left sidebar — the owner's own KEEP call from S8; (2) the selected item's two tree contexts both carry the selection — pre-existing §61 semantics; (3) the dark thin-stroke iconography note (§140 — AA-passing but faint at 13px); (4) the Go-toolchain sandbox limit (the Go gate rode CI every session). Credentials for the pushes: used, not stored — the owner revokes the PAT now that the program is finished.

**Next session:** nothing queued from this program — it is complete. Any new ask opens its own AGENTS §3 session (audit + spec first). The refinement package lives at `docs/archive/uiux-refinement/` (inert history).

---

## Session 2026-12-17 — S8 the visual system pass Light + Dark: the dangling-token sweep's three dead references repaired (the drag chip's real opaque surface — the light "glass translucency" was a transparent background from a token that never existed), the revealed grip lifted to AA-visible in BOTH themes, the dark muted gray lifted a step, the title ring's clearance widened, the vault list's cap restored, and the group editor's F-020 "Saved" button retired behind S6's quiet line — all milestones, all gates green (frontend-only; zero new strings, no new contrast pairs, the S2–S7 semantics byte-untouched)

**Goal:** the 10-session roadmap's eighth session per MASTER-SPEC "Visual system": M1 the audit-first token/state inventory (the dangling-token sweep + the unlinted icon-pair math → `docs/audits/2026-12-17-s8-visual-audit.md`); M2 the tuning round in verified small steps; M3 the pins + the gates + the 16-capture full-app VLM sweep.

**Status: DONE — all milestones, committed and pushed. Frontend-only; no Go change, zero new strings (string lint 94/0), no new contrast pairs (34/34, the muted pairs recompute and improve), suite 420/420 (was 414).** M1 — the audit: every `var(--x)` in non-test src checked against the token file found THREE dangling references, all pre-existing bugs: `--color-surface` + `--text-primary` (the §71-W3 drag chip, transparent since v1.27.0 — the true cause of the light "glass translucency" bleed) and `--space-12` (the vault list's maxHeight — the whole calc invalid, the cap never applied). The unlinted icon math also proved the grip glyph FAILED WCAG 1.4.11 in BOTH themes when revealed (2.24:1 light / 2.83:1 dark on the selection tint). M2 — the tuning: (T1) the drag chip now rides the real flat tokens (`--glass-bg` opaque surface, `--text`, its grip `--text-muted`); (T2) the row grip's revealed color moved `--text-faint` → `--text-muted` (4.68/4.78:1 on selected — the star's own treatment; the whisper stays carried by the opacity-0 idle; `--text-faint` ends with zero consumers, kept for S10's sweep, source-pinned against returning); (T3) dark `--text-muted` lifted #97A8C5 → #A0B2CF (selected-row pair 4.78 → 5.35:1, panel 6.98:1, canvas 8.12:1 — the "dim but legible" family at once; light's muted unchanged, no note, BW token; the value is source-pinned because AA alone can't guard a revert since the old value was also AA); (T4) the S6 title input's focus ring gained clearance — both flanking header buttons carry a constant `--space-1` margin (9 → 13px; box-shadow halo, no shift, state-constant); (T5) the vault list's 48px reserve expressed in real tokens; (T6) the column-width question ASKED per the mandate — the owner chose KEEP (224px sidebar / 416px list unchanged; truncation stays the accepted reserved-space cost). THE MID-SWEEP FIND: the doc-plain captures exposed the GROUP editor still carrying F-020's large permanently-disabled "Saved" primary button (S6's quiet Saved reshaped only the item editor) — S8 mirrors S6's shape (the small muted role=status line, zero new strings), the group-editor pin re-aimed, and the now fully-unused `savedNoChanges`/`noChangesYet` keys join S10's sweep list. M3 — 6 new source-pins (`visual-system-s8.test.tsx`, each CRLF-self-proven the §138 way: the chip's real tokens + no dead names as usages, the grip's muted color + the no-remaining-consumers walk, the dark muted value, the ring margins, the vault cap). **VLM: 16 captures — `docs/assets/2026-12-17-s8-visual-{browse,search,titleedit,docplain,docrich,drag,popuprecent,popupsearch}-{light,dark}.png`** (the harness `?mode=manager` at 1100×1250 + the drag at 1100×950 + the popup cropped to 440×431; the bar hidden via eval, the pointer parked, zero page errors) — every state verified in BOTH themes: the chip solid and opaque with no bleed; the revealed cluster visible on the selection tint; the ring with visible clearance to both buttons; the search state identifiable with the scope hint and the neutral secret label readable; the popup's previews/chip/highlight/Open Clavis all reading; the doc editors with the hint once, ONE Copy document, and the new quiet Saved. Two first-round notes were disproven at full resolution (§137's 2x-zoom precedent): the Rich-text toggle "overflow" (half-scale stitching artifact) and the dark copy-glyph "hard to see" (pixels measure exactly #A0B2CF at 5.35:1 — the honest residue is a 13px thin-stroke iconography note, recorded in §140). **Gates on the final tree:** tsc+vite clean, vitest **420/420** (was 414), token lint clean, string lint **94 files / 0 findings — zero new strings**, contrast **34/34** (no new pairs). No S2–S7 semantic touched: the drag capture dropped a real row and tore down clean, the reveal CSS source-pinned unchanged, the title-edit semantics untouched, the document editor's save/cancel path untouched. Credentials for the push: used, not stored.

**Next session:** S9 — Android conservative polish in `assadigit/Clavis-mobile` (own baseline captures, duplicate Copy removal, the three-state visibility disclosure, verbose text/spacing reduction, the search defect fix mirrored in `packages/core`, safe highlighting where feasible, touch targets preserved) per MASTER-SPEC "Android boundaries" — the repo's own ledgers and release ritual apply. The copy-ready prompt is at the end of this session's report.

---

## Session 2026-12-17 — S7 the editors + overflow/custom-fields polish: the orange export subtitle removed text-only, the compact custom-fields empty state, the inline form's Name row retired behind the S6 title edit, the document sidebar's identical copy pair collapsed to one, the group/document title adopting the shared inline edit — all milestones, all gates green (frontend-only; the S2 engine, the S3/S4 search surfaces, the S5 tree/rows and the S6 sidebar semantics untouched)

**Goal:** the 10-session roadmap's seventh session per MASTER-SPEC "Overflow menu and custom fields" + the Credential/Document subsections: M1 the text cleanup (the orange hint removal, the compact custom-fields empty state, the credential form's helper-text/vertical-overhead reduction); M2 the document editor polish (targeted only — byte-exactness and the discard guard pinned, the genuinely-identical copy pair removed after audit, the group/document sidebar title decision); M3 the pins + the gates + the VLM captures.

**Status: DONE — all milestones, committed and pushed. Frontend-only; no Go change, no engine change, ONE new dictionary key (`customFieldsNone` en+fa), no token change (contrast pairs stay 34).** M1 — the overflow + custom-fields text cleanup: `t.export.containsValue` ("Contains your real value in plain text.") is removed from BOTH export menus (item-editor + group-editor) with NO replacement warning (Settings keeps its own `plaintextWarning`; the spec's "text-only cleanup"); the dictionary key stays for S10's sweep; every export verb is pinned unchanged (Duplicate item / Export JSON (backup-safe) / Export Markdown / Export Text click through to downloadExport; Delete group; Copy all as markdown). The custom-fields section compacts to the Members-header pattern: the Add field action rides the header row beside the "Custom fields" label (one row saved, the action always reachable), the always-on "Ride the group copy as FIELDNAME=value lines" hint line and the "No custom fields yet — add pairs like City, PIN or Expiry." paragraph are retired, and the empty state is ONE muted "No custom fields" line (the session's only new string); add/edit/remove, the fully-empty-row drop, and the save patch's `fields` array are pinned untouched (including a rename+fields patch through the S7 title flow). The credential form's vertical overhead: the inline EDIT form's separate Name row is RETIRED (DECISIONS §139 — the S6 click-to-edit title owns the name, same draft field, same Save path; the S6 VLM's own heading + Name-input duplication note); the CREATE form and the full-modal editor keep their Name inputs byte-identical (the spec's "Keep separate Name input in full editor" — pinned); the Advanced button's −space-1 pull-up is now conditional on the Name row's presence (an overlap caught during implementation — without it the button collided with the section above in inline edit mode); the value field's "Enter saves · Ctrl+Enter adds a line" hint and the three toggle notes are KEPT and pinned ("without obscuring meaning"). M2 — the document round: the copy audit found the one GENUINELY identical pair — for a document group, the group editor footer's glass Copy and the document panel's prominent "Copy document" both call the backend `copy` verb with `{kind:"group", id}` (the §5.2 privacy formats, the same payload) — so the footer's icon-only duplicate is retired for document groups (the panel's labeled primary is the one copy; a REGULAR group keeps its footer Copy, pinned; the ⋯ menu's Copy all as markdown is a different verb and stays everywhere); while the inline editor is open, the panel-level hint row hides (a rich document rendered the SAME sentence twice — the panel row above + the editor row below; one hint stays visible at all times, the words untouched); the §56 owner-marked "Full editor" launch spot is untouched; NO spacing/typography/border tokens were changed — the polish audit found the document surfaces already tight (§56/§57/§58 shaped them), recorded honestly in §139 rather than inventing changes. The group/document sidebar title decision: ADOPTED — the group editor's h2 renders S6's `editors/inline-title.tsx` in edit mode + read-write (the same click-to-edit: Enter and outside-click commit into `draft.name`, Escape reverts, an empty name is refused with the group editor's own `nameRequired` toast, zero new strings — `common.rename` reused); the group's VISIBLE Name input STAYS (the deliberate asymmetry with the item editor: there is NO group full editor, so the input is the discoverable keyboard-first path — §139); create mode renders the static "New group" heading byte-identically (pinned). M3 — the pins + gates + VLM: 19 new tests (9 in the new `item-editor-s7.test.tsx`: the menu's exact five-item text with NO hint on any item + the three export click-throughs; the compact empty state + the one-Add shape + the fields-patch-through-rename; inline-no-Name / create-keeps / modal-keeps; the kept helper text) + 10 across the group-editor describes (the doc-group one-copy rule + the regular-group keep + the doc menu's verbs; the title idle/Enter-commit/Escape/doc-group-variant/create-static; the edit-time hint dedupe; the tricky-bytes inline round-trip) + 7 re-aimed readouts (the group menu's hint pin inverted to the absence; the inline Name-field assertions in item-editor.test / item-editor-s6.test / icon-thread.test re-aimed to the title/heading — the S6 SEMANTICS untouched, only the readouts moved). **Gates on the final tree:** tsc+vite clean, vitest **414/414** (was 395; the one intermittent exit-1 on a first run is the documented §132 content-search teardown flake — the confirming rerun exits 0; the flake predates this session), token lint clean, string lint **94 files / 0 findings** (one new dictionary key, both locales), contrast **34/34** (no new tokens). Byte-exactness notes recorded in §139: the tricky-bytes pin proves tabs/trailing-spaces/unicode ride to setGroupDocument untouched, and the pin's comment records the platform fact that the HTML textarea API normalizes CR/CRLF to LF by spec (so a CRLF document saves back as LF through ANY plain-textarea edit — pre-existing browser behavior, not a Clavis re-format); the full editor's 18 existing discard-guard/save pins are green untouched. **VLM: 8 captures — `docs/assets/2026-12-17-s7-editors-{credential,overflow,docplain,docrich}-{light,dark}.png`** (FAKE data, the harness's `?mode=manager` at 1100×1250, the controls bar hidden via eval for every shot per §137/§138, the pointer parked at the title bar before each screenshot, zero page errors across the run) — every state verified in BOTH themes with ZERO finds this round: the credential form with no Name row, "No custom fields" + the header-row Add field, the collapsed disclosure, the quiet ✓ Saved and exactly one footer copy button; the overflow menu reading exactly its five verbs with no hint text on any item; the plain document editor with ONE Copy document and the footer carrying only Saved + ⋯ (the retired duplicate gone) and the overwrite hint exactly once; the rich editor with its full toolbar (B/I/U/S, alignment, lists, emoji, undo/redo, clear), Rich text selected, and the rich hint exactly ONCE. The notes beyond the verified states, all pre-existing and S8-owned: the dark theme's muted grays (the search scope hint, list subtitles) read low-contrast but legible (all 34 lint pairs AA); the amber glyphs in the rich capture are the FAKE document's own emoji content, not UI chrome; list-column long-name truncation unchanged. Credentials for the push: used, not stored.

**Next session:** S8 — the visual system pass Light + Dark per MASTER-SPEC "Visual system" (tokens as source of truth, hover/focus/selected/disabled state tuning, popovers/overlays, AA contrast, no layout shift on hover; it owns the accumulated VLM cosmetic notes: the dark revealed-icon contrast over the selection tint, the light drag chip's glass translucency, the title input's focus ring close to the header's maximize button, long-name truncation, the dark muted grays). The copy-ready prompt is at the end of this session's report.

---

## Session 2026-12-17 — S6 the Detail sidebar quick-view/quick-edit: the title click-to-edit in the same box, the one prominent Copy (Duplicate relocated behind ⋯ after the VLM's own find), the visibility disclosure naming its mode, the quiet Saved — all milestones, all gates green (frontend-only round; the S2 engine, the S3/S4 search surfaces and the S5 tree/rows untouched)

**Goal:** the 10-session roadmap's sixth session per MASTER-SPEC "Detail sidebar: quick-view/quick-edit": M1 the inline title edit (click-to-edit, Enter commits / Escape cancels / outside-click never loses, no layout shift — the same box; the full editor's Name input byte-preserved); M2 the one prominent Copy (audit first, remove only genuinely identical behavior) + the Masked/Partial/Full disclosure (three states + persistence preserved) + the quiet save feedback; M3 the pins + the gates + the VLM captures.

**Status: DONE — all milestones, committed and pushed. Frontend-only; no Go change, no engine change, no dictionary change (ZERO new strings), no token change (contrast pairs stay 34).** The title edit (M1): the sidebar title (edit mode, read-write, the inline variant only) is click-to-edit via the NEW `editors/inline-title.tsx` — idle renders a quiet button in the SAME BOX whose only affordance is a 1px underline that recolors on hover/focus (the border is ALWAYS 1px, transparent at idle — zero reflow between display and edit, the S5 reserved-space lesson applied to a text box, SOURCE-PINNED the §71 W3 way); click opens the same-box input auto-focused with the whole name selected; Enter COMMITS and an outside click COMMITS exactly like Enter — into the editor's ONE draft (the same field the Name input writes), so an edit is never silently lost and nothing ever auto-saves (the form's own Save path still owns saving, which keeps the SPEC §5.6 shared-item guard standing); Escape is the ONLY reverting path (explicit, user-initiated); an empty name is refused with the editor's own `nameRequired` toast — Enter keeps the edit open, blur reverts — never silent either way; the title's Enter/Escape stopPropagation so the form's container-level Enter-saves handler never fires from the title. Read-only and create mode render today's static heading byte-identically (an affordance must not lie when editing is impossible); the modal variant is untouched — its shell title stays static and its separate Name input is byte-preserved (pinned). The tooltip + the input's aria label reuse the dictionary's own `common.rename` — zero new strings. The Copy audit + the disclosure + the quiet Saved (M2): the AUDIT found the sidebar's two Copy-glyph buttons are NOT identical ("Copy value" = the backend clipboard copy with the §5.2 privacy formats and R1b's one-voice toast; "Duplicate item" = a vault copy through `duplicateItem`) — so NOTHING was removed; the first presentation kept Duplicate beside Copy behind a distinct CopyPlus glyph, and the session's own VLM pass STILL read the pair as "two copy-style buttons… ambiguous/possibly duplicated" — so Duplicate MOVED behind the ⋯ overflow menu (the first menu item, its verb and its tooltip words untouched), leaving the footer's right cluster = "Full editor" + ONE primary Copy + ⋯; the §129 R2 pin was re-aimed with its intent intact (icon-only right cluster, one non-wrapping row, the Full editor label). The VISIBILITY control now rides behind a compact ghost disclosure (the Advanced button's own pattern): the collapsed row names the label AND the current mode — "Value visibility in the app · Masked" (the S5 folder-count middot: punctuation-only, aria-hidden) — collapsed by default on every mount; expanding shows the full THREE-state segmented control byte-identical (the same three radios, the same hints, the same draft write; the persistence path — the save patch's `visibility` — untouched; it is a three-state setting, never a binary toggle, and Secret and clipboard behavior never move — all pinned). The QUIET SAVED: the clean form's save slot speaks a small muted `role="status"` line (a check icon + `common.saved`) instead of F-020's large permanently-disabled "Saved" button — the slot still exists from the first paint (F-020's intent), the volume is turned down, the save toast still fires on every successful save, and the primary Save button takes the slot the moment the draft is dirty. The now-unused `savedNoChanges`/`noChangesYet` dictionary keys are left for S10's sweep (string churn avoided). The pins + gates (M3): 16 new tests in `item-editor-s6.test.tsx` (title idle/click/Enter/Escape/outside-click/empty-both-paths/read-only/modal-untouched + the no-shift source pin; disclosure collapsed-default/non-default-mode-named/three-states-no-switch/in-place-selection/persistence-through-the-patch; one-Copy + duplicate-in-the-menu; the quiet Saved) + the three re-aimed §59/F-020 pins. **Gates on the final tree:** tsc+vite clean, vitest **395/395** (was 379), token lint clean, string lint **94 files / 0 findings — zero new strings**, contrast **34/34** (no new tokens). **VLM:** 8 captures — `docs/assets/2026-12-17-s6-sidebar-{idle,title-edit,disclosure,copy}-{light,dark}.png` (FAKE data, the harness's `?mode=manager` at 1100×1250) — every state verified in both themes, every difference reported. The first round's REAL finds, both fixed and re-shot: (1) the VLM reported "no Saved text in the footer" — TRUE: the harness controls bar's bottom-center zone (440px wide) COVERS the detail column's footer left slot at 1100-wide viewports (pixel-analysis confirmed the status was covered, not missing) — all eight captures re-shot with the bar hidden via eval (the §137 drag-capture precedent, now the rule for every sidebar/footer capture); (2) the two-copy-glyph ambiguity — fixed by the Duplicate relocation above and re-verified: "exactly one blue primary icon button… no second copy-style icon button" in both themes, the idle title reading as plain heading text, the quiet "✓ Saved" visible bottom-left, the collapsed disclosure naming "Masked", the title-edit input heading-sized in the same spot with the text selected and the form unshifted, the expanded disclosure a "three-way segmented group, not a two-state toggle" (the VLM's own words) with Masked selected, and the copy toast reading "Copied — kept out of clipboard history." The explained notes: the masked value's visible last-4 ("THUB") is the Settings "Show last 4" behavior (§5.2/§59, pinned by test — intended, and the fixture's value is FAKE); the toast's transient overlay over content behind it (toasts float by design); long names truncate in the list rows (pre-existing, S8's row-composition scope); the title input's focus ring sits close to the header's maximize button (tight, not overlapping — S8 may tune); the first-round VLM also noted the heading + Name-input duplication (the spec keeps the full editor's Name input and the no-deletions line keeps the inline form's own — S7's helper-text/vertical-overhead round owns any revisit). Zero page errors on the harness across all capture runs. Credentials for the push: used, not stored.

**Next session:** S7 — the editors + overflow/custom-fields polish (the document editor polish per MASTER-SPEC "Document", the credential editor helper-text reduction, the orange "Contains your real value in plain text." subtitle removal, the compact custom-fields empty state) per MASTER-SPEC "Overflow menu and custom fields"; the copy-ready prompt is at the end of this session's report.

---

## Session 2026-12-17 — S5 the Manager hierarchy + item rows: the folder counts inline beside the heading, the rare actions (Move + Favorite) revealed on hover/focus with the space reserved, the grips quiet at idle, the keyboard drag proven live — all milestones, all gates green (frontend-only round; the S2 engine, the S3 search rendering and the S4 popup untouched)

**Goal:** the 10-session roadmap's fifth session per MASTER-SPEC "Manager hierarchy and item rows": M1 the folder rows (inline compact counts, indentation/spacing/grouping); M2 the item rows (Copy/Expand always-visible, Move/Favorite hover/focus-only, grips hidden until engaged, no layout shift, the S3 search rows intact); M3 the pins + gates + the VLM captures.

**Status: DONE — all milestones, committed and pushed. Frontend-only; no Go change, no engine change, no dictionary change (zero new strings), no token change (contrast pairs stay 34).** The folder rows (M1): the count rides INLINE beside the heading — "Credentials · 5 entries", the MASTER-SPEC's own example shape — one line, the heading-to-count gap closed; the middot is punctuation-only (the string lint's symbol exemption) and aria-hidden, the count words are the dictionary's own `tree.folderCount` reused byte-identical (the popup's own use of the same string untouched — its "N entries" preview pins stay green). The single-line folder row also fixes an INVERTED hierarchy the session discovered: §129 R5 suppresses the folder name in under-folder meta lines, so entries under a folder render name-only — the OLD two-line folder rows were TALLER than their own children; folders now read as the compact group headers entries hang under. Tree semantics byte-equivalent: role=treeitem, aria-level/aria-expanded, expand/collapse (chevron + row click + Right/Left), ordering, folder/group semantics, the GapStrip/RootStrip drag targets — every pre-existing tree pin green, untouched. The item rows (M2): the ACTION hierarchy — Copy and Expand keep the always-visible `.clavis-row-action` quiet-at-idle treatment (§129 R5, a pinned decision); Move (the drag grip, the row's "Drag to move" affordance) and Favorite are RARE: `.clavis-row-rare` in globals.css = opacity 0 + pointer-events none at idle with the space RESERVED (opacity, never display — the no-layout-shift mechanism), revealed by four selectors: row hover, row focus-within (the tree's arrow-key focus lands on the row div — the row IS focus-within, so keyboard users see the reveal before Tab), the selected row, and the control's own :focus-visible. Keyboard-reachable by construction — pointer-events gates pointer hits, never focus — and PROVEN LIVE in the harness: the KeyboardSensor drag lifted the GitHub row from the tab-focused grip (Enter → gap strips + overlay chip → Escape cancels clean), and the PointerSensor drag lifted it from the hover-revealed grip (mouse down + 4px move → strips + chip, drop applied a real move, teardown clean). The dnd-kit activator attributes (role button, tabIndex 0, aria-roledescription "draggable") ride the grip untouched. The PINNED star stays visible always — an active state is information, not noise (the accent-pin precedent); only the idle, un-pinned star hides. The flat SEARCH rows share the component and the treatment; the S3 match chrome (chip, highlight, snippet, results header, count, no-results) is untouched and re-pinned beside the rare-class Favorite. The pins + gates (M3): 10 new tests in `manager-s5.test.tsx` (the inline count shape + the middot aria-hidden; the singular "1 entry" through the dictionary; the two-line entry shape where meta exists; the class hierarchy — Copy/Expand no rare class, grip/Favorite rare; keyboard focus landing on both rare controls with the dnd-kit activator wiring; DOM presence at idle = the reserved-space proof; the pinned state keeping aria-checked; the reveal CSS source-pinned the §71 W3 way; the S3 chrome co-existing under the treatment; read-only keeping the disabled favorite present). **Gates on the final tree:** tsc+vite clean, vitest **379/379** (was 369), token lint clean, string lint **92/0 — zero new strings** (the folder count reuses the dictionary; the separator is punctuation), contrast **34/34** (no new tokens). **VLM:** 8 captures — `docs/assets/2026-12-17-s5-manager-{browse,hover,focus,drag}-{light,dark}.png` (FAKE data, the harness's new `?mode=manager`) — every state verified in both themes, every difference reported: the inline counts read exactly "Credentials · 5 entries" / "Prompts · 2 entries" / "Work · 1 entry" / "Servers · 1 entry" in both themes; the grips and unfavored stars are invisible at idle in both themes; the hovered row reveals BOTH rare controls with the VLM's own words "the star and grip appear in reserved slots without pushing content" (the no-layout-shift mandate verified visually); the keyboard-focused row reveals its rare actions; mid-drag the overlay chip, the blue insert line and the "Drop here to move to the top level" strip all render in both themes. The VLM's recorded notes, all explained or owned: (1) the one visible star at idle is the PINNED fixture entry (FAKE Launch brief, pinned: true) — the stays-visible rule working, verified against the DOM's switch states; (2) a "missing Expand" on one row was a resolution misread — disproven at 2x zoom and in the DOM (every item row carries the expand button; GROUP rows never had one, by §55 design); (3) the selected item's TWO tree contexts (the group-member row + the loose row) both reveal — pre-existing §61 selection semantics (selection matches kind+id; both rows carry data-selected and the pre-S5 full-strength rule already applied to both); (4) the dark-theme revealed icons over the selection tint read low-contrast (the muted pair is AA 4.68:1 on selected; the faint grip is a non-text affordance) and the light drag chip's glass translucency (pre-existing §71 overlay) — both S8's tuning scope; (5) the capture-vehicle lessons: agent-browser parks the pointer where its last action left it (a focus capture must park the pointer outside the tree first — the first dark focus capture caught a hover-revealed Postal row and was re-shot parked) and the harness controls bar overlaps the tree's bottom rows (the drag captures hid the bar via eval — harness chrome only). Zero page errors on the harness across all capture runs. **The harness gained `?mode=manager`** — the S3-wished inverse of `?mode=popup`: the popup stage never mounts, the controls bar keeps only the Dark toggle, so Manager tree captures are clean (the S3 round's "harness chrome sharing the page" note is retired). Credentials for the push: used, not stored.

**Next session:** S6 — the Detail sidebar quick-view/quick-edit (inline title editing, one prominent Copy, the Masked/Partial/Full visibility behind a compact disclosure) per MASTER-SPEC "Detail sidebar: quick-view/quick-edit"; the copy-ready prompt is at the end of this session's report.

---

## Session 2026-12-17 — S4 the Mini-mode search UI: the compact match context in the popup, the Recent-first state preserved byte-for-byte (mechanically proven), the neutral label pinned, the VLM's own squeeze find fixed by the compact slot rule — all four milestones, all gates green (frontend-only round; popup.tsx itself untouched)

**Goal:** the 10-session roadmap's fourth session per MASTER-SPEC "Mini-mode search UI": M1 the Recent-first empty state preserved byte-for-byte; M2 the queried palette's compact match context (reusing the S3 pieces in compact form); M3 the secret handling (the neutral chip, one-click copy untouched); M4 the pins + gates + the VLM captures.

**Status: DONE — all four milestones, committed and pushed. Frontend-only; popup.tsx itself was NOT edited (popup/rows.tsx carries the whole change — the palette controller, its keyboard flow, the copy orchestration and the footer/Open Clavis are untouched lines).** The preservation (M1): the empty-query DOM was diffed MECHANICALLY — the same fixture rendered by the pre-S4 rows.tsx (git stash of the one file) and by the post-S4 file, HTML character-identical (8104 bytes; method recorded in DECISIONS §136) — plus the structural pin (the "Recent"/"Favorites & frequent" headers, the recent-then-fill order, Open Clavis, zero match chrome) and the 11 pre-existing popup suites staying green. The compact context (M2): a queried row reuses the S3 pieces — `matchInfo` (lib/clavis/search-match.ts), `HighlightText`/`MatchChip` (entry-list/search-row-bits.tsx), the `search.matchedIn` strings (en+fa) — under the COMPACT SLOT RULE: the chip sits beside the name (flex-shrink 0), a note snippet rides after it in the row's ONE context slot, the folder/tags meta yields in query mode, and the masked preview's cap tightens ×5→×3 of --space-6 when a chip is present — single-line rows on the 28px rhythm, never a second line. `compactMatch` computes the context ONLY when the query carries a word AND the match carries something (a filter-only query keeps today's name+meta+preview rendering exactly). The listbox carries `data-clavis-search-state="results"` under a worded query (the attribute renders away on the empty query — the byte-for-byte path); the no-results create button carries `"no-results"` (the popup's no-results affordance is the create offer — unchanged words). The S2 row-keyed selection, the selKey nearest-survivor fallback and the late-merge tier order (metadata row above the content-only row) are re-pinned under the new presentation. Open Clavis stays visible in the results and no-results states — the footer never changed (pinned). The slot rule is the session's own fix to the VLM's mid-session find: the first pass (chip + meta + ×5 preview) squeezed the neutral row's name to 26px; the rule gives the name-match row its full 118px name and the neutral row 94px. The secret handling (M3): the NEUTRAL "Matched in secret value" chip on content-only rows — never matched text, never a snippet, no tooltip; the red-line pin asserts the row's whole text never contains the query word; one-click copy and Enter-copy are pinned untouched; Ctrl+Shift+Space is untouched (no code path near it). The pins + gates + VLM (M4): 9 new tests in `popup-s4.test.tsx` (the guard arithmetic documented per pin — "graf" prefixes "Grafana token"; "lighthouse" clears the coverage floor over the 30-rune note; "Vault item" is metadata-empty so it can only arrive through the ids-only set; "zzzzq" matches nothing). **Gates on the final tree:** tsc+vite clean, vitest **369/369** (was 360; one run of ten exited code-1 with all 369 passing — the §132 documented content-search.test.ts teardown flake; nine runs fully green), token lint clean, string lint **92/0 — zero new strings**, contrast **34/34** (no new tokens — the amber wash reuses the S3 pairs). **VLM:** 8 captures — `docs/assets/2026-12-17-s4-popup-{recent,search,content-neutral,no-results}-{light,dark}.png` (FAKE data, the S2 harness `?mode=popup`, the controls bar clear at viewport 1100) — every state verified in both themes: the Recent headers/order, the amber wash on the matched runes only, the chips beside the names, single-line rows, Open Clavis in every state, the neutral row with no highlight and no query text. The VLM's recorded notes: the mid-session name squeeze (FIXED by the slot rule, re-measured, re-captured); the dark-theme muted preview/chip borders/amber wash reading subtle (all AA-gated pairs, S8's tuning scope); long-name truncation (pre-existing — the same fixture truncates in browse mode, S5's scope); the content-neutral capture's row shows the fixture's own full-visibility value in its preview (the §59 exception the harness item deliberately carries — identical in browse mode, not a match-derived reveal). Zero page errors on the harness. **Tooling lessons recorded in §136:** agent-browser's `fill ""` clears the input without firing React's onChange (clear queries with Backspace presses); the harness popup panel screenshot needs the `.clavis-pop-in` selector (the `[data-clavis-harness-popup]` wrapper is the documented 0-height quirk) and a ≥1100px viewport keeps the controls bar off the panel. Credentials for the push: used, not stored.

**Next session:** S5 — the Manager hierarchy + item rows (density, inline counts, hover-only rare actions, drag affordances) per MASTER-SPEC "Manager hierarchy and item rows"; the copy-ready prompt is at the end of this session's report.

---

## Session 2026-12-17 — S3 the Manager search UI: the dedicated results state, the Obsidian-style highlighting, the safe snippets + match labels, the neutral content label — all four milestones, all gates green (frontend-only round; Go untouched)

**Goal:** the 10-session roadmap's third session per MASTER-SPEC "Manager search UI": M1 the dedicated results state; M2 the safe match context per row; M3 the behavior pins + the S2 stability rule holding; M4 the gates + the VLM captures.

**Status: DONE — all four milestones, committed and pushed. Frontend-only; no Go change (the M2 match-KIND enum was avoided — the frontend derives every label it needs from the metadata pass + the ids-only content set, so the envelope never grew).** The state (M1): a queried Manager list is now a clearly identifiable results presentation — a `Results for "\u201cquery\u201d"` header with the LIVE count (the rendered rows' truth; the count grows when the late content merge appends), `data-clavis-search-state` markers on the list, an explicit `No results for \u201cquery\u201d — try another word.` line (query quoted, icon kept), and the empty query restoring today's tree/browse chrome byte-for-byte (the treeMode branch never renders search chrome; all 347 pre-existing tests untouched and green prove the restoration). The context (M2): `lib/clavis/search-match.ts` (pure, new) derives per-row match info from ONLY the snapshot's public fields + the ids-only contentIds set — the name's matched runes (Obsidian-style `mark.clavis-hl` on the new `--match-hl-bg` token: #F5EFAE light / #3A3410 dark, AA-verified, 2 new contrast pairs = 34 total), a rune-windowed snippet drawn ONLY from note plain text, and a match-type chip (Name/Key/Note/Folder/Tag/Custom field from `search.matchedIn`, en+fa). An entry the metadata pass did NOT match (only the ids-only content pass found it) gets the NEUTRAL "Matched in secret value" label — never the matched text, never a snippet, no title attribute; the red line is pinned by test. The behavior (M3): clicking a result opens the sidebar exactly as before (row onClick unchanged), Up/Down keyboard nav unchanged, and the S2 late-merge stability rule holds under the new presentation (first-painted order kept, content rows appended — re-pinned). 13 new pins in `manager-s3.test.tsx` (the guard arithmetic documented in each, the \u00a7134 "git" lesson). **Gates on the final tree:** tsc+vite clean, vitest **360/360** (was 347), token lint clean, string lint 92/0, contrast 34/34 AA both themes. **VLM:** 8 captures — `docs/assets/2026-12-17-s3-manager-{search,content-neutral,no-results,browse-restored}-{light,dark}.png` — every state verified correct in both themes; the only VLM notes were the harness's own S2 popup mount sharing the page (harness chrome, not a product surface — clean captures of the Manager alone would need a hide-toggle in a later session) and the pre-existing long-name truncation (S5 owns row density). Zero console errors on a clean harness load. Credentials for the push: used, not stored.

**Next session:** S4 — the Mini-mode search UI (Recent-first empty state, typing transitions to results, compact highlighting, click-to-copy, Open Clavis always visible) per MASTER-SPEC "Mini-mode search UI"; the copy-ready prompt is at the end of this session's report.

---

## Session 2026-12-17 — S2 the engine+harness round: the fuzzy tiers guarded, the content scatter closed, the popup mounted + row-keyed — four milestones, all gates green (frontend locally; Go via CI)

**Goal:** the 10-session roadmap's second session (per `docs/audits/2026-12-17-uiux-refinement-s1-audit.md`): M1 the dev-harness Mini-mode mount; M2 the engine semantics repair symmetric in TS + Go; M3 the row-keyed selection + the late-merge stability; M4 the regression pins, the gates, the six VLM captures.

**Status: DONE — all four milestones, committed and pushed.** The engine repair (M2): the SHORT-WORD GUARD (a 1–2 rune word matches only as a name prefix/exact — "f" no longer returns every row) and the COVERAGE FLOOR (a subsequence must cover ≥ 1/4 of the field's runes — "ghtk" still finds "GitHub token"; the scatter does not) now live identically in `frontend/src/lib/clavis/search.ts` + `internal/search/search.go`, and the content scope's cross-token subsequence is replaced by the TOKEN RULE (token prefix / whole run inside a larger token / ordered segment walk — "graf" surfaces only the Grafana entry; "proddb" and the fa scatter "شرت" match nothing; ids-only envelope and searchRedact untouched). The rules are documented in both file headers and `docs/SPEC.md` §5.1; the choice arithmetic is in DECISIONS §134. The harness (M1): `dev-harness-entry.tsx` renders the real Popup against the FAKE vault with the real "Redact content from search" toggle, a contentMatches delay slider (the race simulator), a Dark toggle and `?mode=popup` for clean captures (both added during this round's own verification — the controls bar originally sat under the popup's fixed panel, unclickable; it now anchors to the viewport bottom). The selection (M3): the popup holds the row's `kind:id` key, index derived per render, nearest-survivor fallback — the async merge can no longer steal the highlight; the EntryList keeps the first-painted order within a query and appends late-merged rows. The pins (M4): 7 new frontend tests (`search-s2.test.ts`, `popup-s2.test.tsx`) + the Go mirrors (`internal/search/s2_test.go`, the closed scatter cases) + the old expectations tightened to the new rules ("github ci" → 0, "ec" → 0; the tree-view flattening pin re-aimed at "github" — a genuine subsequence through the guards; the arithmetic documented in the pin). **Gates on the final tree:** tsc+vite clean, vitest **347/347** (was 340), token lint clean, AA contrast 30/30, zero console errors on a clean harness load; **the Go half is CI-verified on the push: CI run 49902847211 GREEN** (conclusion: success — the Go core job's `go vet` and `go test` steps explicit-green, the Windows runner executing the S2 mirrors in `internal/search`; this sandbox has no Go toolchain, so the runner is the round's Go gate). The six VLM captures, re-shot clean through `?mode=popup` and re-verified (Light/Dark × Recent/query-graf/no-results; all states correct, zero in-popup defects): `docs/assets/2026-12-17-s2-popup-*.png`. **This round's own honest finds, all fixed and recorded:** the suite was RED on resume (the previous pass had re-aimed the tree-view pin at "git" — not a prefix of the 17-rune FAKE name, below the coverage floor); both engine headers said "a third (×3)" where the implemented + SPEC'd rule is a quarter (×4); a harness comment promised `?mode=popup` before it existed; the harness controls were unclickable under the popup panel. The CHANGELOG carried a duplicated header paragraph from an earlier session — removed. Credentials for the push: used, not stored.

**Next session:** S3 — the Manager search UI (the dedicated results state, Obsidian-style highlighting, snippets, match-type labels, counts, the explicit empty state) per MASTER-SPEC "Manager search UI"; the copy-ready prompt is at the end of this session's report.

---

## Session 2026-12-17 — S1 the UI/UX refinement kickoff: repository audit, search defect root-caused, Android located, baseline captured, the 10-session roadmap (audit only — zero code changes)

**Goal:** the owner's uploaded `Clavis-UIUX-Refinement` package (MASTER-SPEC: Refined Bitwarden direction, search repair + UX redesign, Manager hierarchy/sidebar, Mini-mode preserved, Android conservative) — Session 1: audit and plan, do not implement.

**Status: DONE (audit artifacts committed and pushed; no product code touched).** The audit's full record: `docs/audits/2026-12-17-uiux-refinement-s1-audit.md`; the package's progress tracker: `Clavis-UIUX-Refinement/templates/PROJECT-PROGRESS.md`.

**The findings in one breath:** the repo was NOT carrying the extracted package (only the zip) — now extracted at `Clavis-UIUX-Refinement/` root (DECISIONS §133); the desktop stands at v1.30.3 with CI green and vitest 340/340 re-verified fresh (the one content-search.test.ts teardown error is §132's documented pre-existing flake); the **search defect is real and root-caused** — the engine is sound but tier-1 subsequence matching is over-permissive (a single letter matches everything; `graf` surfaced three unrelated entries through unbounded content subsequence), the popup's selection is index-based while `contentMatches` ids merge in a second async pass (rows reorder under the user — the "random selection"), and no search affordances exist (no highlighting/snippets/count/query state — the "no trustworthy context"); the Android app is the separate public repo **assadigit/Clavis-mobile** (Expo SDK 58, bun workspaces, v0.30.3 live, its own ledgers and release rituals) — conservative polish only, its own baseline; four safe baseline screenshots VLM-reviewed in `docs/assets/2026-12-17-s1-*.png` (Manager Light/Dark, sidebar item, search state); the popup has NO harness mount yet (S2's first task). **The plan: 10 sessions** — S2 engine+harness, S3 Manager search UI, S4 Mini-mode, S5 hierarchy/rows, S6 sidebar quick-edit, S7 editors/custom fields, S8 visual pass Light+Dark, S9 Android, S10 acceptance+lockstep release — each with tests + VLM gates, ledgered per AGENTS.md.

**Next session:** S2 — harness popup mount + symmetric engine repair + selection stability (the copy-ready prompt lives at the end of the audit doc and in the session report).

---

## Session 2026-12-16 — §132 the persistence round: the ghost that survived §131 + the upgrade trap — v1.30.3 (the flight is this round's window)

**Goal:** the owner's follow-up — "problem persists… previous versions worked 100% uptime on taskbar, also startups; now the icon fades when the mouse is near it and the .exe has to be run again, repeatedly" — re-audit, fix, fly v1.30.3.

**Status: DONE and RELEASED — v1.30.3 is live (Release 485227728). The flight:** main `bd9a4f7..b94c48e` → CI GREEN (run 49864106319 — the Windows runner executed the rewritten HWND_BROADCAST round-trip and the relay's mutex pair) → the annotated tag v1.30.3 at b94c48e → the Release workflow GREEN (run 49864887139) → both artifacts re-downloaded and byte-verified against GitHub's own asset digests (Clavis-Portable-1.30.3.exe 14,427,648 bytes, sha256 f3183687…cb72; Clavis-Setup-1.30.3.exe 7,992,879 bytes, sha256 2a5face2…8d64), releases/latest → v1.30.3, the descriptive title + the full notes patched via the API. The W9 lockstep pair is CLOSED (the mobile's v0.30.3/vc35 stamp rides its own window).** The re-audit read the pinned Wails beta.33 source and found §131's own flaws: **(1) the deaf watch** — the §131 TaskbarCreated watch window was message-only, and message-only windows never receive broadcast messages (Microsoft's docs are explicit), so Explorer's HWND_BROADCAST never reached it and the every-broadcast layer was dead code in production (its test SendMessage'd directly to the handle — the pump, not the path); only the blind 30 s rebuild ever healed. **(2) the leaking rebuild** — old.Destroy() ran on the timer goroutine, where DestroyWindow fails from any thread but the creating one. **(3) the persistence loop — the reason the owner kept seeing the old behavior at all:** a second launch exits inside application.New BEFORE syncAutostart, so the Run key kept pointing at the old exe; running a new download beside the hidden autostarted copy summoned the OLD app, the boot never switched, and "run the exe again" hid the loop every time. **The fix:** the watch window is now a hidden TOP-LEVEL window (broadcast-reachable, WS_EX_TOOLWINDOW) and its test sends REAL HWND_BROADCAST broadcasts; the rebuild's destroy rides application.InvokeSync; and the **build hand-over** — a different-build launch spawns the incoming exe with `--clavis-takeover` (the relay waits out the predecessor's exit on the single-instance named mutex, then boots first in line), the old instance quits, and the survivor's boot syncs the autostart entry to its own path. Same-path launches keep today's summon exactly; every failure degrades to the pre-§132 behavior. **Tests Go +4; gates fresh:** gofmt (the sandbox tab artifact repaired via gofmt -w), `GOOS=windows go vet`, `go test ./internal/...` (9 pkgs), PE32+ cross-build (14,315,520 bytes local), govulncheck clean (GOOS=windows), tsc+vite, vitest 340/340 (one pre-existing teardown flake in content-search.test.ts — proven on the pristine tree), token lint, string lint 90/0, AA 30/30. Version 1.30.3 in all five places (`scripts/w9_version_stamp.py`). **The owner's device checklist rides the Release notes:** run the new download while the old Clavis sits in the tray — the NEW build's window opens (the old copy steps aside); reboot — the key icon is beside the clock, no fading ghost; after the reboot the running version is the one last launched. The mobile twin: verify-only + the v0.30.3/vc35 stamp, its own window.

---

## Session 2026-12-16 — §131 the boot round: the autostart tray ghost on the owner's portable — v1.30.2 RELEASED, the W8 lockstep pair CLOSED (the twin's v0.30.2 stamp rides its own window)

**Goal:** the owner's report — the portable auto-starts at every Windows restart but "goes out of the taskbar, and when mouse hovers it it fades and I have to run the file again. However, in setting the automatic startup is turned on. Also previous versions didn't have this problem" — audited, fixed and flown as v1.30.2.

**Status: DONE and RELEASED — v1.30.2 is live (Release 484767280). The flight:** main `8f27dac..c42f4fb` → CI GREEN (run 49795922200 — the Windows runner executed the tray-watch round-trip) → the annotated tag v1.30.2 at c42f4fb → the Release workflow GREEN (run 49796430735) → both artifacts re-downloaded and byte-verified against GitHub's own asset digests (Clavis-Portable-1.30.2.exe 14,423,040 bytes, sha256 fd053535…44bc; Clavis-Setup-1.30.2.exe 7,990,286 bytes, sha256 759cc7d3…88f2), releases/latest → v1.30.2, the descriptive title + the full notes patched via the API. The audit: the boot path is byte-identical since v1.28.0, Wails is pinned beta.33 since v1.0.0, the updater never auto-installs, bound-method panics are recovered, a second instance exits before creating any window — nothing kills the boot instance. The finding: the **logon tray race** — the icon registers against a taskbar Explorer then rebuilds; the orphaned registration is the fading ghost, and with `--hidden` (§3.1) there is nothing else to see. The framework's own TaskbarCreated re-add debounces at one per second, so the second broadcast of a logon burst is dropped. The fix, all Clavis-side: (1) `internal/system/traywatch_windows.go` — a no-debounce TaskbarCreated watch on its own thread (message-only window + pump), with the `!windows` no-op twin; (2) `app.go` `RebuildTray` + `WatchTrayHealth` — a serialized destroy-and-rewire through main.go's extracted `wireTray` factory (boot and heal share one wiring path), armed 15 s after ApplicationStarted (never racing the boot tray into a double icon); (3) one blind rebuild 30 s into a `--hidden` boot as the backstop. `--hidden` and the autostart entry stay as designed. **Gates:** gofmt, `GOOS=windows go vet ./...`, `go test ./internal/...` (9 pkgs), the PE32+ cross-build (14,302,208 bytes locally), govulncheck clean (GOOS=windows), tsc+vite, vitest 340/340, token lint, string lint 90/0, AA 30/30 — plus the three platform-split Go pins (the Windows round-trip pair proves on CI what this Linux sandbox cannot execute). **The honest limit:** the owner's exact logon is not reproducible here; if the ghost persists on their machine after v1.30.2, the next round adds a privacy-safe boot milestone log to catch the process-death alternative the audit could not fully exclude.

**The device checklist shipped in the Release notes:** reboot Windows with the portable's autostart on — the key icon is beside the clock within a minute of the desktop settling, every time; a mid-boot taskbar rebuild no longer strands it; hovering always finds it live; and running the file again remains the always-works fallback. **The mobile twin's v0.30.2/vc34 stamp** rides its own window in its repo (verify-only; the phone has no tray).

**The owner's device checklist (rides the v1.30.2 Release notes):** reboot Windows with the portable's autostart on — the key icon is beside the clock within a minute of the desktop settling, every time; if the desktop rebuilds its taskbar mid-boot (the second icon flash some machines show), the icon comes back on its own; hovering the tray icon always finds it live (no fading ghost); and if the icon ever looks stale, one click on it — or running the file again — is enough, exactly as before.

---

## Session 2026-12-16 — §130 the owner's two-bug round: the dead New menu + the missing full-screen and rich-text affordances on single new items — v1.30.1 RELEASED, the W7 lockstep pair CLOSED (the twin's v0.30.1 flew the same window)

**Goal:** the owner's report on flying v1.30.0 — "when you click new item/new group nothing happens, if you've already added something… the button becomes unresponsive" and "the rich text editor and full screen option is not shown (buttons and features) for single new items." Audit both, fix both, ship v1.30.1.

**Status: DONE and RELEASED — v1.30.1 is live (Release 484224418); the W7 lockstep pair is CLOSED (the mobile's v0.30.1, Release 484233642). The flight:** main `fa659b3..3e177e2` → CI GREEN (run 49710483335) → the annotated tag v1.30.1 → the Release workflow GREEN (run 49710930449) → both artifacts byte-verified against GitHub's own digests (Clavis-Portable-1.30.1.exe 14,412,800 bytes, sha256 16d32e3b…5688; Clavis-Setup-1.30.1.exe 7,984,138 bytes, sha256 a3df9753…36ec), releases/latest → v1.30.1, the title + full notes patched via the API. The twin flew via the Run-button dispatch — the arming push did not auto-fire (the `branches: ain]` filter's fail-open did not hold this window; corrected to the plain `main` spelling in the mobile's graft); run 49711391049 ALL GREEN, the APK three-way verified, releases/latest → v0.30.1. The round (single commit):
1. **The dead New menu — a React 19 real-webview/jsdom divergence.** The Menu component's portaled panel (ui/menu.tsx, v1.16.0's §58 portal) closed itself from an `onClickCapture` on the panel div. In the real webview, the container's capture listener returns and the discrete-event update FLUSHES there — before the bubble listener runs — so the panel (and every menuitem with it) unmounts before the item's own `onClick` is dispatched: the action never fired, the menu just closed. **Every menu in the app rode the same dead path** (the New menu, the sort picker, the More-actions exports), while jsdom — one dispatch, no mid-dispatch flush — kept the shipped menu test green across 332 tests. Isolated by instrumenting the live harness (native button/body listeners fired; React's panel capture fired; the item's onClick never did; deferring the close restored it). **The fix: the close moved to the panel's BUBBLE-phase `onClick`** — the item's onClick runs first in the same dispatch, one batched update, the unmount commits after the event: correct by construction in every environment. The lesson is on the record in DECISIONS §130: this class of bug is invisible to jsdom; the real-browser harness round is the gate that catches it.
2. **The full-screen option for single new items.** `Creating.fullscreen`; the manager renders the create ItemEditor with `variant={fullscreen ? "modal" : "inline"}` — the SAME instance flips presentations (the create key is unchanged), so **the draft rides the flip** (verified live: "Draft keeper" survived both directions). ×/Esc/scrim exit the presentation back to inline WITHOUT the discard guard — nothing is discarded, so no confirm (only Cancel discards, exactly as the inline form always has); the edit modal's dirty guard is unchanged. The header expand + the footer's labeled launch ride the create form like edit mode's; the create modal speaks create labels ("New item" until a name is typed).
3. **The rich text note.** The NOTE field is the document editor's RichTextEditor (bold/italic/underline/strike, align ×3, lists ×2, emoji, undo/redo/clear) in both modes and both presentations, rows 4 inline / 10 in the modal. **Storage: the vault's existing rich-doc convention, extended to notes — plain stays plain.** Unformatted notes stay byte-exact PLAIN strings (`richToPlain(plainToRich(x)) === x`; `richHasFormatting` is the opt-in gate); only a note that actually uses formatting stores the `<!--clavis-rich-->` sentinel + sanitized HTML. Every existing vault — and the mobile twin's prose note — reads exactly as before for the unformatted case. The whole boundary is two pure helpers (`noteToEditorHtml` / `noteFromEditorHtml`, editors/rich-text.ts). The search seams match the PLAIN text on both sides (TS `richPlainText`; Go `store.DocumentPlainText`) — "div" can never match a formatted note; item-md/txt exports never carried notes (audited: MdItem.Note is dead weight); JSON stays verbatim (lossless). **The mobile follow-up, on the record:** the mobile renders a formatted note as the raw stored string until its own rich-notes round (its richdoc machinery already exists for documents); recorded in DECISIONS §130 so it cannot be lost.

**Tests 332 → 340** (8 pins — the round-trip, the rich-note load, the create-fullscreen behavior, the R3 rewrite, the search case, the four pure boundary rules). **Gates, fresh on this tree:** gofmt; `GOOS=windows go vet ./...`; `go test ./internal/...` (9 pkgs); the PE32+ GUI cross-build (20,538,880 bytes local); govulncheck "No vulnerabilities found."; tsc+vite (dist re-built for the embed); vitest **340/340**; token lint; string lint 90/0; AA contrast 30/30. **The live harness round** walked the owner's exact flows end-to-end — the menu create after a prior create; the draft-carrying flip; the toolbar present; zero console errors — and re-shot three angles to `docs/assets/2026-12-16-w7-*`. Version 1.30.1 in all five places (`scripts/w7_version_stamp.py`). The mobile half: verify-only + the v0.30.1/vc33 stamp.

## Session 2026-12-15/16 — §129 the PC polish round: the desktop's five-finding audit CLOSED and RELEASED (v1.30.0 live; rebuilt after the sandbox recycle; the flight FLOWN the same window — the pair CLOSED)

**Goal:** the owner's PC polish audit — toast residue on shortcut copy, the editors' stacked toasts, the ragged inline-editor footers, mono prose surfaces, the header's button alignment, the tree's density — five findings, one round, v1.30.0.

**Status: DONE and RELEASED — v1.30.0 is live (Release 484143050).** The round (single commit): (1) **the popup's toast residue** — the hotkey popup's secret-note toast lingered in the hidden webview and reappeared on the next press; popup-root now dismisses every toast the moment the window hides (the note still rides the 500 ms the palette stays up — the mobile QuickSheet's in-sheet pattern; the failure toast is swept too); (2) **the editors' one voice** — item copy, group copy, "Copy all as markdown" and the document copy each stacked two strips; all four collapsed to `containsSecret ? note : label` (markdown always speaks the note — the backend's verdict); (3) **the footers** — one non-wrapping row, icon-only right buttons (titles/aria carry the words), "Full editor" keeps its label, `.clavis-btn` gains the shared `--btn-min-h` token; (4) **the NOTE field** de-monoed (the mobile's note is prose — parity); the document plain editor KEEPS mono on evidence — the mobile's own DocumentEditorSheet documents the deliberate choice with a claimed desktop parity, and the mobile half is verify-only this round; (5) **the list header** — the search input + New + sort share one row on the input's centerline (the triggers ride inside the SearchField's row), the scope hint its own line below (left edge unchanged); (6) **the tree** — rows ride `--tree-row-min-h` (36px) with a 4px inner gap, counts carry a trailing gap before the row-action icons, and under-folder rows stop repeating their parent's name in meta (the flat list byte-identical; a root-group member still names its own folder). Tests **324 → 332** (8 pins, one fact each). Gates: gofmt/vet/go-test/PE32+ cross-build/govulncheck/tsc+vite/vitest/token lint/string lint/AA 30/30 — all green fresh on the rebuilt tree.

**The rebuild (2026-12-16):** the sandbox recycled between turns and stripped both repos' local trees — the commits had never been pushed (the PAT was rejected by GitHub on every attempt across three messages, both auth schemes, /user and the repo endpoint — "Bad credentials", the token itself is dead, not a scope gap). The round was rebuilt from the session's saved recipe (the eight test pins in scripts' w6_tests/, the ledger texts, the R3 edit script, the w5 stamp pattern) against a fresh anonymous clone; the five harness angles were re-shot with the same measured geometry (74.75 shared centerline, 232 hint edge, the taller tree, one toast strip, Inter NOTE / Mono key+preview, the doc editor's mono untouched). The commits are new SHAs; the remote never lost anything. **The flight, FLOWN the same window (the third token crossed the chat — the two before it authenticated but carried Contents:read only):** main `2b7486c..a76ce32` → CI GREEN (run 49695674245) → the annotated tag v1.30.0 → the Release workflow GREEN (run 49696003410) → **Release 484143050 live**, both artifacts re-downloaded and byte-verified against GitHub's own asset digests (Clavis-Portable-1.30.0.exe 14,411,776 bytes, sha256 f6b6be10…280b; Clavis-Setup-1.30.0.exe 7,983,842 bytes, sha256 c512aff7…185f), releases/latest → v1.30.0, the descriptive title + full notes patched via the API. The mobile twin, FLOWN the same window in three attempts (the transient Plugin Portal miss on the arming push; the re-fly exposing the re-derived stamp's one missed aapt guard — build-all.sh still pinned versionCode='31' — fixed under scripts/** with the fix's own push re-arming the flight; then run 49699635209 ALL GREEN): Release 484168616 live, the APK 30,451,265 bytes sha256 1542b5be…c5f2 byte-verified three ways, releases/latest → v0.30.0. **The W6 lockstep pair is CLOSED: v1.30.0 + v0.30.0.**

## Session 2026-12-15 — §72 the W5 parity round's icon half: v1.29.0 RELEASED (the code 464efde + the CI-red fix 7cb6abd + the flight this entry) — the lockstep twin's APK flight FLOWN after the owner's public-flip (the pair CLOSED)

**Status: DONE and RELEASED — v1.29.0 is live (Release 483267168).** The code half (464efde, described below) landed with one CI-red the fix commit answered (7cb6abd: `TestAutoClearOtherStubBuildsOnLinux` had run unguarded on the Windows runner — where the same `realAccess` is the live Win32 pair — and its no-op assertion emptied the real clipboard and failed; the stub test moved to `autoclear_stub_test.go` behind `//go:build !windows`, the engine tests stay platform-neutral; CI green at 7cb6abd). The annotated tag v1.29.0 at 464efde → the Release workflow GREEN (run 49550111855) → Release 483267168 live with both artifacts in the self-updater's exact names, re-downloaded and byte-verified against GitHub's own asset digests — Clavis-Portable-1.29.0.exe 14,411,776 bytes (sha256 9d054f1f…3355) + Clavis-Setup-1.29.0.exe 7,983,699 bytes (sha256 3521c4e3…a1dd) — releases/latest → v1.29.0; the descriptive title + the full notes (the device checklist rides them) patched via the API. **The lockstep pair: CLOSED — the mobile's v0.29.0 flew in the lift's window (the owner made the repo public 2026-12-15; three free runner attempts — the `oven/setup-bun` lineage misspelling and the tag's committer identity, each fixed in flight; run 49558372213 ALL GREEN: Release 483338889, the APK 30,451,269 bytes sha256 f211cdf8…92e42 byte-verified three ways, releases/latest → v0.29.0 — the mobile repo's own record). The §127 gap list is now EMPTY on both sides: the clipboard auto-clear — the audit's last open line — SHIPPED inside the same tagged 464efde (internal/clipboard/autoclear.go +152, autoclear_windows.go 86, autoclear_other.go 17, the engine armed on every successful WriteText and disarmed at QuitApp, 9 tests green in the tagged tree — the §72 closeout's own greps re-verified it this window); the record's earlier 'its own round's ask' sentences misread the commit's contents. The W5 pair closes at FULL §127 parity — every gap on the audit's list flown.**

**Goal:** close the desktop's first owed-back gap from the §127 parity audit — an emoji picked on the phone (the §88 field, learned v1.17.0) was invisible here; thread it through every row and both editors, rescind the v1.17.0 "renders nothing" comment, stamp 1.29.0.

**Status: DONE at the working tree — all gates green locally; NOT yet committed/tagged/pushed/released (the caller flies those).** The round: (1) `EntryTile` grows `icon?: string` — the emoji renders inside the tile (`clavis-icon-emoji`, globals.css beside the tile rule), absent → today's glyph byte-for-byte; (2) twelve row sites threaded — EntryListRow (flat + tree), tree.ts itemRow/groupRow, the list's trash rows, trash-view rows, the popup's PopupRow (four builders + the lead), group-editor member rows, manage-items sortable + candidate rows; (3) both editors pick it — the Smile button beside the header tile opens the existing EmojiPanel, "None" clears, the mobile's landed en/fa sentences VERBATIM (editorFields.icon/iconNone/iconChangeHint: "Icon"/"None"/"Tap to pick an emoji" — «آیکون»/«بدون آیکون»/«برای انتخاب ایموجی بزنید»); (4) ItemDraft/GroupDraft.icon through every save path (createItem/updateItem/splitItemForGroup/createGroup/createGroupFromEnv/createGroupFromDoc/updateGroup — the D-A verbs accept them: absent keeps, "" clears); (5) the rescind — model.go's v1.17.0 sentence replaced, types.ts's mirror updated, SPEC.md carries no copy (grepped); (6) version 1.29.0 in all five places (`scripts/w5_version_stamp.py`, exactly-once asserts, diff = version bytes only). Tests: frontend **314 → 324** (`icon-thread.test.tsx`, the plan's 9 + one whole-list pin), Go untouched/green. Gates: gofmt clean, `go test ./internal/...` green, tsc+vite clean, 324/324 vitest, token lint, string lint, AA contrast.

**Next session / the caller's window:** commit + tag v1.29.0 + push + the Release flight (the §71 W4 pattern: annotated tag at the code tree, Release workflow, both artifacts byte-verified, the descriptive title + notes with the device checklist — "pick an icon on either device, see it on both"). The lockstep pair: the mobile's v0.29.0/vc31 flew its §128 W5 half in its own repo. CORRECTED AFTER THE FLIGHT: the clipboard auto-clear was never left — it rode the same tagged commit (autoclear.go + its Windows/stub builds + 9 tests, armed on every copy). The §127 gap list is empty; nothing is owed on either side.

**The owner's device checklist (rides the v1.29.0 Release notes when flown):** an entry given an icon ON THE PHONE now shows the emoji on the desktop too — the manager list, the tree, the trash, the popup palette, every member row; open either editor — the Smile button beside the title tile picks or clears an icon ("None"); save and the emoji rides the vault verbatim (§88: never trimmed, never stripped); switch to فارسی — «آیکون»، «بدون آیکون»، «برای انتخاب ایموجی بزنید». Nothing about the vault format changes — no migration, no schemaVersion bump; phone-written vaults re-saved here stay byte-identical.

---

## Session 2026-12-14 — §71 W4 the backups round's desktop half: v1.28.0 RELEASED (the code 76afa56 + the flight this entry) — the mobile twin's v0.28.0/vc30 flight PENDING (its own repo, its §123 wall)

**Goal:** the owner's fourth report ("must show the 3 recent ones, but have a button that shows all backups (up to 30 backups) + manual backup option") executed as the desktop half of W4 — the manual verb, the retention cap, the 3-recent + Show-all + Back-up-now UI, both languages.

**Status: DONE and RELEASED — v1.28.0 is live.** The code half landed in one commit — 76afa56 (the round: the Go manual verb + retention three-split + the UI + the 1.28.0 stamp, `scripts/w4_version_stamp.py`; +9 Go tests, frontend 309 → 314) — with **CI green on main at 76afa56 (run 49197682084)**. The ledgers grafted in the same session (DECISIONS §71 W4 execution entry, BUILD_LOG's session entry, CHANGELOG's entry — the four W4 files in one docs commit). The annotated tag v1.28.0 at the code tree 76afa56 (drafted letter by letter, the doubled-word check clean — the v1.25.0 «توکن توکن» lesson held) → the tag push triggered the Release workflow, GREEN (run 49198239120) → **Release 481023559 live** (https://github.com/assadigit/Clavis/releases/tag/v1.28.0) with both artifacts in the self-updater's exact names, re-downloaded and byte-verified against GitHub's own asset digests: `Clavis-Portable-1.28.0.exe` 14,393,344 bytes (sha256 4623222835df79291ab85f6d932dbfeaa6822391dd70196c7a74df35ad2cc974, PE32+ GUI x86-64) and `Clavis-Setup-1.28.0.exe` 7,979,936 bytes (sha256 b2103cf52656eb50d58e6f71580436a77705df3dab43a5901a526cc0eab16c17, NSIS installer) — `releases/latest` → v1.28.0; the descriptive title + the full notes body (the W4 what's-new + the device checklist + the no-vault-change note) patched via the API. The W4 change set: **Back up now** — `Store.BackupNow` writes a `manual` kind backup (`clavis-data-YYYYMMDD-HHMMSS-manual.json`, the same-second 1s bump surviving the suffix, the same index + retention path; the vault itself never changes; read-only refuses), riding the `backupNow` dispatch action + the `Clavis.BackupNow` Wails binding; **retention cap 30** — `applyRetentionLocked` three-split: newest 10 dailies + newest 20 manual (`ManualKeep`), the pre-* kinds' PreKeepDays rule untouched (test-pinned both directions); **the UI** — the 3 most recent shown, "Show all backups (N)" expands the full list (≤ 30) inline / "Show recent only" collapses, the "Back up now" row above the list with the "Backup made." toast, restore per-row unchanged; en+fa for all 5 new keys. The real-browser harness round verified live: the toast, the count, the manual rows, the visible 1s bump (021903 → 021909 → 021910), the disclosure both ways, zero console errors (`docs/assets/2026-12-14-w4-backups-settings.png`).

**The lockstep pair is NOT yet closed: the mobile's v0.28.0/vc30 — its session runs in ITS OWN repo (its HANDOFF already points there; its opening concerns are the §123 billing wall and the broken release-v0.26.0.yml trigger block, the orphaned paths-list bug recorded in W3's machine-side closure). W4 closes only when that twin flies.**

## The owner's device checklist (rides the v1.28.0 Release notes)

Install v1.28.0 over v1.27.0 (the self-updater finds it — Help → Check for updates — or run Clavis-Setup-1.28.0.exe; the portable edition swaps Clavis-Portable-1.28.0.exe); open Settings → Data → Backups — the section shows **your 3 most recent backups**; with more than 3, a "Show all backups (N)" button appears (click: the full list expands inline; "Show recent only": it collapses back). Click **"Back up now"** — the "Backup made." toast appears and a fresh `…-manual.json` row lands in the list; click it twice in the same second — two rows one second apart, never one overwriting the other. Restore any row (manual or automatic) exactly as before. Switch the language to فارسی — the whole Backups surface reads Farsi («همین حالا پشتیبان بگیر», «پشتیبان ساخته شد.», «نمایش همهٔ پشتیبان‌ها (N)») — and back, byte-today. Nothing about the vault format changes — no migration, no schemaVersion bump; your existing backups list exactly as v1.27.0 showed them.

## The §71 round: ALL FOUR desktop halves now flown (W1 v1.25.0 · W2 v1.26.0 · W3 v1.27.0 · W4 v1.28.0)

The desktop's share of the owner's four reports is complete. **The round closes per §13 when the mobile's v0.28.0/vc30 flies (its own repo, its own session).** After the pair closes, the next desktop asks start their own AGENTS §3 audit + spec sessions — nothing is queued in THIS repo beyond the owner's real-machine smoke tests (standing: the W1 glossary flags, the W2 scope toggle, the W3 drag round, the W4 checklist above).

---

## Session 2026-12-12 — the "I still dont see V24" fact-check + the v1.24.x release-title polish (no code)

**Goal:** the owner reported "I still dont see V24 in the github" — verify the live release state end to end and answer.

**Status: DONE AND VERIFIED LIVE — v24 IS on GitHub.** Everything re-verified this session: the repo is public (`private: false`), `main` at `ffbedda` fully pushed, tags `v1.24.0` + `v1.24.1` on origin, both releases published, non-draft, non-prerelease, with both artifacts in the self-updater's exact names (`Clavis-Setup-1.24.1.exe` re-downloaded and byte-verified: 7,972,455 bytes, sha256 `ed95a35abe7c17…`, PE "MZ"); `releases/latest` = v1.24.1; CI on main green (runs 48769798568 + 48771182341, govulncheck included); the release pages serve HTTP 200 to an anonymous browser. **The naming answer for the owner: the desktop's "v24" ships as `v1.24.0` (the §125 folder unification) plus the `v1.24.1` re-cut — the `vMAJOR.MINOR.PATCH` shape the Release workflow's version guard and the self-updater require; there is no (and must be no) literal `v24` tag.** The one real gap found and fixed (cheap + reversible, DECISIONS §70): the v1.24.x releases carried bare titles while all 36 earlier ones are descriptive — patched the `name` field only via the API: **"v1.24.0 — Folders: one container, one word"** / **"v1.24.1 — toolchain fix, CI green again"**, verified live on the public Releases page. If the owner was looking at **Clavis-mobile** for `v0.24.0`: that half is its own repo's session, untouched here (read-only check: its latest release stands at v0.23.0).

**Direct links for the owner:** https://github.com/assadigit/Clavis/releases · https://github.com/assadigit/Clavis/releases/tag/v1.24.0 · https://github.com/assadigit/Clavis/releases/tag/v1.24.1

**What the owner should check on a real machine:** unchanged from the v1.24.1 round — `releases/latest` serves v1.24.1; the device checklist rides the Release notes.

**Next session: nothing pending in THIS repo** beyond the owner's real-machine smoke test. The mobile repo's v0.24.0 (its §125) runs in its own session. Phase 2 candidates: kind filter chips, tag chips + #tag autocomplete, saved filters, the refusal sentences' word, SPEC.md's prose cleanup.

## Session 2026-12-11 (later) — the govulncheck round: the go1.27.5 toolchain bump, v1.24.1 released (CI green again — the §125 strings re-cut on the fixed toolchain)

**Goal:** the owner answered the HANDOFF flag: "Make repo public, the ci will be okay then release the version."

**Status: DONE AND RELEASED — v1.24.1 is live and CI is green.** **Verified live: CI on main fully green first** (run 48769798568 on e6a7132 — both jobs, govulncheck included, the first green run since the advisory wave), **then the Release workflow GREEN on the tag push** (run 48770402213, windows-latest, building on go1.27.5 per go.mod) and the release (id 478057031) published, non-draft, with both artifacts in the self-updater's exact names — `Clavis-Portable-1.24.1.exe` (14,371,328 bytes, downloaded and byte-verified PE32+ GUI, sha256 `89d64f6f…`) + `Clavis-Setup-1.24.1.exe` (7,972,455 bytes, NSIS, sha256 `ed95a35a…`) — `releases/latest` returns v1.24.1; the notes carry the what's-new + the device checklist + the full 609-leaf glossary. **The fact-check (the owner's premise):** the repo was **already public** (`private: false` on the API; public since 2026-12-03 — Actions have run free and green all along, including v1.24.0's runs). Visibility was never the CI's problem; the one red step was `govulncheck`: 5 Go **standard-library** advisories (GO-2026-7037/7038 + 3, DoS-class, net/http / encoding/json / mime/multipart) **fixed in go1.27.5**, while `go.mod` pinned `go 1.27.4`. **The fix — the cause, never the gate** (no advisory allowlist): `go.mod` 1.27.4 → 1.27.5, one byte-safe line — CI's `setup-go` reads `go-version-file`, so the directive is the whole fix. **The re-cut: forward-only as v1.24.1** (re-tagging v1.24.0 would put two different executables under one name — the §34 exact-name trust; its 2+2 asset downloads were this session's own verification fetches) — v1.24.1 = the §125 folder unification rebuilt on the fixed toolchain, the shipped build now passing the very gate that was red. Proofs: gofmt/vet/`go test ./internal/...` green on 1.27.5, the production exe cross-builds (PE32+ GUI), and the decisive local run — `govulncheck ./...` under `GOOS=windows` (CI's analysis target; the linux-target analysis cannot load the Wails CGO/GTK types — a tool limitation, not a finding) returns **"No vulnerabilities found."** Frontend gates green (tsc + build, 291/291 vitest, token lint, contrast 30/30, lint:strings 90/0). Version 1.24.1 in all five places (`scripts/v1_24_1_stamp.py`, which also carries the go.mod patch). DECISIONS §69 (the desktop's own numbering continues, per the §125 note) carries the round.

**What the owner should check on a real machine:** nothing new functionally — v1.24.1 is v1.24.0's folder unification on the fixed Go toolchain; `releases/latest` serves it; the device checklist rides the Release notes.

**Next session: nothing pending in THIS repo** beyond the owner's real-machine smoke test. The "Needs the owner's attention" flag below is RESOLVED by this round. The lockstep pair — the mobile's v0.24.0 (its §125) — still runs in its own repo. Phase 2 candidates: kind filter chips, tag chips + #tag autocomplete, saved filters, the refusal sentences' word, SPEC.md's prose cleanup.

## Session 2026-12-11 — the classification ontology round: §125's desktop half BUILT and RELEASED as v1.24.0 (folder ≡ category — one container, one word; the English UI says Folder everywhere)

**Goal:** execute the DESKTOP half of `docs/specs/folder-category-unification.md` (§125, the twin of the mobile repo's own §125 half) — settle the classification ontology in the ledger and unify the user-facing word to Folder, strings-only, en + فارسی.

**Status: DONE AND RELEASED — v1.24.0 is live.** **Verified live: the tag push ran the Release workflow GREEN (run 48762581045, windows-latest) and the release (id 478006035) is published, non-draft, non-prerelease, with both artifacts in the self-updater's exact names — `Clavis-Portable-1.24.0.exe` (14,351,872 bytes, downloaded and byte-verified as a PE32+ Windows GUI executable, sha256 `e4997db8…`) + `Clavis-Setup-1.24.0.exe` (7,960,751 bytes, NSIS, sha256 `46c71836…`) — and `releases/latest` returns v1.24.0. The Release notes carry the what's-new + the device checklist + the full regenerated fa/en glossary (609 leaves). CI on main: every functional gate green on GitHub's runners; the one red step is `govulncheck` (pre-existing — see the flag below).** The ontology is settled in DECISIONS §125 (the twin entry — the same ontology table and G1–G5 as the mobile's §125, one voice; the numbering note explains the §125 slot riding the mobile's number while the desktop's own sequence continues from §69): **folder ≡ category was always ONE entity** (`categoryId`/`categories[]` on the wire forever, G5); kind is derived, never user-created (Phase 2 filter chips); tags stay flat, entry-level. The UI delta: 22 English dictionary values reworded (sidebar Folders/Add folder/New subfolder + the toast family, `editorFields.category` "Folder", categorySelect No folder/New folder…, the search hint "(try #tag or @folder)", `dataTools.contains` "…and N folders.", the reset + updater copy) — **fa.ts needed ZERO changes (already پوشه since the tree round — the drift was English-only)**; eight test label assertions updated; i18n keys, wire names, the `@` prefix's semantics and every schema byte identical (the untouched Go byte-identity suites green are the proof; the only Go byte touched is the AppVersion stamp). The grep proof: `rg -i "categor" frontend/src` returns identifiers, wire names, comments, test descriptions and the D38 parity constants (the store's refusal sentences keep the word this round — Phase 2, lockstep, only if the owner wants them reworded) + one pinned value exception, `emojiPicker.categoriesAria` "Emoji categories" (the Unicode dataset's taxonomy word — the CLDR GROUP_TABS situation; fa says دسته‌های ایموجی, never پوشه). Gates at the release boundary: gofmt (Go 1.27.4 user-space, reinstalled this session — the box had no Go), `GOOS=windows go vet`, `go test ./internal/...`, tsc + vite build, **291/291 vitest**, token lint, AA contrast 30/30, `lint:strings` (90 files, 0 literals), the production exe cross-build (PE32+ GUI). Version 1.24.0 in all five places (`scripts/section125_version_stamp.py`, m6's byte-safe shape).

**What the owner should check on a real machine (the device checklist rides the Release notes):** the sidebar's Folders block (Add folder, New subfolder, the folder toasts); the editor's Folder field + picker (No folder / New folder…); the manager's search hint "(try #tag or @folder)" with the `@`-by-folder-name search still working; the import dialog's "…and N folders." line; and the فارسی surfaces (already پوشه — nothing should have changed there).

**Next session: nothing pending in THIS repo** beyond the owner's real-machine smoke test. **The lockstep pair's other half — Clavis Mobile v0.24.0 (versionCode 26, its DECISIONS §125) — runs in its own repo** (its ledger stood at §124 and its build had not run when this half landed, confirmed by the read-only reference clone; the two halves interlock by voice, not by data). Phase 2 candidates parked on the roadmap: kind filter chips, tag chips + #tag autocomplete, saved filters, the refusal sentences' word, SPEC.md's prose cleanup.

**Needs the owner's attention (pre-existing, NOT this round's work — AGENTS §4 report-don't-fix):** CI's Go job has been red on **govulncheck** since the §125 spec-graft commit (run 48759765814 — before this session touched anything): 5 Go **standard-library** advisories (GO-2026-7037/7038 + 3 more, net/http + encoding/json + mime/multipart), all **fixed in go1.27.5**, while `go.mod` pins `go 1.27.4`. Clavis code is not at fault and every functional gate (fmt/vet/tests/build) is green; the fix is a one-line toolchain bump (`go 1.27.4` → `go 1.27.5` in `go.mod`) — but that changes the toolchain that builds the shipped exe, so it deserves its own small round with its own gates rather than riding this strings-only release. The Release workflow runs no govulncheck, so v1.24.0's publication is unaffected.

## Session 2026-12-08 (e) — the multi-vault BUILD COMPLETE: M1–M6 landed + v1.23.0 released (the vault switcher; the harness round caught three real bugs on the way)

**Goal:** execute the DECIDED spec `docs/specs/multi-vault.md` (A/A/A, DECISIONS §67) milestone by milestone and release v1.23.0 as the lockstep reference — one install, many vaults, one-tap switching, per-vault independent backups.

**Status: DONE AND RELEASED — v1.23.0 is live.** **Verified live: the tag push ran the Release workflow GREEN (run 48092647738, windows-latest) and the release (id 473932418) is published, non-draft, non-prerelease, with both artifacts in the self-updater's exact names — `Clavis-Portable-1.23.0.exe` (14,351,872 bytes, downloaded and byte-verified as a PE32+ Windows GUI executable, sha256 `0372dc4881e1484f952803ebfda296d733b0bf43516be662b518a79714d55057`) + `Clavis-Setup-1.23.0.exe` (7,813,545 bytes, sha256 `9932f1fb30c721a21ce1875878e22964e44296005043466de9bf1351d6ca6075`) — and `releases/latest` returns v1.23.0. The Release notes carry the what's-new + the device checklist + the FULL regenerated fa/en glossary (609 leaves, the vault rows riding it — `scripts/gen_glossary.ts` imports the live dictionaries, no re-parsing drift). CI on main green the same push (run 48092622409).** Milestones, all verified then committed and pushed: **M0** the ledger stitch (DECISIONS §67 / CHANGELOG session (d) / the previous HANDOFF entry, byte-verbatim from the audit's appendix); **M1** `internal/vaults` — the registry (defensive parse; scan rebuild; `lastOpenedAt` resolution), the one-time byte-preserving legacy migration (pre-migration backup first, rollback, idempotent; fresh installs never write the legacy root), `Store.SetVaultMeta`, `main.go` boots through `vaults.Ensure`; **M2** `app_vaults.go`'s five verbs + the switch choreography (rollback-on-failed-open, the settings re-apply, the `clavis:data-changed` re-seed, the two refusal sentinels); **M3** the `vault` string section in BOTH dictionaries + `vault-switcher.tsx` (the sidebar's first row, dropdown, create dialog) + sidebar wiring; **M4** the Manage vaults modal + rename dialog + title-bar vault name + the toast family + the §53 dirty-guard confirm; **M5** the backup filename carries the vault id + the migration notice + the popup no-leak pin + **the real-browser harness round**.

**The harness round's three finds (all fixed + pinned; DECISIONS §68):** (1) the vault verbs' first implementation rode mismatched action names — silently no-op in the harness, falling through to failure in the real app (the tell: the previously committed "switched" screenshot was byte-identical to the dropdown-open one). The verbs now ride the Manager's `call()` seam — the one path the real app, the tests and the harness share; `client.ts`'s wrappers retired, `platform.ts` keeps only `listVaults`. (2) the dropdown's create dialog was never threaded its verb — it closed and "succeeded" while nothing was created; `onCreate` is now a required prop threaded manager→sidebar→switcher→dialog, unwired refuses visibly, two new tests pin it. (3) `vault.count` was dictionary-only — now the Manage vaults modal's count line. The harness also gained `?migrated=1` (the migration notice renders in the browser round).

**The round's evidence:** 12 screenshots `docs/assets/2026-12-08-multi-vault-*`, DOM-measured at every step (the no-leak re-seed 16→3 treeitems and back; the toast family's exact strings; the disabled-Remove refusal + hint; the fa leg: RTL + Vazirmatn + the fully Farsi dropdown + «۲ خزانه» + dir=auto names + the Farsi created toast), zero console errors. The honest limit, stated: the popup itself is not harness-verifiable (the harness renders the Manager only) — its follow-the-active-vault seam is pinned by the vitest §40 extension and by the Go verbs' event emission, verified end-to-end on the manager side.

**What the owner should check on a real machine (the device checklist rides the Release notes):** install v1.23.0 and watch the one-time migration notice; create a "Notes" vault; switch back and forth from the sidebar dropdown; rename (instant); Settings → Data shows the vault's own folder; export a backup from two vaults (the filenames differ); the popup always shows the active vault's entries.

**Gates at the release boundary:** gofmt/vet/`go test ./internal/...` green; tsc + production + harness builds clean; **291/291 vitest** (+2); token lint; AA contrast 30/30; `lint:strings` (90 files, 0 literals). SPEC §4 amended (§4.1 vaults root + registry; §4.4 export filename; §4.5 switch semantics); CHANGELOG session (e) + BUILD_LOG entry + DECISIONS §68 written; version 1.23.0 in all five places (`app.go` via the byte-safe python patch, tabs gofmt-verified — the ad51df3 lesson).

**Next session: nothing pending in THIS repo** beyond the owner's real-machine smoke test (the checklist above) and the glossary review surface in the Release notes. **The lockstep pair's other half — Clavis-mobile v0.22.0 / versionCode 24 (the vault port, its own repo's spec `docs/specs/multi-vault.md`, its DECISIONS §121) — follows in the mobile repo AFTER its in-flight bilingual v0.21.0.** The two repos' sessions do not block each other.

## Session 2026-12-08 (d) — the vault round's design session: the multi-vault audit + spec DECIDED (A/A/A); the build session (v1.23.0) is the next session

**Goal:** the owner's new mandate — many vaults per setup on BOTH platforms, one-tap switching, per-vault independent backups (the Obsidian model) — opened under AGENTS §3 as a design session: research, audit, clarifying questions, spec, commit and push, then STOP (the planning session does not build).

**Status: DONE — the spec is DECIDED and pushed; no code changed; v1.22.0 stands.** The owner answered the spec's three tail questions on 2026-12-08, each as recommended: **(Q1=A)** the switcher is a one-tap dropdown on the home surface (a vault row at the top of the sidebar + a Manage vaults modal — the Obsidian vault-profile position); **(Q2=A)** vault names are registry-only in v1 (zero vault-file format change, instant renames, every existing vault and backup loads everywhere); **(Q3=A)** v1 vaults live in subfolders of the data root only (`%APPDATA%\Clavis\vaults\<id>\`, one-click create, the registry's reserved `path` field hooks the any-folder-on-disk v2).

What landed (docs only): `docs/audits/2026-12-08-multi-vault.md` (the desktop audit — the store is already path-parameterized, the per-folder lock, the per-folder backup life, the Settings-consumer re-apply seam, the §40 data-changed seam, the gap list, the risks, and this session's deferred ledger blocks); `docs/specs/multi-vault.md` (the desktop spec: the registry + migration + five verbs + the UI + the fa/en strings + the tests + M1–M6 + the done-criteria); DECISIONS §67, the CHANGELOG entry and this HANDOFF entry (the three stitched from the audit's appendix by the build session — the §63 pattern). The mobile repo carries the cross-platform twin (`docs/specs/multi-vault.md`, its DECISIONS §121) — the same A/A/A answers are recorded in its HANDOFF.

**Next session: the v1.23.0 build** — first stitch the ledger blocks (audit appendix), then the spec's M1–M6 in one session (or split after M2 with the resume point recorded here): `internal/vaults` (registry + migration + tests), the `app_vaults.go` verbs + the switch choreography (rollback + settings re-apply + `clavis:data-changed`), the sidebar vault dropdown + the Manage vaults modal, the `vault` string section in BOTH dictionaries from day one (the `lint:strings` gate), the popup-follows-switch pin, the real-browser harness round, the five-place version stamp, the tag + release ritual, and the device checklist in the Release notes.

**Also queued (its own repo, unchanged):** the mobile bilingual v0.21.0 — the mobile HANDOFF's resume list (its Session 37 first milestone is landed and green; the app-level half remains). It lands FIRST on the mobile side; the mobile vault port (v0.22.0 / versionCode 24) follows this repo's v1.23.0. The two repos' sessions do not block each other — desktop v1.23.0 may build while the mobile bilingual round is in flight.

## Session 2026-12-08 (c) — the bilingual round, Session A COMPLETE: v1.22.0 RELEASED (the editors family, messages.ts retired, the §7.2 gate, the fa-mode harness round, the glossary in the notes); the mobile's v0.21.0 (Session B) is the next session's opening

**Goal:** finish the bilingual fa/en round (the mobile's `docs/specs/bilingual-fa-en.md`, DECISIONS §120/§65) as desktop v1.22.0 — the lockstep pattern's reference release.

**Status: DONE AND RELEASED — v1.22.0 is live.** The resume point from session (b) was executed in order: (1) **the editors-family sweep** — item-editor, group-editor + document-full-editor/document-panel/group-member-row/quick-add-form, manage-items-modal + sortable-member-row, emoji-picker, rich-text-editor — all 11 through `useStrings()`, byte-exact, tsc + 268/268 vitest after EVERY file (the Leaf-type lesson); the dictionary's pre-built sections were 25 keys short of the real files and `harvest_batch4.py` completed them in both locales (`editorToasts.added/saved` mirroring the mobile's shape, the group create toasts + meta line, the member-card arias, the rich-text toolbar labels, `manualCopy.withName`, the manage-items toasts). (2) **messages.ts RETIRED** — its 30 keys live in `copy.*`/`doc.*`/`manualCopy.*`. (3) **the §7.2 zero-English-literals gate** — `lint:strings` (checked-in, CI-wired, 6 pinned allowlist entries with reasons); its first run found three real gaps, all fixed (the import-flows toast missing from the dictionary; the modal's missed FieldLabel; and the round's one functional bug — popup-root's focus hook queried the search input BY ITS ENGLISH ARIA-LABEL, which localizes in fa mode; the stable `#clavis-popup-search` id replaces it). (4) **the fa-mode harness round** (agent-browser, DOM-measured): dir=rtl/lang=fa live, columns mirrored, tree logical indent 12→20px from the right, Vazirmatn Variable, Farsi digits in every chrome count («همه ۹», «۴۱۶ نویسه», «۱۳ بار استفاده»), dates ISO, dir=auto user content (names in rows/toasts/editors — two gaps the round caught are fixed: the row name spans and the shared-count chip's Latin digit), back-to-English byte-today; screenshots in `docs/assets/2026-12-08-fa-mode-*.png`. (5) **v1.22.0 released** — five-place stamp (byte-safe python for app.go, tabs verified), CHANGELOG/BUILD_LOG/DECISIONS §66 written, tag pushed, Release workflow green, both artifacts published in the self-updater's exact names, and **the Release notes carry the FULL 583-row fa/en glossary** (generated from the live dictionaries — the owner's review surface; flag any word through an issue, fixes ride the next patch). Gates at the boundary: gofmt/vet/go-test green; tsc + build clean; 268/268 vitest; token lint; lint:strings (86 files, 0 literals); AA contrast 30/30.

**What the owner should check on a real machine (the checklist rides the Release notes too):** Settings → Language → فارسی; the whole window re-flows right-to-left (sidebar right, tree indented from the right); Farsi digits on counts; a Latin-named entry sits `dir=auto` inside the RTL tree; toasts in Farsi; user content (names, values, documents, dates) untouched; back to English = exactly today.

**Open questions (§120's tail):** answered by the recommendations — default English, Farsi digits in chrome, glossary flags post-release through the notes.

**Next session:** Session B in Clavis-mobile — its v0.21.0 / versionCode 23 per ITS OWN repo's ritual (read its AGENTS.md/HANDOFF/DECISIONS/spec first): `packages/strings/src/locales/` (en/fa + the completeness vitest), the vendored shared fa.ts byte-verified (script + fetch-back SHA check — §119), the LocaleContext beside the theme with `packages/app/src/strings.ts` as the read seam, I18nManager.allowRTL/forceRTL + the honest restart notice, the tree-row RTL audit (paddingStart/End actually mirror; the chevron direction wrapper at `ui/icons.tsx`; drag engine untouched), the Settings Language row + SecureStore `clavis.mobile.locale`, the fa-mode smoke test, the six gates, the D52 bump in all five places, the §78 build ritual, and the Release carrying the glossary.

## Session 2026-12-08 (a) — the drag-completion pair released: v1.21.0 (entry reorder; the mobile v0.18.0's half, found unreleased on main)

**Goal:** release the bilingual fa/en round (the session's own prompt) — but the session's opening audit found `main` carrying the drag-and-drop completion round's desktop half **unreleased and undocumented** (a71364d + feb665c, 2026-12-07: `MoveEntry` + entry gap insertion + the self-anchor fix), while the mobile's v0.18.0 changelog had already published "the lockstep pair with desktop v1.21.0". Per AGENTS §2.2 (pick up where the last session stopped; never stop mid-migration — the coding session died before its ritual), this half-session verifies and ships that round FIRST, so the bilingual v1.22.0 lands as its own clean changeset on top.

**Status: DONE AND RELEASED — v1.21.0 is live.** Every gate re-run fresh on the released head: gofmt + `go test ./internal/...` green (Go 1.27.3 user-space), 264/264 vitest, tsc + vite build clean, token lint clean, AA contrast 30/30; the version stamped in all five places (the `app.go` line via a byte-safe python patch, tabs untouched); the docs ledger written (CHANGELOG, BUILD_LOG, DECISIONS §64). **Verified live: the tag push ran the Release workflow green (run 47962910900) and the release (id 473113277) is published, non-draft, with both artifacts in the self-updater's exact names — `Clavis-Portable-1.21.0.exe` (13,935,616 bytes, server digest sha256 `3bc33854…`) + `Clavis-Setup-1.21.0.exe` (7,557,383 bytes, sha256 `463afe28…`) — and the release notes carry the what's-new + device checklist.** CI on `main` green the same push (run 47962910523). DECISIONS §64 records the design decisions (sortOrder omitempty on Item/Group mirroring Category; same-kind-only reorder; members via reorderGroupItems; self-slot no-op; the mobile's touch-UX rounds skipped with one watched parity item — the sort-mode trap: if a position drop looks like "didn't work" under a persisted A→Z sort, that is the mobile v0.20.1 trap reproducing here; report it and the fix is the onManualSortNeeded switch). The bilingual round (the session's actual mandate, the mobile's spec `docs/specs/bilingual-fa-en.md`, DECISIONS §120) opens NEXT as v1.22.0 — same session, next entry below when it lands.

## Session 2026-12-07 — the library-UX lockstep pair: v1.20.0 + the mobile's v0.17.0

**Goal:** the owner's instruction — **"Release the new version, You didn't release yet."** — shipping the library-UX round both clients built on 2026-12-06: this repo's `MoveCategory` insert-between reorder + gap insertion line + sort picker + Favorites naming + pastel delete + faint grip (PR #2), lockstepped with the mobile's nav reshaping + Favorites/Recent tabs + trash into Settings + its own sort picker + copy ✓ + tree touch repairs + editable document notes (its PR #1).

**Status: DONE AND RELEASED — v1.20.0 is live, and the mobile's v0.17.0 with it.** PR #2 squash-merged at `8c1d76b` with CI green on the head (Frontend build + 263/263 vitest; Go core fmt/vet/tests incl. `reorder_test.go`, release build, scans). The Release workflow ran green on the tag push (run 47704465971, on 999c24f); the release (id 471556157) is published, non-draft, with both assets in the self-updater's exact names: `Clavis-Portable-1.20.0.exe` (13,915,136 bytes, sha256 `afca5a707d3d7a27c0916bbb0e35610c8c145eab21adf88b1764cee569e5b7b3`) + `Clavis-Setup-1.20.0.exe` (7,550,419 bytes, sha256 `3da43872b8d218443b1709bf356f9a9b20ab89568570916df8c0e3e17d27e349`). One post-push repair, honestly recorded: the release commit's editor path had expanded `app.go`'s tabs to spaces (the service.go incident's signature — main's Go-fmt CI run caught it on 999c24f); `ad51df3` restores the tabs byte-safely (only the AppVersion line differs from v1.19.0's `app.go`) and main's CI is green again; the tag keeps its commit — the release build ignores formatting. The mobile's PR #1 squash-merged at `3aa6e29` after its six gates ran green on a full clone (typecheck ×4, **356/356 vitest**, ESLint, token lint, AA contrast 30/30, the D52 guard), the gate round's finds fixed on the branch; its v0.17.0 / versionCode 18 released the same session (release id 471576111, the APK's server-side digest byte-identical to its built artifact; its Metro pre-warm caught lucide's home→house rename before anything consumed the tag — fixed db01101 with the tag moved; its BUILD_LOG Session 29 carries the ledger). **The lockstep pair is live.**

**The pair's device test (the owner's):** drag a folder into the gap above another folder and into a closed one (the 600 ms hover-expand), sort the tree all five ways, star an entry and read it on both clients' Favorites, delete with the pastel button, and watch the phone's copy ✓ toast. The mobile's checklist rides its Release notes.

## Session 2026-12-06 — the icon-language lockstep pair: v1.19.0 released (no code)

**Goal:** the owner's instruction — **"Release them as new versions"** — shipping the
mobile's LUCIDE swap (its Build Sessions 26–28, its DECISIONS §119: the owner's verdict
"poorly designed hand-made svg icons" answered by retiring the drawn families for
Lucide, the desktop's own pack) as **Clavis Mobile v0.16.0 / versionCode 17**, with
this repo's **v1.19.0** as the lockstep pair.

**Status: DONE AND RELEASED — v1.19.0 is live.** The Release workflow ran green
on the tag push (run 47576542682, 2026-12-05T22:22Z — the version guard passed,
both artifacts built and published); the release (id 470702649) is published,
non-draft, with both assets in the exact names the in-app self-updater expects:
`Clavis-Portable-1.19.0.exe` (13,901,312 bytes, sha256
`b5b66ad916c4893854d2d9f2c465af9bdd626ca57d6c2816054eee9f05f0a196`) +
`Clavis-Setup-1.19.0.exe` (7,544,669 bytes, sha256
`ecb09d7856a0a74f7e5a94d22fd537213337d4338c479f0dbd887fc47762b6b0`); the CI run
on `main` (47576539831) green the same push. This release carries zero feature
code: the desktop has been fully Lucide since v1.11.0, so the icon unification
happened entirely in the mobile repo. v1.19.0 contains the five-place version
stamp (`app.go` 1.19.0, NSIS `VERSION`, `winres/info.json` 1.19.0.0, `types.ts`,
the tag) and this repo's docs-only sessions since v1.18.0 (§62 the Phase 2.5
verification, §63 the repo-structure decision, the HANDOFF transcription fixes)
— nothing else moved: no Go change, no frontend change, no format change; vaults
and the self-updater behave exactly as v1.18.0.

**The pair's device test (the owner's):** update both apps, then move vaults; the
icons should read as the same strokes on both screens (the brand key mark, the
chevrons, the tree's grip and disclosure pair). The mobile's v0.16.0 device
checklist rides its Release notes.

## Session 2026-12-04 (evening) — the repo-structure question answered: the two repos stay two (no code)

**Goal:** the owner asked whether `Clavis` (desktop) and `Clavis-mobile` should
merge into one repository — noting that many GitHub projects serve all their
platform versions from a single repo — and after the options were weighed in
this session, answered **"for now: A — keep the two repos"** (DECISIONS §63
is the record of decision; the mobile repo carries a mirror note — a
HANDOFF line citing desktop D§63, pushed and blob-verified; its CHANGELOG
interstitial entry is deferred to a PAT-enabled session — the private
changelog could not be byte-verified through this session's tooling).

**Status: DONE — decision recorded and pushed to both repos; no code change
(docs only).** The deciding constraint is repo VISIBILITY, not layout: this
repo must stay **public** (Actions minutes on standard runners are free only
for public repos — §60's going-public was what cleared the billing block
that once left v1.17.0 tagged but unpublished), while Clavis-mobile must stay
**private** (its source, full history, and its §73 release keystore). One
repository cannot be both, so a merge forces either open-sourcing the mobile
app or re-exposing this repo's builds and releases to the billing block.
Revisit triggers recorded in §63: the owner choosing to open-source the
mobile app (then the one-repo shape becomes a recommended, audited migration
session), or GitHub billing being permanently resolved. Consequences for
sessions: do not propose merging; cross-repo reads keep the PAT-clone
read-only-reference pattern.

**What was checked this session:** both repos' current state re-read via the
GitHub API (handoffs, decision logs, changelogs, release lists — desktop
`main` at `02ab867` with v1.18.0 live; mobile `main` at `daeeb7c` with
v0.15.0 live; the lockstep pair intact); then the decision was recorded in
DECISIONS §63, this HANDOFF, the CHANGELOG, and the mobile repo's HANDOFF
mirror note, and pushed to both `main`s — each pushed file byte-verified
(git blob-SHA of the locally composed content, checked against the post-push
read-back); the mobile CHANGELOG interstitial entry was attempted and
DEFERRED (the private changelog's full text could not be byte-verified
through this session's API-display tooling — the read-back oracle showed
transcription drift; a PAT-enabled session adds it, per the note now riding
the mobile HANDOFF). Nothing else touched — no code, no version, no tag,
no release; v1.18.0 stands here, v0.15.0 on the mobile.

**Not verified here (unchanged):** the Windows exe on a real machine (no
Windows in this sandbox — every session); the owner's real-machine smoke
tests stand (v1.15.0 "Copy formatted", v1.16.0 window dragging/corners,
v1.17.0's editor round, v1.18.0's drag round).

**Next session:** nothing queued from this session — the whole lockstep
program through the tree is live on both platforms. The natural next slice
remains the mobile repo's roadmap Phase 3 (gated there on the v0.13.0
device-report thread); any new desktop ask starts its own AGENTS §3
audit + spec.

## Session 2026-12-04 (later) — the Phase 2.5 prompt re-run against the landed repo — a full verification round (no code)

**Goal:** the session's prompt re-opened the Phase 2.5 desktop
implementation (custom fields + per-item visibility + the §88 icon, per the
mobile's collapsed design — its §115–§116). The repo already carries it all:
Phase 2.5 was built and released as v1.17.0 (DECISIONS §59/§60), and the
library tree session that followed stamped v1.18.0 (§61). Per AGENTS §2.2
(never restart from scratch) and §1 (honesty), this session VERIFIED the
landed phase end to end instead of rebuilding it; DECISIONS §62 is the
record of that call.

**Status: DONE — verified in this session, no code change (docs only).**
The mobile reference docs were re-read (DECISIONS §115–§117, both collapsed
specs, the audit) and the desktop implementation cross-checked
decision-by-decision — every collapsed decision from the answers-landed
block is present and tested:

1. **The format:** Item `fields` + `visibility` (additive `omitempty`,
   `schemaVersion` stays 1) + the §88 `icon` on Item AND Group; old vaults
   byte-identical; a phone-style fields+visibility+icon vault round-trips
   byte-exact with the JSON key order pinned (`TestNewKeyOrderPinned`,
   `TestOldVaultStaysByteIdentical`).
2. **The envelope:** field values never cross state (names + `fieldsCount`
   only; `TestFieldsNeverCrossInState`, `TestEnvelopeInvariantAllResponses`);
   the one owner-chosen exception — visibility-full items carry their value
   (`TestVisibilityEnvelopeLevels`); `getValue` returns value + fields
   (`TestGetValueReturnsValueAndFields`); icons cross unredacted
   (`TestIconCrossesInState`); SPEC §0.9.4 amendment in place.
3. **The editor + surfaces:** the Custom fields section and the
   three-way visibility control verified by test name (fields
   render/edit/save, empty-row dropping, dirty-on-field-edit, level switch
   + payload, the partial/full masking relaxation); rowPreview/popup/member
   rows honor the level; search matches field names never values on both
   sides (`TestFieldNamesMatchNeverValues` + the TS mirror).
4. **Copy/markdown:** the group dotenv copy's `FIELDNAME=value` lines
   (FIELD fallback, the one `_2` dedupe across the block) and the
   `field.<name>: <value>` markdown round-trip
   (`TestGroupCopyWithFields`, `TestMarkdownFieldsRoundTrip`); Item Copy
   unchanged.

**The verification ledger (all re-run fresh this session):** Go 1.27.4
reinstalled in the sandbox; gofmt clean, `GOOS=windows go vet ./...` clean,
`go test ./internal/...` green; frontend `tsc --noEmit` + vite build clean,
**249/249 vitest**, token lint clean, AA contrast 30/30. Releases verified
via the GitHub API: **v1.17.0 and v1.18.0 are both published, non-draft,
each with both artifacts** (`Clavis-Setup-*.exe` + `Clavis-Portable-*.exe`,
the names the self-updater expects) — and **the last session's "Pending
at this writing" list is closed: the `v1.18.0` tag push and the Release
workflow's publication are done and verified** (this session's API checks,
and the parallel docs commit `1f5427f` that retitled that block "BUILT,
RELEASED, VERIFIED"). The mobile lockstep pairs are both live — v0.14.0 /
versionCode 15 (Phase 2.5, §117) and v0.15.0 / versionCode 16 (the tree,
its repo's own verified release) — so the v1.18.0 pair is complete on
both sides. Five version places agree at 1.18.0.

**Not verified here (unchanged):** the Windows exe on a real machine (no
Windows in this sandbox — every session); CI's windows-latest builds are
the compiled-exe verification, and the owner's real-machine smoke tests
remain the final word (standing: v1.15.0 "Copy formatted", v1.16.0 window
dragging/corners, v1.17.0's editor round, v1.18.0's drag round).

**Next session:** nothing queued from this session — the whole lockstep
program through the tree is live on both platforms. The natural next slice
is the mobile repo's roadmap Phase 3 (gated there on the v0.13.0
device-report thread, per its §118 record); any new desktop ask starts its
own AGENTS §3 audit + spec.

## Session 2026-12-04 — the library tree + drag-and-drop (v1.18.0) — BUILT, RELEASED, VERIFIED

**Goal:** the owner's ask — "a tree like structure for items and groups and
folders … can be able to open them in tree-like" in BOTH apps, answered
Q1=A/Q2=A/Q3=C: the tree becomes the main browsing view, as a lockstep pair
(this repo v1.18.0 + mobile v0.15.0/versionCode 16), with full
drag-and-drop on both. Audit `docs/audits/2026-12-04-library-tree-drag-drop.md`,
spec `docs/specs/library-tree-drag-drop.md`, DECISIONS §61.

**Status: BUILT AND VERIFIED — v1.18.0 is stamped, the tag follows this
commit.** The manager's list column renders as the tree for the All and
category views with an empty query (folders → groups → items; an item under
its folder and under every group referencing it; groups open to members in
`itemIds` order; expand state session-only). Full drag-and-drop on the five
verb paths (item→folder/group, group→folder, folder→folder, any→top-level
strip) through the existing store verbs, with confirm/no-op/refusal toasts.
Search and every other sidebar view keep the flat ranked list — the query
is the toggle. Zero vault-format, envelope or Go change (the audit's
finding: everything already existed).

**Verification ledger:** 249/249 vitest (+26 — the pure derivation and drop
resolution pinned headlessly; the manager smoke tests updated for reference
semantics), tsc + vite clean, token lint clean, AA contrast 30/30, and a
**real-browser harness round** (agent-browser, zero console errors): every
drag verb exercised live including the cycle refusal (the store's exact
message), the no-op explanation, and the root-strip top-level move; chevron
collapse/restore; keyboard walking. Three screenshots:
`docs/assets/2026-12-04-tree-1..3-*.png`. Go is untouched this session (no
toolchain in the sandbox; CI's windows-latest runs the Go suite).

**Released and verified after this writing:** the tag `v1.18.0` pushed;
the Release workflow completed GREEN; the latest release is v1.18.0,
non-draft, with both artifacts published — `Clavis-Setup-1.18.0.exe`
(7.5 MB) + `Clavis-Portable-1.18.0.exe` (13.9 MB), the exact names the
in-app updater expects. The latest CI on `main` is green too. The
mobile's v0.15.0 (versionCode 16) shipped the same session — its repo's
own record — so the lockstep pair is fully live.

**Not verified here:** the Windows exe on a real machine (no Windows in
this sandbox — every session). The owner's smoke test for this release:
drag a row onto a folder and a group, drag a folder into its own child
(watch the refusal toast), drag something onto the top-level strip, walk the
tree with the keyboard.

**Next: the mobile port (this same lockstep slice, mobile repo):** mirror
the tree in Clavis Mobile's Library tab (v0.15.0, versionCode 16) — the
category chips give way to the tree, nested-folder creation closes its
gap, drag moves ride the same verbs. The mobile repo's own roadmap insert
(before its Phase 3) and spec mirror this repo's
`docs/specs/library-tree-drag-drop.md`. Standing: the owner's real-machine
smoke tests for v1.15.0 "Copy formatted", v1.16.0 window dragging/corners,
v1.17.0's editor round, and now v1.18.0's drag round.

**Note for the owner:** the PAT was used for the git/API operations this
session, never stored in the repo — revoke or rotate it when this
development round ends (AGENTS §7).

## Session 2026-12-03 (very late) — repo public → Actions unblocked → v1.17.0 RELEASED

**Goal:** the owner's instruction — "Make the repo public so you can use
github actions" — to clear the account-level Actions billing block that
left v1.17.0 (Phase 2.5, built and tagged the session before) unpublished.

**Status: DONE AND VERIFIED — v1.17.0 is live.** The repo
`assadigit/Clavis` is now **public** (the owner's direction; reversible).
Actions minutes on standard runners are free for public repos, so the
billing block ("job was not started" on every run since `f028e86`) no
longer applies. The blocked **Release** run (tag `v1.17.0`) and the
latest **CI** run on `main` were re-run and finished green. The release
is verified: latest on the releases page, non-draft, both artifacts with
the exact names the self-updater expects — `Clavis-Setup-1.17.0.exe`
(7.2 MB) + `Clavis-Portable-1.17.0.exe` (13.2 MB).

**What happened, in order:** secret scan of the tree AND full history
(clean — nothing to leak before going public) → PATCH visibility →
re-run (`rerun-failed-jobs`; the plain `rereun` endpoint 404s on these
billing-blocked runs) → both runs green → release verified via the API.
No code, tag or version changes — the release shipped byte-identical to
what the build session tagged (DECISIONS §60).

**Not verified here:** the Windows exe running on a real machine (no
Windows in this sandbox — same as every session; the windows-latest
build and tests are green). The owner's real-machine smoke test is the
final word: install 1.17.0, open the editor on an item, add a custom
field, flip the visibility, copy a group whose member has fields. The
in-app updater should also offer 1.16.0 → 1.17.0 (its unauthenticated
GETs to github.com work the same on a public repo).

**Note for the owner:** the repo's source is now world-readable (your
explicit choice — flip it back to private anytime if you change your
mind, at the cost of Actions billing applying again). Clavis-mobile
stays private. The PAT was used for the API/git operations this
session, never stored in the repo — revoke or rotate it when this
development round ends (AGENTS §7).

**Next session candidates (unchanged from the build session):** the
mobile port + UI (mobile repo, its roadmap Phase 2.5 slice — build from
this repo's tag `v1.17.0`, the parity reference). Standing: the owner's
real-machine smoke tests for v1.15.0 "Copy formatted", v1.16.0 window
dragging/corners, and v1.17.0's editor round.

## Session 2026-12-03 (night) — Phase 2.5 desktop: custom fields + per-item visibility + the §88 icon (v1.17.0) — DONE

**Goal:** implement the owner-decided Phase 2.5 design (mobile repo §115–§116,
its two collapsed specs + the audit — the answers-landed block below): Item
gains additive omitempty `fields` + `visibility`, this repo learns the
mobile's §88 `icon` (Item + Group) so it stops stripping the phone's icons,
the redaction envelope treats field values as secret-class (with the one
full-visibility exception), the editor grows the Custom fields section and
the three-way visibility control, search matches field names (never values),
and the group dotenv copy gains `FIELDNAME=value` lines. Spec:
`docs/specs/custom-fields-per-item-visibility.md` (this repo's own, AGENTS
§3); DECISIONS §59 is the full record.

**Status: DONE IN CODE — v1.17.0 is tagged but NOT RELEASED.** The lockstep
pair with mobile v0.14.0 / versionCode 15. Commits: the spec (`f028e86`),
M1 model+normalize (`6199547`), M2 envelope, M3 copy+markdown, M4 search
(Go), M5 editor+consumers, M6 docs+version+tag — all pushed to `main`; tag
`v1.17.0` pushed. **The release workflow never ran:** GitHub Actions is
blocked at the account level ("recent account payments have failed or your
spending limit needs to be increased") — every CI run since `f028e86`
(docs-only included) failed with that annotation before any step started;
the run before this session (`4c1676b`) was still green, so the block landed
mid-session. Nothing was published (the latest release is still v1.16.0 —
verified), so there is nothing to roll back.

**To release once the billing/spending limit is fixed (the owner's action —
AGENTS §5 keeps billing ask-first):** GitHub → Settings → Billing & plans
(clear the failed payment or raise the spending limit), then Actions → the
failed "Release" run for `v1.17.0` → **Re-run jobs** (the tag and all five
version places already agree — the guard will pass; the same re-run on the
latest CI run covers `main`). No code, tag or version changes are needed.

**What shipped** (details DECISIONS §59):
1. **The format:** Item `fields` (`[]{name, value}`, after `shared`) +
   `visibility` (`"partial"|"full"`, after `fields`), Item+Group `icon`
   (after `name` — the phone's shipped §88 position). schemaVersion stays 1;
   old vaults re-marshal byte-identical; a phone-style vault round-trips
   byte-exact; the JSON key order is pinned as the mobile-port contract.
2. **The envelope:** field values are secret-class (names + fieldsCount in
   state, a name-only shadow; `getValue` returns value + fields); the one
   owner-chosen exception — visibility-full items carry their value in state
   (spelled into SPEC §5.2). Invariants tested across every dispatch
   response.
3. **The editor:** the Custom fields section (name/value/remove rows, "+ Add
   field", empty rows dropped on save) + the Masked/Partial/Full radiogroup
   (partial/full relax the editor's masked+reveal for secrets — one rule
   with mobile §96); the dirty guard compares fields by sequence equality.
4. **Display + copy:** rows/popup/member rows honor the level (a full
   member shows its value with no reveal button); the group dotenv copy
   gains FIELDNAME=value lines (AutoKey rules, FIELD fallback, one _2
   dedupe across the block; the .txt/.md group exports keep the plain
   block); item .md gains `field.<name>: <value>` header lines (ordered,
   case-preserving import, absence tolerated); Item Copy unchanged; search
   matches field names, never values (Go + TS).

**Verification this session (all LOCAL — CI is billing-blocked):** gofmt,
`go vet`, `GOOS=windows go vet`, `go test ./internal/...` green (a real Go
1.27.4 toolchain installed in the sandbox); frontend tsc + vite build,
**223/223** vitest (+11), token lint, AA contrast; a real-browser harness
round with five screenshots
(`docs/assets/2026-12-03-phase25-*.png`) — the postal-code editor with
fields fetched on demand and saved, the full-visibility editor (value in the
open, no reveal), the partial relaxation, the member row. **Not tested
here:** the Windows exe itself (no Windows in the sandbox) — CI's
windows-latest matrix builds it; the owner's real-machine smoke test is the
final word (install 1.17.0, open the editor on an item, add a field, flip
the visibility, copy a group whose member has fields).

**Next session candidates:** the mobile port + UI (mobile repo, its roadmap
Phase 2.5 slice — build from this repo's tag `v1.17.0`, the parity
reference); after that the mobile roadmap's re-labelled phases (Phase 3 →
v0.15.0/16 …). Standing: the owner's real-machine smoke tests for v1.15.0
"Copy formatted", v1.16.0 window dragging/corners, and now v1.17.0's editor
round.

## The design landed + the owner answered — the Phase 2.5 implementation sessions are OPEN (recorded 2026-12-03, late)

The design mini-session ran in the Clavis-mobile repo (its §115), and the
owner answered all five of its questions **as recommended** (its §116). Read
there first: `DECISIONS.md` §115–§116, `docs/specs/custom-fields.md` and
`docs/specs/per-item-visibility.md` (both collapsed to one option per
decision), and the audit `docs/audits/2026-12-03-phase-2.5-vault-models.md`
(re-clone it with the PAT; read-only reference). The decisions, in this
repo's terms:

1. **The vault format stays additive:** Item gains `fields`
   (`[]{name, value}`, `omitempty`) and `visibility`
   (`"partial" | "full"`, `omitempty`; absent = today's masked rules);
   `schemaVersion` stays 1; untouched vaults stay byte-identical.
2. **v1.17.0 is the lockstep pair** with mobile v0.14.0 (versionCode 15):
   both releases learn the fields before any fields-carrying vault crosses
   devices. **This repo's v1.17.0 also learns the mobile's §88 `icon` field
   (Item + Group) — today this repo strips the phone's icons on re-save;
   one release fixes both.**
3. **The redaction envelope (SPEC §0.9.4):** custom field VALUES are
   secret-class — state carries only `fieldsCount` + the field NAMES; the
   editor's on-demand read returns the item's value + its fields. The one
   deliberate exception: an item marked visibility-`full` carries its
   value in state — spell the amendment into SPEC §0.9.4.
4. **The editor:** a "Custom fields" section (name/value/remove rows,
   "+ Add field") + the three-way visibility control
   (masked/partial/full); `showLast4` stays the master gate for hints.
   Search matches field names, never values; group dotenv copy gains
   `FIELDNAME=value` lines (uppercase, `_2` dedupe, empty name → `FIELD`);
   markdown export gains one `field.<name>: <value>` header line per
   field (import tolerates absence); Item Copy unchanged.

The implementation sessions here open under this repo's AGENTS.md (§3: its
own spec if anything new surfaces; the mobile repo's audit is the starting
evidence). Nothing else changed today — no code, no behavior change;
**v1.16.0 stands until the implementation session lands.**

## Direction from the owner, recorded 2026-12-03 — the vault grows (custom fields + per-item visibility, both platforms)

**The owner directed two data-model changes for BOTH platforms** (recorded
from the Clavis-mobile v0.12.0 device-report session; mobile DECISIONS §111.6
and mobile roadmap Phase 2.5):

1. **Custom fields on entries** — the owner's case: *"I tried to add an item
   which was a simple postal number… it had name, value, key… some items
   only have name and value, key is not relevant here, we need to add an
   option (for both desktop and mobile) so user can create custom fields
   based on it's needs."* Today's model: items carry name/value/key
   (the dotenv key) — a postal code needs only name+value, and other
   entries need fields that don't exist.
2. **Per-item visibility in-app** — *"Not all things must be default
   secreted-out, it must have a checkbox which user can opt to show only
   part of it in app or full. not all data are sensitive (do the same for
   clavis desktop)."* This revisits the mobile's X-02 resolution
   (always-visible editor values, mobile §96) — the owner now wants a
   per-item choice.

**Why this is desktop-first work, not a mobile change:** the vault FILE
FORMAT is THIS repo's (`clavis-data.json`, schemaVersion 1 — mobile D3
keeps the mobile byte-compatible with it). Old desktop readers STRIP
unknown fields on re-save, so any new field must be learned by the
desktop BEFORE or LOCKSTEP with the mobile, or a desktop round-trip would
silently delete the mobile's data.

**What this means for THIS repo, when Phase 2.5 opens (a design
mini-session first, AGENTS.md §3 — audit + questions + spec; nothing
built yet, nothing changed today except this note):**

- The schema approach is the session's first question: additive optional
  fields (old readers tolerate until a re-save) vs. a schemaVersion bump
  with migration — and what either means for the byte-compatibility rule
  the mobile pins as D3.
- The desktop editor grows the custom-fields UI and the per-item
  visibility choice; the mobile implementation follows in its own slice
  (the mobile roadmap renumbers from the design session's outcome).
- Open design questions (recorded, not decided): where the visibility
  preference lives (in the vault — syncs, but more schema; app-local —
  no schema change, no sync), how custom fields interact with the
  dotenv-key semantics of groups, and the redaction seam (the mobile
  keeps values out of its UI snapshots — custom fields may hold secrets).

Until that session opens, this repo is unchanged at v1.16.0 (see the
sessions below; the earlier lock direction follows).

## Direction from the owner (recorded 2026-12-02 — no code session)

**The lock is coming to BOTH platforms.** Answering the Clavis-mobile parity
audit's open questions, the owner directed: *"No lock, then create a lock for
both desktop and mobile."* Context: this desktop app has no lock today (SPEC
§6: "no master password in v1", plaintext at rest by the owner's explicit
choice — his machine), and the mobile app's Phase-1 lock was removed by owner
instruction (mobile §80). The direction schedules **Roadmap Phase 8 of the
mobile parity program: a lock for both platforms** — recorded in the mobile
repo (assadigit/Clavis-mobile) as DECISIONS §98 and roadmap Phase 8
(v0.19.0-era, after the UI-surface phases 1–7 complete).

**What this means for THIS repo, when Phase 8 opens:**

- A desktop lock is NEW FEATURE WORK under AGENTS.md §3: an audit
  (`docs/audits/`), clarifying questions, and a spec (`docs/specs/`) FIRST —
  a design mini-session, not a bolt-on. Nothing is built yet; nothing in this
  repo changed today except this note.
- Design constraints already fixed by the owner's direction: opt-in, default
  off (matching the mobile design, mobile SPEC §6.1 / mobile §79); UX
  semantics aligned with the mobile lock where Windows allows (unlock prompt,
  re-lock on demand and on a timer). The vault FILE FORMAT is untouched — a
  lock is a session/UI layer, never a schema change (mobile D3 applies to
  both repos: `clavis-data.json` stays byte-compatible).
- Open design questions for that session (recorded, not decided): unlock
  mechanism on Windows (Windows Hello PIN/biometric vs. a vault passphrase),
  whether the lock re-encrypts at rest or gates only at the session layer,
  tray behavior while locked.

Until Phase 8 opens, this repo is unchanged at v1.16.0 (see the session below).

## Session 2026-11-25 (evening) — window chrome fixes (v1.16.0)

**Goal:** four owner-requested fixes: (1) the Manager window was not
draggable — add the Wails `--wails-draggable` title-bar region; (2) remove
the bold "Replace document" label and the dim "Loaded" chip from the
document panel's inline editor; (3) the "⋯ More actions" menu must
overlay (portal + fixed) instead of growing the editor's scroll area;
(4) round the window edges on Windows 11 (explicit DWM
`DWMWA_WINDOW_CORNER_PREFERENCE`). Audit
`docs/audits/2026-11-25-window-chrome-fixes.md`, spec
`docs/specs/window-chrome-fixes.md`, DECISIONS §58.

**Status: DONE — v1.16.0.** Commits: `72b2f3f` (audit + spec), `13e13d1`
(the four fixes + tests + harness screenshots — tripped the CI gofmt gate
with hand-formatted block comments), `57b2e5b` (gofmt restoration, this
time with a real Go toolchain installed in the sandbox: gofmt clean,
`GOOS=windows go vet ./...` clean, `go test ./internal/...` green before
the push), `194648b` (docs + version), tag `v1.16.0` (CI green on
`194648b`; Release workflow green; artifacts verified:
Clavis-Setup-1.16.0.exe 7.5 MB + Clavis-Portable-1.16.0.exe 13.9 MB
published, non-draft).

**What shipped** (details DECISIONS §58):
1. **The Manager window is movable** — the title bar is now the Wails drag
   region (`--wails-draggable: drag` on the header; the three window
   buttons opt out with `no-drag` so their clicks stay clicks). The popup
   stays auto-centered by design (it re-centers at every show).
2. **The document panel's inline editor** lost the bold "Replace document"
   label and the dim "Loaded/Edited" chip; only the right-aligned
   "Full editor" launch button remains (no row at all without the
   handler).
3. **The "⋯ More actions" menu is a true overlay** — portaled to
   document.body with `position: fixed` anchored to its button, flipping
   above when the space below is short, z-index 100 above the modals,
   closing on scroll/resize/outside/Esc and on item choice (the old panel
   lingered open after exports). No more scroll-area growth or dead
   space, in the inline editors and both full-editor modals.
4. **Rounded window edges on Windows 11** — both windows force the DWM
   corner preference (attribute 33 / DWMWCP_ROUND) on first show;
   Windows 10 keeps its native square standard (the attribute does not
   exist there).

**Verification this session:** 212/212 vitest (+5), tsc, vite build,
token lint, AA contrast; gofmt + `GOOS=windows go vet` + internal tests
green locally before the push; real-browser harness round with four
screenshots (`docs/assets/2026-11-25-window-chrome-1..4-*.png`) pinning
the overlay behavior (scrollHeight unchanged on open in both the inline
editor and the modal footer; menu above the trigger; texts removed).
**The one thing this sandbox cannot exercise:** real window dragging and
the DWM corners need Windows — both are one-contract changes verified by
CI on windows-latest; the owner's real-machine smoke test is the final
word.

**Next session candidates:** none queued from this session. Standing:
the owner's real-machine smoke tests for WebView2 clipboard "Copy
formatted" (v1.15.0) and now window dragging + rounded corners (this
session).

## Session 2026-11-25 (later) — basic text formatting for the document editors (v1.15.0)

**Goal:** the owner asked for "some basic text editing options, like Bold
Italic Emoji (full pack), Alignment etc (just the basic ones)" in the editor.
Audit `docs/audits/2026-11-25-rich-text-document-editor.md`, spec
`docs/specs/rich-text-document-editor.md`, DECISIONS §57.

**Status: DONE — v1.15.0.** Commits: `ee06ec4` (audit + spec), `cbeca5b`
(format layer + WYSIWYG editor + emoji picker), `6376197` (dual-mode editors
+ Go plain-text copies/stats + harness), `ab565d3` (picker anchor/flip fix
from the harness round), `9518c80` (docs + version), `4338f35` (gofmt
restoration — 6376197's edits had silently rewritten store.go/service.go
with space indentation; tabs restored, and with a local Go toolchain in the
sandbox this time `go vet` + `go test ./internal/...` were run and green
BEFORE the push), tag `v1.15.0` (CI green on `4338f35`; release artifacts
verified: Clavis-Setup-1.15.0.exe + Clavis-Portable-1.15.0.exe published).

**What shipped** (details DECISIONS §57): both document editors (inline
panel + full modal) are dual-mode — a **Plain text / Rich text** switch; the
mode rides inside the stored string (`<!--clavis-rich-->` + HTML), so every
existing plain document stays byte-identical until flipped, and the §56
inline ↔ modal carry needed no changes. Rich mode: WYSIWYG toolbar (Bold,
Italic, Underline, Strikethrough, Align L/C/R, lists, **full emoji pack** —
1,914 emojis, 9 categories, search, recents, lazy offline chunk —, Undo,
Redo, Clear), sanitized saves (allowlist; scripts never reach the vault),
plain-text live stats, "Remove formatting?" guard on lossy switches.
Copying: "Copy document" everywhere stays the privacy-guarded backend copy
(Go now strips rich markup to clean plain text — rule-identical TS/Go
conversions, pinned on both sides); the full editor adds **"Copy
formatted"** (webview clipboard, text/html + text/plain) for paste targets
that keep styling. Item values/notes stay plain by design (masked values,
dotenv pairing, note search — see the audit).

**Verification this session:** `bun run build` clean; **207/207** vitest
(+48); `lint:tokens` + `check:contrast` pass; real-browser harness
verification with a new FAKE rich document group — screenshots
`docs/assets/2026-11-25-harness-rich-1..5-*.png` (inline rich editor,
emoji picker with the flip fix, full modal, plain→rich flip, strip guard);
**"Copy formatted" verified against a real Chromium clipboard** (Playwright
context with clipboard permissions: toast + both flavors byte-checked). Go
changes (`internal/store/richdoc.go` + `richdoc_test.go`, `Copy`/
`GroupCopyText`/`redactState` wiring, `docRich` flag) were ultimately run
**locally too** (a Go 1.27.4 toolchain was installed into the sandbox mid-
session to chase the gofmt gate): `go vet` clean, `go test ./internal/...`
all green on Linux; the Windows-only clipboard e2e ran in CI (green).

**Known limits / for the owner's real machine:** the webview clipboard call
in "Copy formatted" is standard Chromium API and worked in a real Chrome
with permissions granted, but Windows WebView2 clipboard behavior (and the
AA/contrast look of the toolbar in the real app) deserves one manual smoke
test after installing 1.15.0. If a formatted copy ever fails there, it
falls back honestly (plain text + a toast saying so).

items showing in sidebar, I want a
button so u can edit/work on them in a bigger editor" — v1.12.0's full-modal editor
is only reachable through the tight inline editor; add the launch button directly
on the rows where items are listed (manager entry list + group member well).

**Status: DONE — v1.13.0.** Commits: `3ad1bf7` (audit + spec), `aece364` (the
feature), docs+version commit, tag `v1.13.0`.

**What shipped** (details DECISIONS §55): item rows in the manager's list column
and member rows in a group's member well carry the expand button (Maximize2, the
same glyph as the inline editor's affordances, first row action) — one click opens
that item directly in the full-modal editor. One `openFullEditor` handler in the
manager (select → clear create form → `setFullEditId`); the member-row path passes
`groupContextId`, so the "editing within …" chip and the SPEC §5.6 shared-item
choices work inside the modal. Group rows, the Manage items modal and the popup
are untouched; read-only opens the read-only full view; the modal, its dirty-close
guard and `followFullEdit` are unchanged.

**Verification this session:** `bun run build` (tsc+vite) clean; **148/148**
vitest (+3: the row button opens the modal from an unselected list and hands the
selection up; group rows show no such button; the member-row callback carries the
group context); `lint:tokens` + `check:contrast` pass; visual verification in the
dev harness (real browser, FAKE-* data) — four screenshots
`docs/assets/2026-11-24-harness-7..10-*.png`: the buttons on the rows, the modal
opened straight from a row (all fields, key visible, focus on Name), and the
member-row open carrying the "editing within 'FAKE Deploy set'" chip. Go untouched
(CI runs the Windows matrix).

**Note for the owner's install:** if the installed Clavis is still ≤ 1.12.0, its
updater predates the v1.12.1 proxy fix — that one update needs the manual path
(Settings → About → "Release page", or VPN/TUN on); from 1.12.1 on, self-updates
route through the system proxy.

---

## Session 2026-11-24 (later) — self-update download resilience (v1.12.1) — DONE

**Goal:** fix the in-app update failure the owner hit updating to 1.12.0
(`net/http: TLS handshake timeout` against `release-assets.githubusercontent.com`).

**Status: DONE — v1.12.1 released.** Commits: `1e839a0` (audit + spec), `df7ae3d`
(the fix), docs+version commit, tag `v1.12.1` (Release workflow publishes both
artifacts — verify on the releases page before announcing).

**Root cause in one line:** Go's net/http ignores the Windows system proxy, and
the owner's network starves the GitHub asset CDN's TLS handshake — the updater
connected direct-only, once, with a 10 s handshake deadline.

**What shipped** (details DECISIONS §54): proxy-aware transports (env → Windows
system proxy → direct) for both the update check and the download; proxy→direct
client rotation over 4 attempts with backoff; 30 s dial/TLS budgets, 3-min
per-attempt deadline under the unchanged 10-min total; resume from `.part` +
`.part.meta` guard (stale parts never mixed; a complete part finishes without
re-downloading); honest failure messages mentioning the VPN/proxy path.

**Verification this session:** Go 1.27.4 installed in the sandbox; `gofmt`,
`go vet ./internal/...`, `go test ./internal/...` green on linux; `GOOS=windows
go vet ./...` green (type-checks the registry code); production
`-tags production` build cross-compiled cleanly; govulncheck clean on
`./internal/...`; frontend gates re-run green (145/145, tsc, tokens, contrast).
NOT tested: the real Windows proxy registry read and a live censored-network
download (no Windows machine in the sandbox) — the registry reader is 15 lines
over a documented WinINET key and the parser/resume/retry logic is fully
covered by tests; CI vets/compiles the Windows path on windows-latest.

**How the owner gets 1.12.1** (their installed updater is the broken one):
turn the VPN on (Clavis ≥ 1.12.1 follows the Windows proxy setting — but the
OLD build does not), or download once from the release page in a browser
(Settings → About → "Release page"), or use TUN/VPN mode for that one update.
From 1.12.1 on, self-updates route through the system proxy and retry/resume.

**Follow-ups (not blocking):** PAC/WPAD (`AutoConfigURL`) proxy support if a
PAC user reports failure; consider surfacing the detected proxy in the update
card for transparency.

---

## Session 2026-11-24 — full-modal item editor (v1.12.0) — DONE

**Goal:** give the item editor a second, bigger home — the inline editor stays as-is, and "Full editor" buttons open the complete editor in a large centered modal (~900px). Owner's answers: open via button on the inline view (B), large centered dialog (B), the whole editor inside (A).

**Status: DONE AND RELEASED — v1.12.0 is live.** Releases page: `Clavis-Setup-1.12.0.exe` + `Clavis-Portable-1.12.0.exe` (verified). Commits: `d9d5a21` (§12 setup), `6b85d7f` (audit + spec), `9a8a0a4` (the feature), `6463ed0` (docs+version), `2123924` (go 1.27.4 — govulncheck gate had started failing every push on the Go stdlib advisory GO-2026-6859), `cdbb37d` (toolchain note), `9d02168` (complete the five-place version bump the release guard enforces).

**Process note (disclosed):** the first `v1.12.0` tag pointed at `cdbb37d`, whose release run was REFUSED by the version guard (two of the five version places were still 1.11.1) — nothing was published. The tag was deleted and re-created at `9d02168` before any release existed; the re-run published cleanly. No published artifact was ever affected.

**What shipped:**
- `ItemEditor` has `variant: "inline" | "modal"` — one component, one logic, two presentations. The inline editor is unchanged except two launch affordances: a header expand button (always visible) and a footer "Full editor" button.
- The modal: the app's Modal shell at `min(900px, …)`, Advanced pre-expanded (key visible), 12-row value area, focus on Name, pinned action bar, Enter saves, `aria-label` "Edit item …" (new optional `ariaLabel` prop on the Modal shell).
- Dirty-close guard ("Discard changes?" / Keep editing / Discard). Manager owns the open state (`fullEditId`): saves inside keep it open, delete closes it, Duplicate/"Only for this group" follow the new copy, `groupContextId` passes through (SPEC §5.6 works inside).
- Variant-unique field ids (`clavis-item-name-full` …) — the two mounted editors never share an id (the collision was caught by the new manager test).
- Dev harness (unshipped dev tool): `frontend/vite.harness.config.ts`, `dev-harness.html`, `dev-harness/wails-runtime-mock.ts`, `src/dev-harness-entry.tsx`. Run: `cd frontend && bunx vite --config vite.harness.config.ts` → open `http://localhost:5199/dev-harness.html` (or any port). Fake FAKE-* data only.
- Docs: DECISIONS §53, BUILD_LOG v1.12.0, SPEC §5.4 rewritten for both presentations, README highlights, CHANGELOG. Version: `app.go` → 1.12.0, `build/winres/info.json` → 1.12.0.0.

**Verification:** tsc clean; **145/145** vitest green (+9 new); token lint + AA contrast gates pass; `bun run build` clean. Visual: six screenshots in `docs/assets/2026-11-24-harness-*.png` (manager, inline editor, full editor, dirty guard, shared save, after-save) — taken in a real browser through the dev harness and checked. **Not verified here:** the Windows exe itself (no Windows/Wails in the sandbox) — CI's Windows matrix covers the Go build; the owner should also try the real app after the release.

**Known notes for future sessions:**
- A tooling quirk in this sandbox: displayed command output can swallow `[m`-style byte pairs (e.g. `const [manual,` displays as `const anual,`). Before "fixing" anything that looks like a syntax error, verify the raw bytes (`od -c`) — this session nearly chased a phantom bug because of it.
- The Go side was not touched this session; if a future session changes `internal/`, the Go tests can only run in CI (no Go toolchain in the sandbox).
- Possible follow-ups the owner may ask for (not built, out of scope): full editor for CREATE mode; a full-modal group editor; remember-the-modal preference.

**Standing limits:** none. Standing approval (AGENTS.md §5) applies: commit, push, tag releases.

## Repo state

Clean tree on `main`. No unfinished migrations, no leftover TODOs from this session.

## Spec hunt (from the §12 setup, still accurate)

`docs/SPEC.md` was spot-checked against the code for §5.4/§5.5/§5.6 (they match; §5.4 now documents both editor presentations). `docs/ui-audit/round-1/` is a completed audit round and stays where it is. Minor drift noticed (not blocking): SPEC §5.4's field list predates the v1.6.0 Shared toggle (DECISIONS §44) — the code and DECISIONS are the truth. A full line-by-line SPEC audit has NOT been done; only the sections above were verified.

---

## Session 2026-12-12 (later) — the UX & reliability round spec (§71 — no code; the twin of the mobile's §126)

**Goal:** the owner's four reports — the "GitHub token" placeholder in new-entry forms, the jagged drag/drop folder reorder, name-only search (must find ALL content, Obsidian-style), backups 3-recent + show-all + manual — audited and specced for BOTH apps.

**Status: DONE — the spec is grafted.** `docs/specs/ux-reliability-round.md` + DECISIONS §71 (the mobile twin's `docs/specs/ux-reliability-round.md` + its DECISIONS §126, pushed this session too). The four roots, code-level: the placeholder is item-editor heritage (`locales/en.ts:151`; the mobile's ONE-string-serves-three-editors is the owner's exact bug); search's gap is the §59 values-never-matched index; the mobile drag roughness is its hand-rolled PanResponder pipeline (a coding limit — its spec's W3 reworks it; the desktop's dnd-kit just needs autoscroll + a wider GapStrip band + drop settle); backups are flat lists with DailyKeep=10 and no manual verb. **Four sessions, four lockstep pairs: W1 writing v1.25.0 + v0.25.0, W2 search v1.26.0 + v0.26.0, W3 drag v1.27.0 + v0.27.0, W4 backups v1.28.0 + v0.28.0** — guardrails G1–G6 (the §59 envelope untouched by the search amendment, keys frozen, vault format never changes, semantics kept, fa walked-not-diffed, CI green before each release).

**The §71 amendment (2026-12-12, later — the owner's follow-up):** the full-content scope is now a SETTING — "Redact content from search", **default OFF = nothing redacted = the full search** (the mandate's intent is the DEFAULT), ON restores today's §59 metadata-only index. Device-local (never vault state), en+fa, the Settings toggles row, live re-index on flip; ON never calls ContentMatches (the envelope isn't even crossed). The spec's W2 + G1 + session table updated in place; W2 ships the engine AND the setting together as v1.26.0 + v0.26.0/vc28.

**Next session: W1 — the UX-writing round, strings-only, both apps.** Read this file + docs/specs/ux-reliability-round.md + DECISIONS §71 first; the per-target placeholder table is in the spec; the glossary rides v1.25.0's Release notes.
