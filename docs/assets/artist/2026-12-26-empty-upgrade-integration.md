# The empty-state upgrade round landed (2026-12-26, later the same day) — the enlargement, the three replacement artworks, and the right-panel hero

> Agents: read AGENTS.md in the repo root first, and follow it for this whole task.

The owner's follow-up pack (`2026-12-26-Empty-State-and-Icon-Updates.zip`, kept
verbatim here) rides three directives: **(1)** every empty-state illustration
must sit 2.5–3× larger (the owner's `ggg.png` — the star read tiny at 96 px);
**(2)** the right detail panel's no-selection state gains its own artwork
(the owner's `hhh.png` — the small Key glyph above "Nothing selected");
**(3)** the artist's three replacement artworks wire in per the pack's
README/AGENT_PROMPT. This note is the durable record of the mapping and the
verification; the phone mirrors the round in its own repo.

## The mapping (this round)

| What | File(s) served | The seat | Size |
| --- | --- | --- | --- |
| The corrected vault (the malformed lock/key rendering fixed) | `empty-all-1024` light/dark | the welcome (`entry-list.tsx` `liveCount === 0`) | 128 → **352 px** (2.75×) |
| The premium glass keys (main + frosted companion, orbital support) | `empty-shared-1024` light/dark | the Shared view empty | 96 → **264 px** (2.75×) |
| The glass/acrylic no-selection hero (two panes + padlock) | `empty-nothing-selected-1024` light/dark | the right panel above "Nothing selected" (`manager.tsx`) — the Key glyph retires | NEW, **180 px** (the pack's 150–180 suggestion, taken at the top) |
| Recent / Favorites / Trash / Search / Folder (unchanged art) | `empty-<name>-1024` light/dark | their §179 seats | 96 → **264 px** (2.75×) |

**The 2.75× step** sits mid-range of the owner's 2.5–3× directive (96 → 264,
128 → 352), applied to every seat proportionally. The right-panel hero is a
NEW seat, so it rides the pack's own sizing guidance rather than a multiple.

## The asset switch this round forces (the §179 "future large seat" clause)

The seats now display at 264–352 CSS px, so a 2×-DPI screen asks 528–704
device px of the art — past the 384 px renders' ceiling. The set therefore
switches to the **1024 px masters** (`empty-<name>-1024.png`): the five
unchanged states copy their masters in from the commission's archived zip; the
vault and the two-keys seats serve the **replacement artworks**; the retired
384 px renders are deleted (14 files, ~1.8 MB) and the set grows to sixteen
files (~7.9 MB — the exe grows ~6 MB net, the accepted cost of the owner's
enlargement order; DECISIONS §181).

## The theme contract — unchanged

Both variants still mount in `EmptyIllustration`; `globals.css` shows exactly
one via `html.solid` (the class `applyTheme()` toggles) — the app's theme
STATE picks the art, never a surface sniff. No plate, filter, tint, blend or
opacity; `object-fit: contain`; decorative a11y (`alt=""` + `aria-hidden`).
The right-panel seat rides the same component, so it inherits the whole
contract for free.

## What was verified (2026-12-26, this session)

- **In situ, both themes, at the new rendered sizes** (the dev harness, real
  Manager, FAKE data): 14 captures — the welcome at 352 px, the five list
  seats at 264 px, and the new right-panel hero at 180 px, light + dark
  (`docs/assets/2026-12-26-eu-*`). VLM verdict on every capture: large and
  prominent, no clipping/stretching/plate, blue glass details intact.
- **The replacement artworks positively identified before wiring** (the
  pack's own mandate): VLM comparison sheets — the current vault's
  lock/key IS the malformed rendering the pack describes (mushy escutcheon,
  half-dissolved key); the replacement is the same subject, clean. The
  current two-keys art IS the "too basic" composition; the replacement is
  the same pairing in the premium glass pass.
- **Multi-hue compositing gate** (32 cells: all eight seats × the dark canvas
  `#121A27` + a neutral charcoal `#1D1D20`, plus two light surfaces):
  luminance std 19.1–73.8 and edge p99 16–57 — every cell far above a blank
  patch; VLM pass over both sheets.
- **The VLM's honest finds** (artist-level, recorded — the integration may
  not alter the art): on the light sheets the clock/star remain the palest
  seats (in situ they pass clearly — the §179 finding, now at the larger
  size); the right-panel hero's DARK variant is the dimmest cell on the
  neutral charcoal hue the app does not currently use (on the app's real
  canvas `#121A27` + panels `#202733` it reads cleanly — the in-situ dark
  capture passes).
- **DOM-level**: both variants mount with the `-1024` srcs (pinned by test),
  the theme swap shows exactly one, `object-fit: contain`, alt="" +
  aria-hidden (pinned).
- **The desktop folder seat stays defensive** (§179's own honest note, still
  true): `rows.length === 0` fires only on the vanished-category edge; a
  present-but-empty folder shows its own tree row. Pinned by test either way.
- Gates on the final tree: tsc+vite, vitest **773/773**, token lint, contrast
  61/61 (the Go gates in CI — the round touches no Go logic; the version
  stamp's one app.go constant line included).
