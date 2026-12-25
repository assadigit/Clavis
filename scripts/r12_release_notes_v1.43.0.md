# v1.43.0 release notes — FLOWN (Round 12 §171's release, 2026-12-24)

> **FLIGHT STATUS (2026-12-24, the flight record — FLOWN, read me first):**
> **v1.43.0 IS LIVE** (Release 495520629, releases/latest → v1.43.0). The
> flight, in order: the code commit 0a25d46 pushed, CI GREEN (run
> 51490153803); the five-place stamp applied FRESH via
> `scripts/r12_version_stamp.py` (the §125 byte-safe pattern — the git diff
> showed exactly the five version lines) on a tree with the FULL frontend
> gate set green (tsc+vite, vitest 706/706, token lint, contrast 61/61,
> string lint 110/0); the stamp f122a74 pushed, CI GREEN again (run
> 51490551748); the annotated tag v1.43.0 AT THE STAMP (the doubled-word
> check clean) → the Release workflow GREEN (run 51491017287) → both
> artifacts re-downloaded and byte-verified against GitHub's own digests
> (Portable 14,597,632 B sha256 ab5511fa…d8af9b3; Setup 8,043,966 B
> sha256 071d559a…c522b1d8) → releases/latest → v1.43.0 → the title +
> full notes patched via the API (the owner-voiced device checklist +
> the honest notes below).

## The notes (as patched to the release)

**UX Round 12 — the frame ask, finally structural (2026-12-24).**

**What you'll notice**

- **Every text editor now has the faint blue border.** The frame you asked for — "a very faint tint of blue so they differentiate from the background and have some visual depth" — now sits around EVERY text field in the app, not just the big content boxes: the login form's name/username/password/auth-key/website fields, the item and group Name fields, every custom-field pair, the quick-add Name+Value pair, the .env paste box, the tags, the search boxes, the folder pickers, the content/note/document editors — all one consistent look, in both light and dark themes.
- **It cannot miss again.** Earlier attempts painted the border box by box, and any field left off the list stayed gray. This round moves the border onto the one shared rule every text field inherits — so every editor, present or future, gets the frame automatically. A machine probe walked 66 editor seats across every editor type in both themes: zero gray survivors.

**Device checklist (the owner's usual quick pass)**
1. Open any item → look at the Content box, the Name field, the custom fields, the tags — all framed with the same faint blue line.
2. New → Add Login → every field (name, username, password, auth key, website) wears the same frame.
3. Open a group → the group Name field, the quick-add pair, the .env paste box when creating one — all framed.
4. Toggle Dark mode → the frame follows (the deep-blue tint).
5. Click into a field — the focused field still gets the stronger blue highlight (that's the focus cue, unchanged).

**Honest notes**
- The frame is deliberately subtle — "very faint" was the ask. It is a 1px line; on some screens you may need to look closely, but the machine probe verified it is there on every single field.
- The focused field shows the brighter brand-blue border while you type in it — that is the focus indicator, not the frame; it was always there and stays.
- Search boxes and the folder pickers share the frame too (they are text-entry controls). If you want any of those back on the plain gray line, it is a one-line change — say the word.

**Gates:** tsc+vite, vitest 706/706, token lint, contrast 61/61, string lint 110/0 — all green on the stamped tree; harness-verified with before/after captures and a computed-style probe across 66 editor seats (both themes, zero gray survivors).

**Artifacts (byte-verified on re-download):**
- `Clavis-Portable-1.43.0.exe` — 14,597,632 bytes, sha256 `ab5511fa…d8af9b3`
- `Clavis-Setup-1.43.0.exe` — 8,043,966 bytes, sha256 `071d559a…c522b1d8`
