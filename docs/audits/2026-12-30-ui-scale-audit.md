> Agents: read AGENTS.md in the repo root first, and follow it for this whole task.

# Audit — the interface scale (Small / Normal / Large), 2026-12-30

The owner's ask: a settings control that reduces/enlarges the whole interface,
three steps, on BOTH apps (the reference: WhatsApp Desktop's "Interface size"
row). This audit covers the DESKTOP half; the mobile half lives in
`assadigit/Clavis-mobile` (its own spec, `clavis-ui-scale-spec.md`, pushed there).
Every row below was verified at file:line on main today.

## What the code says today

| Seat | File:line | What it means for the scale |
|---|---|---|
| Theme application | `frontend/src/components/clavis/glass.ts:8` — `applyTheme(solid)` toggles `document.documentElement.classList` | The scale's mirror: an `applyUiScale(scale)` sibling that sets the root zoom; every entry that calls `applyTheme` calls it too |
| The settings seat | `frontend/src/components/clavis/settings-view.tsx:424–427` — the Dark mode switch under Appearance, `applyTheme(v)` + `call("updateSettings", …)` | The new "Interface size" row joins the SAME Appearance section; the control is the `settings/choice-pair.tsx` segmented shape |
| Persistence precedent | `settings-view.tsx:471` — the locale lives in `localStorage` (`clavis.locale`), "exactly like the theme", and BOTH windows honor it | The scale persists in `localStorage` (`clavis.uiScale`) — shared by the manager and the popup, ZERO Go changes; the scale is a display preference, not app state |
| The windows | `manager-entry.tsx:200`, `popup-root.tsx:32`, `dev-harness-entry.tsx:672` all call `applyTheme(state.data.settings.solidMode)` at state load | The exact three seats `applyUiScale` joins |
| i18n | `frontend/src/lib/clavis/locales/en.ts` + `fa.ts`, parity gated by `locales.test.ts`; `lint:strings` forbids literals | Every new word lands in both locales |
| The popup's geometry | `app.go:264–277` — `SetPopupSize(w, h)` driven by the popup content ("the window IS the panel") | Under zoom the popup's reported geometry may shift; S1 verifies which values `SetPopupSize` receives at 110% and 90%. If the fixed min/max drift, the popup's default geometry scales by the same factor (the one permitted Go-touching fallback, with its own DECISIONS entry) |
| Tokens | `frontend/src/design-tokens.css` — px custom properties; sizes are NOT vars-per-zoom | No token surgery: the zoom multiplies the rendered layout uniformly (the WhatsApp behavior) |

## Mechanism options considered

1. **Document-level zoom (chosen)** — `document.documentElement.style.zoom`
   at 0.9 / 1.0 / 1.1. Uniform (text, spacing, radii — the exact reference
   behavior), Chromium-native (the dev harness verifies it directly; WebView2
   is the same engine), zero new tokens, zero Go changes.
2. Per-token size overrides in `design-tokens.css` — rejected: hundreds of
   hand-tuned values to approximate the same uniform effect, and it would
   fork the design system three ways.
3. A Wails/WebView2 zoom API — rejected: unverified in the pinned
   `3.0.0-beta.33`, and it would put a display preference into Go for no gain.

## Gates and checks that apply

- `bun run build` (tsc + vite), `bun run test` (vitest + Testing Library +
  axe), `lint:tokens`, `check:contrast`, `lint:strings`, `lint:jsx` — all from
  `frontend/`. `go test ./internal/...` only if Go files change (they should
  not, unless the popup-geometry fallback triggers).
- Contrast and a11y are zoom-invariant (zoom multiplies uniformly), but the
  gates re-run anyway; the harness walk covers light + dark + RTL at all
  three steps.

## Open items for the implementing session (S1)

- Verify `SetPopupSize`'s received geometry at 90% and 110% (the audit item
  above); record the outcome in DECISIONS.
- The fa wording for the three labels («کوچک» / «معمولی» / «بزرگ») is the spec
  session's default — the owner may override.
- The owner's live Windows walk is the final say (the harness is Chromium,
  the shipped app is WebView2 — same engine, but the walk is the proof).
