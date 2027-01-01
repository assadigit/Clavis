/**
 * CLAVIS — the English dictionary (the bilingual fa/en round, §120 /
 * docs/specs/bilingual-fa-en.md in Clavis-mobile). Every user-facing
 * string the desktop renders lives here; components read it through
 * `useStrings()` (the LocaleContext seam in lib/clavis/i18n.tsx) or
 * `currentStrings()` for non-React modules (client.ts).
 *
 * THE MIGRATION CONTRACT: the values are the app's own words, moved
 * byte-identical from the components (the §120 harvest) and from the
 * retired messages.ts module (its 30 copy-voice keys map 1:1 onto the
 * `copy.*`/`doc.*`/`manualCopy.*` sections — messages.ts was itself the
 * mobile's harvest source for @clavis/strings, so the key shapes here
 * match @clavis/strings and the mobile's strings.ts §79 surface wherever
 * the strings are shared, and the vendored fa.ts serves both repos).
 *
 * Core error strings are NOT here (§8.1, D38): parity constants pinned by
 * the Go tests surface verbatim (the store's refusal sentences, the
 * per-action dispatch errors), never wrapped, never localized. User
 * content (names, values, documents) is never translated either — it
 * renders dir="auto" at the component.
 *
 * NO i18n framework (§120): one locale pair, static typed tables — a
 * `t.tree.rootDrop` lookup beats a `t("tree.rootDrop")` indirection, and
 * the type system carries the key table. `fa.ts` is type-checked against
 * `typeof en`: a missing or extra key is a compile error (plus the
 * key-tree walk in locales.test.ts).
 *
 * Conventions carried from messages.ts: toast sentences end with a
 * period; labels do not; quoted names use curly quotes (Farsi uses « »);
 * pluralization is part of the string (functions). In `fa`, the
 * functions format numbers with toLocaleString("fa-IR") — Farsi digits in
 * UI chrome only; en keeps its exact historical bytes.
 *
 * THE CONTAINER'S WORD (§125, docs/specs/folder-category-unification.md):
 * the one user-created container speaks ONE word — folder — in every
 * user-facing value (en here; fa has said پوشه since the tree round).
 * The i18n KEY names and the wire names stay frozen (G5): `categoryId`,
 * `categories[]` and the `@` search prefix's semantics never change.
 * The one deliberate carry-over: `emojiPicker.categoriesAria` keeps
 * "categories" — the Unicode emoji dataset's own taxonomy word (like the
 * CLDR GROUP_TABS, dataset vocabulary, not the container; fa says
 * دسته‌های ایموجی, a different word from پوشه).
 */
export const en = {
  /* ---- common short labels (shared with the mobile everywhere) ---- */
  common: {
    save: "Save",
    saving: "Saving…",
    saved: "Saved",
    /* UX Round 5 (U57, the owner's ask): the editors' quiet Saved line
       carries the time — "Saved 4:02 AM, Thu, Aug 2026" (derive.ts's
       formatSavedStamp builds the stamp; an absent/invalid date renders
       the plain "Saved" sibling above). */
    savedAt: (time: string) => `Saved ${time}`,
    cancel: "Cancel",
    delete: "Delete",
    done: "Done",
    close: "Close",
    copy: "Copy",
    open: "Open",
    edit: "Edit",
    add: "Add",
    rename: "Rename",
    restore: "Restore",
    retry: "Try again",
    more: "More",
    loading: "Loading…",
    back: "Back",
    applyToAll: "Apply to all",
    selectAll: "Select all",
    /* Row count labels (the popup header and the list rows share them). */
    /* UX Round 6 (A2): docCount retired — the "document · N chars" meta
     * dies everywhere (the tree row, the query rows, the popup preview,
     * the drill-down header); the stats live in the manager's document
     * panel heading (A4). Parity removal: fa sweeps the same key. */
    itemsCount: (n: number) => `${n} items`,
    entriesCount: (n: number) => `${n} entries`,
  },

  /* ---- first-run & empty states (§5.11; mobile: welcome.*, nothing.*, search.*) ---- */
  welcome: {
    title: "Welcome to Clavis",
    detailLead: "Your keys, prompts and notes will live here. Add your first item in the list, then press",
    detailTail: "anytime to summon it.",
    listTitle: "Your keys, prompts and notes — one shortcut away.",
    listBody: "Add your first item, or import what you already have.",
    addItem: "Add your first item",
    import: "Import",
  },
  nothing: {
    selected: "Nothing selected",
    selectedBody: "Pick an entry from the list to see it here.",
    /* §126 W1: the search-empty line says what's next (the mobile's
     * quick sheet says the same words — lockstep); foundCreate (the
     * popup's create-on-Enter flow) stays as it is. */
    found: "Nothing found — try another word.",
    foundCreate: (query: string) => `Nothing found. Press Enter to create “${query}”.`,
    nothingYet: "Nothing here yet.",
    emptyPopup: "Nothing here yet. Press Ctrl+N to add your first item.",
    /* UX Round 4 S2 (U44): the Favorites view's own zero-rows words — the
     * generic "Nothing found — try another word." was the wrong voice for
     * a view that is simply empty because nothing was starred yet (the
     * owner's ask; the hint says the one gesture that fills it). */
    favorites: "You don't have any favorites yet.",
    favoritesHint: "Star an entry from its row and it collects here.",
  },
  search: {
    placeholder: "Search Clavis…",
    ariaLabel: "Search Clavis",
    entries: "Search entries",
    /* UX Round 6 (A10): placeholderTags retired — the manager's box
     * renders the plain "Search" (the @/# semantics untouched; the
     * aria keeps its descriptive sentence; the popup's placeholder and
     * the scoped siblings keep their own words — default #5). */
    managerPlaceholder: "Search",
    trash: "Search trash…",
    /* §71 W2 (v1.26.0): the live scope hint under the search box (the
     * popup's and the Manager's) — the words move the moment the Settings
     * toggle flips (OFF, the default = the full content search; ON =
     * today's metadata-only index). */
    scopeFull: "Searches names, notes and content",
    scopeMetadata: "Names, notes and tags only",
    /* S3 (2026-12-17): the Manager's dedicated search-results state — the
     * results header (label + live count), the explicit no-results line,
     * and the per-row match-type labels. matchedIn.content is the
     * spec-mandated NEUTRAL label: never the matched text, never a
     * snippet, in any UI, tooltip or aria label. */
    resultsFor: (query: string) => `Results for “${query}”`,
    resultCount: (n: number) => `${n.toLocaleString()} ${n === 1 ? "result" : "results"}`,
    noResultsFor: (query: string) => `No results for “${query}” — try another word.`,
    matchedIn: {
      name: "Name match",
      key: "Key match",
      note: "Note match",
      category: "Folder match",
      tag: "Tag match",
      fieldName: "Custom field match",
      /* The red line: a content-only hit carries this neutral label —
       * never the matched text (MASTER-SPEC "Secret handling"). */
      content: "Matched in secret value",
    },
  },

  /* ---- the copy voice (the retired messages.ts, 1:1 onto @clavis/strings' copy.*) ---- */
  copy: {
    copied: "Copied.",
    copiedLines: (n: number) => `Copied ${n} ${n === 1 ? "line" : "lines"}.`,
    copiedEntry: (name: string) => `Copied ${name}.`,
    copiedEntryLines: (name: string, n: number) => `Copied ${n} ${n === 1 ? "line" : "lines"} — ${name}.`,
    /* §126 W1 note: this row is the messages.ts descent BOTH apps share
     * (the mobile renders it through its vendored fa dictionary — the
     * byte-verified §119 voice). Rewording it here alone would drift the
     * apps; the cross-repo reword rides a dedicated vendor round. */
    failed: "Could not copy that value. Try again.",
    copiedSecretNote: "Copied — kept out of clipboard history.",
    label: "Copied",
    labelLines: (n: number) => `Copied ${n} ${n === 1 ? "line" : "lines"}`,
    /* The popup's copied row says WHAT was copied (the owner's ask): the
     * entry's own heading, so the user knows exactly what is on the
     * clipboard — items and whole groups alike. */
    labelEntry: (name: string) => `${name} copied!`,
    formatted: "Formatted copy ready — paste keeps the styling.",
    formattedFallback: "Formatted copy is unavailable here — copied the plain text instead.",
  },

  /* ---- export feedback (§5.8) ---- */
  export: {
    saved: (path: string) => `Saved: ${path}`,
    /* §126 W1: the recovery-first one-sentence shape. */
    failed: "Try again — the export was not saved.",
    markdownCount: (n: number) => `Exported ${n} Markdown files.`,
    plaintextWarning:
      "Exported files contain your real secrets in plain text. Keep them out of project folders you commit to Git.",
  },

  /* ---- whole-document groups (§40) & rich text (§57) ---- */
  doc: {
    /* UX Round 11 (the owner's ask): the stats keep ONE number — the
       character count ("232 characters"); the lines count retires from
       every seat (the Go side still computes it for its own payloads). */
    stats: (chars: number) => `${chars.toLocaleString()} ${chars === 1 ? "character" : "characters"}`,
    created: (name: string) => `Group “${name}” added with the whole document.`,
    saved: (name: string) => `Document updated — “${name}”.`,
    emptyWarning: "The document is empty — paste the whole file first.",
    /* UX Round 6 (A5): the rich hint retired — the helper sentence dies at
     * both render spots (panel-level row + the editor's FieldHint); the
     * plain-mode notes and the VALUE field's own caption stay (the
     * round's scope default #1). fa sweeps the same key. */
    stripTitle: "Remove formatting?",
    stripBody: (name: string) =>
      `Switching “${name}” to plain text removes bold, italic, lists and alignment. The words stay.`,
    stripKeep: "Keep rich text",
    stripConfirm: "Remove formatting",
  },

  /* ---- manual-copy fallback (the browser/shell blocked the copy) ---- */
  manualCopy: {
    title: "Copy manually",
    hint: "Automatic copying was blocked. The content below is already selected — press Ctrl+C (⌘C on Mac) to copy it, then paste it where you need it.",
    selectAll: "Select the whole content",
    dialog: (title: string) => `Content to copy manually: ${title}`,
    withName: (name: string) => `Copy “${name}” manually`,
  },

  /* ---- item editor (§5.5; mobile: editorFields.*) ---- */
  editorFields: {
    newItem: "New item",
    editItem: (name: string) => `Edit item ${name}`,
    name: "Name",
    /* §126 W1 (the owner's placeholder report): the example shape — the
     * value is an example, never a suggestion for the name. */
    namePlaceholder: "e.g. GitHub token",
    /* §128 W5 (the §88 field): the icon picker in the editors' headers —
     * the mobile's landed sentences, verbatim (strings.ts 205-207). */
    icon: "Icon",
    iconNone: "None",
    iconChangeHint: "Tap to pick an emoji",
    /* UX Round 5 (U53): the unified picker's segmented choice — one
       trigger now opens one panel; this radiogroup name speaks the two
       kinds it switches between. */
    iconKindAria: "Icon style — emoji or icon",
    /* UX Round 5 (U53): the ONE trigger's hint (the retired pair spoke
       "Tap to pick an emoji" / "Pick an icon" — the unified trigger opens
       both kinds). */
    iconPickHint: "Pick an emoji or icon",
    /* UX Round 3 S1 (U22): the `key` and `advanced` keys are REMOVED — the
     * Advanced disclosure and the Key input are gone from the item editor
     * (the vault keeps the key field; group copies and exports auto-derive
     * empty keys from the item's name — store.go:2068/2223). Swept from fa
     * too (the string gate's parity-on-removals rule). */
    value: "Content",
    /* UX Round 4 S3 (U41): the two optional fields say so — the owner's
       ask; the label stays first so sorting/scan order is unchanged. */
    category: "Folder (optional)",
    tags: "Tags (optional)",
    note: "Note",
    notePlaceholder: "Optional note…",
    /* U31 (UX Round 3 S1): the full editor's collapsed note disclosure —
     * "Note · Optional" + chevron, the S6 visibility pattern's own shape. */
    noteOptional: "Note · Optional",
    /* UX Round 14 (A5, the owner's ask): the heading's meta-line note
       indicator — the glyph + the word, a live affordance that opens the
       note editor in place. */
    noteIndicator: "Note",
    noteIndicatorTitle: "Open this item's note",
    secret: "Secret",
    secretNote: "Masked everywhere",
    shared: "Shared",
    sharedNote: "Define once, add to any project",
    pinned: "Add to favorites",
    /* §126 W1: the star concept speaks Favorites (§122's one star, one
     * concept, both apps — the item editor's toggle was the last "Pinned"
     * survivor beside rows that already said Favorite). */
    pinnedNote: "Shows first in lists",
    customFields: "Custom fields",
    /* S7 (MASTER-SPEC "Overflow menu and custom fields"): the compact empty
       line — the verbose hint + "add pairs like…" paragraph are retired
       (their keys removed by S10's sweep). */
    customFieldsNone: "No custom fields",
    fieldNamePlaceholder: "Name — e.g. City",
    fieldValuePlaceholder: "Content",
    addField: "Add field",
    removeField: (name: string) => `Remove custom field ${name}`,
    removeThisField: "Remove this field",
    fieldAriaName: (i: number) => `Custom field ${i} name`,
    fieldAriaValue: (name: string) => `Custom field ${name} value`,
    /* The custom-fields round: the per-field emoji picker's strings. */
    fieldIconAria: (name: string) => `Choose an emoji for ${name}`,
    fieldIconTitle: "Field emoji",
    /* UX Round 4 S4 (U46): the custom-field rows' own copy button — the
     * row-copy ✓ beat; the aria key serves the title too, and the name
     * falls back to the row number (removeField's own convention). */
    copyFieldValueAria: (name: string) => `Copy ${name} value`,
    copiedFieldValueAria: (name: string) => `Copied ${name} value`,
    visibility: "Value visibility in the app",
    visibilityMasked: "Masked",
    visibilityMaskedNote: "Today's rules (dots)",
    visibilityPartial: "Partial",
    visibilityPartialNote: "Dots + last 4",
    visibilityFull: "Full",
    visibilityFullNote: "Shown in the open",
    visibilityHintPartial: "The last-4 hint shows in lists and the popup (when “Show last 4” is on in Settings).",
    visibilityHintFull: "The value shows as-is in lists, the popup and member rows — your explicit choice.",
    nameRequired: "Give the item a name first.",
    loadFailed: "Reopen the item — it could not be loaded.",
    /* UX Round 15: the heading's fullscreen launch is the icon-only Pen —
     * the labeled key (U2) and the footer's own "Full editor" both died
     * with it; the title words live on fullEditorTitle (the Pen's
     * tooltip). */
    fullEditorTitle: "Open the full editor — every field, more room",
    copyTitle: "Copy value",
    duplicate: "Duplicate",
    duplicateTitle: "Duplicate item",
    moreActions: "More actions",
    exportJson: "Export JSON (backup-safe)",
    exportMarkdown: "Export Markdown",
    exportText: "Export Text",
    deleteItem: "Delete item",
    editingWithin: (name: string) => `editing within “${name}”`,
    willBeAdded: "will be added to the group",
    /* UX Round 11 (the owner's ask): the meta line carries ONE fact — the
       "Updated" stamp (the owner's trim: "only keep this part"). The
       secret verdict stays visible where it acts (the masked tile, the
       privacy formats); U43's "used N times" and the Secret/Not-secret
       prefix are retired from this line. */
    metaLine: (updated: string) => `Updated ${updated}`,
    usedIn: (n: number) => `Used in ${n} ${n === 1 ? "group" : "groups"}`,
    memberItems: (n: number) => `${n} items`,
    duplicatedAs: (name: string) => `Duplicated as “${name} (copy)”.`,
    separateCopySaved: (name: string) => `Saved a separate copy for “${name}”.`,
    separateCopyFallback: "this group",
    openFullEditorAria: "Open the full editor",
  },

  /* ---- group editor (§5.5/§5.6; mobile: editorFields.* where shared) ---- */
  groupEditor: {
    newGroup: "New group",
    editGroup: (name: string) => `Edit group ${name}`,
    namePlaceholder: "Acme API credentials",
    members: "Members",
    membersAria: "Members",
    addItem: "Add item",
    addItemNote: "Add and manage items in this group",
    copyOrderHint: "Copied as NAME=value lines, in this order. Each row copies its own value.",
    copyOrderHintShort: "· copied as NAME=value lines in this order",
    noItems: "No items yet. Add the first one above, or use “Add item” to manage existing ones.",
    storageTitle: "What goes into this group?",
    storageAria: "Group storage mode",
    modeItems: "Add items one by one",
    modeItemsNote: "Named credentials (token, key, link) — each with its own Copy button.",
    modeDocument: "Paste whole document",
    modeDocumentNote: "One markdown/text file stored byte-exact — one Copy button for all of it.",
    envPasteLabel: "Credentials for the whole project — paste them here (optional)",
    envPastePlaceholder: "DATABASE_URL=postgres://…\nGitHub token: ghp_…\n- STRIPE_KEY = sk-live-…",
    envPasteAria: "Paste your credentials — one per line (KEY=value, Name: value, bullets — all fine)",
    envHintLead: "One credential per line —",
    envHintMono1: "KEY=value",
    envHintMid: ", spaced",
    envHintMono2: "KEY = value",
    envHintOr: ",",
    envHintMono3: "Name: value",
    envHintTail: "or markdown bullets all work;",
    envHintComments: "comments are skipped. Saving creates the group and an item for every line — each masked as a secret, ready to copy together or one by one.",
    envNoCreds: "No credentials recognized yet — each line needs a “=” or “:” separator (like DATABASE_URL=… or GitHub token: …). Saving is blocked until the box is fixed or cleared.",
    envNoCredsBlocked: "No credentials recognized in the pasted text — each line needs a “=” or “:” separator, like DATABASE_URL=… or GitHub token: ghp_…. Clear the box to save an empty group.",
    envCredsCount: (n: number) => `${n} credential${n === 1 ? "" : "s"}:`,
    envBadLines: (n: number) => `${n} line${n === 1 ? "" : "s"} without a separator will be skipped`,
    envLaterHint: "Prefer to type them in later? Save the group empty — an always-visible “Name + Value + Add” form sits at the top of the group.",
    docPasteLabel: "Paste the whole document — it is stored exactly as pasted",
    docPastePlaceholder: "# Project notes / credentials\n\nToken: …\nLogin: …\n\n(Anything — markdown, .env, plain text.)",
    docPasteAria: "Paste the whole document — markdown or any text, stored verbatim",
    docPasteHint: "Stored verbatim — every whitespace character, line break and blank line is kept. One prominent Copy button hands back the identical bytes; you can re-paste and save over it later.",
    /* UX Round 11: docSecretNote swept (the Secret toggle and its
       clipboard-history exclusion died with it — key gone en+fa). */
    createGroup: "Create group",
    createGroupWithDoc: "Create group with document",
    createGroupWithCreds: (n: number) => `Create group + ${n} credential${n === 1 ? "" : "s"}`,
    nameRequired: "Give the group a name first.",
    copyGroup: "Copy group",
    copyDocument: "Copy document",
    copyGroupTitle: "Copy the NAME=value block",
    copyDocumentTitle: "Copy the entire document, byte-identical",
    groupAdded: (name: string) => `Group “${name}” added.`,
    groupAddedWithCreds: (name: string, n: number) => `Group “${name}” added with ${n} credential${n === 1 ? "" : "s"}.`,
    /* UX Round 11 (the owner's ask): same trim as the item metaLine — the
       line keeps only the "Updated" stamp (the items/used facts retire). */
    metaLine: (updated: string) => `Updated ${updated}`,
    deleteGroup: "Delete group",
  },

  /* ---- quick add (the group's inline member form) ---- */
  /* ---- "New → Add Login" (the owner's round-7 sketch, 2026-12-23) ---- */
  loginEditor: {
    detailsAria: "Item details",
    name: "Item name",
    namePlaceholder: "e.g. GitHub",
    folder: "Folder",
    credentialsAria: "Login credentials",
    credentials: "Login credentials",
    username: "Username",
    usernamePlaceholder: "you@example.com",
    password: "Password",
    passwordPlaceholder: "The password",
    authKey: "Authenticator key (optional)",
    authKeyPlaceholder: "The TOTP secret",
    authKeyNote: "For the site's two-factor codes.",
    website: "Website (login URL)",
    websitePlaceholder: "https://example.com",
    websiteAria: "Websites (login URLs)",
    websiteAriaRow: (n: number) => `Website ${n}`,
    addWebsite: "Add website",
    removeWebsiteAria: (n: number) => `Remove website ${n}`,
    options: "Additional options",
    optionsAria: "Additional options",
    noteToggle: "Notes",
    notePlaceholder: "Optional note…",
    noteAria: "Note",
    save: "Add login",
    savesNote: "Saves as one item — masked like every secret.",
  },

  quickAdd: {
    aria: "Add an item to this group",
    title: "Add an item",
    note: "Name + value — it joins THIS group, nothing else changes.",
    namePlaceholder: "Name — e.g. GitHub token",
    nameAria: "Item name",
    valuePlaceholder: "Value — token, key, password or URL",
    valueAria: "Item value",
    submit: "Add this item to the group",
    linkNote: "Will be clickable as a link",
    adding: "Adding…",
  },

  /* ---- the member row (a group's item row) ---- */
  memberRow: {
    fullEditorTitle: "Open the full editor — every field, more room",
    openLink: "Open this link in your browser",
    copyValue: "Copy this value",
    hideValue: "Hide value",
    revealValue: "Reveal value",
    deleteMember: "Delete item (Undo from the toast)",
    usedIn: (n: number) => `Used in ${n} groups`,
    editAria: (name: string, secret: boolean) => `Edit ${name}${secret ? " (secret)" : ""}`,
    openLinkAria: (url: string) => `Open ${url} in your browser`,
    revealAria: (name: string) => `Reveal ${name}`,
    hideAria: (name: string) => `Hide ${name}`,
    deleteAria: (name: string) => `Delete ${name}`,
  },

  /* ---- document panel & full editor (the §40 document surfaces) ---- */
  docPanel: {
    storedAria: "Stored document",
    copyDocument: "Copy document",
    copyPlainTitle: "Copy the document as plain text (formatting is not included)",
    copyEntire: "Copy the entire document",
    storedVerbatim: "The whole pasted file is stored verbatim — every character, line break and blank line. Copy hands back the identical bytes.",
    /* The document round (the owner's ask): the capped preview's
     * Read more / Show less pair. */
    readMore: "Read more",
    showLess: "Show less",
    fullEditor: "Full editor",
    openFullEditor: "Open the full document editor",
    contentAria: "Document content — paste the whole file here",
    pastePlaceholder: "Paste the whole file — it will be stored exactly as pasted…",
    contentLabel: "Document content",
    richPlaceholder: "Write the document — formatting is kept…",
    overwriteNote: "Save overwrites the stored document with exactly this text (byte-exact).",
    saveDocument: "Save document",
    copyFormatted: "Copy formatted",
    copyFormattedTitle: "Copy with styling (standard clipboard)",
    dirtyTitle: (name: string) => `Edit document ${name}`,
    discardBody: (name: string) => `“${name}” has unsaved changes. Closing the editor discards them.`,
    fullEditorTitle: "Open the full editor — the whole document, more room",
  },

  /* ---- rich text toolbar ---- */
  richText: {
    alignLeft: "Align left",
    alignCenter: "Align center",
    alignRight: "Align right",
    clearFormatting: "Clear formatting",
    toolbarAria: "Text formatting",
    bold: "Bold",
    italic: "Italic",
    underline: "Underline",
    strikethrough: "Strikethrough",
    bulletedList: "Bulleted list",
    numberedList: "Numbered list",
    undo: "Undo",
    redo: "Redo",
    /* UX Round 11 (the owner's ask): the highlight family — one trigger
       opens the swatch panel; the six fills are the tokens' names. */
    highlight: "Highlight text",
    highlightPanelAria: "Highlight colors",
    highlightNone: "No highlight",
    hlYellow: "Yellow",
    hlGreen: "Green",
    hlBlue: "Blue",
    hlPink: "Pink",
    hlOrange: "Orange",
    hlPurple: "Purple",
  },

  /* ---- the editor mode toggle ---- */
  docMode: {
    aria: "Editor mode",
    plain: "Plain text",
    rich: "Rich text",
  },

  /* ---- the styled Markdown view (markdown-import-and-preview.md §5/§6) ---- */
  markdown: {
    /* The side panel's Preview | Source pair. */
    panelViewAria: "Document view",
    preview: "Preview",
    source: "Source",
    /* The full editor's Edit | Preview pair. */
    editorViewAria: "Editor view",
    edit: "Edit",
    /* Over-threshold documents open in Source/Edit with this affordance
       (§6: "above a tested size, open in Source with a 'Show preview'
       button" — the preview half of the switch, titled so). */
    showPreview: "Show preview",
    /* The quiet front-matter block (§6: "front matter as a quiet
       'Properties' block"). */
    properties: "Properties",
    /* The fenced code block's own copy button (§6). */
    copyCode: "Copy code",
    copiedCode: "Code copied",
    /* The no-network image stand-in (§6: "images show their alt text") —
       rendered as [image] or [image: alt]. */
    image: "image",
  },

  /* ---- the folder import's review window (markdown-import-and-preview.md
     §5, session S3) — every row/status/reason/choice/summary is the contract
     in internal/store/folderimport.go, worded here ---- */
  folderImport: {
    /* The review window's title (§5: "Import into <folder>"). */
    title: (folder: string) => `Import into “${folder}”`,
    /* One row's three statuses. */
    statusNew: "New",
    statusDuplicate: "Duplicate",
    statusCantImport: "Can't import",
    /* The "Can't import" reasons — the engine's codes, worded. The
       brokenHeader line is the honest edge DECISIONS §213 recorded: a
       file whose front matter carries a type: key Clavis does not
       understand is Can't import, never silently a document. */
    reasonEmpty: "The file is empty.",
    reasonNotText: "The file is not valid text.",
    reasonTooManyFiles: "Over the 100-file limit.",
    reasonOverSizeLimit: "Would push the batch over the 10 MB limit.",
    reasonUnsupported: "Not a .md or .txt file.",
    reasonBrokenHeader: "Its type: header is not one Clavis understands.",
    /* The duplicate reasons — which row of §4's table the pair is. */
    dupIdentical: "Same text as the existing document",
    dupDifferent: "Different text from the existing document",
    dupNotDocument: "Not a pair of documents — Replace is not offered",
    /* Who the duplicate is against (a live entry, or an earlier picked
       file with the same name). */
    duplicateOf: (name: string) => `a live “${name}”`,
    duplicatePicked: (name: string) => `an earlier picked “${name}”`,
    /* The choices on a duplicate row (§4's table). */
    choiceSkip: "Skip",
    choiceReplace: "Replace",
    choiceKeepBoth: "Keep both",
    /* The honest hints: keep-both's numbering (the recorded §213 edge
       "Name (2).md" lands as "Name (2) (2)" — the numbering itself is
       the visible truth), replace's blast radius. */
    keepBothHint: "Keep both names the new one “name (2)”, “name (3)”…",
    replaceHint: "Replace changes only the document text and its updated time.",
    /* The apply-to-all pair (the checkbox label reuses common.applyToAll). */
    forEvery: "For every duplicate:",
    /* The engine's limits, surfaced honestly (§4 rule 1). */
    limitsNote: "Up to 100 files, 10 MB in total.",
    /* The primary button, and the nothing-left line when every row is
       can't-import (the button stands disabled). */
    importN: (n: number) => `Import ${n} file${n === 1 ? "" : "s"}`,
    nothingImportable: "Nothing here can be imported.",
    /* The folder view header's button and the folder's right-click item. */
    buttonTitle: "Import .md or .txt files into this folder",
    contextImportFiles: "Import files…",
    /* After the apply: the summary toast (§5). */
    importedToast: (added: number, replaced: number, skipped: number) =>
      `Imported — added ${added}, replaced ${replaced}, skipped ${skipped}.`,
    /* A row's "as <name>" line when the entry the file becomes wears a
       name different from the file's own (a .txt, or a Clavis header's
       name). */
    entryAs: (name: string) => `as “${name}”`,
  },

  /* ---- emoji picker (§88) ---- */
  emojiPicker: {
    insertAria: "Insert an emoji",
    pickerAria: "Emoji picker",
    title: "Emoji",
    searchAria: "Search emoji by name",
    searchPlaceholder: "Search emoji…",
    /* UX Round 15 (j.png): the picker panels' close ✕. */
    close: "Close",
    loading: "Loading emojis…",
    /* §125: the Unicode emoji dataset's own taxonomy word (like the CLDR
     * GROUP_TABS, dataset vocabulary — not the folder container; fa says
     * دسته‌های ایموجی, never پوشه). The grep gate's one pinned exception. */
    categoriesAria: "Emoji categories",
    recent: "Recent",
    recentAria: "Recent emoji",
    resultsAria: "Emoji search results",
    noRecent: "Nothing here yet — pick a few emojis first.",
    noMatch: (query: string) => `No emoji matches “${query}”.`,
    none: "No icon",
    noneHint: "Keep the type glyph",
    pickTitle: "Pick an icon",
  },

  /* ---- the curated icon picker (UX Round 2 §3.16/U21) ---- */
  iconPicker: {
    pickerAria: "Icon picker",
    title: "Icon",
    /* The Shapes trigger's own label — distinct from the emoji trigger's
       "Icon" so the two icon-only buttons never collide for screen readers. */
    pickTitle: "Pick an icon",
    searchAria: "Search icons by name",
    searchPlaceholder: "Search icons…",
    categoriesAria: "Icon categories",
    resultsAria: "Icon search results",
    noMatch: (query: string) => `No icon matches “${query}”.`,
    clear: "Remove icon",
    catFood: "Food & drink",
    catTech: "Tech",
    catWork: "Work",
    catHome: "Home",
    catTravel: "Travel",
    catMoney: "Money",
    catPeople: "People",
    catNature: "Nature",
    catHealth: "Health",
    catSymbols: "Symbols",
    catBrands: "Brands",

    /* The Iran Icons division (the owner's 2027-01-01 order — the mobile
    * round's pack, ported whole): the twelfth tab, LAST. */
    catIran: "Iran Icons",
  },

  /* ---- value field (§5.5) ---- */
  valueField: {
    reveal: "Reveal",
    revealAria: "Reveal value",
    hide: "Hide",
    hideAria: "Hide value",
    /* UX Round 14 (A3, 3.png — the no-transformation reveal): the explicit
       Edit affordance beside the Eye/EyeOff toggle — the pencil arms
       today's editing surface; the reveal itself stays read-only. */
    editAria: "Edit value",
    editReadOnlyTitle: "Editing is disabled in a read-only vault",
    ariaLabel: "Content",
    placeholder: "The token, prompt or note…",
    hint: "Enter saves · Ctrl+Enter adds a line",
    /* UX Round 11: the rich hint sentence swept (the owner's ask — the
       sentence died; the plain mode keeps the Enter hint above; the key
       is gone en+fa). */
    stripTitle: "Remove formatting?",
    stripBody: (name: string) =>
      `Switching the value of “${name}” to plain text removes bold, italic, lists and alignment. The words stay.`,
    stripKeep: "Keep rich text",
    stripConfirm: "Remove formatting",
  },

  /* ---- the sidebar (§3.4; mobile: tabs.* where shared) ---- */
  sidebar: {
    navAria: "Clavis navigation",
    /* hh.png (the owner's ask): the FOLDERS heading opens the full folder
     * tree in the main view. */
    showAllFolders: "Show the folders tree",
    all: "All",
    recent: "Recent",
    favorites: "Favorites",
    shared: "Shared",
    categories: "Folders",
    tags: "Tags",
    trash: "Trash",
    settings: "Settings",
    addCategory: "Add folder",
    newSubcategory: "New subfolder",
    rename: "Rename",
    subcategoriesMoveUp: "Subfolders move up one level; entries stay, unfiled.",
    deletedCategoryWithSubs: (name: string) => `Deleted folder “${name}” — its subfolders moved up one level; its entries are now unfiled.`,
    deletedCategory: (name: string) => `Deleted folder “${name}” — its entries are now unfiled.`,
    renamedToast: (name: string) => `Folder renamed to “${name}”.`,
    /* UX Round 4 S5 (U39): the inline rename's empty-name refusal — the
     * item/group nameRequired family, folder-voiced. */
    folderNameRequired: "Give the folder a name first.",
    subcategoryAdded: (name: string, parent: string) => `Subfolder “${name}” added inside “${parent}”.`,
    categoryAdded: (name: string) => `Folder “${name}” added.`,
    optionsAria: (name: string) => `Folder options for ${name}`,
    expand: (name: string) => `Expand ${name}`,
    collapse: (name: string) => `Collapse ${name}`,
    unpin: (name: string) => `Unpin ${name}`,
    pin: (name: string) => `Pin ${name}`,
    unpinTitle: "Unpin — remove from the mini palette",
    pinTitle: "Pin — show this folder in the mini palette",
    renameCategory: "Rename folder",
    newSubcategoryTitle: "New subfolder",
    newCategoryTitle: "New folder",
    inside: (name: string) => `Inside “${name}”`,
    subcategoryNamePlaceholder: "Subfolder name",
    categoryNamePlaceholder: "Folder name",
    categoryNameAria: "Folder name",
  },

  /* ---- the entry list column ---- */
  entryList: {
    searchAria: "Search entries",
    new: "New",
    newTitle: "New item or group",
    newItem: "New item",
    newItemNote: "One key, prompt or note",
    /* UX Round 14 (A6, the owner's ask): the New menu's fourth create. */
    newFolder: "New folder",
    newFolderNote: "A folder to organize items",
    /* UX Round 14 (A7, the owner's ask): the row context menu's verbs. */
    contextMenuAria: "Row actions",
    contextOpen: "Open",
    contextRename: "Rename",
    contextRemove: "Remove",
    /* UX Round 15 (the row's inline rename — the owner's ask): the
     * commit toast + the empty-name refusal. */
    renamedToast: (name: string) => `Renamed to “${name}”.`,
    renameEmpty: "Give it a name first.",
    /* The owner's round-7 mode (2026-12-23): New → Add Login. */
    newLogin: "Add Login",
    newLoginNote: "Username, password, website…",
    newGroup: "New group",
    newGroupNote: "All credentials for a project (.env)",
    /* UX Round 13 (the owner's e34 report): the Recent view's clear pair —
       the button beside New, its tooltip, and the done toast. */
    clearRecents: "Clear",
    clearRecentsTitle: "Clear the recent list",
    recentsCleared: "Recents cleared.",
    /* U3 (UX Round 2, S2): the Collapse-all trigger's two labels. */
    collapseAll: "Collapse all",
    expandAll: "Expand all",
    trashAria: "Trash list",
    entriesAria: "Entry list",
    flatListAria: "Entries",
    deletedAria: "Deleted entries",
    deletedOn: (date: string) => `deleted ${date}`,
    trashEmpty: "Trash is empty.",
    nothingUsed: "Nothing used yet — copy an entry and it shows up here.",
    /* Round 8 (the owner's ask): the long sentence summarized. */
    noShared: "No shared credentials yet — the overview can find them.",
  },

  /* ---- the entry row ---- */
  listRow: {
    sharedTitle: "Shared credential — defined once, added to any project",
    shared: "shared",
    usedInGroups: (n: number) => `Used in ${n} groups`,
    fullEditorTitle: "Open the full editor — every field, more room",
    openFullAria: (name: string) => `Open ${name} in the full editor`,
    /* U2 (UX Round 2 S1): the header's labeled launch — "Fullscreen edit". */
    copyTitle: "Copy to clipboard instantly",
    copyBlockTitle: "Copy the whole KEY=value block",
    copiedAria: (name: string) => `Copied ${name}`,
    copyAriaItem: (name: string) => `Copy ${name}`,
    copyAriaGroup: (name: string) => `Copy ${name} (whole block)`,
    favoriteOn: (name: string) => `Favorite ${name}`,
    favoriteOff: (name: string) => `Unfavorite ${name}`,
    unfavoriteTitle: "Unfavorite — remove from Favorites",
    favoriteTitle: "Favorite — show in Favorites",
    /* UX Round 17 D4: the pin cap's refusal — the mobile's house sentence,
       verbatim, so the same rule reads the same on both apps. */
    pinCapToast: "Up to 5 favorites in one folder — unpin one first.",
  },

  /* ---- the tree (§61; mobile: tree.* — the lockstep pair) ---- */
  tree: {
    rootDrop: "Drop here to move to the top level",
    entriesAria: "Entries tree",
    /* §126 W1: the tree's empty row says what's next (the mobile's
     * TreeList says the same words — lockstep). */
    nothingYet: "Nothing here yet — add an item.",
    dragToMove: "Drag to move",
    expand: (name: string) => `Expand ${name}`,
    collapse: (name: string) => `Collapse ${name}`,
    dragGrip: (name: string) => `Drag ${name}`,
    /** The folder row's count line (the §41 subtree count; mobile parity). */
    folderCount: (n: number) => `${n} ${n === 1 ? "entry" : "entries"}`,
    goneItem: "That item is no longer available.",
    goneGroup: "That group is no longer available.",
    goneFolder: "That folder is no longer available.",
    itemsAmongItems: "Items sort among items — drop between item rows.",
    groupsAmongGroups: "Groups sort among groups — drop between group rows.",
    itemsInGroup: "Items order inside a group — groups don't.",
    documentNoJoin: "Documents hold one file — items can't join them.",
    groupsNoNest: "Groups can't nest inside groups — put both in the same folder.",
    foldersHoldGroups: "Folders hold groups — they don't join them.",
  },

  /* ---- the sort picker (the five modes; mobile: sortMenu.*) ---- */
  sortMenu: {
    title: "Sort",
    trigger: (mode: string) => `Sort — ${mode}`,
    manual: "Manual",
    nameAsc: "A → Z",
    nameDesc: "Z → A",
    recentUsed: "Recently used",
    recentAdded: "Recently added",
  },

  /* ---- the popup (§3.1; mobile: quick.*) ---- */
  quick: {
    dialogAria: "Clavis quick search",
    backAria: "Back",
    backTitle: "Back one level (Esc at the top closes)",
    searchLabel: "Search Clavis",
    searchPlaceholder: "Search Clavis…",
    recent: "Recent",
    /* §126 W1: the star concept speaks Favorites (§122's one star, one
     * concept — the header was the last "Pinned" survivor on the
     * desktop's star surfaces; the mobile's quick sheet says the same
     * words). */
    pinnedFrequent: "Favorites & frequent",
    /* UX Round 4 S5 (U42): the capped worded-query footer — the honest
     * count of what the 10-row budget hid. */
    moreMatches: (n: number) =>
      n === 1 ? "1 more match — keep typing to narrow" : `${n.toLocaleString()} more matches — keep typing to narrow`,
    footerCopy: "Copy",
    footerOpen: "Open",
    footerClose: "Close",
    /* UX Round 5 (U51, the owner's ask): the per-row "reach the document's
       page" affordance — search finds it, this opens it in the Manager
       window for editing (the popup's Ctrl+E path, made visible). */
    openEntryTitle: "Open in Clavis to edit",
    openEntryAria: (name: string) => `Open ${name} in Clavis to edit`,
    /* The footer button's short label (beside the pencil glyph) — the
       owner's v1.59.1 walk: the three footer verbs read as one family of
       short labels (Edit · Clipboard History · Open Clavis). */
    openEntry: "Edit",
    openClavis: "Open Clavis",
    openClavisTitle: "Open the full Clavis window (Esc closes the popup)",
    resultsAria: "Results",
  },

  /* ---- clipboard history (docs/specs/clipboard-history.md, S2): the
   * Settings card's switch AND the mini window's button, header and rows
   * share this one name. The helper is the spec's pinned sentence. ---- */
  clipHistory: {
    title: "Clipboard history",
    helper: "Remembers your last 20 copied texts, including passwords, until you quit Clavis.",
    howTo: "In the mini window, press Ctrl+H to see the list.",
    clearAll: "Clear all",
    /* D11 in words: the verb empties the list only. */
    clearAllTitle: "Empty the list — the Windows clipboard is left alone",
    empty: "Nothing copied yet.",
    /* The header's quiet count: how many of the 20 slots are filled. */
    count: (n: number) => `${n.toLocaleString()} of 20`,
    /* The mini window's footer button label (the owner's v1.59.1 walk:
       the icon-only square became a labeled button like its neighbours —
       Edit · Clipboard History · Open Clavis). */
    openLabel: "Clipboard History",
    /* How long ago a copy was made (the row's end label) — the owner's
     * v1.59.1 walk: "just now" cannot tell 20 seconds from 50; the first
     * minute now speaks SECONDS, the exact age of the copy. */
    agoSeconds: (n: number) => (n === 1 ? "1 sec ago" : `${n.toLocaleString()} sec ago`),
    agoMinutes: (n: number) => (n === 1 ? "1 min ago" : `${n.toLocaleString()} min ago`),
    agoHours: (n: number) => (n === 1 ? "1 hour ago" : `${n.toLocaleString()} hours ago`),
    agoDays: (n: number) => (n === 1 ? "1 day ago" : `${n.toLocaleString()} days ago`),
  },

  /* ---- the manager shell ---- */
  shell: {
    appName: "Clavis",
    loading: "Loading your keys…",
    minimize: "Minimize",
    minimizeAria: "Minimize Clavis",
    maximize: "Maximize",
    restore: "Restore",
    restoreAria: "Restore window size",
    close: "Close",
    closeAria: "Close Clavis (it keeps running in the background)",
    readOnly: "Read-only",
    readOnlyNote: "Editing is disabled.",
    recovered: "Recovered",
    dismiss: "Dismiss notice",
    shortcut: "Shortcut",
    detailsAria: "Details",
    /* UX Round 3 S3 (U25): the resizable column dividers — the §129
       native tooltip (shared by both handles) + each handle's accessible
       name (which column it resizes). */
    resizeHint: "Drag to resize · double-click to reset",
    resizeSidebarAria: "Sidebar width",
    resizeListAria: "Entry list width",
    deleteToast: (name: string) => `Deleted “${name}”`,
    readOnlyToast: "Clavis is read-only right now.",
    /* §126 W1: the catch-all error gains the recovery-first shape. */
    genericError: "Try again — something went wrong.",
  },

  /* ---- load failure (§5.11; mobile: load.*) ---- */
  load: {
    failed: "Clavis could not load your data",
    failedShort: "Couldn't load your Clavis data",
    body: "The data folder could not be read. Check that it still exists and that Clavis can open it — then try again.",
    retryAria: "Retry loading your data",
  },

  /* ---- groups, trash, undo (§5.7; mobile: item.*, trash.*, undo.*) ---- */
  item: {
    addedToGroup: (name: string) => `Added “${name}” to this group.`,
  },
  group: {
    copyAllMarkdown: "Copy all as markdown",
  },
  trash: {
    restored: (name: string) => `Restored “${name}”.`,
    purged: (name: string) => `Deleted “${name}” forever.`,
    emptied: "Trash emptied.",
  },
  undo: {
    action: "Undo",
  },

  /* ---- shared items (§5.6 — the three-button sheets keep these exact strings) ---- */
  shared: {
    editTitle: (n: number) => `This item is used in ${n} groups`,
    editBody: "Editing it here changes the value in every group that uses it:",
    everywhere: (n: number) => `Update everywhere (${n} groups)`,
    onlyThisGroup: (name: string) => `Only for “${name}” (keep a separate copy)`,
    deleteBody: (name: string) => `Deleting “${name}” removes it from all of these groups:`,
    deleteEverywhere: "Delete everywhere",
  },

  /* ---- the Shared view home (§48) ---- */
  sharedHome: {
    title: "Shared credentials",
    lead: "Define a credential once — a GitHub token that works for every project — and add it to any number of groups. Change it once and every group updates.",
    youHave: (n: number) => `You have ${n} ${n === 1 ? "shared credential" : "shared credentials"} so far.`,
    /* The owner's 66.png ask, made direct: the overview lists every shared
     * credential with a one-click Unshare — no editor round-trip, no modal
     * chain. */
    yourShared: "Your shared credentials",
    noneYet: "Nothing shared yet — mark an item “Shared” in its editor and it lands here.",
    unshare: "Unshare",
    unshareTitle: (name: string) => `Remove “${name}” from the shared list — it stays in every group`,
    unsharedToast: (name: string) => `“${name}” is no longer shared — it stays in every group.`,
    duplicates: "Detected duplicates",
    duplicatesAria: "Detected duplicates",
    scanAgain: "Scan again",
    scanAgainTitle: "Re-scan the vault for identical values across groups",
    scanning: "Scanning your vault for identical values across groups…",
    noDuplicates: "No duplicates detected — every value that appears in several groups is already one shared credential. Matching ignores leading/trailing spaces; quotes and letter case still have to match.",
    foundLead: (n: number) => `Clavis found ${n} ${n === 1 ? "credential" : "credentials"}`,
    foundMid: (n: number) => `with the same value in several groups. Merge ${n === 1 ? "it" : "them"}`,
    foundTail: "into one shared credential and future changes happen once.",
    notInGroup: "not in a group",
    duplicateAria: (name: string) => `Duplicate credential ${name}`,
    copies: (n: number) => `${n} ${n === 1 ? "copy" : "copies"}`,
    sameValueIn: (n: number) => `Same value in ${n} ${n === 1 ? "group" : "groups"} — change it once instead of`,
    times: (n: number) => `${n} times.`,
    mergeInto: "Merge into one shared credential",
    mergedToast: (n: number, name: string) => `Merged ${n} ${n === 1 ? "copy" : "copies"} into one shared credential — “${name}”.`,
    mergeDialogTitle: (n: number) => `Merge ${n} copies into one shared credential`,
    merging: "Merging…",
    mergeIntoOne: "Merge into one",
    theseHold: (n: number) => `These ${n} items hold the same value. Clavis will keep`,
    keepAs: "as one shared credential and point every group at it:",
    extraCopies: (n: number) => `The ${n} extra ${n === 1 ? "copy moves" : "copies move"} to the Trash —`,
    trashTail: "recoverable for 30 days. From then on, changing the value once updates every group at once.",
    matchingNote: "Matching ignores leading/trailing spaces — the surviving copy keeps its stored value exactly as it is.",
  },

  /* ---- manage items modal (§5.6) ---- */
  manageItems: {
    title: "Manage items",
    done: "Done",
    groupOrder: "· copied as NAME=value lines in this order",
    group: (name: string) => `Group “${name}”`,
    currentItems: "Current items",
    dragHint: "Drag the grip to reorder — this is the exact order Copy group uses.",
    noItems: "No items yet — add the ones you copy together below.",
    sharedHeader: "Shared credentials — one click adds them",
    addSharedAria: (name: string) => `Add the shared credential “${name}” to this group`,
    addSharedTitle: (name: string) => `Add shared credential ${name} to this group`,
    addItems: "Add items",
    searchPlaceholder: "Search items to add…",
    searchAria: "Search items to add",
    everythingHere: "Every item in your vault is already in this group.",
    createNewHere: "Create new item here",
    dragToReorder: "Drag to reorder",
    moveUp: "Move up",
    moveDown: "Move down",
    removeFromGroup: "Remove from group",
    memberCount: (n: number) => `${n} ${n === 1 ? "item" : "items"}`,
    addN: (n: number) => `Add ${n} item${n === 1 ? "" : "s"}`,
    addedNTo: (n: number, name: string) => `Added ${n} ${n === 1 ? "item" : "items"} to “${name}”.`,
    addedOneTo: (name: string, group: string) => `Added “${name}” to “${group}”.`,
    rowAria: (name: string, key: string) => `${name}, key ${key}`,
    rowAriaShared: (name: string, n: number, key: string) => `${name}, used in ${n} ${n === 1 ? "group" : "groups"}, key ${key}`,
    reorderAria: (name: string) => `Reorder ${name}`,
    moveUpAria: (name: string) => `Move ${name} up`,
    moveDownAria: (name: string) => `Move ${name} down`,
    removeAria: (name: string) => `Remove ${name} from group`,
  },

  /* ---- import flows (§5.8; mobile: dataTools.*) ---- */
  dataTools: {
    importBackup: "Import backup",
    importBackupTitle: "Import a clavis-backup .json",
    importMarkdown: "Import Markdown / TXT",
    importMarkdownTitle: "Import .md or .txt files",
    importFolder: "Import folder",
    importFolderTitle: "Import every .md and .txt file in a folder you pick",
    dialogTitle: "Import backup",
    merge: "Merge",
    mergeTitle: "Add missing entries; keep the newer version of each",
    replace: "Replace everything",
    fragmentLead: "This is a partial export of the",
    fragmentMid: "). Merging adds anything you don't already have.",
    fragmentKindGroup: "group",
    fragmentKindItem: "item",
    fragmentItems: (n: number) => `${n} ${n === 1 ? "item" : "items"}`,
    fragmentGroups: (n: number) => `${n} ${n === 1 ? "group" : "groups"}`,
    contains: (items: number, groups: number, cats: number) => `The backup contains ${items} items, ${groups} groups and ${cats} folders.`,
    replaceDiscards: (items: number, groups: number) => `Replacing discards your current ${items} items and ${groups} groups. Merging keeps both sides.`,
    preImportNote: "A backup of your current data is made first, either way.",
    restored: (name: string) => `Backup “${name}” restored.`,
    notABackup: "Try another file — that one is not a Clavis backup.",
    importedToast: (added: number, updated: number, skipped: number) =>
      `Imported — added ${added}, updated ${updated}, skipped ${skipped}.`,
    noImportable: "No importable Clavis markdown or text files were found.",
    conflictsTitle: "Resolve import conflicts",
    conflictsAria: "Conflict resolution",
    importNFiles: (n: number) => `Import ${n} file${n === 1 ? "" : "s"}`,
    forEveryConflict: "For every conflict below:",
    reasonKey: "same key as",
    reasonName: "same name as",
    reuse: "Reuse existing",
    keepBoth: "Keep both",
    fileLabel: (n: number) => `File ${n}`,
  },

  /* ---- settings (§5.9; mobile: settings.* where shared) ---- */
  settings: {
    ariaLabel: "Settings",
    shortcut: "Shortcut",
    captureAria: "Shortcut capture field",
    captureHint: "Press keys now…",
    stop: "Stop",
    change: "Change",
    changeAria: "Change shortcut",
    modifierError: "Add at least one modifier — Ctrl, Alt or Shift.",
    reservedError: "This shortcut is used by another app. Choose a different one.",
    savedToast: (shortcut: string) => `Shortcut saved: ${shortcut}.`,
    save: "Save shortcut",
    shortcutNote: "Works everywhere — even when Clavis is not the focused app.",
    /* UX Round 2 S3 (U9): the one-click preset chips under the capture
     * row — each applies through the same validation path as a captured
     * combo (a busy combination shows the error, never a silent fail). */
    shortcutPresets: "Presets",
    presetsAria: "Shortcut presets",
    presetApplyAria: (combo: string) => `Set the shortcut to ${combo}`,
    /* UX Round 2 S3 (U20): what the global shortcut opens — the mini
     * popup (the default) or the full Manager window. */
    shortcutOpens: "Shortcut opens",
    shortcutOpensPopup: "Mini popup",
    shortcutOpensManager: "Full window",
    appearance: "Appearance",
    language: "Language",
    darkMode: "Dark mode",
    darkModeNote: "Bitwarden-style dark theme",
    /* ui-scale (docs/specs/ui-scale.md, S1): the "Interface size" row —
     * the WhatsApp-Desktop reference. The choice is a per-device display
     * preference (clavis.uiScale localStorage, the language row's §120
     * rule), so the helper words it as a whole-UI zoom. Normal = today. */
    uiScale: "Interface size",
    uiScaleNote: "Makes everything smaller or larger.",
    uiScaleSmall: "Small",
    uiScaleNormal: "Normal",
    uiScaleLarge: "Large",
    showLast4: "Show last 4 characters",
    showLast4Note: "In masked previews, for values of 12+ characters",
    /* §71 W2 (v1.26.0, the §59 amendment's setting): the search-scope
     * toggle — the ShowLast4 row's neighbor. DEFAULT OFF = nothing
     * redacted = the full content search (the owner's "off mode"); ON
     * restores today's §59 metadata-only index. The fa mirror is
     * byte-identical to the mobile's (§126 W2 — lockstep). */
    searchRedact: "Redact content from search",
    searchRedactNote: "When on, secret values are skipped when searching.",
    startWithWindows: "Start with Windows",
    startWithWindowsNote: "(Windows desktop edition)",
    data: "Data",
    exportEverything: "Export everything",
    exportEverythingTitle: "Save a full backup",
    exportMarkdown: "Export all as Markdown",
    exportMarkdownTitle: "Save one .md file per item and group into a folder you pick",
    dataFolder: "Data folder",
    openDataFolder: "Open data folder",
    openDataFolderTitle: "Open the folder in Windows Explorer",
    backupsCount: (n: number) => `Backups (${n})`,
    noBackups: "No backups yet — one is made automatically each day you change something.",
    restoreTitle: (name: string) => `Restore backup from ${name}`,
    restoreName: (name: string) => `Restore ${name}`,
    /* §71 W4 (v1.28.0 — the backups round, the owner's "3 recent ones
     * + show all + manual backup" ask): the three new sentences. The fa
     * mirrors ride the same keys. */
    backupNow: "Back up now",
    backupNowTitle: "Save a fresh backup of your vault right now",
    backupNowToast: "Backup made.",
    showAllBackups: (n: number) => `Show all backups (${n})`,
    hideAllBackups: "Show recent only",
    about: "About",
    aboutLine: "Clavis — your credentials, prompts and notes, one shortcut away.",
    versionLine: (version: string, dataDir: string) => `Version ${version} · data folder ${dataDir}`,
    /* UX Round 2 S4 (U17): the tabbed Settings — General / Data / About.
     * The last tab is remembered per device (localStorage, the clavis.locale
     * rule — never vault state). */
    tabGeneral: "General",
    tabData: "Data",
    tabAbout: "About",
    /* The security protocol (docs/specs/security-protocol.md): the 4th
     * Settings tab — the app lock card (enable/change/remove PIN, idle
     * re-lock window) and the encrypted-backup card (export sealed under
     * a password, custom or generated). */
    tabSecurity: "Security",
    tabsAria: "Settings sections",
    /* U11 (S4): the About tab's GitHub link — through the §40 external-open
     * seam (http/https, validated Go-side too). */
    githubRepo: "GitHub repo",
    githubRepoTitle: "Open the Clavis repository on GitHub",
    bytes: (n: number) => (n < 1024 ? `${n} B` : n < 1024 * 1024 ? `${(n / 1024).toFixed(1)} KB` : `${(n / (1024 * 1024)).toFixed(1)} MB`),
    /* The Security tab's own strings (the security-protocol spec): the
     * lock card + the encrypted-backup card. The lock verbs' errors come
     * from Go verbatim (the Go-parity refusals rule); these are the
     * chrome and the prompts. */
    securityTitle: "App lock",
    securityNote: "Ask for a PIN or password before Clavis opens. While locked, the quick-search popup and the Manager show a lock screen, and nothing is copied or revealed until you unlock.",
    securityEnabled: "Lock enabled",
    securityPinLabel: "PIN or password",
    securityPinPlaceholder: "At least 4 characters",
    securityConfirmLabel: "Repeat it",
    securitySetPin: "Turn the lock on",
    securityChangePin: "Change the PIN",
    securityRemovePin: "Remove the lock",
    securityIdleLabel: "Re-lock after minutes of inactivity",
    securityIdleNever: "Never",
    securityOldPinLabel: "Current PIN",
    securityWrongPin: "That PIN is wrong.",
    securityLockedToast: "Clavis is locked.",
    /* The encrypted-backup card: the export choice (custom vs generated)
     * and the one-time generated-password warning. */
    securityBackupTitle: "Encrypted backups",
    securityBackupNote: "Seal a backup file (CLAVIS-ENC1, AES-256) under a password. A stolen backup file is unusable without it. The password is NOT stored anywhere — if you lose it, the backup cannot be opened.",
    securityBackupExport: "Make an encrypted backup",
    securityBackupCustom: "I'll type my own password",
    securityBackupGenerate: "Generate a strong password for me",
    securityBackupPassword: "Backup password",
    securityBackupConfirm: "Repeat the password",
    securityBackupMistmatch: "The two passwords do not match.",
    securityGeneratedOnceTitle: "Your backup password — shown once",
    securityGeneratedOnceBody: "Copy it somewhere safe NOW. Clavis does not keep it, and without it the backup file cannot be opened.",
    securityGeneratedCopied: "Password copied!",
    securityBackupDone: (name: string) => `Encrypted backup saved: ${name}`,
    securityEncryptedImportLead: "This backup is password-protected. Type the password it was sealed with:",
    securityEncryptedImportFailed: "That password did not open the backup.",
    /* The at-rest vault encryption round (docs/specs/at-rest-vault-
     * encryption.md §5): the Security tab's third card — the active
     * vault's seal state, the seal choreography, the re-export, and the
     * deliberate unseal. The Go verbs' refusals cross verbatim (the
     * Go-parity rule); these are the chrome. */
    securityVaultTitle: "Vault encryption",
    securityVaultPlaintext: "Plaintext",
    securityVaultPlainNote: "The vault file on disk is plaintext today. Sealing encrypts it and binds it to this Windows account — Clavis keeps opening it with no new password. A password-protected recovery key file is written first, so a Windows reset, a new PC, or moving the vault folder stays survivable.",
    securityVaultSeal: "Seal this vault",
    securityVaultSealed: "Sealed — this Windows account",
    securityVaultSealedNote: "The vault file on disk is encrypted and opens under this Windows account with no password. After a Windows reset, on a new PC, or when moving the vault folder, the recovery key file is the way in.",
    securityVaultExportKey: "Export a new recovery key",
    securityVaultUnseal: "Decrypt back to plaintext",
    /* The seal choreography's screens: the password choice, the
     * write-down (the once-shown generated password), and the recovery
     * file's save through the shell's save dialog. */
    securityVaultSealLead: "Sealing is a one-way door for this vault: the file on disk becomes encrypted and bound to this Windows account. The recovery key file is written BEFORE the door opens — without it, a Windows reset or a new PC loses the vault.",
    securityVaultCustom: "I'll type my own password",
    securityVaultGenerate: "Generate a strong password for me",
    securityVaultPassword: "Recovery password",
    securityVaultConfirm: "Repeat the password",
    securityVaultMistmatch: "The two passwords do not match.",
    securityVaultWritedownTitle: "Your recovery password — shown once",
    securityVaultWritedownBody: "Copy it somewhere safe NOW. Clavis does not keep it, and without it the recovery key file cannot be opened.",
    securityVaultWritedownCustomTitle: "The recovery key file will use your password",
    securityVaultWritedownCustomBody: "Clavis does not keep it — if you forget it, the recovery key file cannot be opened.",
    securityVaultSaveFile: "Save the recovery key file",
    securityVaultSavedToast: (name: string) => `Recovery key saved: ${name}`,
    securityVaultSealedToast: "The vault is sealed.",
    securityVaultUnsealedToast: "The vault is plaintext again.",
    /* The unseal confirm dialog (the deliberate downgrade). */
    securityVaultUnsealTitle: "Decrypt the vault back to plaintext?",
    securityVaultUnsealBody: "The vault file on disk becomes readable without Clavis. Keep the recovery key file — if you seal this vault again, a fresh recovery key is written and becomes the one that matters.",
    securityVaultUnsealConfirm: "Yes, decrypt it",
  },

  /* ---- the lock screen (docs/specs/security-protocol.md) ---- */
  lockScreen: {
    lead: "Clavis is locked",
    placeholder: "Enter your PIN or password",
    unlock: "Unlock",
    checking: "Checking…",
    wrong: "That PIN is wrong.",
    note: "Unlock Clavis from the Manager window or press the shortcut and type your PIN.",
  },

  /* ---- the key-loss screen (docs/specs/at-rest-vault-encryption.md §3,
     the vaultKeyLost state's OWN screen — never the corruption banner) ---- */
  keyLoss: {
    lead: "This vault was sealed under a different Windows account or PC. Use your recovery key to open it.",
    fileLabel: "Recovery key file",
    fileButton: "Choose the recovery key file",
    notKey: "That file is not a Clavis recovery key (CLAVIS-ENC1). Pick the file the seal step saved.",
    passwordLabel: "Recovery password",
    open: "Open with the recovery key",
    checking: "Opening…",
  },

  /* ---- the update card ---- */
  updater: {
    failedToast: "The update did not finish. Nothing was changed.",
    availableToast: (version: string) => `Clavis ${version} is available`,
    updateNow: "Update now",
    checkFailed: "Try again — the update check failed.",
    installFailed: "Try again — the update did not install.",
    checking: "Checking GitHub for a newer release…",
    checkingShort: "Checking…",
    downloading: (pct: number) => `Downloading — ${Math.round(pct)}%`,
    installing: "Installing — Clavis will restart…",
    preparing: "Preparing the update…",
    availableLine: (version: string) => `Clavis ${version} is available`,
    upToDate: (version: string) => `You're up to date — ${version}`,
    versionLine: (version: string) => `Version ${version}`,
    updateTo: (version: string) => `Update to ${version}`,
    installNow: "Install the update now",
    installTitle: "Download and install — your data is never touched",
    getInstaller: "Get the installer",
    getInstallerTitle: "Open the release page in your browser",
    check: "Check for updates",
    checkTitle: "Compare your version with the latest GitHub release",
    progressAria: "Update progress",
    downloadInstaller: "Download installer",
    releasePage: "Release page",
    releasePageTitle: "Open the release page on GitHub",
    /* UX Round 2 S4 (U13): the app-level update progress modal — the
     * restart beat and the failure panel's retry verb (the failed line
     * reuses failedToast above). */
    modalTitle: "Updating Clavis",
    restartLine: "Clavis restarts automatically — this takes a moment.",
    modalRetry: "Try again",
    updateNote: "Updating runs the new installer silently and relaunches Clavis.",
    updateNotePortable: "Updating swaps the portable exe in place and relaunches Clavis.",
    updateDataNote: "Your items, groups, folders and settings in %APPDATA%\\Clavis stay exactly as they are.",
  },

  /* ---- start from scratch (D§47; mobile: resetData.* — desktop-verbatim) ---- */
  resetData: {
    title: "Start from scratch",
    description: "Erase everything and begin with the empty first-run state — nothing is left that could bring deleted or previous-version credentials back.",
    eraseButton: "Erase all data…",
    eraseButtonTitle: "Erase every credential, group, folder, backup and the deletion memory",
    modalTitle: "Start from scratch?",
    erasesTitle: "This erases, permanently:",
    bulletEntries: "Every credential, group and folder — the Trash, recent and favorites state too",
    bulletDeletionMemory: "The deletion memory (what keeps deleted entries deleted)",
    bulletBackupsZero: "The automatic backups (none exist yet — and none will survive this)",
    bulletBackups: (n: number) => `All ${n} automatic ${n === 1 ? "backup" : "backups"} — nothing old is left anywhere to restore from`,
    keepLine: "Your app settings stay (shortcut, dark mode, window position)",
    alsoReset: "Also reset app settings (shortcut, dark mode, Start with Windows, window position)",
    confirm: "Erase everything",
    erasedToast: "Everything was erased. Starting fresh.",
    cannotUndo: "This cannot be undone. If you might want anything back, export a backup first.",
  },

  /* ---- the trash view (§5.7; mobile: trashView.*) ---- */
  trashView: {
    title: "Trash",
    entryCount: (n: number) => `${n} ${n === 1 ? "entry" : "entries"}`,
    emptyTrash: "Empty trash",
    emptyTrashTitle: "Delete everything in the trash",
    emptyHint: "Trash is empty. Deleted items rest here for 30 days.",
    deletedOn: (date: string) => `· deleted ${date}`,
    kindItem: "Item",
    kindGroup: "Group",
    restoreName: (name: string) => `Restore ${name}`,
    deleteForeverName: (name: string) => `Delete ${name} forever`,
    deleteForever: "Delete forever",
  },

  /* ---- the category select ---- */
  categorySelect: {
    noCategory: "No folder",
    newCategory: "New folder…",
    newNameAria: "New folder name",
    addAria: "Add folder",
  },

  /* ---- the UI kit ---- */
  ui: {
    dialogAria: "Clavis dialog",
    closeDialog: "Close dialog",
    addTags: "Add tags…",
    addTagAria: "Add tag",
    removeTag: (tag: string) => `Remove tag ${tag}`,
  },

  /* ---- the vault switcher (v1.23.0, the vault round; spec's key table) ---- */
  vault: {
    label: "Vault",
    switcherAria: "Switch vault",
    manage: "Manage vaults…",
    new: "New vault…",
    createTitle: "New vault",
    createName: "Vault name",
    createPlaceholder: "e.g. Notes",
    createButton: "Create vault",
    createBusy: "Creating…",
    /* The v1.54.0 smoke-test report ("Create vault not clickable"): a verb
       that never answers must never trap the dialog silently — this note
       appears after the wait; the × and Esc keep working. */
    createSlow:
      "Clavis is taking longer than usual. The vault may still be created — check the vault list; you can close this box with the × and try again.",
    renameTitle: "Rename vault",
    renameButton: "Rename",
    remove: "Remove from list",
    removeConfirmTitle: "Remove this vault from the list?",
    removeConfirmBody: "Its folder and files stay on your disk — nothing is deleted.",
    lastOneRefusal: "At least one vault must stay in the list.",
    activeChip: "Active",
    open: "Open",
    switchAwayFirst: "Switch to another vault first.",
    folderLabel: "Folder",
    manageTitle: "Manage vaults",
    done: "Done",
    switched: (n: string) => `Switched to “${n}”.`,
    created: (n: string) => `Vault “${n}” created.`,
    renamed: "Vault renamed.",
    removed: "Removed from the list. The files stay on your disk.",
    migrated: "Your vault moved into its own folder — nothing inside it changed.",
    count: (n: number) => `${n} vaults`,
  },

  /* ---- dirty-close guard (§53; mobile: editorDirty.*) ---- */
  editorDirty: {
    title: "Discard changes?",
    keepEditing: "Keep editing",
    discard: "Discard changes",
    body: (name: string) => `“${name}” has unsaved changes. Closing the editor discards them.`,
  },

  /* ---- UX Round 3 S1 (U23): the save-confirm modal + the inline leave guard ---- */
  saveConfirm: {
    /* The discrete-change confirm (inline editor): compact — Save runs the
     * same save() path, Cancel reverts exactly that discrete change. */
    title: "Save changes?",
    body: (name: string) => `Save changes to “${name}”?`,
    /* The dirty-leave guard (a selection change would discard a dirty
     * inline draft): Save / Discard / Keep editing. */
    leaveTitle: "Unsaved changes",
    leaveBody: (name: string) => `“${name}” has unsaved changes. What should happen to them?`,
  },

  /* ---- the editor result toasts (mobile: editorToasts.*) ---- */
  editorToasts: {
    added: (name: string) => `Added “${name}”.`,
    saved: (name: string) => `Saved “${name}”.`,
  },
};

export type Strings = typeof en;
