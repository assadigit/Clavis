> Agents: read AGENTS.md in the repo root first, and follow it for this whole task.

# UI scale — Small / Normal / Large (the owner's 2026-12-30 ask)

The owner wants an option that reduces/enlarges the size of the whole
interface, three steps, on BOTH apps — the reference is WhatsApp Desktop's
"Interface size" settings row. This spec covers the DESKTOP. The mobile twin
lives in `assadigit/Clavis-mobile` (`clavis-ui-scale-spec.md` at its root,
pushed there); the owner's other four asks (the back button, the About GitHub
button, the search bar, the drag handles) are mobile-only and are specced
there, not here.

Audit: `docs/audits/2026-12-30-ui-scale-audit.md` (every seat at file:line).

## Goal

A settings row — **"Interface size"** with the helper "Makes everything
smaller or larger." — a three-way segmented control that scales the whole UI
of the manager AND the quick popup, instantly, persisted across restarts.

## Decisions (owner's ask + the audit's mechanism)

- **Three steps:** Small / Normal / Large — fa: «کوچک» / «معمولی» / «بزرگ».
- **Normal = today (100%).** Small = 90%, Large = 110%. Default Normal: the
  desktop's look does not change on update. (The owner's "make it smaller"
  lands on the MOBILE side, whose current look becomes its Large preset.)
- **Mechanism:** document-level zoom (`document.documentElement.style.zoom`
  at 0.9 / 1.0 / 1.1) through an `applyUiScale(scale)` sibling of
  `applyTheme` (`frontend/src/components/clavis/glass.ts`). Every entry that
  applies the theme applies the scale: `manager-entry.tsx:200`,
  `popup-root.tsx:32`, `dev-harness-entry.tsx:672`.
- **Persistence:** `localStorage` key `clavis.uiScale`, exactly the
  `clavis.locale` precedent (`settings-view.tsx:471`) — shared by both
  windows, zero Go changes, parse-defended, default `"normal"`.
- **The settings seat:** the Appearance section of
  `frontend/src/components/clavis/settings-view.tsx` (beside Dark mode), the
  `settings/choice-pair.tsx` segmented shape, keyboard-operable, radiogroup +
  radio semantics with selected state, RTL-safe, instant apply.
- **The popup:** the window is content-sized (`SetPopupSize`, app.go:264–277).
  S1 verifies the geometry it receives under zoom; if the fixed min/max
  drift, the popup's default geometry scales by the same factor — the ONE
  permitted Go-touching fallback, on its own DECISIONS entry.
- **No new dependencies. No token surgery** (zoom is uniform; the design
  tokens are untouched). No vault, data, or state-shape changes.

## Plan — one session (S1), milestones per AGENTS §4

1. **M1 — words:** the `settings.uiScale` block in
   `frontend/src/lib/clavis/locales/en.ts` + `fa.ts` (the three labels, the
   helper, the aria phrasing); `locales.test.ts` parity stays green.
2. **M2 — the mechanism:** the scale module + `applyUiScale` in (or beside)
   `glass.ts`; the `clavis.uiScale` localStorage read/write, parse-defended;
   the three entries apply it at load.
3. **M3 — the row:** the Appearance "Interface size" row in
   `settings-view.tsx` with the ChoicePair control; apply + persist on pick;
   the popup-geometry check with its DECISIONS record.
4. **M4 — proof:** all six frontend gates from `frontend/`
   (`build`, `test`, `lint:tokens`, `check:contrast`, `lint:strings`,
   `lint:jsx`; `go test ./internal/...` only if Go files changed); the
   harness walk — light + dark + RTL × the three steps — with screenshots to
   `docs/assets/` named `2026-12-31-ui-scale-*.png`; CI green on main.
5. **Close:** HANDOFF, CHANGELOG, DECISIONS updated in the same change; push;
   the owner's live Windows walk is the final say.

## Done when

- [ ] All three steps change the whole UI — manager and popup — instantly, in
      light, dark and RTL.
- [ ] The choice persists across restarts in both windows.
- [ ] The popup never clips at 110% and never breaks at 90% (harness proof +
      the owner's live walk).
- [ ] All gates green; CI green on main.
- [ ] No Go change unless the popup-geometry fallback was needed (then: its
      own DECISIONS entry).
- [ ] No version stamp, no release — the §125 rule: the owner's explicit
      order only.

## Out of scope / standing

- The four mobile-only asks (the desktop is done by this spec alone).
- The S3 markdown-import resume (the top entry in `docs/HANDOFF.md` below
  this session's) is a separate program with its own resume list — this spec
  does not touch it and starts only on the owner's word.
