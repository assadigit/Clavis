# v1.42.0 release notes — FLOWN (Round 11 §170's release, 2026-12-24)

> **FLIGHT STATUS (2026-12-24, the flight record — FLOWN, read me first):**
> **v1.42.0 IS LIVE** (Release 495234921, releases/latest → v1.42.0). The
> flight, in order: the code commit 6f4220c pushed, CI GREEN (run
> 51436676531); the five-place stamp applied FRESH via
> `scripts/r11_version_stamp.py` (the §125 byte-safe pattern — the git diff
> showed exactly the five version lines) on a tree with the FULL frontend
> gate set green (tsc+vite, vitest 696/696, token lint, contrast 61/61,
> string lint 110/0); the stamp c0842f3 pushed, CI GREEN again (run
> 51437480234); the annotated tag v1.42.0 AT THE STAMP (the doubled-word
> check clean) → the Release workflow GREEN (run 51438147877) → both
> artifacts re-downloaded twice and byte-verified against GitHub's own
> digests (Portable 14,597,632 B sha256 ed9688c3…4dfa589; Setup 8,043,970 B
> sha256 54a0f75d…9c83779) → releases/latest → v1.42.0 → the title + full
> notes patched via the API (the owner-voiced device checklist + the honest
> notes below).

## The notes (as patched to the release)

**UX Round 11 — the owner's six asks, built and gated (2026-12-24).**

**What you'll notice**

- **Text highlights in the rich editor.** A new highlighter tool sits in the toolbar of every rich editor (documents, notes, content). Select words, pick one of six colors — yellow, green, blue, pink, orange, purple — or clear the highlight with "No highlight" or the eraser. Highlights are saved with the document, survive reopening, and the words stay readable on every fill in both themes.
- **The "Rich text — formatting is kept in Clavis…" sentence is gone** from the editor. The plain mode keeps its Enter/Ctrl+Enter hint; rich mode now shows nothing extra.
- **The document "Secret" toggle is gone — together with what it did.** Document copies now behave like any normal copy: they land in your clipboard history (Win+V) again, like every other app. The note "Copies stay out of clipboard history" is gone with it. Items/credentials keep their privacy behavior exactly as before.
- **The editor has a quiet new frame.** The content editors (document, note, content) wear a very faint blue-tinted border — a touch of depth and contrast against the other fields, in both themes.
- **Honest meta lines.** The editor's detail line now just says "Updated Dec 23, 2026, 09:15 PM" — the "0 items · used 1 time" part is retired. Document sizes say "232 characters" without "· 10 lines".
- **Rounded squares everywhere.** Every icon button that carries a border — the copy buttons in the editors, the sort and collapse triggers, the folder-add plus, the dialog's ×, the member rows' open/reveal/delete, the manage-items arrows, the remove-website button — is now a rounded square, never a rectangle.

**Device checklist (the owner's usual quick pass)**
1. Open a document group → select a few words → try all six highlight colors, then "No highlight" and the eraser.
2. Save, close, reopen — the highlights are still there. Copy the document (header button) and paste into Word — the highlight travels with the text.
3. Check the document editor: no Secret toggle under the editor; a document copy now appears in Win+V history.
4. Look at the editor's frame — the faint blue border around the content box, both themes.
5. Check the heading line: "166 characters" and "Updated …" only.

**Honest notes**
- Highlights are a content-level feature: a highlight keeps the color you picked regardless of theme (the words always carry a readable dark ink on top). A highlight created in one theme stays the same fill in the other — like a highlighter pen on paper.
- Pasted text arrives as plain words (the existing paste rule), so pasted formatting — highlights included — does not survive a paste; apply highlights inside Clavis.
- The stored vault keeps the old secret flag on existing document groups for compatibility, but nothing reads it for copies anymore — no migration needed.

**Gates:** tsc+vite, vitest 696/696, token lint, contrast 61/61, string lint 110/0, gofmt, GOOS=windows vet, go test ./internal/... — all green on the stamped tree; harness-verified with before/after captures (both themes) and a live highlight application.

**Artifacts (byte-verified on re-download):**
- `Clavis-Portable-1.42.0.exe` — 14,597,632 bytes, sha256 `ed9688c3…4dfa589`
- `Clavis-Setup-1.42.0.exe` — 8,043,970 bytes, sha256 `54a0f75d…9c83779`
