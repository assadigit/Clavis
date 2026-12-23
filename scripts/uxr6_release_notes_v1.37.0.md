# v1.37.0 release notes — DRAFT (UX Round 6, the owner's ten-ask round, 2026-12-23)

Title (for the release's name field):

# v1.37.0 — Your ten asks, in one round

## Body (for the release's notes field):

The ten-change round you specced — every ask from your message, built and
verified. **Nothing about your data changes: no migration, no format change,
every existing vault and backup opens exactly as before.**

## What's new

- **The copy icon is the conventional one, ~20 % bigger.** The clipboard
  glyph is gone: every copy button now shows the standard two-squares
  "copy" mark, a fifth bigger than before — the tree rows, the detail
  panel, the popup, and the group member rows.
- **No more "document · 721 chars".** The character-count text is gone
  from every row it used to ride — tree rows, search results, the popup.
  A group's member count and a folder's entry count still show.
- **The formatting toolbar is ONE row, never two.** The bold/italic/list/
  emoji controls no longer fall to a second line when the panel is
  narrow — every control stays on one compacted row.
- **The document panel, reworked.** The "N characters · M lines" stats
  moved into the heading as small, dim text (never a second line); the
  Plain/Rich pair sits beside the "Full editor" button, which is now a
  bordered button; the Secret toggle sits below the editor.
- **The "Rich text — formatting is kept…" helper sentence is gone**
  from the document panel and the full editor.
- **Every labeled button has a border.** Cancel, ghost buttons, the
  filled ones — all outlined in both themes.
- **An empty note collapses** behind a "Note · Optional" row; once it
  has content it opens as before.
- **Long documents cap at 300 characters inline** — a read-only preview
  with an ellipsis; the whole document lives in the Full editor.
- **"Value" is now "Content"** everywhere you read it (فارسی: «محتوا»).
- **The search box says just "Search"** (فارسی: «جستجو») — the
  #tag/@folder hint is gone.

## Device checklist (the spot checks)

- Tree row: hover a document group — no character text appears; the copy
  mark is the two-squares icon, visibly bigger than before.
- Open a document group: the stats sit dim and small at the heading's
  end; the mode pair + a bordered "Full editor" share one row above the
  editor; the Secret toggle is below; a long document shows the capped
  300-character preview.
- Rich editor: narrow the detail column — the toolbar stays one row.
- An item with an empty note shows the "Note · Optional" disclosure.
- The item editor's field says "Content" (fa: «محتوا»); the search box
  says just "Search" («جستجو»).
- Both themes: Cancel and ghost buttons carry a hairline border; the
  green Save buttons have a darker green outline.
- The two standing owner-verify items still ride along: the taskbar icon
  after a fresh logon, and the no-console self-update hand-off.

## Honest notes

- The character counts the tree rows lost still live exactly where they
  matter — the document panel's heading and the full editor — nothing
  was deleted from the data; only the row chrome changed.
- The icon-only affordances (the little star, the copy marks, toolbar
  glyphs) take the same hairline as their labeled neighbours: one
  language for every button, no special cases. If you want the icon-only
  ones bare again, it is one line.
- On the phone (v0.37.0), the same round landed as its audit marked
  applicable: the helper sentence, the Value→Content rename, the
  bordered buttons, and the 300-character cap; the copy glyph was
  already the conventional one there, and its toolbar's wrap is its
  accessibility shape — recorded, not silently skipped.
