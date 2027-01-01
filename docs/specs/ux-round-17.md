# Spec — UX Round 17: the owner's post-v1.57.0 asks, the desktop half (the mobile twin flies first)

> Agents: read AGENTS.md in the repo root first, and follow it for this whole task.

**Goal:** the owner's twelve asks after the v1.57.0 walk, specced for both apps. **The program order is the owner's: MOBILE FIRST with its release, then this desktop half** — do not start this round before the mobile's v0.51.0 is flown and the owner orders the desktop session. The mobile contract is `clavis-ux-round-17-spec.md` in assadigit/Clavis-mobile.

**Status: RELEASED as v1.59.0 (2027-01-02 — DECISIONS §236–§241; the owner's "A: release as v1.59.0 now").** Every ask below is built and pinned — plus the owner's three answers at the close (§240: the 80px glyph — re-aimed to 64px by the owner's v1.59.1 walk, §242, the transparent white paper, pins on top in every sort order on both apps); the harness walks, the two VLM passes, the six frontend gates, the Go suite and the real Windows build are proven on the final tree; the release flew with CI green on the stamped main before the tag and both assets byte-verified (§241). The lane was re-aimed from v1.58.0 at §236. **The final acceptance is the owner's walk on a real Windows PC (D6 below).** The measured facts live in `docs/audits/2027-01-01-ux-round-17.md` (every claim at file:line); this spec cites them without repeating the line numbers.

**The contract's two corrections, made during the build (§237, §238):** the raster count is **7**, not 8 — this repo had no `tapsi.svg`, so the stray "2021 globe" png was the mark the app SHOWED for تپسی; the real vector rides in, the orphan guard refuses the class forever. And the sticky pin placement applies in **every** sort mode here (the spec's own decision) while the mobile's twin applied it to the manual view only — flagged for the owner at the M2 close (§238); **the owner's rule settled it: pinned rows ride the top in EVERY sort order on BOTH apps** (2027-01-02, §240; the mobile's §198). The white paper behind the trimmed logos is transparent on both apps by the same order (§240).

## Scope — the asks

| # | Ask | Seats |
|---|-----|-------|
| D1 | The icons are too small — the editor preview seat reaches 98×98px; the whole ladder grows | `icons.tsx`, `globals.css`, `design-tokens.css`, `item-editor.tsx`, `group-editor.tsx`, `editors/login-editor.tsx` |
| D2 | Icon pictures render as big as their emoji counterparts (picker cells + tiles) | `icon-picker.tsx`, `icons.tsx` (SIZES) |
| D3 | The intelligent white-space trim — logos-on-white fill their containers | `scripts/generate-iran-pack.mjs`, `frontend/public/iran-icons/` |
| D4 | Pin works: pinned entries (up to 5) always ride the top of the main view | `entry-list/tree.ts`, `lib/clavis/search.ts`, `manager.tsx`, `sidebar.tsx`, editors |
| D5 | Folders carry icons like every other kind (item, login, group, folder, subfolder) | `internal/store/model.go`, `store.go`, `service.go`, `types.ts`, `sidebar.tsx`, `tree-row.tsx` |
| D6 | Verify-only (already built on desktop): new-item landing, drag feel, the toolbar's New | the device walk |

**Out of scope:** the mobile-only asks (the toolbar rebuild, the drag offset overhaul, the first-hold native menu, the FAB retirement) — they live in the mobile spec; the desktop's drag is dnd-kit with no open offset bug (audit §5) and its toolbar already carries [Search][New][Collapse][Sort] (audit §7).

## The asks

### D1 — The 98×98 editor icon seat, and the ladder below it

**The finding.** The editor's icon preview — the picker trigger — is the 48px `lg` tile (`data-lg="true"`); its glyph renders at 16px while an emoji in the same tile renders at 20px. List rows: 34px (tree items) / 32px (group headers, flat rows) inside 46/42px rows. The owner's floor: **"at least 98×98 px."**

**The build.**
- The editor preview tier (both inline editors' heading tiles + the login editor's) grows to a new **`data-xl="true"` 98×98px tile** — the number is the owner's. The glyph ladder inside it: icons/brands/Iran at `size="xl"` (**64px** — re-aimed twice by the owner: 60px "small, make it much bigger" → 80px at the close, §240; then "too big, reduce by 20–30 %" at the v1.59.1 walk → 64px, §242), emoji at a matching `--text-xxxl`-tier (the token; never a raw px in a component — the token lint's rule). The heading's layout absorbs the taller tile (the editor heading re-flows; the a11y contract unchanged).
- The modal full-editor title tile and the login editor join the same tier (one seat, one size — the audit's finding that today they sit at 32px next to a 48px sibling is the inconsistency the owner photographs).
- The picker grid floor grows: `minmax(calc(var(--space-6) + var(--space-2)), 1fr)` (40px) → **`minmax(56px, 1fr)`**, and the grid's `max-height` grows to keep ≥3 rows visible (160px → 200px). Cell glyphs ride D2's parity fix.
- List rows grow **modestly** (they are the dense surface; 46px rows cannot host 98px tiles): tree item tiles 34 → **40px** (`--tree-tile`), group header + flat rows 32 → **36px**, row minimums +4px to `50px`/`46px`. The D2 fix + D3's trim do the rest of the perceived growth (a trimmed mci mark at 40px shows ~2.2× more logo than today's untrimmed 34px).
- Every number lands as a token or a `SIZES` entry — the token lint stays green; the contrast gate re-runs.

**The acceptance.** BEFORE/AFTER captures (light + dark + fa/RTL): the editor heading at 98px, the picker grid at the 56px floor, rows at the new sizes; a DOM pin asserts `data-xl` = 98px and the glyph's computed size; the geometry pins that rode 32/48 are re-aimed by name, never deleted.

### D2 — Icon pictures = emoji size, at every seat

**The finding.** One root, two seats: the shared `.clavis-emoji-cell` renders emoji text at 20px while icon/brand/Iran cells render `size="md"` = 16px; in the `lg` tile the emoji gets `--text-xl` (20px) while the glyph gets `md` (16px).

**The build.** The picker's icon/brand/Iran cells go `size="md"` → **`size="lg"`** (20px — the emoji lane's size); the `lg` tile's glyph goes `md` → **`lg`**; the new xl tile's glyph rides D1's glyph (64px — the owner's v1.59.1 walk re-aim, §242). The plain 32→36px tile keeps `sm` for both kinds (already equal at 14px). One `SIZES`-map read per seat; no CSS fork.

**The acceptance.** A pin walks the picker grid asserting the rendered glyph box equals the emoji cell's font-size at every category tab; a capture of the four grids side by side.

### D3 — The intelligent white-space trim (the generator pass)

**The finding.** The generator copies the 8 raster PNGs **verbatim** (`scripts/generate-iran-pack.mjs:692-704`); measured content coverage: mci **69%×44%**, cafabazaar 66%×69%, bank-sepah 69%×75%, mobinnet 86%×86% and **800×514 non-square**, keshavarzi 94%×62%, dolateman 95%×62%; bank-tejarat + tapsi are 100% full-bleed (the background IS the design). Same numbers as the mobile (the files are twins).

**The build.** The same pass the mobile spec pins, ported into this generator: whitespace = alpha < 10 or rgb ≥ 245; crop to the content bbox + 2% margin **IN TOTAL** (1% a side — the mobile's measured reading: per side it lands sepah at 95.9% and the pin refuses it); scale the crop onto a **transparent** 512×512 square (aspect kept, centered — mobinnet's case) with **Mitchell–Netravali over premultiplied alpha**; **full-bleed guard**: content ≥ 99% of both axes passes through byte-identical; the generator **refuses** any output raster under 96% post-trim coverage **on the longer axis**. The files regenerate in `frontend/public/iran-icons/`; `iran-pack.ts`'s raster slugs don't move. **The orphan correction (the mobile's §196, carried here by the owner's order):** this repo had NO `tapsi.svg`, so the stray "2021 globe" `tapsi.png` was the mark the app showed for تپسی — the real vector rides in from the mobile, the stray and six unused source rasters go, the generator gains the mobile's **ORPHAN guard** (a source raster its lane never consumes, a shipped asset without an owner — both refuse the run), and the raster count is **7**, not 8 (the pin re-aimed by name).

**The acceptance.** The measured table becomes the pin's fixture (all ≥ 96% on the longer axis, tejarat byte-identical to its source, mobinnet square); the orphan class stays gone (the sources dir and the assets dir carry exactly the seven); a BEFORE/AFTER capture pair of the mci mark in the 98px tile — the round's demo shot; the trimmed **7** files are **byte-identical to the mobile's** (the cross-repo check the session runs once; one source of truth — the desktop module's encoder reproduces the mobile's pngjs recipe, so the identity holds by construction, with no new dependency).

### D4 — Pin works: always on top, up to 5

**The finding.** The flag is stored and the star fills, but the main tree's manual comparator sorts `sortOrder > 0` first and never lifts an entry out of its folder/kind segment — so pinning does nothing on the main view (pinned already leads the flat search list, the popup default, and Favorites). No cap exists. The Go side is permissive and correct; the fix is the frontend comparator + a toggle guard.

**The build.**
- **The main tree comparator:** `manualEntryCmp` gains the pinned-first rule **above `sortOrder`** — a pinned entry rides the top of its own level (its folder's item segment, or the root), matching the mobile's semantics exactly (one vault, one meaning). `byRank` keeps ordering *among* the pinned. The non-manual sort modes (name/recent) keep their own orders — the owner's "always on top" is the manual/default view's contract; the sort picker's other modes stay honest sorts. Hmm — "ALWAYS stay on top": pin rides first in **every** sort mode. Decide: **every mode** (the owner's word "ALWAYS"); the comparator wraps all five modes with the pinned-first outer rule.
- **The cap:** at most **5 pinned entries ride the top per level**; the toggle seats (the row star, the editor star, the sidebar folder pin) refuse a sixth with the existing toast pattern ("Unpin one first" — new string, en + fa). The guard counts at toggle time; Go stays permissive (old vaults holding >5 favorites load fine — **the top 5 by `byRank` get the sticky placement, all of them stay in the Favorites view**; nothing is ever un-pinned by the app).
- The pinned row shows its state at rest (today's star-always-visible rule); no new chrome.

**The acceptance.** Pins: with 3 manual-sorted siblings and 1 pinned, the pinned renders first (manual + name + recent modes); the sixth toggle refuses with the toast; a 7-favorite vault loads with top-5 sticky and all 7 in Favorites. The capture driver walks all three.

### D5 — Folders carry icons/emoji (Category gains the pair)

**The finding.** `Category` carries no icon fields (Go + frontend types); folder rows render the fixed lucide `Folder`; the folder edit UI is the name-only `CatModal`. Groups already carry `Icon`/`IconName` with a working picker — the pattern to extend.

**The build.**
- **Go (additive):** `Category` gains `Icon` / `IconName` (`json:"icon,omitempty"` / `json:"iconName,omitempty"`, `model.go`); the create/rename/patch verbs thread them (`store.go`, `service.go` — the `Group` verbs are the map); `normalize.go` passes them through. Old vaults upgrade silently.
- **Frontend:** `types.ts` Category gains the pair; the **`CatModal` becomes the folder editor** — the 98px picker-trigger tile joins the name field (the `EntryIconPicker` flow the group editor already uses), create AND rename both carry it; the sidebar's folder rows and the tree's folder rows render the picked mark (`EntryTile` with the icon props — the `kind="category"` fixed glyph stays the fallback for every existing folder).
- The context-menu Rename keeps routing to the same modal (now with the tile); no new menu item needed on desktop (the mobile's "add Edit to the long-press card" ask is the mobile's own seat — the desktop's folder editing already lives in one place).

**The acceptance.** Pins: the Go round-trip (a category with `iconName: "iran:bank-melli"` survives save/load); the tree's folder row renders a picked Iran mark and a picked emoji; the modal's tile opens the picker; `go test ./internal/...` green (Go is touched this round). The capture driver: rename a folder → pick «بانک ملت» → the row carries it (light + dark).

### D6 — Verify-only: the asks the desktop already answers

- **New-item landing** — already built (`createItem` → `onDone` → the detail column swaps to the created entry; audit §4). The walk verifies: create an item/login/group from the New menu → its page opens.
- **Drag feel** — dnd-kit, grip handles, no open offset bug (audit §5). The walk verifies: reorder, drop into a folder, the RootStrip; anything the owner's hand feels off becomes a v1.59.1 patch ask, not a silent rewrite of the build.
- **The toolbar** — already [Search][New][Collapse][Sort] (audit §7).

## Plan (three milestones, one session if the gates allow)

- **M1 — the model + the generator (D3, D5's Go half):** the trim pass + regenerated rasters + the coverage pin; the Category icon fields threaded through Go + types. `go test ./internal/...` + the frontend build green.
- **M2 — the seats (D1, D2, D4, D5's UI half):** the 98px tier + the ladder tokens; the parity sizes; the comparator + the cap + the toasts; the CatModal editor + the folder-row rendering. The vitest suite grows pins for each (mount-scoped — this vitest runs without `globals: true`, RTL cleanup never runs; the §228 lesson).
- **M3 — the gates + the walk + the release (on the owner's word):** build · vitest · lint:tokens · lint:strings · lint:jsx · check:contrast all green; the live harness walk (light + dark + fa/RTL) with BEFORE/AFTER captures; then the release ritual — the SIX version seats to **v1.59.0** (the lane re-aimed from v1.58.0, which the clipboard history round took — DECISIONS §236; the five §11 places + `scripts/RELEASE_TITLE.md` + `scripts/RELEASE_NOTES.md`, the §228 addendum), CI green on the stamped main, the annotated tag, both Windows assets byte-verified against GitHub's digests.

## Done-criteria

- [x] **D1** — the editor heading at 98px (`data-xl`, the glyph 64px — the owner's two re-aims: 60 → 80 §240, 80 → 64 §242), the picker grid at the 56px floor / 200px, the rows at 50/46 with tiles 40/36: measured in the harness in light + dark + fa/RTL (`docs/assets/2027-01-02-ux17-measures.json`); the DOM pin asserts `data-xl` and the glyph's size; the geometry pins that rode 32/48/46/42/34 re-aimed by name.
- [x] **D2** — the picker's glyph box equals the emoji cell's font-size on the lucide, brand and Iran tabs (20px, pinned + measured); the lg tile's glyph at the emoji lane's size.
- [x] **D3** — the measured table is the pin's fixture (all ≥ 96% on the longer axis, tejarat byte-identical to its source, mobinnet square); the seven shipped rasters **byte-identical (sha256) to the mobile's v0.51.0 assets** — the cross-repo check run by the session (§237); the orphan class stays gone (the guard + the pin); the BEFORE/AFTER demo capture of the mci mark in the 98px tile (`docs/assets/2027-01-02-ux17-editor-mci-demo-*.png`).
- [x] **D4** — with 3 manual-sorted siblings and 1 pinned, the pinned renders first in all five modes; the sixth toggle refuses with the toast (pinned at the row star, the editor star and the sidebar seat; shown live in the harness, en + fa); a 7-favorite vault loads with the top-5 sticky and all 7 keeping their pin.
- [x] **D5** — the Go round-trip (a category with `iconName: "iran:bank-melli"` survives save/load in the mobile's field order; 8 Go pins); the tree's folder row renders a picked Iran mark and a picked emoji; the modal's tile opens the picker; `go test ./internal/...` green (locally and on the Windows runner).
- [ ] **D6** — the three walks on a real Windows PC (new-item landing · the drag's feel, reorder / into a folder / the RootStrip · the toolbar's New) — **the owner's**, after the release.
- [x] All six frontend gates + `go test ./internal/...` green on the final tree (build · vitest 1024/1024 · lint:tokens · lint:strings · lint:jsx · contrast 87/87); the real Windows production build cross-compiled from that tree.
- [x] A VLM pass on the changed seats (`docs/assets/2027-01-02-ux17-vlm/`): one find fixed (the folder editor's top air), one recorded for the owner (the white-backed rasters in dark mode) — then ordered by the owner and built on both apps (§240), with a second pass read (§5 of the log).
- [x] Released as v1.59.0 on the owner's exact word (the lane re-aimed from v1.58.0 — DECISIONS §236): CI green on the stamped main before the tag (CI #513 on `dee9990`), both assets byte-verified against GitHub's digests, `releases/latest` → v1.59.0 (§241).

## Standing limits

- Release/tag/version only on the owner's exact word (the §125 rhythm; the six-seat stamp).
- The mobile half flies FIRST (the owner's program order); this round starts when the owner says.
- No new dependencies (the trim pass is ~60 lines of PNG code the mobile already wrote — port it, don't add a package).
- Credentials: supplied by the owner per session, used never stored (AGENTS §7).
