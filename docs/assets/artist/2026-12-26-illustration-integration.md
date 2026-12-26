# The illustration commission landed (2026-12-26) — the seat-to-filename mapping, the theme contract, and the verification record

> Agents: read AGENTS.md in the repo root first, and follow it for this whole task.

The artist's delivered pack (this folder's `2026-12-26-Clavis-Illustrations.zip`
— the source archive, exactly as uploaded, kept verbatim) is wired into the
manager. The runtime assets the app serves live at
`frontend/public/illustrations/{light,dark}/`; this note is the durable record
of the mapping and the verification. The commission's own contract is the
Clavis Illustration Brief (the owner's PDF, December 2026): seven states, PNG
on transparent, `empty-<name>.png` stems, 1024 px masters + 384 px renders.

## The mapping (UI state → filename → seat)

| State | Art file (384 px) | The seat (desktop) | Size |
| --- | --- | --- | --- |
| All — the empty vault | `empty-all` | `entry-list.tsx` `liveCount === 0` (the first-run welcome — the old Key glyph retires) | 128 px |
| Recent — the unstarted clock | `empty-recent` | `entry-list.tsx` Recent view empty | 96 px |
| Favorites — the unlit star | `empty-favorites` | `entry-list.tsx` pinned view empty | 96 px |
| Shared — the two keys apart | `empty-shared` | `entry-list.tsx` Shared view empty | 96 px |
| Folder — the waiting folder | `empty-folder` | `tree-view.tsx` `rows.length === 0` (the open-folder empty — art above the existing line) | 96 px |
| Trash — the resting bin | `empty-trash` | `entry-list.tsx` Trash empty, no query | 96 px |
| Search — the honest magnifier | `empty-search` | any queried empty (list-with-query + trash-with-query) | 96 px |

Every seat keeps its words, layout and spacing exactly (the brief's rule: the
art sits above the hint text and changes nothing about it). The Round 8 inline
SVGs (`empty-illustrations.tsx`'s old five drawings) are retired.

## The theme contract

- **Selection by the app's theme STATE, never a surface color**: both the
  `light/` and `dark/` variants mount in `EmptyIllustration`; `globals.css`
  shows exactly one via `html.solid` — the class `applyTheme()` toggles from
  `settings.solidMode` (Settings → Appearance → Dark mode). A live theme flip
  swaps the art instantly; if the dark palette ever changes hue, the art still
  tracks the theme state.
- **No treatments**: no background plate, no filter, no blend mode, no tint,
  no opacity — `object-fit: contain`, transparent backgrounds, original
  aspect ratio, as the brief demands (the material highlights stay as drawn).
- **Decorative a11y** (the brief's contract): `alt=""` + `aria-hidden` — the
  muted hint line next to every seat already carries the same words.
- **384 px only on the desktop** (DECISIONS §179): the seats display at
  96-128 CSS px, so the pre-scaled renders cover every Windows DPI (2x at
  128 px = 256 device px < 384) without decoding the 1024 px masters — the
  exe grows 1.8 MB, not 8. The masters stay in the zip here; a future large
  seat copies them in and passes a `px` prop.

## What was verified (2026-12-26, this session)

- **In situ, both themes, at the rendered size** (the dev harness, real
  Manager, FAKE data): 12 captures — the welcome at 128 px and the five list
  seats at 96 px, light + dark (`docs/assets/2026-12-26-ill-1-*` …
  `2026-12-26-ill-6-*`). VLM verdict on every capture: illustration visible,
  edges and blue details intact, art above the text, no breakage, crop or
  overlap.
- **More than one dark surface hue** (the owner's explicit ask — the app's
  dark palette may change): each dark variant composited at its actual size
  over the app's own canvas `#121A27`, a neutral charcoal `#1D1D20`, a
  blue-gray `#263043` and a graphite `#23272E`; the light variants over
  `#F3F6F9` and white (`2026-12-26-ill-7/8-*` sheets). Two gates: an objective
  metric per cell (luminance std / 99th-percentile edge strength — every cell
  far above a blank patch: std 15.6-50.9, edge p99 52-106, all 42 cells pass)
  and the VLM eyeball.
- **The VLM's honest finds** (artist-level, recorded — the integration may not
  alter the art): on the saturated blue-gray row only, the DARK-NAVY BODIES
  of folder/trash/search soften at 96 px (the blue accents — recycle glyph,
  folder front, lens — stay visible); on light surfaces the favorites star is
  the palest seat (still clearly visible in situ — the metrics and the
  captures both confirm). On the apps' real surfaces (canvas `#121A27`,
  panels `#202733`) every state passes cleanly, both apps (the phone rides
  the same token values).
- **DOM-level**: both variants mount (src pinned in
  `empty-illustrations.test.tsx`), the theme swap shows exactly one
  (`display:none`/`block` verified live in the harness), `naturalWidth` 384
  (loaded), `object-fit: contain`, `alt=""` + `aria-hidden`.
- **Gates on the final tree**: tsc+vite, vitest 772/772 (759 + 13 new pins),
  token lint, contrast 61/61, string lint 112/0. The Go gates ran in CI on
  the push (no Go file changed — the sandbox has no Go toolchain).
- **The folder seat's reachability (honest)**: on the desktop,
  `rows.length === 0` fires only when a viewed category vanishes (the
  delete paths reset the view first) — a defensive branch, unchanged from
  its text-only days; the REAL user-facing folder-empty seat is the phone's
  TreeList (its own repo's lane). The art is pinned there by test either way.

The pack's own README and `transparency-check.json` (RGBA, corner alpha 0,
dimensions) ship inside the zip; the JPG contact sheets are review aids
only and were never wired into the app.
