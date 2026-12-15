#!/usr/bin/env python3
"""W5 ledgers graft (D-B): DECISIONS §72 + CHANGELOG session line +
BUILD_LOG entry + HANDOFF top rewrite. House voice, add-only for
DECISIONS/BUILD_LOG/CHANGELOG; HANDOFF's session section replaced."""
from pathlib import Path

D = Path("/home/z/Clavis")

# ---------- 1. DECISIONS §72 (append, add-only) ----------
decisions = D / "docs/DECISIONS.md"
s = decisions.read_text()
entry = """

## §72 — the W5 parity round's desktop half I: the icon round — the v1.17.0 "renders nothing" line RESCINDED, the §88 emoji threaded through every row and both editors (v1.29.0)

**The scope (the §127 audit's verdict, the mobile's twin round at its §128): the desktop "owes two back" — an emoji picked on the phone was invisible here (model.go:119–127 "picking and showing icons stays the mobile's surface"), the exact gap the owner's 1:1 condition names. This round closes the first one; the clipboard auto-clear stays out-of-scope (SPEC §446).** (1) **THE RESCIND:** model.go's v1.17.0 sentence ("The desktop renders nothing from it in v1.17.0; picking and showing icons stays the mobile's surface") is REPLACED — the comment now reads that v1.29.0 (§128 W5) rescinds it: the desktop threads the icon through its rows and editors, the byte-compat contract untouched (still `omitempty`, still verbatim, still never trimmed). The SPEC carries no copy of the sentence (grepped — nothing to touch there); types.ts's Item.comment mirror updated in the same spirit. (2) **THE THREADING:** `EntryTile` grows `icon?: string` — a picked emoji renders INSIDE the tile (`clavis-icon-emoji`, a small CSS addition beside the tile rule in globals.css) instead of the type glyph; absent → today's rendering byte-for-byte. Twelve row sites thread it: the flat list row (EntryListRow), the tree's entry rows (the same component through the §61 hooks — tree.ts's itemRow/groupRow carry `icon`), the list's trash rows, the trash view's rows (DeletedEntry derives it), the popup palette's rows (PopupRow carries it; the doc-group, plain-group, top-item and drill-down member builders set it; the lead renders the tile), the group editor's member rows, the manage-items modal's sortable member rows AND its candidate rows. The two editors' header tiles are NOT row sites — they get the picker. (3) **THE PICKER:** both editors (item + group, inline and modal variants) gain a small Smile button beside the header tile opening the existing EmojiPanel (the rich-text editor's panel, reused at the entry level); picking sets the draft's icon, a "None" affordance clears it; the strings are the mobile's landed sentences VERBATIM (en: "Icon" / "None" / "Tap to pick an emoji"; fa: «آیکون» / «بدون آیکون» / «برای انتخاب ایموجی بزنید» — strings.ts 205–207 + strings-fa.ts 182–184), landed under editorFields.* in both locale tables. (4) **THE PLUMBING:** ItemDraft/GroupDraft gain `icon` ("" = none); every save path carries it — createItem `input.icon`, updateItem `patch.icon`, splitItemForGroup `patch.icon` (the pendingSave base), createGroup/createGroupFromEnv/createGroupFromDoc `input.icon`, updateGroup `patch.icon` — the D-A round's eight write verbs already accept it (icon_dispatch_test.go pins the nil-vs-empty distinction: absent keeps, "" clears). The dev harness needed nothing: the verbs were faked in the D-A round.

**Tests: frontend 314 → 324 (+10, `icon-thread.test.tsx`)** — the tile renders the emoji when set and the type glyph when absent; the flat row and the tree row thread it; the whole flat list carries it from the state snapshot; the item editor's picker sets the draft (the header tile shows it); the group editor's picker sets it; None clears a pre-picked icon back to the glyph; updateItem's patch carries the pick (mocked dispatch capture); createItem's input carries it; createGroup's input carries it. The plan said +9; the tenth (the whole-list end-to-end pin) fell out natural — kept, recorded here. Go untouched (the service/store icon suites were D-A's; all green).

**Gates at the working tree (this session, local): gofmt clean on internal/, `go test ./internal/...` green, tsc + vite build clean, 324/324 vitest, token lint, string lint, AA contrast; version 1.29.0 stamped in all five places (app.go, clavis.nsi, winres ×2, types.ts — `scripts/w5_version_stamp.py`, the w4 byte-safe pattern, exactly-once asserts, git diff carries only the version bytes + the two intended comment rescinds).** The commit/tag/push/release flow runs after this session (the caller's window). **Status: RESOLVED at the working tree — the desktop's icon half of the W5 parity round; the mobile's v0.29.0/vc31 flew its half (its release notes name §128 W5). The clipboard auto-clear remains the second owed-back gap (a future round's ask).**"""
assert "## §72" not in s, "§72 already present"
s = s.rstrip("\n") + entry + "\n"
decisions.write_text(s)
print("DECISIONS §72 appended")

# ---------- 2. CHANGELOG (newest first, under the header) ----------
cl = D / "CHANGELOG.md"
s = cl.read_text()
anchor = "## 2026-12-14 — session: §71 W4"
assert s.count(anchor) == 1
entry = """## 2026-12-15 — session: §72 the W5 parity round's icon half (the §88 emoji threaded through the rows + both editors' pickers, the v1.17.0 rescind, v1.29.0)

The §127 audit's "the desktop renders nothing from it" verdict closed: **every row now shows the emoji picked on the phone** (the flat list, the tree, the trash views, the popup palette, member rows and the manage-items modal — `EntryTile` renders it in the lead tile), and **both editors pick it** (the Smile button beside the header tile opens the existing emoji panel; "None" clears; the mobile's landed en/fa sentences verbatim: "Icon" / "None" / "Tap to pick an emoji" — «آیکون» / «بدون آیکون» / «برای انتخاب ایموجی بزنید»). The v1.17.0 comment sentence in model.go is RESCINDED (the desktop threads the icon now; the field's byte-compat untouched — omitempty, verbatim, never trimmed). Every save path carries it (createItem/updateItem/splitItemForGroup/createGroup/createGroupFromEnv/createGroupFromDoc/updateGroup — the D-A verbs). Tests: frontend **314 → 324** (`icon-thread.test.tsx`, +10 — the plan's 9 plus one whole-list end-to-end pin); Go unchanged, all green. Gates: gofmt, `go test ./internal/...`, tsc+vite, 324/324 vitest, token lint, string lint, AA contrast; version 1.29.0 in all five places (`scripts/w5_version_stamp.py`). The commit/tag/release flight is the caller's window; the clipboard auto-clear stays the one owed-back gap.

"""
s = s.replace(anchor, entry + anchor, 1)
cl.write_text(s)
print("CHANGELOG entry grafted")

# ---------- 3. BUILD_LOG (newest last, append) ----------
bl = D / "docs/BUILD_LOG.md"
s = bl.read_text().rstrip("\n")
entry = """

## The W5 parity round's icon half (2026-12-15) — v1.29.0: the §88 emoji threaded through the rows + both editors' pickers, the v1.17.0 rescind

- The desktop's first owed-back gap (the §127 audit) closed: a picked emoji now renders at every row's lead (EntryTile's `icon` prop — `clavis-icon-emoji` inside the tile, a CSS addition beside the tile rule) and both editors pick it (the Smile button beside the header tile → the existing EmojiPanel → the draft; "None" clears; the mobile's en/fa sentences verbatim under editorFields.icon/iconNone/iconChangeHint). Twelve row sites threaded: EntryListRow (flat + tree via the §61 hooks), tree.ts's itemRow/groupRow, the list's trash rows, trash-view rows (DeletedEntry carries icon), the popup's PopupRow (four builders + the lead), group-editor member rows, manage-items sortable rows + candidate rows. Draft/save plumbing: ItemDraft/GroupDraft.icon through createItem input.icon, updateItem/splitItemForGroup patch.icon, createGroup/createGroupFromEnv/createGroupFromDoc input.icon, updateGroup patch.icon — the D-A service verbs already accept them (§88: absent keeps, "" clears).
- The rescind: model.go's v1.17.0 "renders nothing from it / stays the mobile's surface" replaced (v1.29.0 §128 W5 threads it; byte-compat untouched — omitempty, verbatim, never trimmed); types.ts's Item comment mirror; SPEC.md carries no copy of the sentence (grepped clean).
- Tests: frontend 314 → 324 (icon-thread.test.tsx: the tile emoji-vs-glyph, the flat + tree row threads, the whole-list end-to-end pin, the item + group pickers set the draft, None clears, updateItem patch + createItem + createGroup payload captures — the plan's 9 + one natural extra). Go untouched; the D-A icon suites stay green. Gates at the working tree: gofmt clean, `go test ./internal/...` green, tsc+vite clean, 324/324 vitest, token lint, string lint, AA contrast. Version 1.29.0 in all five places (`scripts/w5_version_stamp.py`, the w4 byte-safe pattern; git diff shows only the version bytes + the two intended comment rescinds). The commit/tag/release flight: the caller's window. The second owed-back gap (clipboard auto-clear, SPEC §446) remains for a future round."""
s = s + entry + "\n"
bl.write_text(s)
print("BUILD_LOG entry appended")

# ---------- 4. HANDOFF (rewrite the session section at top) ----------
ho = D / "docs/HANDOFF.md"
s = ho.read_text()
marker = "## Session 2026-12-14 — §71 W4"
idx = s.find(marker)
assert idx != -1, "HANDOFF anchor"
new_session = """## Session 2026-12-15 — §72 the W5 parity round's icon half: the code LANDED at the working tree (v1.29.0 stamps + the threading + the pickers + 10 tests, gates green locally) — commit/tag/push/release are the caller's window

**Goal:** close the desktop's first owed-back gap from the §127 parity audit — an emoji picked on the phone (the §88 field, learned v1.17.0) was invisible here; thread it through every row and both editors, rescind the v1.17.0 "renders nothing" comment, stamp 1.29.0.

**Status: DONE at the working tree — all gates green locally; NOT yet committed/tagged/pushed/released (the caller flies those).** The round: (1) `EntryTile` grows `icon?: string` — the emoji renders inside the tile (`clavis-icon-emoji`, globals.css beside the tile rule), absent → today's glyph byte-for-byte; (2) twelve row sites threaded — EntryListRow (flat + tree), tree.ts itemRow/groupRow, the list's trash rows, trash-view rows, the popup's PopupRow (four builders + the lead), group-editor member rows, manage-items sortable + candidate rows; (3) both editors pick it — the Smile button beside the header tile opens the existing EmojiPanel, "None" clears, the mobile's landed en/fa sentences VERBATIM (editorFields.icon/iconNone/iconChangeHint: "Icon"/"None"/"Tap to pick an emoji" — «آیکون»/«بدون آیکون»/«برای انتخاب ایموجی بزنید»); (4) ItemDraft/GroupDraft.icon through every save path (createItem/updateItem/splitItemForGroup/createGroup/createGroupFromEnv/createGroupFromDoc/updateGroup — the D-A verbs accept them: absent keeps, "" clears); (5) the rescind — model.go's v1.17.0 sentence replaced, types.ts's mirror updated, SPEC.md carries no copy (grepped); (6) version 1.29.0 in all five places (`scripts/w5_version_stamp.py`, exactly-once asserts, diff = version bytes only). Tests: frontend **314 → 324** (`icon-thread.test.tsx`, the plan's 9 + one whole-list pin), Go untouched/green. Gates: gofmt clean, `go test ./internal/...` green, tsc+vite clean, 324/324 vitest, token lint, string lint, AA contrast.

**Next session / the caller's window:** commit + tag v1.29.0 + push + the Release flight (the §71 W4 pattern: annotated tag at the code tree, Release workflow, both artifacts byte-verified, the descriptive title + notes with the device checklist — "pick an icon on either device, see it on both"). The lockstep pair: the mobile's v0.29.0/vc31 flew its §128 W5 half in its own repo. The desktop's ONE remaining owed-back gap: clipboard auto-clear (SPEC §446 out-of-scope so far — a future round's ask, the §127 audit names it).

**The owner's device checklist (rides the v1.29.0 Release notes when flown):** an entry given an icon ON THE PHONE now shows the emoji on the desktop too — the manager list, the tree, the trash, the popup palette, every member row; open either editor — the Smile button beside the title tile picks or clears an icon ("None"); save and the emoji rides the vault verbatim (§88: never trimmed, never stripped); switch to فارسی — «آیکون»، «بدون آیکون»، «برای انتخاب ایموجی بزنید». Nothing about the vault format changes — no migration, no schemaVersion bump; phone-written vaults re-saved here stay byte-identical.

---

"""
s = s[:idx] + new_session + s[idx:]
# demote the old W4 "Session" heading? No — W4 stays below as history? The
# house rewrites the top session per AGENTS §8; W4's block below stays as
# the prior-session record the file has always kept (the file is cumulative;
# each session's block follows).
ho.write_text(s)
print("HANDOFF top session replaced")
