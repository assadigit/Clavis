# UX Round 14 — the owner's eleven asks (2026-12-25, spec'd the same day; the screenshots 1.png/2.png/3.png/4.png/8.png/10.png/11.png are the round's ground truth)

The owner's round-opening message (verbatim intent, the numbering ours): eleven asks — the row copy affordance's size + shadow; the avatar family's shapes and prominence; the reveal flow's no-transform contract + an explicit Edit affordance; the note editor's toggle; the note-bearing indicator on the item heading; the New menu's folder entry; the item right-click context menu; the ⋯ menu's relocation to the top heading; the visual-identity asset list for the owner's visual artist; the custom-fields wrapper; the sub-items chevron's honest visibility. The working order (the owner's own words): **first the desktop, then the phone mirrors on separate sessions, then the releases on separate sessions, with checkpoints, regular pushes, and deploys per round.**

This spec is the desktop half's contract. The phone mirrors (their own spec rides the mobile repo when that session opens) inherit the same asks through the applicability column below; the release sessions (desktop v1.47.0, phone v0.40.0 — numbers provisional) inherit the built rounds.

---

## A1 — the row copy button: 2–4× bigger, with a pale modern shadow (1.png)

**The finding.** The list rows' instant-copy affordance (`entry-list/entry-list-row.tsx` ~462, the `clavis-btn-icon` family at `padding: var(--space-1)`) renders a ~29px box with the `Copy` glyph at `smPlus`. The owner's black square (1.png, the VLM read: the annotation frames the copy button itself) says the affordance is too small to click. The 1.png strip also shows the button reading pale/flat against the row — it needs a visible, modern elevation.

**The build.**
- The row copy button grows to the owner's drawn size: **2–4× the current box** — concretely, the glyph steps up from `smPlus` to `md`, the button's padding from `space-1` to `space-2`, and the box lands at ~40–44px (`--btn-min-h` territory), matching the black square in 1.png (~2× the row's 29px box). The exact multiplier rides the BEFORE/AFTER captures + the owner's eyeball at review (2× is the default; 3–4× only if the capture still reads small — the box must never exceed the row height, it centers vertically instead).
- A **pale modern shadow** on the button: `box-shadow: 0 1px 2px rgba(0,0,0,.06), 0 4px 12px rgba(0,0,0,.08)` in light; the dark theme's equivalent at lower alphas (`.28/.35`) — both as **new tokens** (`--shadow-action`, `--shadow-action-dark`) in `design-tokens.css`, never inline hex (the token lint's own rule).
- The shadow rides the `clavis-btn-icon` family **only where the owner's screenshots show it**: the row copy button, the sidebar header's Copy + ⋯ pair (8.png), the detail heading's action buttons (2.png). Not a global button change — the ghost/bare row actions (pin, chevron, favorite) stay flat (their whisper is the design).
- The hit target follows the box: the whole 40–44px square is clickable (it already is — `padding` grows, not just the glyph).

**Acceptance.** The capture shows the copy button at the drawn size with a visible-but-pale shadow in BOTH themes; the row still fits one line (no row height growth beyond the current 44px rhythm — if the row must grow, it grows by at most one space step, captured honestly); clicking the full box copies; the ✓ feedback beat unchanged; keyboard focus ring unchanged.

**Mobile.** **Mirror later (own session)** — the phone's row copy affordance gets the same size step (its touch targets are already ≥44px by the platform's own rule; the mirror is the shadow + the visual prominence, and the phone's row-copy is a long-press today — the session decides whether a visible affordance is the phone's shape or the long-press stays).

---

## A2 — the avatar family: square borders, the main avatar prominent (2.png)

**The finding.** 2.png shows the item heading's left cluster: the **main avatar** (the EntryTile with the key glyph) and, right beside it, the **icon/emoji picker trigger** — same-size rounded squares, same border, same visual weight: they read as one duplicated pair, exactly the owner's complaint. The picker trigger (`editors/entry-icon-picker.tsx`'s `EntryIconPickerTrigger`) is a `clavis-btn-ghost` with `padding: space-1` — its shape is the generic button radius, NOT the dedicated icon tier.

**The build.**
- **The picker trigger's border goes square** — the `--radius-icon` rounded-square (6px tier), same as every icon tile: the trigger joins the `clavis-btn-icon` family's shape language (a "rectangle" dies, per the owner's word).
- **The main avatar becomes the prominent one**: the detail heading's EntryTile (lg) grows a step (the lg tile ~48px), gains a **stronger border** (`--glass-border-strong` or a 1.5px line) and the same pale `--shadow-action` elevation as A1 — the avatar now reads as the identity, the picker trigger as its quiet editor. The row-level tiles (non-lg) stay unchanged (rows stay compact; prominence is a heading-only concept).
- **Proportional and standard**: the heading cluster's sizes become a fixed ladder — main avatar lg-tile 48px, picker trigger 34px (`space-2` + glyph) — so the pair always reads "big identity, small edit pencil". The picker trigger keeps its glyph (the Sticker) and its a11y contract (aria/title) verbatim.
- The mobile's §128 chain (brand → icon → emoji → type glyph) inside the tile is untouched — this ask is shapes and sizes, not the chain.

**Acceptance.** The capture shows: main avatar visibly larger + shadowed + stronger-bordered; picker trigger square-bordered and clearly the secondary; the two no longer twins; both themes. `brand-icons.test.tsx`'s tile pins stay green (the tile's internals unchanged).

**Mobile.** **Mirror later** — the phone's detail header (DetailShell) carries the same twin pair; its mirror gets the same prominence ladder in its own session.

---

## A3 — reveal without transformation + an explicit Edit affordance (3.png)

**The finding.** 3.png shows the secret value row: masked dots + tail, the `Reveal` glass button on the right. Today (`editors/value-field.tsx` ~103): clicking **Reveal** swaps the whole control — the masked glass box is REPLACED by the full editing surface (the textarea + DocModeToggle row + the Hide control re-homes) — the container transforms, exactly what the owner rejects ("it must just reveal without changing the container... no transformation just reveal the item").

**The build.**
- **Reveal becomes in-place unmasking only.** The SAME container (the same glass-input box, same border, same chrome) stays; only its content swaps: the masked dots → the plaintext value (rendered read-only, `t-value` styles, `dir=auto`, truncated the same way). No mode row appears, no editor mounts, no layout shift — the box's geometry is byte-identical between masked and revealed (the reveal is a content change, not a structure change).
- The revealed read-only value carries the **new explicit Edit affordance**: an Edit (pencil) icon-button beside the Eye/EyeOff toggle in the same right-side cluster. **Clicking Edit** is what arms the editing surface (the textarea, the DocModeToggle, the strip guard — all today's behavior, unchanged). Re-mask (EyeOff) or leaving the field re-locks the edit state (the reveal state itself stays independent — a reveal can persist while edit is locked).
- The **button row never rewrites itself**: Reveal ↔ Hide is a two-state toggle on the same seat; Edit appears only in the revealed state (masked state shows Reveal only — the owner never sees an Edit that would first reveal anyway).
- Read-only vaults: Edit renders disabled (title carries the why); Reveal works as today (viewing is always allowed, §59's rule).

**Acceptance.** Capture: masked → Reveal → the same box, plaintext inside, an Edit pencil now visible; → Edit → the editing surface (today's shape); → EyeOff → masked again. The DOM pin: the container element's box-model (clientWidth/clientHeight) is unchanged across the reveal click (a jsdom pin — the no-transformation contract, testable).

**Mobile.** **Mirror later** — the phone's EntryDetail value seat has the same reveal-into-edit behavior; its mirror gets the same read-only reveal + explicit Edit (its own session decides the affordance's phone shape — icon button in the same row).

---

## A4 — the note editor's toggle: expand/collapse on demand (4.png)

**The finding.** 4.png shows the note disclosure — the `Note · Optional` pill with the chevron — the `modal` variant's shape (`editors/note-field.tsx`). The `inline` variant (the item editor's seat) has **no disclosure at all**: the note textarea sits open forever; there is no way to collapse it. The owner: "there is no way to toggle-off and collapse the note editor."

**The build.**
- The **inline note field gains the same disclosure row** as the modal variant: the `Note · Optional` pill (chevron + label) opens the textarea; clicking again **collapses it** (the pill keeps a `has-content` visual: when the note carries text, the pill reads at full strength with a filled state — never losing the "a note exists" signal, which is also A5's contract).
- **Collapse is safe by construction**: the draft's note string is the source of truth (the textarea is controlled); collapsing only hides the editor — no commit, no strip, no sentinel games. Re-expanding shows the same text.
- The modal variant's disclosure gets the same **explicit toggle semantics**: `aria-expanded` flips both ways (it does today), and the pill's click area grows to the pill's full box (the whole pill toggles, not just the chevron).
- A note with content **starts expanded** (the editor opens on the text it holds); an empty note starts collapsed (the pill alone, the quiet default). New items: collapsed (the empty default).

**Acceptance.** Capture: the collapsed pill → click → the editor expands → click → collapses to the pill (with the filled state if text exists). The DOM pin: the textarea's presence follows `open`; the pill's `aria-expanded` follows the same.

**Mobile.** **Mirror later** — the phone's note field (its EditorSheet) gets the same disclosure + collapse in its own session.

---

## A5 — the note-bearing indicator on the item heading (the meta line)

**The finding.** The item heading's meta line (the detail header under the title) carries the item's facts (the kind, the folder path, the timestamps per §151's trim). An item with an optional note is **indistinguishable** from one without — the owner: "an icon or some kind of disclaimer, very visible to user, must appear on the item heading on it's meta, so user will remind that this item bears an optional note."

**The build.**
- The item heading's meta line gains the **note indicator**: a small **Note (sticky-note) glyph + the word "Note"** (en) / «یادداشت» (fa) — the glyph in `--color-active-icon` (the accent's own icon color, visible but not loud), the text in the meta line's muted voice, both as the meta line's LAST segment (after the existing segments, the same `·` separator the meta line already speaks).
- **The indicator is a live affordance**: clicking it expands the note editor in place (it rides A4's disclosure — the indicator and the pill are the same open/closed contract; clicking the meta indicator opens the note section in the editor below).
- The indicator renders **only when `note !== ""`** (a blank note is no note — the vault's own truth). It rides BOTH the detail heading's meta line and the row's meta cluster? No — rows stay compact (the §151 one-fact rule); the indicator is the **detail heading's** signal alone, exactly where the owner drew it.
- i18n: the string pair (`noteIndicator: "Note"` / `«یادداشت»`) rides both dictionaries (the §120 rule — no literal in a component).

**Acceptance.** Capture: an item with a note shows the glyph+word on the heading's meta; without a note, nothing; clicking it opens the note editor. The DOM pin: the indicator's presence follows the note's truth; the click wires to the note section's open state.

**Mobile.** **Mirror later** — the phone's detail sheet's meta line gets the same indicator (its own session).

---

## A6 — the New menu gains "New folder" (6, the list's own create lane)

**The finding.** The list header's New menu (`entry-list.tsx` ~413) offers three creates: **New item / New login / New group** — no folder. Folders (categories) are created only through the sidebar's per-folder `⋯` menu ("New subcategory", `sidebar.tsx` ~330) or the sidebar's `+` beside CATEGORIES — a root-level folder create has **no seat in the New menu**, the owner's ask: "when clicking 'NEW' button there is no option to create new folder, add it. so we'll have New item/ login/ group/ folder".

**The build.**
- The New menu gains **New folder** as its fourth entry: icon `FolderPlus`, the label + the two-line note shape the other three carry (the note: "a folder to organize items" / its fa twin), `onClick` → the SAME create-category modal the sidebar's flows use (the `catModal({mode:"add", parentId: null})` path — a ROOT folder; the list's context carries no parent). If the current view is a category view, the folder pre-seeds its parent to that category (a subfolder create in context — the sidebar's own "New subcategory" semantics, now reachable from the New menu).
- The **kind union widens**: `startCreating` accepts `"folder"` — the manager routes it to the category modal (the modal already exists; the route is the work). The empty-state's quick-creates (manager.tsx ~492) keep their three buttons (folders from an empty vault's landing row would be noise — the sidebar's `+` is right there).
- The menu order: **New login / New item / New folder / New group** (the login stays first — round 7's own precedent; the folder beside the group, both containers).

**Acceptance.** Capture: the New menu shows four entries; New folder opens the category-name modal; the created folder appears in the sidebar tree (root or in-context). The DOM pin: the menu item's presence + the modal's open state.

**Mobile.** **Mirror later** — the phone's own New surface (its FAB's menu) gains the folder create in its own session (the phone's category create flow decides its shape there).

---

## A7 — the item right-click context menu: Rename, Remove, Open (with icons)

**The finding.** The desktop has **no context menu at all** (the survey: zero `contextmenu` handlers in `components/clavis`). The owner: "I want right click option for items in primary menu, for example right click have this options: Rename, Remove, Open (with icons)."

**The build.**
- A **context menu on every item row** (the list's entry rows + the tree's folder rows): right-click (`onContextMenu`, `preventDefault`) opens the existing `Menu` panel (the same popover component the ⋯ menus use — no new menu machinery) anchored at the pointer, with the owner's three verbs, each with its icon:
  - **Open** (`ExternalLink`-family icon or `SquareArrowOutUpRight`): the row's primary action — for an item, opens the editor/detail (the row's click semantics); for a folder, expands it.
  - **Rename** (`Pencil`): routes to the editor's title rename (items — the editor's inline title focus) or the sidebar's rename modal (folders — the `catModal rename` path).
  - **Remove** (`Trash2`, the danger red): the row's delete flow (the item's delete-confirm modal, the folder's delete-with-children confirm — both already exist; the menu routes to them, never a silent delete).
- **The menu is additive, not a replacement**: double-click and keyboard behaviors unchanged; the context menu is a pointer-only accelerator. The system menu is suppressed on rows only (`onContextMenu` preventDefault), never on inputs (text fields keep the native paste menu — a right-click in the search box must keep its browser menu).
- a11y: the rows keep their keyboard paths; the context menu is a pointer affordance (the same contract every desktop app carries). Shift+F10 opens it on the focused row (the platform's own convention, one line).

**Acceptance.** Capture: right-click on an item row opens the menu with the three icon'd verbs; Open selects+opens; Rename focuses the title; Remove opens the confirm. The DOM pin: the menu's presence on `contextmenu`, the routing per verb.

**Mobile.** **N/A (recorded)** — right-click has no phone analog; the phone's row actions are the long-press menu (its own shape, already flown). The mirror is the phone's existing long-press getting the same three verbs IF its menu lacks them — its session checks.

---

## A8 — the ⋯ menu's relocation: bottom bar → the top heading (8.png)

**The finding.** 8.png shows the toolbar's top-right cluster: the sidebar header's **Copy + ⋯** pair. The owner's complaint, precisely: the ITEM detail's ⋯ (with copy/delete/duplicate/export — `item-editor.tsx` ~889's `editItemActions`) renders in the **editor's bottom/pinned footer** (line 1341-1366: the sticky footer carries `footerActions` + the ⋯ cluster rides the header ONLY in the inline variant's top row — the MODAL/inline split means the ⋯ sits low in the detail panel's reading flow). The owner: "the '...' option on sidebar for item that have options such as copy and delete, must be relocated to top heading not bottom."

**The build.**
- The **editItemActions cluster (Copy + ⋯) moves to the detail heading's top row** — the same top-right seat 8.png shows for the sidebar's pair: the heading's meta line (A5's home) gains its actions cluster at the right end, level with the title row's top. The sticky footer keeps ONLY the Save/Full editor/Saved line (the ⋯ and Copy leave the footer entirely — both variants, inline and modal, render the cluster at the top heading).
- The cluster rides A1/A2's shape language: the Copy button at the grown size + the pale shadow (A1), the ⋯ trigger square-bordered (A2's shape rule for icon buttons).
- The **menu's items are unchanged** (Duplicate, Export JSON/MD/TXT, Delete — the S7 order verbatim); only the seat moves. The `readOnly` states and the danger red stay.

**Acceptance.** Capture: the detail heading carries Copy+⋯ top-right; the footer shows only Save/Full editor/Saved; both variants (inline detail + modal editor); both themes. The DOM pin: the cluster's parent is the header node, not the footer node.

**Mobile.** **Mirror later** — the phone's detail sheet's action row (its bottom bar today) gets the same top-heading relocation in its own session (its sheet's header row).

---

## A9 — the visual-identity asset list for the owner's visual artist

**The finding.** The app's empty states ride five inline SVG illustrations (`empty-illustrations.tsx`: trash, favorites, shared, recent, search — the §167 round's transparent-background set). The owner: "prepare a list of all icons/illustration etc you need, so i give it to my visual artist to generate, for example we need illustration, for shared item (when it's empty), favorites, trash, recent etc... I want to generate a consistent visual identity assets."

**The deliverable (this ask is a DOCUMENT, not code).** The spec's own **Appendix A** (below) is the list: every seat that wants an artist-drawn asset, each with its subject, its size class, its canvas, its style constraints (the palette tokens, the line weight, the transparent background, the light/dark pair), and where it lands in the code. The build half: the code gains **nothing until the artist's assets arrive** — the five existing SVGs stay the shipped set; the list is the commission. When the assets land (a later round), they ride `docs/assets/artist/` and the empty-state components swap their SVG sources in place (the components' props already carry the label).

**The build's only code duty:** a `docs/assets/artist/README.md` in the repo carrying Appendix A verbatim (so the list lives with the code, not only in the spec), and the empty-illustrations components' alt/aria contract re-verified against the list's names (the swap-in later is then drop-in).

**Acceptance.** Appendix A exists in the spec + the repo README; every seat names its subject, canvas, and style constraints; the five existing SVGs stay untouched (the shipped set until the artist's set lands).

**Mobile.** **Shared list** — the phone's empty states ride the same five subjects (its own current set is the phone's own); the artist's set serves both apps (the list says so; the phone's swap-in is its own session).

---

## A10 — the custom-fields section gains its wrapper (border) (10.png)

**The finding.** 10.png shows the custom-fields area: the "Custom fields" label + the "No custom fields" line + the Add field button — all **sitting directly on the detail's background, no container** (the survey: `item-editor.tsx` ~655 renders the section unwrapped; every other editor section — the credentials box, the websites box — carries a bordered wrapper). The owner: "add a wrapper (border) around custom fields section."

**The build.**
- The whole custom-fields section (the header row: label + Add field; the empty line; the field rows; the remove buttons) wraps in the **same bordered container the credentials box wears** (the `glass-input`/`--glass-border` family, the section's own `--radius` tier, the box's inner padding from the space scale) — one visual box, exactly the family the editor's other sections speak.
- The wrapper is **always present** (empty or not — the "No custom fields" line lives INSIDE the box, per 10.png's expectation); the Add field button stays in the box's header row (inside the wrapper's top, not outside).
- No behavior change: the add/remove/edit flows, the a11y labels, the strip guard — all byte-today.

**Acceptance.** Capture: the section reads as one bordered box in both themes; the empty line inside it; the Add button inside its header. The DOM pin: the wrapper element's presence + the children's containment.

**Mobile.** **Mirror later** — the phone's editor carries the same section unwrapped (its session checks its own seat).

---

## A11 — the sub-items chevron shows only when sub-items exist (11.png)

**The finding.** 11.png shows a folder row ("Projects · 8 entries") whose chevron the owner circled. The survey's truth: the TREE already derives `expandable` honestly (`tree.ts` ~308/354: `expandable: !isDocumentGroup(g) && g.itemIds.length > 0` / `hasEntries`; non-expandable rows render the reserved-but-empty slot, `tree-row.tsx` ~170 — **no chevron**). BUT the owner's screenshot shows the chevron **moving/working on a row with no sub-items** — the finding is in the OTHER seat: the **detail/editor view's sub-items disclosure** (the item editor's expand/collapse — `item-editor.tsx`'s entry list, the group editor's member rows) and the **entry list's non-tree rows** (the flat Recent/views lists) render their chevrons regardless of children — the flat rows carry a live chevron that toggles a nothing. The owner: "currently even when an item doesn't have any sub-item then chevron to expand/collapse sub-items is moving and working. but it must be shown and work when there is existing sub-items."

**The build.**
- **Every chevron seat gets the honest gate**: a chevron renders iff its target has ≥1 child (the same `expandable` derivation the tree already carries, extended to the flat-row + editor seats). The reserved slot stays for alignment (the tree's own convention — the slot, never the icon).
- The flat rows (Recent, the views): the chevron dies entirely on childless rows (the slot keeps the alignment; the click does nothing — it is not even a button).
- The editor's sub-items disclosure (the item detail's expandable list, the group editor's member cluster): the disclosure row renders its chevron only when the group holds members; an empty group's disclosure reads as its flat line (no chevron, no toggle).
- The keyboard contract follows the honesty: tree-view's arrow-key expand (`tree-view.tsx` ~355's `row.expandable` gate) already skips non-expandable rows — the same gate now guards the pointer seats.

**Acceptance.** Capture: a childless row shows NO chevron (the slot only); a row with children shows the working chevron; the editor's empty group shows no disclosure chevron. The DOM pin: the chevron's presence follows the children truth at every seat (a param'd pin across the three seats).

**Mobile.** **Mirror later** — the phone's row disclosure (its EntryRow's chevron seat) gets the same honesty gate in its own session.

---

## The round's shape (the working order the owner set)

**Session 1 (the next session — DESKTOP BUILD):** the eleven asks above, built in the dependency order — A2 + A1 first (the shapes the captures frame), then A8 + A5 (the heading cluster), A3 + A4 (the editors' contracts), A6 + A7 + A10 + A11 (the additive seats), A9 (the document). Every ask: built + pinned (the DOM pins named above) + VLM-verified on fresh captures (the dev harness, both themes) + the gates (tsc, vite, vitest, token lint, string lint, contrast, gofmt, windows vet, go test, PE cross-build). **Checkpoints**: commit per ask-cluster (the A1+A2 cluster, the A3+A4 cluster, ...) with the full gate set green at each; regular pushes to `main` at every checkpoint. **No release in session 1** — the release is its own session.

**Session 2 (the phone mirrors):** the applicability column's "mirror later" asks — A1/A2 (the prominence + shapes), A3 (the read-only reveal + Edit), A4/A5 (the note disclosure + indicator), A6 (the folder create), A8 (the heading relocation), A10 (the wrapper), A11 (the chevron honesty); A7's long-press check. Its own spec (the mobile repo), its own pins + VLM captures, the phone's own gates.

**Session 3+ (the releases):** the desktop v1.47.0 flight (the §125 five-place stamp + the notes + the tag + the artifacts) and the phone v0.40.0 flight (the D52 stamp + the workflow + the APK) — separate sessions, per the owner's working order. The asset-swap round (the artist's A9 set landing) is its own later round, not this one's.

---

## Appendix A — the visual-identity asset commission list (A9's deliverable)

**The style constants (every asset in the set obeys these — the visual identity's contract):**
- **Palette**: the app's own tokens — accent `#3B82F6` (the blue family), success `#10B981`, warning `#F59E0B`, danger `#EF4444`, the neutral grays of the light theme (`#F5F5F7` background family) — delivered as TWO sets: full-color (light backgrounds) + the dark-theme pair (brighter lines, the same hues).
- **Line weight**: 2px stroke on a 24-grid (the lucide family's own weight — the set must sit beside lucide icons without a weight clash).
- **Canvas**: the empty-state illustrations at 240×160 (3:2); the header/inline marks at 24×24 and 48×48.
- **Background: transparent, always** (the states sit on the app's own surfaces; the §167 lesson — no boxed backgrounds).
- **Format**: SVG (source) + a 2× PNG export per asset; both themes' line colors named in the file names (`-light`/`-dark`).

**The commission:**

| # | Seat | Subject | Canvas | Notes |
|---|------|---------|--------|-------|
| 1 | Empty TRASH view | a trash can, lid ajar, a card slipping in (the "gone but restorable" feel) | 240×160 | the current SVG's subject, redrawn |
| 2 | Empty FAVORITES view | a star, upright, a small sparkle companion | 240×160 | the current subject |
| 3 | Empty SHARED view | two cards overlapping, a share-arrow between | 240×160 | the owner's own example seat |
| 4 | Empty RECENT view | a clock face, hands at "just now", a card edge behind | 240×160 | |
| 5 | Empty SEARCH view | a magnifier over a card stack, the "nothing found" tilt | 240×160 | |
| 6 | Empty FOLDERS (new — the sidebar's empty tree) | an open folder, one card floating in | 240×120 | a NEW seat (today's sidebar has no empty state) |
| 7 | Empty NOTES (new) | a note card with a folded corner, a pencil resting | 240×160 | rides A5's note identity |
| 8 | The note indicator glyph (A5's meta mark) | a sticky-note silhouette, corner folded | 24×24 | must read at 12px in the meta line |
| 9 | The vault-locked / vault-closed marks | a vault door, closed (locked state) | 48×48 + 24×24 | the vault-switcher's states |
| 10 | The generate-password affordance | a wand + card, the spark | 24×24 | the editors' generate seats |
| 11 | The onboarding hero (new) | the app's key + card, one composition | 480×240 | the first-run pane (a future round's seat) |

*(The list is the commission: the artist draws to it; the swap-in round lands them. Numbers 1–5 replace the current SVGs in place; 6–11 are new seats the code does not yet draw.)*

---

## The asks' applicability, one line each

| Ask | Desktop | Phone |
|-----|---------|-------|
| A1 copy size + shadow | this round | mirror (own session) |
| A2 avatar shapes/prominence | this round | mirror |
| A3 reveal no-transform + Edit | this round | mirror |
| A4 note toggle | this round | mirror |
| A5 note indicator | this round | mirror |
| A6 New folder | this round | mirror (its create surface) |
| A7 right-click menu | this round | N/A (long-press check only) |
| A8 ⋯ to top heading | this round | mirror |
| A9 asset list | this round (the document) | shared list |
| A10 custom-fields wrapper | this round | mirror |
| A11 chevron honesty | this round | mirror |
