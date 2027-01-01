/**
 * CLAVIS — dev harness entry (UNSHIPPED dev tool, v1.12.0 DECISIONS §53).
 * Renders the real Manager in a plain browser with an in-memory fake
 * store, mirroring manager-entry's shell (desk frame, theme, toaster)
 * minus the Wails wiring. Built only through vite.harness.config.ts; the
 * production build never references this file. Fake data only — the
 * FAKE-* convention from the test suites.
 *
 * S2 (2026-12-17): the harness gains the Mini-mode mount — the real Popup
 * (the popup.tsx / popup-root.tsx flow's palette, mounted here directly
 * against the same fake vault) with a "Redact content from search" toggle
 * and a simulated contentMatches DELAY control, so every later session's
 * VLM gate can capture the popup in Light/Dark, Recent/query/no-results
 * states without Windows. Fake data only — no real secrets, ever.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { Toaster, toast } from "sonner";
import { Manager } from "@/components/clavis/manager";
import { Popup } from "@/components/clavis/popup";
import { normalizeListWidth, normalizeSidebarWidth } from "@/components/clavis/column-sizes";
import { applyTheme, applyUiScale, readStoredUiScale } from "@/components/clavis/glass";
import { useMaximized } from "@/components/clavis/ui-bits";
import { isRichDoc, richPlainText } from "@/components/clavis/editors/rich-text";
import { buildContentSnippet as harnessBuildSnippet, tokenMatch as harnessTokenMatch } from "@/lib/clavis/content-token";
/* UX Round 2 S4 (U13): the update-event simulators — the mock's Emit
 * registry drives the Manager-level progress modal for the VLM gates
 * (dev-harness only; the production build never imports this). */
import { simulateUpdateFailure, simulateUpdateProgress } from "../dev-harness/wails-runtime-mock";
/* clipboard history (S2, docs/specs/clipboard-history.md): the FAKE
 * engine behind the four verbs + the controls bar's own switches. */
import { fakeClipHistory } from "../dev-harness/fake-clip-history";
import { HarnessClipControls } from "../dev-harness/clip-controls";
import { LocaleProvider, currentStrings } from "@/lib/clavis/i18n";
import type { CallFn, FolderImportPreviewPayload } from "@/lib/clavis/client";
import type { ClavisState, Category, Group, Item } from "@/lib/clavis/types";
import type { Creating, ListFilter, Selection } from "@/components/clavis/app-types";

import "@fontsource-variable/inter";
import "@fontsource/jetbrains-mono";
/* The Farsi half (§120) — same font stack as the shipped entries, so the
   harness is the fa-mode verification surface. */
import "@fontsource-variable/vazirmatn";
import "@fontsource/vazirmatn";
import "@/globals.css";

const T0 = "2026-11-24T10:00:00.000Z";

function fakeItem(partial: Partial<Item> & Pick<Item, "id" | "name">): Item {
  return {
    key: "",
    value: "",
    valueLast4: "",
    note: "",
    categoryId: null,
    tags: [],
    isSecret: false,
    pinned: false,
    useCount: 0,
    lastUsedAt: null,
    createdAt: T0,
    updatedAt: T0,
    deletedAt: null,
    ...partial,
  };
}

interface HarnessVault {
  /* v1.23.0: the FAKE vault registry — two vaults, like the fixture. */
  registry: { id: string; name: string }[];
  state: ClavisState;
  /** True values — the state snapshot is redacted like the real backend's. */
  values: Map<string, string>;
  /** True custom fields (v1.17.0 §59) — the state snapshot carries the
     names-only view + fieldsCount, exactly like the real envelope. */
  fields: Map<string, { name: string; value: string }[]>;
  /** Whole-document groups' stored documents (never in the state snapshot,
     mirroring the backend's redaction — fetched via getGroupDocument). */
  docs: Map<string, string>;
  undo: Map<string, { kind: "item" | "group"; id: string }>;
  nextId: number;
}

/** The FAKE document group's stored content (v1.14.0 §56 harness data). */
const FAKE_DOC = `FAKE credentials file
=====================

Source: https://github.com/assadigit/FAKE-project

Cloudflare:
  CLOUDFLARE_API_TOKEN=FAKE-cf-token-abcdef123456
  CLOUDFLARE_ACCOUNT_ID=FAKE-account-id-998877

GitHub:
  GITHUB_TOKEN=FAKE-ghp-token-000111222333
  GITHUB_ORG=assadigit

Notes:
  Rotate every 90 days.
  Never paste this into a chat window.
  The tail line exists so the full editor's scroll is exercised.
`;

/** The FAKE rich document's stored content (v1.15.0 §57 harness data):
 *  sentinel + the editor's own vocabulary, exercising every basic tool —
 *  a centered bold heading, emoji, an italic nuance, a list and a right-
 *  aligned sign-off. */
const FAKE_RICH_DOC =
  "<!--clavis-rich-->" +
  '<div style="text-align: center"><b>FAKE Launch brief 🚀</b></div>' +
  "<div><br></div>" +
  "<div>The <b>bold</b> points matter, the <i>italic</i> ones are nuance.</div>" +
  "<div>Ship checklist:</div>" +
  "<ul><li>Rotate the FAKE tokens 🔑</li><li>Update the FAKE changelog ✅</li></ul>" +
  '<div style="text-align: right">Signed, the FAKE crew 👋</div>';

/** The FAKE Markdown document's stored content (S2 harness data, the
 *  markdown-import-and-preview round): one synthetic doc that exercises
 *  the WHOLE styled renderer — front matter, H1/H2, bold + italic, an
 *  unordered list AND a task list, a fenced code block with a language, a
 *  small table, a quote, an <instructions> tag line, a mixed Persian and
 *  English paragraph, a text link and an image link. Under the preview
 *  limit, so the side panel and the full editor open on the styled
 *  Preview — the light/dark/RTL capture surface. FAKE data only. */
const FAKE_MARKDOWN_DOC = `---
title: FAKE Prompt pack
tags: prompts, markdown
---

# FAKE Prompt pack

A FAKE markdown document exercising the whole styled view — every block the renderer draws.

## The scene prompt

A cinematic wide shot of a **lighthouse at dawn** with *volumetric fog*, warm rim light on the rocks — \`shot on 35mm film\`.

<instructions>FAKE rules</instructions>

## The checklist

- Rotate the FAKE tokens 🔑
- Update the FAKE changelog ✅
- [ ] a FAKE task
- [x] a FAKE task done

## The settings table

| Setting | Value |
| --- | --- |
| model | FAKE-1 |
| steps | 30 |

## The code block

\`\`\`text
FAKE dotenv-shaped lines live here
CLOUDFLARE_API_TOKEN=FAKE-cf-token-abcdef123456
\`\`\`

> A FAKE quote — the quiet blockquote treatment, muted on the start-side rule.

A mixed FAKE paragraph: نیم‌پیمانه آرد و دو قاشق غذاخوری دارچین را با هم الک کنید — sift the flour with two FAKE teaspoons of cinnamon instead.

A text link: [the FAKE project](https://github.com/assadigit/FAKE-project) — and an image link: ![the FAKE lighthouse](lighthouse.png)
`;

function makeVault(): HarnessVault {
  const values = new Map<string, string>();
  values.set("fake-item-1", "FAKE-ghp_1234567890abcdefGITHUB");
  values.set(
    "fake-item-2",
    "FAKE prompt — a cinematic wide shot of a lighthouse at dawn,\nslow dolly forward, volumetric fog, warm rim light on the rocks,\nshot on 35mm film, muted teal-and-amber palette, gentle grain.\n\n(Negative: text, watermark, oversaturated colors.)",
  );
  values.set("fake-item-3", "FAKE-grafana-token-9988776655");
  /* UX Round 14 (A3) harness data: the masked secret's stored plaintext —
     the reveal's read-only unmasking has real words to show (the round's
     capture item; FAKE data only, like every harness string). */
  values.set("fake-item-5", "FAKE-ssh-ed25519-AAAAC3NzaC1lZDI1NTE5AAAAIFake");
  /* UX Round 2 S3 (U18/U19) harness data: the content-snippet case — a
     NON-SECRET, full-visibility item whose value carries "cinnamon"
     nowhere else in the vault, so querying it surfaces the honest
     content-only hit: the bounded, highlighted snippet (Go's mirror
     answers it) instead of the neutral "Matched in secret value" chip. */
  values.set(
    "fake-item-7",
    "Sift the flour with two teaspoons of cinnamon and a pinch of salt, then fold the butter in slowly and rest the dough for thirty minutes before rolling it out thin.",
  );
  /* UX Round 2 S4 (U16) harness data: the Farsi-font case — a non-secret,
     full-visibility item whose Value AND Note carry Farsi text, so a
     capture in an ENGLISH-locale UI shows both content fields rendering
     Vazirmatn (the Value field is mono, the Note field is ui — BOTH chains
     now carry Vazirmatn, locale-independent; pre-fix this fell through to
     a system Arabic font). */
  values.set(
    "fake-item-8",
    "نیم‌پیمانه آرد و دو قاشق غذاخوری دارچین را با هم الک کنید، بعد کره را آهسته اضافه کنید.",
  );
  values.set("fake-item-4", "4656757");
  /* v1.17.0 §59 harness data: the postal-code case — a non-secret item whose
     whole point is Name + Value + two custom fields (the dotenv key is
     noise). The state view below carries names + count only. */
  const fields = new Map<string, { name: string; value: string }[]>();
  fields.set("fake-item-4", [
    { name: "City", value: "FAKE-Tehran" },
    { name: "PIN", value: "FAKE-1234" },
  ]);
  const docs = new Map<string, string>();
  docs.set("fake-doc-group-1", FAKE_DOC);
  /* v1.15.0 §57 harness data: a FAKE rich document (the sentinel + the
     editor's own vocabulary — centered bold heading, emoji, a list, right-
     aligned sign-off) so the rich editor is exercised end to end. */
  docs.set("fake-doc-group-2", FAKE_RICH_DOC);
  /* S2 harness data: the FAKE Markdown document (front matter through
     image links — see FAKE_MARKDOWN_DOC's own list) so the styled view,
     the Preview | Source pair and the Edit | Preview switch are exercised
     end to end in the light/dark/RTL captures. */
  docs.set("fake-doc-group-3", FAKE_MARKDOWN_DOC);
  const state: ClavisState = {
    data: {
      schemaVersion: 1,
      appVersion: "dev-harness",
      encryption: { enabled: false },
      settings: {
        shortcut: "Ctrl+Shift+Space",
        startWithWindows: false,
        solidMode: false,
        glassIntensity: 100,
        showLast4: true,
        managerBounds: null,
      },
      categories: [
        { id: "c1", name: "Credentials", sortOrder: 0 },
        /* UX Round 2 S1 harness data: Prompts pinned — the sidebar's U8
           capture needs one folder in the FILLED pin state (the harness's
           fake backend has no setCategoryPinned verb, so the fixture
           carries the state instead). */
        { id: "c2", name: "Prompts", sortOrder: 1, pinned: true },
        /* v1.18.0 §61 harness data: a nested folder (Work → Servers) so the
           tree's nesting renders — the owner's sketch, mirrored. */
        { id: "w", name: "Work", sortOrder: 2 },
        { id: "srv", name: "Servers", sortOrder: 0, parentId: "w" },
      ],
      items: [
        /* The brand icon pack round's harness data: three brand-carrying
           FAKE entries (a Gmail login, a Steam credential, an OpenAI note)
           so the AFTER captures prove the tile, the popup row and the
           member row render the brand pick. */
        fakeItem({
          id: "fake-item-brand-1",
          name: "FAKE Gmail login",
          valueLast4: "mAIL",
          categoryId: "c1",
          tags: ["google"],
          isSecret: true,
          useCount: 9,
          lastUsedAt: T0,
          iconName: "brand:gmail",
        }),
        fakeItem({
          id: "fake-item-brand-2",
          name: "FAKE Steam library",
          categoryId: "c1",
          tags: ["gaming"],
          isSecret: true,
          useCount: 2,
          iconName: "brand:steam",
        }),
        fakeItem({
          id: "fake-item-brand-3",
          name: "FAKE OpenAI notes",
          categoryId: "c2",
          tags: [],
          isSecret: false,
          useCount: 1,
          iconName: "brand:openai",
        }),
        fakeItem({
          id: "fake-item-1",
          name: "FAKE GitHub token",
          key: "GITHUB_TOKEN",
          valueLast4: "GITH",
          categoryId: "c1",
          tags: ["github"],
          isSecret: true,
          shared: true,
          useCount: 12,
          lastUsedAt: T0,
          /* U21 harness data: the pack glyph on a SECRET item (beats its Key
             type glyph — the capture proves the override). */
          iconName: "Github",
        }),
        fakeItem({
          id: "fake-item-2",
          name: "FAKE Lighthouse prompt",
          categoryId: "c2",
          tags: ["image", "cinematic"],
          /* UX Round 2 S1 harness data: a favorited note item — the row
             capture needs the FILLED star (U5) beside the T glyph (U15)
             on one row; pinned entries sort first (SPEC §5.1). */
          pinned: true,
          useCount: 4,
          lastUsedAt: T0,
        }),
        fakeItem({
          id: "fake-item-3",
          name: "FAKE Grafana token",
          valueLast4: "7665",
          categoryId: "c1",
          tags: [],
          isSecret: true,
          useCount: 1,
          /* v1.17.0 §59: full visibility — the value crosses in state (the
             one envelope exception) and rows show it in the open. */
          visibility: "full",
          value: "FAKE-grafana-token-9988776655",
          /* U21 harness data: a monitoring icon on a full-visibility token. */
          iconName: "Activity",
        }),
        fakeItem({
          id: "fake-item-4",
          name: "FAKE Postal code",
          categoryId: "c1",
          tags: ["postal"],
          isSecret: false,
          fields: [{ name: "City" }, { name: "PIN" }],
          fieldsCount: 2,
          useCount: 0,
        }),
        /* UX Round 2 S2 M3 harness data: the U7 done-criterion probe — a
           two-word 14-character name ("FAKE Mainframe") at depth 1, so the
           1000×680 capture can prove both words render with no ellipsis
           (the audit's measurable acceptance shape). A plain leaf row: no
           chips, no counts — the name owns the line. */
        fakeItem({
          id: "fake-item-6",
          name: "FAKE Mainframe",
          valueLast4: "mAFR",
          categoryId: "c1",
          tags: [],
          isSecret: true,
          useCount: 0,
        }),
        /* v1.18.0 §61 harness data: an item inside the nested folder, so
           Work → Servers → item shows as a third tree level. */
        /* UX Round 2 S3 harness data: the snippet fixture above — full
           visibility crosses the value in state (the §59 envelope
           exception), matching the real backend's snapshot shape. */
        fakeItem({
          id: "fake-item-7",
          name: "FAKE Recipe box",
          categoryId: "c2",
          tags: ["baking"],
          isSecret: false,
          visibility: "full",
          value: "Sift the flour with two teaspoons of cinnamon and a pinch of salt, then fold the butter in slowly and rest the dough for thirty minutes before rolling it out thin.",
          /* UX Round 3 S1 (U31) harness data: an English note, so the full
             editor's collapsed disclosure row previews a plain note beside
             the Farsi fixture's dir=auto one. */
          note: "Rest the dough cold — 30 minutes minimum, an hour is better.",
          useCount: 0,
          /* U21 harness data: the audit's own example — a recipe note with a
             food icon (the owner's ask, verbatim). */
          iconName: "Utensils",
        }),
        /* UX Round 2 S4 (U16): the Farsi-content fixture — full visibility
           crosses the value in state (the §59 exception, the S3 pattern);
           the note rides the state snapshot like every note. */
        fakeItem({
          id: "fake-item-8",
          name: "FAKE Persian notes",
          categoryId: "c2",
          tags: ["farsi"],
          isSecret: false,
          visibility: "full",
          value: "نیم‌پیمانه آرد و دو قاشق غذاخوری دارچین را با هم الک کنید، بعد کره را آهسته اضافه کنید.",
          note: "این یک یادداشت آزمایشی فارسی است تا قلم وزیرمتن در رابط انگلیسی هم آزموده شود — هم در فیلد مقدار (تک‌فاصله) و هم در یادداشت.",
          useCount: 0,
        }),
        fakeItem({
          id: "fake-item-5",
          name: "FAKE Prod SSH key",
          valueLast4: "SSHk",
          categoryId: "srv",
          tags: ["prod"],
          isSecret: true,
          useCount: 3,
          lastUsedAt: T0,
        }),
      ],
      groups: [
        /* v1.18.0 §61 harness data: one group under a folder (with two
           members — reference semantics render the items twice), one root-
           level group with a member — exactly the owner's sketch shapes. */
        { ...fakeGroup("fake-group-1", "FAKE Deploy set", ["fake-item-1", "fake-item-3"], "c1"), iconName: "Rocket" }, /* U21 harness data: a GROUP carrying the pack (Rocket). */
        fakeGroup("fake-group-2", "FAKE Side project", ["fake-item-2"], null),
        {
          id: "fake-doc-group-1",
          name: "FAKE Credentials file",
          categoryId: "c1",
          tags: [],
          itemIds: [],
          mode: "document",
          isSecret: true,
          docChars: [...FAKE_DOC].length,
          docLines: FAKE_DOC.split("\n").length,
          pinned: false,
          useCount: 5,
          lastUsedAt: T0,
          createdAt: T0,
          updatedAt: T0,
          deletedAt: null,
        },
        {
          id: "fake-doc-group-2",
          name: "FAKE Launch brief",
          categoryId: "c2",
          tags: [],
          itemIds: [],
          mode: "document",
          isSecret: false,
          docChars: [...richPlainText(FAKE_RICH_DOC)].length,
          docLines: richPlainText(FAKE_RICH_DOC).split("\n").length,
          docRich: true,
          pinned: true,
          useCount: 2,
          lastUsedAt: T0,
          createdAt: T0,
          updatedAt: T0,
          deletedAt: null,
        },
        /* S2 harness data: the FAKE Markdown document's own group — the
           panel's and the full editor's capture entry (a markdown document
           under the preview limit, so both open on the styled Preview). */
        {
          id: "fake-doc-group-3",
          name: "FAKE Prompt pack (markdown)",
          categoryId: "c2",
          tags: [],
          itemIds: [],
          mode: "document",
          isSecret: false,
          docChars: [...FAKE_MARKDOWN_DOC].length,
          docLines: FAKE_MARKDOWN_DOC.split("\n").length,
          pinned: false,
          useCount: 1,
          lastUsedAt: T0,
          createdAt: T0,
          updatedAt: T0,
          deletedAt: null,
        },
      ],
    },
    backups: [],
    readOnly: false,
    readOnlyReason: null,
    recoveredNotice: null,
    dataDir: "C:\\fake\\data",
    appVersion: "dev-harness",
    osTransparency: true,
    vault: { id: "fake-vault-main", name: "Main" },
    vaults: [
      { id: "fake-vault-main", name: "Main" },
      { id: "fake-vault-notes", name: "Notes" },
    ],
  };
  return {
    registry: [
      { id: "fake-vault-main", name: "Main" },
      { id: "fake-vault-notes", name: "Notes" },
    ],
    state,
    values,
    fields,
    docs,
    undo: new Map(),
    nextId: 10,
  };
}

/** The Notes vault's FAKE shape: a notes-shaped entry set, distinct from
 *  Main's — the no-leak verification material (v1.23.0). */
function notesVaultShape(): ClavisState {
  const base = makeVault().state;
  return {
    ...base,
    data: {
      ...base.data,
      categories: [
        { id: "nc1", name: "Notes", sortOrder: 0 },
        { id: "nc2", name: "Ideas", sortOrder: 1 },
      ],
      items: [
        fakeItem({
          id: "fake-note-1",
          name: "FAKE Grocery list",
          categoryId: "nc1",
          tags: ["notes"],
          isSecret: false,
          useCount: 2,
          lastUsedAt: T0,
        }),
      ],
      groups: [],
    },
  };
}

/** A freshly created vault's FAKE shape: the StarterVault's three
 *  categories, no entries (v1.23.0 — Finding 4: fresh = defaults). */
function emptyVaultShape(): ClavisState {
  const base = makeVault().state;
  return {
    ...base,
    data: {
      ...base.data,
      categories: [
        { id: "sc1", name: "Credentials", sortOrder: 0 },
        { id: "sc2", name: "Prompts", sortOrder: 1 },
        { id: "sc3", name: "Notes", sortOrder: 2 },
      ],
      items: [],
      groups: [],
    },
  };
}

/** Swap the harness's active vault: the whole state shape moves (entries,
 *  values, fields, docs are the new vault's), and the vault metadata
 *  follows. */
function setActiveHarnessVault(
  vault: HarnessVault,
  id: string,
  next: ClavisState,
): void {
  const fresh = makeVault();
  if (id === "fake-vault-notes") {
    vault.values = new Map([["fake-note-1", "milk, eggs, bread"]]);
    vault.fields = new Map();
    vault.docs = new Map();
  } else {
    vault.values = fresh.values;
    vault.fields = fresh.fields;
    vault.docs = fresh.docs;
  }
  vault.undo = new Map();
  vault.state = { ...next, vault: { id, name: vault.registry.find((v) => v.id === id)?.name ?? id }, vaults: vault.registry };
}

function fakeGroup(id: string, name: string, itemIds: string[], categoryId: string | null = null): Group {
  return {
    id,
    name,
    categoryId,
    tags: [],
    itemIds,
    pinned: false,
    useCount: 0,
    lastUsedAt: null,
    createdAt: T0,
    updatedAt: T0,
    deletedAt: null,
  };
}



/** UX Round 4 S5 (U42): the REPRODUCTION seed — `?seed=github` adds 22 FAKE
 * items whose VALUES carry "github" (content hits, the kkk.png scenario's
 * trigger: a common keyword matching many entries' content at once). The
 * default dataset stays untouched; the seed only rides this param (the
 * reproduce-first mandate, DECISIONS §154). */
function seedGithubHits(v: HarnessVault) {
  for (let i = 0; i < 22; i++) {
    const id = `fake-gh-${i}`;
    /* 14 content-only hits (names carry NO "github" — the value does: the
       two-line snippet rows the kkk.png wall showed) + 8 name matches
       (single-line rows) — the owner's real mix. */
    const nameMatch = i >= 14;
    v.state.data.items.push(
      fakeItem({
        id,
        name: nameMatch ? `FAKE GitHub service ${i - 13}` : `FAKE Service ${i + 1}`,
        key: nameMatch ? `GITHUB_SVC_${i + 1}` : "",
        valueLast4: `svc${i + 1}`,
        categoryId: "c1",
        tags: [],
        isSecret: false,
        visibility: "full",
        useCount: 0,
      }),
    );
    v.values.set(id, `FAKE-github-token-svc-${101 + i}`);
  }
}

/** The 2026-12-26 artist commission's capture seeds (the empty-state
 *  illustration round's VLM gate): `?seed=empty` swaps the StarterVault
 *  shape in (three folders, zero entries) so the liveCount === 0 welcome
 *  seat renders; `?seed=seats` keeps exactly ONE never-used, unpinned,
 *  unshared item plus an empty Scratch folder so the Recent / Favorites /
 *  Shared / Trash empties and any queried no-results all render with
 *  liveCount > 0 (the branch they actually fire under). The default FAKE
 *  dataset stays untouched (the reproduce-first mandate, seedGithubHits'
 *  own precedent). */
function seedEmptySeats(v: HarnessVault, mode: "empty" | "seats") {
  const base = emptyVaultShape();
  if (mode === "seats") {
    base.data.categories = [
      { id: "sc1", name: "Credentials", sortOrder: 0 },
      { id: "sc-scratch", name: "Scratch", sortOrder: 1 },
    ];
    base.data.items = [
      fakeItem({
        id: "fake-seat-1",
        name: "FAKE Seat login",
        key: "SEAT_LOGIN",
        categoryId: "sc1",
        isSecret: true,
        useCount: 0,
        lastUsedAt: null,
      }),
    ];
    v.values = new Map([["fake-seat-1", "FAKE-seat-value-0000"]]);
  } else {
    v.values = new Map();
  }
  v.fields = new Map();
  v.docs = new Map();
  v.undo = new Map();
  v.state = { ...base, vault: v.state.vault, vaults: v.state.vaults };
}

/* S3: a FAKE Clavis header parser for the fake apply's item branch — a
 * leading --- block with type: item/group; the values the fake reads are
 * name/key/value (the engine's full parser lives in Go). Module scope, so
 * every case in the call switch can reach it. */
function parseFakeClavisHeader(content: string): { type: string; name: string; key: string; value: string } | null {
  if (!content.startsWith("---\n")) return null;
  const close = content.indexOf("\n---", 4);
  if (close === -1) return null;
  const block = content.slice(4, close);
  if (!/^type:/m.test(block)) return null;
  const get = (k: string): string => (block.match(new RegExp(`^${k}:\\s*(.*)$`, "m"))?.[1] ?? "").trim();
  const type = get("type");
  if (type !== "item" && type !== "group") return { type: "broken", name: "", key: "", value: "" };
  return { type, name: get("name"), key: get("key"), value: get("value") };
}

function HarnessRoot() {
  const vaultRef = useRef<HarnessVault>(
    (() => {
      const v = makeVault();
      const seed = new URLSearchParams(window.location.search).get("seed");
      if (seed === "github") {
        seedGithubHits(v);
      } else if (seed === "empty" || seed === "seats") {
        seedEmptySeats(v, seed);
      }
      return v;
    })(),
  );
  const [state, setState] = useState<ClavisState>(() => vaultRef.current.state);
  const [filter, setFilter] = useState<ListFilter>({ view: "all" });
  const [query, setQuery] = useState("");
  const [selection, setSelection] = useState<Selection | null>(null);
  const [creating, setCreating] = useState<Creating | null>(null);
  /* S2: the Mini-mode mount's controls — the content-scope toggle (the
     real "Redact content from search" setting) and the simulated
     contentMatches delay (the race the row-keyed selection guards). */
  const [popupOpen, setPopupOpen] = useState(true);
  const [redactContent, setRedactContent] = useState(false);
  const [contentDelay, setContentDelay] = useState(0);
  /* S2: the clean-capture mode — ?mode=popup hides the Manager so the
     popup mount stands alone for the VLM gates (the comment that promised
     it now tells the truth). The dark checkbox rides the controls bar in
     both modes (the Manager's own Appearance setting stays the app path).
     S5: the INVERSE — ?mode=manager hides the popup stage so the Manager
     stands alone for the tree VLM gates (S3's recorded wish: "clean
     captures of the Manager alone would need a hide-toggle"); the
     controls bar keeps the Dark toggle, drops the popup-only controls
     (redact/delay/reopen), and the popup element never mounts. */
  const [popupOnly] = useState(
    () => new URLSearchParams(window.location.search).get("mode") === "popup",
  );
  const [managerOnly] = useState(
    () => new URLSearchParams(window.location.search).get("mode") === "manager",
  );
  const maximized = useMaximized();

  useEffect(() => {
    applyTheme(state.data.settings.solidMode);
  }, [state.data.settings.solidMode]);

  /* ui-scale (docs/specs/ui-scale.md): the harness boots on the stored
     per-device scale (a reload with ?seed kept also proves the boot
     persistence); later flips ride the REAL settings row's own apply —
     the harness mounts the genuine SettingsView, so the row works here
     exactly as in the app. */
  useEffect(() => {
    applyUiScale(readStoredUiScale());
  }, []);

  /* The toggle flips the harness state's own setting (searchRedact) — the
     same field the real updateSettings verb writes — so the popup's scope
     hint and the content-ids gate move exactly as in the app. */
  const flipRedact = useCallback(() => {
    setRedactContent((on) => {
      const next = !on;
      vaultRef.current.state.data.settings.searchRedact = next;
      setState({ ...vaultRef.current.state, data: { ...vaultRef.current.state.data } });
      return next;
    });
  }, []);

  /* S2: the harness-only dark flip — same publish loop as flipRedact; the
     applyTheme effect below rides the fresh state's solidMode. */
  const flipDark = useCallback(() => {
    setState((prev) => {
      const next = !prev.data.settings.solidMode;
      vaultRef.current.state.data.settings.solidMode = next;
      const fresh = { ...vaultRef.current.state, data: { ...vaultRef.current.state.data } };
      return fresh;
    });
  }, []);

  /* v1.23.0 (the vault round): the one-time migration notice, surfacing
     in the harness only on `?migrated=1` — the same once-toast the real
     manager-entry fires off ListVaults' migrated flag (the string and the
     toast rendering verify in the browser round without changing the
     default harness boot). */
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("migrated") === "1") {
      toast(currentStrings().vault.migrated);
    }
  }, []);

  /* The fake backend: mutates the in-memory vault, then publishes a fresh
     state object — the same data-changed loop the real app runs. The S2
     delay control sleeps the contentMatches answer, simulating the async
     Go round-trip (the race the row-keyed selection + the seq guard ride). */
  const call = useCallback<CallFn>(async (action: string, payload?: Record<string, unknown>) => {
    const vault = vaultRef.current;
    const p = payload ?? {};
    const now = new Date().toISOString();
    const publish = () => {
      setState({ ...vault.state, data: { ...vault.state.data } });
    };
    if (action === "contentMatches" && contentDelay > 0) {
      await new Promise((r) => setTimeout(r, contentDelay));
    }
    /* clipboard history (S2): the four FAKE verbs ride their own module
       (dev-harness/fake-clip-history.ts — the per-PC switch lives beside
       the app shell, not in the vault); every other action falls through
       to the vault's switch below. */
    const clip = fakeClipHistory(action, p);
    if (clip) return clip;
    switch (action) {
      case "getValue": {
        const value = vault.values.get(String(p.id)) ?? "";
        /* v1.17.0 §59: the on-demand read carries the fields with the value. */
        const fields = vault.fields.get(String(p.id)) ?? [];
        return { ok: true, status: 200, value, fields };
      }
      case "updateItem": {
        const item = vault.state.data.items.find((i) => i.id === p.id);
        if (!item) return { ok: false, status: 404, error: "not found" };
        const patch = p.patch as Record<string, unknown>;
        /* v1.17.0 §59: fields + visibility never ride the plain assign —
           fields go through the redacted names-only view, visibility through
           its two spelled levels ("" clears), exactly like the backend. */
        const { fields: patchFields, visibility: patchVisibility, ...rest } = patch;
        Object.assign(item, rest, { updatedAt: now });
        if (patchFields !== undefined) {
          const cleaned = (patchFields as { name: string; value: string }[])
            .map((f) => ({ name: String(f.name ?? "").trim(), value: String(f.value ?? "") }))
            .filter((f) => f.name !== "" || f.value !== "");
          if (cleaned.length === 0) {
            vault.fields.delete(item.id);
            item.fields = undefined;
            item.fieldsCount = undefined;
          } else {
            vault.fields.set(item.id, cleaned);
            item.fields = cleaned.map((f) => ({ name: f.name }));
            item.fieldsCount = cleaned.length;
          }
        }
        if (patchVisibility !== undefined) {
          const v = String(patchVisibility);
          item.visibility = v === "partial" || v === "full" ? v : undefined;
        }
        if (typeof patch.value === "string") {
          vault.values.set(item.id, patch.value);
          item.valueLast4 = patch.value.slice(-4);
        }
        /* The envelope exception: full items carry their value in state,
           everything else keeps it redacted (v1.17.0 §59). */
        item.value = item.visibility === "full" ? (vault.values.get(item.id) ?? "") : "";
        if (item.visibility === "full") item.valueLast4 = "";
        else if (typeof patch.value === "string") item.valueLast4 = patch.value.slice(-4);
        publish();
        return { ok: true, status: 200 };
      }
      case "createItem": {
        const input = p.input as Record<string, unknown>;
        const id = `fake-item-${vault.nextId++}`;
        const inFields = ((input.fields as { name: string; value: string }[]) ?? [])
          .map((f) => ({ name: String(f.name ?? "").trim(), value: String(f.value ?? "") }))
          .filter((f) => f.name !== "" || f.value !== "");
        const inVis = String(input.visibility ?? "");
        /* §88 + U21: the icon fields ride create with the mobile's own
           `|| undefined` shape ("" stays absent — omitempty both sides). */
        const inIcon = String(input.icon ?? "");
        const inIconName = String(input.iconName ?? "");
        const item = fakeItem({
          id,
          name: String(input.name ?? "Untitled"),
          key: String(input.key ?? ""),
          categoryId: (input.categoryId as string | null) ?? null,
          tags: (input.tags as string[]) ?? [],
          isSecret: Boolean(input.isSecret),
          shared: Boolean(input.shared),
          note: String(input.note ?? ""),
          ...(inIcon !== "" ? { icon: inIcon } : {}),
          ...(inIconName !== "" ? { iconName: inIconName } : {}),
          ...(inFields.length > 0
            ? { fields: inFields.map((f) => ({ name: f.name })), fieldsCount: inFields.length }
            : {}),
          ...(inVis === "partial" || inVis === "full" ? { visibility: inVis } : {}),
          createdAt: now,
          updatedAt: now,
        });
        vault.state.data.items.push(item);
        vault.values.set(id, String(input.value ?? ""));
        if (inFields.length > 0) vault.fields.set(id, inFields);
        publish();
        return { ok: true, status: 200, id };
      }
      case "duplicateItem": {
        const src = vault.state.data.items.find((i) => i.id === p.id);
        if (!src) return { ok: false, status: 404, error: "not found" };
        const id = `fake-item-${vault.nextId++}`;
        const copy = fakeItem({ ...src, id, name: `${src.name} (copy)`, createdAt: now, updatedAt: now, useCount: 0 });
        vault.state.data.items.push(copy);
        vault.values.set(id, vault.values.get(src.id) ?? "");
        const srcFields = vault.fields.get(src.id);
        if (srcFields) vault.fields.set(id, srcFields.map((f) => ({ ...f })));
        publish();
        return { ok: true, status: 200, id };
      }
      case "deleteEntry": {
        const kind = p.kind as "item" | "group";
        const entry =
          kind === "item"
            ? vault.state.data.items.find((i) => i.id === p.id)
            : vault.state.data.groups.find((g) => g.id === p.id);
        if (!entry) return { ok: false, status: 404, error: "not found" };
        entry.deletedAt = now;
        const token = `undo-${vault.nextId++}`;
        vault.undo.set(token, { kind, id: entry.id });
        publish();
        return { ok: true, status: 200, undoToken: token };
      }
      case "undoDelete": {
        const undo = vault.undo.get(String(p.undoToken));
        if (!undo) return { ok: false, status: 404, error: "unknown token" };
        vault.undo.delete(String(p.undoToken));
        const entry =
          undo.kind === "item"
            ? vault.state.data.items.find((i) => i.id === undo.id)
            : vault.state.data.groups.find((g) => g.id === undo.id);
        if (entry) entry.deletedAt = null;
        publish();
        return { ok: true, status: 200 };
      }
      case "copy": {
        if (p.kind === "item") {
          const item = vault.state.data.items.find((i) => i.id === p.id);
          if (!item) return { ok: false, status: 404, error: "not found" };
          item.useCount += 1;
          item.lastUsedAt = now;
          publish();
          return { ok: true, status: 200, copied: true, containsSecret: item.isSecret };
        }
        const group = vault.state.data.groups.find((g) => g.id === p.id);
        if (!group) return { ok: false, status: 404, error: "not found" };
        return { ok: true, status: 200, copied: true, lineCount: group.itemIds.length };
      }
      case "clearRecents": {
        /* UX Round 13 (the owner's e34 report): the Recent view's Clear —
           mirrors the Go store's verb: every live entry's lastUsedAt dies,
           the lifetime useCount stays. */
        for (const it of vault.state.data.items) if (!it.deletedAt) it.lastUsedAt = null;
        for (const gr of vault.state.data.groups) if (!gr.deletedAt) gr.lastUsedAt = null;
        publish();
        return { ok: true, status: 200 };
      }
      case "copyText": {
        /* UX Round 4 S4 (U46/U48): the editor's draft-string verb — the
           harness fakes a successful write (the real §5.2 privacy formats
           live Windows-side); an empty text is refused exactly like the
           service. The wiring + the ✓ beat are what the harness proves. */
        if (typeof p.text !== "string" || p.text === "") {
          return { ok: false, status: 400, error: "There is nothing to copy." };
        }
        return { ok: true, status: 200, copied: true };
      }
      case "addItemsToGroup": {
        const group = vault.state.data.groups.find((g) => g.id === p.groupId);
        if (!group) return { ok: false, status: 404, error: "not found" };
        for (const id of (p.itemIds as string[]) ?? []) if (!group.itemIds.includes(id)) group.itemIds.push(id);
        group.updatedAt = now;
        publish();
        return { ok: true, status: 200 };
      }
      case "removeItemFromGroup": {
        const group = vault.state.data.groups.find((g) => g.id === p.groupId);
        if (!group) return { ok: false, status: 404, error: "not found" };
        group.itemIds = group.itemIds.filter((id) => id !== p.itemId);
        group.updatedAt = now;
        publish();
        return { ok: true, status: 200 };
      }
      case "reorderGroupItems": {
        const group = vault.state.data.groups.find((g) => g.id === p.groupId);
        if (!group) return { ok: false, status: 404, error: "not found" };
        group.itemIds = (p.itemIds as string[]) ?? group.itemIds;
        group.updatedAt = now;
        publish();
        return { ok: true, status: 200 };
      }
      case "splitItemForGroup": {
        const src = vault.state.data.items.find((i) => i.id === p.id);
        const group = vault.state.data.groups.find((g) => g.id === p.groupId);
        if (!src || !group) return { ok: false, status: 404, error: "not found" };
        const patch = p.patch as Record<string, unknown>;
        const id = `fake-item-${vault.nextId++}`;
        const copy = fakeItem({ ...src, id, createdAt: now, updatedAt: now, useCount: 0, ...patch });
        vault.state.data.items.push(copy);
        vault.values.set(id, String(patch.value ?? ""));
        group.itemIds = group.itemIds.map((mid) => (mid === src.id ? id : mid));
        group.updatedAt = now;
        publish();
        return { ok: true, status: 200, id };
      }
      case "getGroupDocument": {
        const doc = vault.docs.get(String(p.id));
        if (doc === undefined) return { ok: false, status: 404, error: "not found" };
        return { ok: true, status: 200, document: doc };
      }
      case "setGroupDocument": {
        const group = vault.state.data.groups.find((g) => g.id === p.id);
        if (!group) return { ok: false, status: 404, error: "not found" };
        const doc = String(p.document ?? "");
        vault.docs.set(group.id, doc);
        /* Mirrors the backend (§57): stats of the PLAIN text + the rich flag. */
        const plain = richPlainText(doc);
        group.docChars = [...plain].length;
        group.docLines = plain === "" ? 0 : plain.split("\n").length;
        group.docRich = isRichDoc(doc);
        group.updatedAt = now;
        publish();
        return { ok: true, status: 200 };
      }
      case "updateGroup": {
        const group = vault.state.data.groups.find((g) => g.id === p.id);
        if (!group) return { ok: false, status: 404, error: "not found" };
        Object.assign(group, p.patch as Record<string, unknown>, { updatedAt: now });
        publish();
        return { ok: true, status: 200 };
      }
      /* v1.18.0 §61: the tree's folder verbs — createCategory (the sidebar's
         "+" and New subcategory) and setCategoryParent (folder drags), with
         the store's own refusal rules so the tree's toast paths verify too. */
      case "createCategory": {
        const cats: Category[] = vault.state.data.categories;
        const id = `fake-cat-${vault.nextId++}`;
        const parentId = p.parentId ? String(p.parentId) : undefined;
        if (parentId !== undefined && !cats.some((c) => c.id === parentId))
          return { ok: false, status: 400, error: "unknown parent category" };
        const cat = {
          id,
          name: String(p.name ?? "Untitled"),
          sortOrder: cats.length,
          ...(parentId !== undefined ? { parentId } : {}),
        };
        cats.push(cat);
        publish();
        return { ok: true, status: 200, id };
      }
      case "setCategoryParent": {
        const cats: Category[] = vault.state.data.categories;
        const cat = cats.find((c) => c.id === p.id);
        const parent = p.parentId ? cats.find((c) => c.id === p.parentId) : null;
        if (!cat) return { ok: false, status: 400, error: "unknown category" };
        if (p.parentId && !parent)
          return { ok: false, status: 400, error: "unknown parent category" };
        if (parent) {
          /* The store's own guards: self, cycle (parent inside the moved
             subtree), depth ≤ 8 — same messages, so the toasts verify. */
          if (parent.id === cat.id)
            return { ok: false, status: 400, error: "a category cannot be its own parent" };
          const depthOf = (id: string, seen = new Set<string>()): number => {
            let d = 0;
            let cur = cats.find((c) => c.id === id);
            while (cur?.parentId && !seen.has(cur.id)) {
              const pid: string | null | undefined = cur.parentId;
              seen.add(cur.id);
              d++;
              cur = cats.find((c) => c.id === pid);
            }
            return d;
          };
          let hop: Category | undefined = parent;
          while (hop) {
            if (hop.id === cat.id)
              return {
                ok: false,
                status: 400,
                error: "cannot move a category under one of its own subcategories",
              };
            const pid: string | null | undefined = hop.parentId;
            hop = pid ? cats.find((c) => c.id === pid) : undefined;
          }
          const heightOf = (id: string): number => {
            const kids = cats.filter((c) => c.parentId === id);
            let best = 0;
            for (const k of kids) best = Math.max(best, heightOf(k.id));
            return best + 1;
          };
          if (depthOf(parent.id) + heightOf(cat.id) > 8)
            return { ok: false, status: 400, error: "categories cannot nest more than 8 levels deep" };
        }
        cat.parentId = parent ? parent.id : undefined;
        publish();
        return { ok: true, status: 200 };
      }
      /* v1.23.0 (the vault round): the fake vault verbs — the harness's
         registry holds two FAKE vaults (Main + Notes); switching swaps the
         harness's whole vault shape so the UI verifies the reset semantics
         (search/recents/trash never leak across), rename/remove follow the
         controller's rules, and the create flow appends + switches. */
      case "createVault": {
        const name = String(p.name ?? "").trim();
        if (name === "") return { ok: false, status: 400, error: "Enter a name for the vault." };
        const id = `fake-vault-${vault.nextId++}`;
        vault.registry.push({ id, name });
        // Create switches to it: an empty vault shape (the StarterVault's
        // three categories, no entries).
        setActiveHarnessVault(vault, id, { ...emptyVaultShape(), vaults: vault.registry });
        publish();
        return { ok: true, status: 200, id };
      }
      case "renameVault": {
        const id = String(p.id ?? "");
        const name = String(p.name ?? "").trim();
        if (name === "") return { ok: false, status: 400, error: "Enter a name for the vault." };
        const entry = vault.registry.find((v) => v.id === id);
        if (!entry) return { ok: false, status: 404, error: "This vault is not in the list." };
        entry.name = name;
        vault.state.vaults = [...vault.registry];
        if (vault.state.vault.id === id) vault.state.vault = { id, name };
        publish();
        return { ok: true, status: 200 };
      }
      case "switchVault": {
        const id = String(p.id ?? "");
        const entry = vault.registry.find((v) => v.id === id);
        if (!entry) return { ok: false, status: 404, error: "This vault is not in the list." };
        if (id === vault.state.vault.id) return { ok: true, status: 200 };
        /* The two FAKE vaults have distinct entry sets: Main = the full
           harness data; Notes = a small notes-shaped set. A created vault
           (any other id) = the empty starter shape. */
        if (id === "fake-vault-notes") {
          setActiveHarnessVault(vault, id, { ...notesVaultShape(), vaults: vault.registry });
        } else if (id === "fake-vault-main") {
          setActiveHarnessVault(vault, id, { ...makeVault().state, vaults: vault.registry });
        } else {
          setActiveHarnessVault(vault, id, { ...emptyVaultShape(), vaults: vault.registry });
        }
        publish();
        return { ok: true, status: 200 };
      }
      case "removeVault": {
        const id = String(p.id ?? "");
        if (id === vault.state.vault.id)
          return { ok: false, status: 400, error: "Switch to another vault first." };
        if (vault.registry.length <= 1)
          return { ok: false, status: 400, error: "At least one vault must stay in the list." };
        const before = vault.registry.length;
        vault.registry = vault.registry.filter((v) => v.id !== id);
        if (vault.registry.length === before)
          return { ok: false, status: 404, error: "This vault is not in the list." };
        vault.state.vaults = [...vault.registry];
        publish();
        return { ok: true, status: 200 };
      }
      /* §71 W2 (v1.26.0): the settings verbs, faked faithfully — the toggle
         flips live in the harness's state (publish carries the fresh
         settings, so the scope hint under the box moves without a
         restart), and the content pass mirrors Go's ContentMatches: every
         plain word (prefix of, or rune-wise subsequence of, the lowercased
         content — #tag/@folder tokens are frontend-side) must match the
         entry's content (item value + custom-field values / a document
         group's doc), over LIVE entries only, and the answer is IDS ONLY
         — never a snippet, exactly like the backend. */
      case "updateSettings": {
        const patch = (p.patch ?? {}) as Record<string, unknown>;
        const settings = vault.state.data.settings;
        if (typeof patch.shortcut === "string") settings.shortcut = patch.shortcut;
        if (typeof patch.startWithWindows === "boolean") settings.startWithWindows = patch.startWithWindows;
        if (typeof patch.solidMode === "boolean") settings.solidMode = patch.solidMode;
        if (typeof patch.showLast4 === "boolean") settings.showLast4 = patch.showLast4;
        if (typeof patch.searchRedact === "boolean") settings.searchRedact = patch.searchRedact;
        /* UX Round 2 S3 (U20): the shortcut-opens choice — the API spelling
           on the wire, the ""-default stored form in the fake state (the
           real backend's shape: only "manager" persists). */
        if (patch.shortcutOpens === "manager" || patch.shortcutOpens === "popup") {
          settings.shortcutOpens = patch.shortcutOpens === "manager" ? "manager" : undefined;
        }
        /* UX Round 3 S3 (U25): the Manager's column widths — the real
           backend clamps into range and maps <= 0 to the omitempty
           default (the key drops). The fake mirrors the stored form:
           undefined = the 0 default; the normalizer is the REAL one
           (one source of truth with the manager). */
        if (typeof patch.sidebarWidth === "number") {
          settings.sidebarWidth = patch.sidebarWidth > 0 ? normalizeSidebarWidth(patch.sidebarWidth) : undefined;
        }
        if (typeof patch.listWidth === "number") {
          settings.listWidth = patch.listWidth > 0 ? normalizeListWidth(patch.listWidth) : undefined;
        }
        publish();
        return { ok: true, status: 200 };
      }
      /* S3 (2026-12-30, markdown-import-and-preview.md): the folder import
         pair, faked faithfully enough for the live walk — the preview
         classifies the picked files the way the Go engine would (a
         non-.md/.txt is "unsupported", an empty file "empty", a NUL/U+FFFD
         "notText"; a name a live entry in that folder already wears is a
         duplicate with the contract's choices — identical/differentText
         against a document twin, existingNotDocument otherwise — and the
         apply creates/replaces/keeps-both + counts the summary). The
         FAKE payloads ride the caller's own input seam (File objects the
         walk injects); FAKE data only, like every harness string. */
      case "importFolderPreview": {
        const folder = vault.state.data.categories.find((c) => c.id === String(p.folderId ?? ""));
        if (!folder) return { ok: false, status: 404, error: "folder not found" };
        const files = (p.files as { name: string; content: string }[]) ?? [];
        /* The earlier-picked registry (the engine's `picked` map): the
           first importable row by folded name — the third twin kind. */
        const pickedByName = new Map<string, { name: string; kind: string; content: string }>();
        const registerPicked = (name: string, idx: number): void => {
          const folded = name.toLowerCase();
          if (!pickedByName.has(folded)) {
            const f = files[idx];
            const content = f.content;
            pickedByName.set(folded, { name, kind: "document", content });
          }
        };
        const rows: FolderImportPreviewPayload["rows"] = files.map((f, i) => {
          const ext = f.name.toLowerCase().split(".").pop() ?? "";
          const base = ext.length > 0 ? f.name.slice(0, f.name.length - ext.length - 1) : f.name;
          if (ext !== "md" && ext !== "txt") {
            return { index: i, name: f.name, size: f.content.length, status: "cantImport", reason: "unsupported", kind: "", entryName: "", choices: [], default: "" };
          }
          if (f.content === "") {
            return { index: i, name: f.name, size: 0, status: "cantImport", reason: "empty", kind: "", entryName: "", choices: [], default: "" };
          }
          /* A Clavis header (a leading --- block carrying a type: key)
             must be one Clavis understands — the §213 edge: "type: note"
             and friends are Can't import, never silently a document. A ---
             block with NO type: key is Obsidian-style front matter: the
             whole text, front matter included, is a plain document. */
          if (ext === "md" && f.content.startsWith("---\n")) {
            const close = f.content.indexOf("\n---", 4);
            const headerBlock = close === -1 ? "" : f.content.slice(4, close);
            const hasType = /^type:/m.test(headerBlock);
            const type = hasType ? (headerBlock.match(/^type:\s*(.*)$/m)?.[1] ?? "").trim() : "";
            if (hasType && (type === "" || (type !== "item" && type !== "group"))) {
              return { index: i, name: f.name, size: f.content.length, status: "cantImport", reason: "brokenHeader", kind: "", entryName: "", choices: [], default: "" };
            }
          }
          if (f.content.includes("\u0000") || f.content.includes("\uFFFD")) {
            return { index: i, name: f.name, size: f.content.length, status: "cantImport", reason: "notText", kind: "", entryName: "", choices: [], default: "" };
          }
          const entryName = base.trim();
          /* The engine's twin rule (classifyFolderImportLocked): a live ITEM
             with the name, then a live GROUP, then an earlier PICKED file
             with the name — the reviewer's finding 3: the fake saw groups
             only, so the item twin (existingNotDocument) and the picked
             twin (twinIsPicked) were unreachable in the live walk. */
          const twinItem = vault.state.data.items.find(
            (it) => !it.deletedAt && it.categoryId === folder.id && it.name.toLowerCase() === entryName.toLowerCase(),
          );
          const twin = vault.state.data.groups.find(
            (g) => !g.deletedAt && g.categoryId === folder.id && g.name.toLowerCase() === entryName.toLowerCase(),
          );
          const pickedTwin = pickedByName.get(entryName.toLowerCase());
          if (!twinItem && !twin && !pickedTwin) {
            registerPicked(entryName, i);
            return { index: i, name: f.name, size: f.content.length, status: "new", kind: "document", entryName, choices: [], default: "" };
          }
          let reason: string, twinKind: string, twinName: string, twinIsPicked = false, twinDoc: string | undefined;
          if (twinItem) {
            reason = "existingNotDocument"; twinKind = "item"; twinName = twinItem.name;
          } else if (twin) {
            const twinIsDoc = twin.mode === "document";
            twinDoc = twinIsDoc ? (vault.docs.get(twin.id) ?? "") : undefined;
            reason = twinIsDoc ? (twinDoc === f.content ? "identical" : "differentText") : "existingNotDocument";
            twinKind = twinIsDoc ? "document" : "group"; twinName = twin.name;
          } else {
            reason = "identical"; twinKind = pickedTwin!.kind; twinName = pickedTwin!.name; twinIsPicked = true;
            twinDoc = pickedTwin!.content;
          }
          registerPicked(entryName, i);
          return {
            index: i, name: f.name, size: f.content.length, status: "duplicate", reason,
            kind: "document", entryName,
            existingKind: twinKind, existingName: twinName, twinIsPicked,
            choices: reason === "differentText" ? ["skip", "replace", "keepBoth"] : ["skip", "keepBoth"],
            default: reason === "identical" ? "skip" : "keepBoth",
          };
        });
        const preview = {
          rows,
          new: rows.filter((r) => r.status === "new").length,
          duplicates: rows.filter((r) => r.status === "duplicate").length,
          cantImport: rows.filter((r) => r.status === "cantImport").length,
        };
        return { ok: true, status: 200, preview };
      }
      case "importFolderApply": {
        const folder = vault.state.data.categories.find((c) => c.id === String(p.folderId ?? ""));
        if (!folder) return { ok: false, status: 404, error: "folder not found" };
        const files = (p.files as { name: string; content: string }[]) ?? [];
        const resolution = (p.resolution ?? {}) as { applyToAll?: boolean; choice?: string; perFile?: { index: number; choice: string }[] };
        const summary = { added: 0, replaced: 0, skipped: 0, cantImport: 0 };
        for (let i = 0; i < files.length; i++) {
          const f = files[i];
          const ext = f.name.toLowerCase().split(".").pop() ?? "";
          if (ext !== "md" && ext !== "txt" || f.content === "" || f.content.includes("\u0000") || f.content.includes("\uFFFD")) {
            summary.cantImport++;
            continue;
          }
          const entryName = (ext.length > 0 ? f.name.slice(0, f.name.length - ext.length - 1) : f.name).trim();
          /* Finding 4: a Clavis header (type: item) creates its ITEM, not a
             document — the reviewer's walk proved the fake landed it as a
             doc. Mirrors createFolderImportLocked's item branch. */
          const header = parseFakeClavisHeader(f.content);
          const twinItem = vault.state.data.items.find(
            (it) => !it.deletedAt && it.categoryId === folder.id && it.name.toLowerCase() === entryName.toLowerCase(),
          );
          const twin = vault.state.data.groups.find(
            (g) => !g.deletedAt && g.categoryId === folder.id && g.name.toLowerCase() === entryName.toLowerCase(),
          );
          if (!twinItem && !twin) {
            if (header?.type === "item") {
              const id = `fake-item-${vault.nextId++}`;
              vault.state.data.items.push({
                ...fakeItem({
                  id,
                  name: header.name !== "" ? header.name : entryName,
                  key: header.key,
                  categoryId: folder.id,
                  createdAt: now,
                  updatedAt: now,
                }),
                value: header.value,
              });
              vault.values.set(id, header.value);
              summary.added++;
              continue;
            }
            /* create: a new FAKE document group in the folder. */
            const id = `fake-doc-${vault.nextId++}`;
            vault.state.data.groups.push({
              id, name: entryName, categoryId: folder.id, tags: [], itemIds: [],
              mode: "document", isSecret: false,
              docChars: [...f.content].length, docLines: f.content.split("\n").length,
              pinned: false, useCount: 0, lastUsedAt: null,
              createdAt: now, updatedAt: now, deletedAt: null,
            });
            vault.docs.set(id, f.content);
            summary.added++;
            continue;
          }
          /* The engine's twin order: item first (existingNotDocument — skip
             or keep both only), then a group. */
          const twinIsItem = twinItem !== undefined;
          const twinIsDoc = !twinIsItem && twin !== undefined && twin.mode === "document";
          const twinDocText = twinIsDoc ? (vault.docs.get(twin!.id) ?? "") : "";
          const rowDefault = twinIsItem ? "keepBoth" : twinIsDoc ? (twinDocText === f.content ? "skip" : "keepBoth") : "keepBoth";
          const offered = twinIsItem || !twinIsDoc ? ["skip", "keepBoth"] : twinDocText === f.content ? ["skip", "keepBoth"] : ["skip", "replace", "keepBoth"];
          let choice = rowDefault;
          if (resolution.applyToAll && resolution.choice) choice = resolution.choice;
          const pf = resolution.perFile?.find((x) => x.index === i);
          if (pf) choice = pf.choice;
          /* Finding 2: a choice the row does not offer falls back to the
             ROW'S DEFAULT (the engine's folderImportVerb), never a blanket
             keepBoth — the reviewer's live proof: apply-to-all "Replace"
             over identical rows must answer "skipped 2", not "added 2". */
          if (!offered.includes(choice)) choice = rowDefault;
          if (choice === "skip") { summary.skipped++; continue; }
          if (choice === "replace" && twin) {
            vault.docs.set(twin.id, f.content);
            twin.docChars = [...f.content].length;
            twin.docLines = f.content.split("\n").length;
            twin.updatedAt = now;
            summary.replaced++;
            continue;
          }
          /* keep both: the first free numbered name. */
          let name2 = `${entryName} (2)`;
          const nameTaken = (n2: string): boolean =>
            vault.state.data.groups.some((g) => !g.deletedAt && g.categoryId === folder.id && g.name.toLowerCase() === n2.toLowerCase()) ||
            vault.state.data.items.some((it) => !it.deletedAt && it.categoryId === folder.id && it.name.toLowerCase() === n2.toLowerCase());
          for (let n = 2; nameTaken(name2); n++) {
            name2 = `${entryName} (${n})`;
          }
          if (twinIsItem) {
            /* keep-both against an ITEM creates the numbered ITEM (the
               engine's item branch). */
            const id = `fake-item-${vault.nextId++}`;
            vault.state.data.items.push({
              ...fakeItem({ id, name: name2, key: header?.key ?? "", categoryId: folder.id, createdAt: now, updatedAt: now }),
              value: header?.value ?? "",
            });
            vault.values.set(id, header?.value ?? "");
            summary.added++;
            continue;
          }
          const id = `fake-doc-${vault.nextId++}`;
          vault.state.data.groups.push({
            id, name: name2, categoryId: folder.id, tags: [], itemIds: [],
            mode: "document", isSecret: false,
            docChars: [...f.content].length, docLines: f.content.split("\n").length,
            pinned: false, useCount: 0, lastUsedAt: null,
            createdAt: now, updatedAt: now, deletedAt: null,
          });
          vault.docs.set(id, f.content);
          summary.added++;
        }
        publish();
        return { ok: true, status: 200, summary };
      }
      /* §71 W4 (v1.28.0): the manual verb, faked faithfully — a fresh
         "-manual" backup lands at the END of the harness's backup list
         (newest-last, like the real folder scan), the same-second rule
         bumps the name by one second, and publish carries the fresh list
         so the Settings section re-renders (the 3-recent window and the
         Show-all count move live). */
      case "backupNow": {
        const now = new Date();
        let name = `clavis-data-${stamp(now)}-manual.json`;
        while (vault.state.backups.some((b) => b.name === name)) {
          now.setSeconds(now.getSeconds() + 1);
          name = `clavis-data-${stamp(now)}-manual.json`;
        }
        vault.state.backups = [
          ...vault.state.backups,
          { name, takenAt: now.toISOString(), sizeBytes: 4096 },
        ];
        publish();
        return { ok: true, status: 200, backups: vault.state.backups };
      }
      case "contentMatches": {
        const words = String(p.query ?? "")
          .trim()
          .split(/\s+/)
          .filter((tok) => tok !== "" && !tok.startsWith("#") && !tok.startsWith("@"))
          .map((tok) => tok.toLowerCase());
        if (words.length === 0) return { ok: true, status: 200, ids: [] };
        /* S2 (2026-12-17): the token rule mirrors Go's ContentMatches —
           a word matches content as a token prefix, a whole run inside a
           larger token, or a segment walk for separator-bearing words;
           never the old unbounded cross-token scatter. Keep this mirror
           byte-equivalent with search.go. */
        const matches = (content: string): boolean => {
          const lower = content.toLowerCase();
          return words.every((w) => harnessTokenMatch(w, lower));
        };
        const ids: string[] = [];
        /* UX Round 3 S4 (U33): the snippet map mirrors Go's WIDENED
           answer — a bounded, harness-derived snippet for EVERY content
           hit (secret values, masked items and group document bodies
           included — the owner-ordered §134 widening; the window itself
           is unchanged). The derivation is content-token.ts's
           buildContentSnippet, the TS mirror of internal/search/
           snippet.go — keep the two equivalent. */
        const snippets: Record<string, { text: string; ranges: { start: number; end: number }[] }> = {};
        for (const it of vault.state.data.items) {
          if (it.deletedAt !== null) continue;
          const parts: string[] = [];
          const value = vault.values.get(it.id);
          if (value) parts.push(richPlainText(value));
          for (const f of vault.fields.get(it.id) ?? []) parts.push(f.value);
          if (parts.length === 0) continue;
          if (!matches(parts.join("\n"))) continue;
          ids.push(it.id);
          const sn = harnessBuildSnippet(parts.join("\n"), words);
          if (sn) snippets[it.id] = sn;
        }
        for (const g of vault.state.data.groups) {
          if (g.deletedAt !== null || g.mode !== "document") continue;
          const doc = vault.docs.get(g.id);
          if (!doc) continue;
          if (matches(doc)) {
            ids.push(g.id);
            /* S4: the group's snippet derives from the document's PLAIN
               text (the index keeps matching the raw doc — Go's split). */
            const sn = harnessBuildSnippet(richPlainText(doc), words);
            if (sn) snippets[g.id] = sn;
          }
        }
        return { ok: true, status: 200, ids, snippets };
      }
      default:
        return { ok: true, status: 200 };
    }
  }, [contentDelay]);

  /* §71 W4: the manual backup's filename stamp (YYYYMMDD-HHMMSS). */
  const stamp = (d: Date): string => {
    const p = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
  };

  const deleteEntry = useCallback(
    (kind: "item" | "group", id: string) => {
      void call("deleteEntry", { kind, id });
    },
    [call],
  );

  return (
    <>
      {!popupOnly && (
      <div className={maximized ? "clavis-desk-manager is-max" : "clavis-desk-manager"}>
        <div className="clavis-window-frame clavis-desk-frame">
          <Manager
            state={state}
            call={call}
            readOnly={false}
            filter={filter}
            setFilter={setFilter}
            query={query}
            setQuery={setQuery}
            selection={selection}
            setSelection={setSelection}
            creating={creating}
            setCreating={setCreating}
            onHide={() => undefined}
            deleteEntry={deleteEntry}
          />
        </div>
      </div>
      )}
      {/* S2: the Mini-mode mount — the real Popup palette against the same
          fake vault (the popup-root.tsx flow's fill-mode panel), with the
          harness's own controls bar. Rendered below the Manager in the
          same page so one screenshot can frame both, or alone at
          ?mode=popup for clean captures (S2, now true: the mode hides
          the Manager — the vault/call machinery stays shared). */}
      <HarnessPopupMount
        state={state}
        call={call}
        open={popupOpen}
        redactContent={redactContent}
        onToggleRedact={flipRedact}
        contentDelay={contentDelay}
        onContentDelay={setContentDelay}
        dark={state.data.settings.solidMode}
        onToggleDark={flipDark}
        onOpenManager={() => setPopupOpen(false)}
        onReopen={() => setPopupOpen(true)}
        managerOnly={managerOnly}
        showUpdateControls={!popupOnly}
        onSimulateUpdate={simulateUpdateProgress}
        onSimulateUpdateFailure={simulateUpdateFailure}
      />
      <Toaster position="bottom-center" duration={4000} />
    </>
  );
}

/** The Mini-mode mount's chrome (dev-only): the popup panel plus the
 *  harness controls — the scope toggle (the real setting) and the
 *  contentMatches delay slider (the race simulator). FAKE data only.
 *  S5: managerOnly (?mode=manager) skips the popup stage AND the
 *  popup-only controls — only the Dark toggle stays, so Manager tree
 *  captures are clean while the theme flip remains clickable. */
function HarnessPopupMount({
  state,
  call,
  open,
  redactContent,
  onToggleRedact,
  contentDelay,
  onContentDelay,
  dark,
  onToggleDark,
  onOpenManager,
  onReopen,
  managerOnly,
  showUpdateControls,
  onSimulateUpdate,
  onSimulateUpdateFailure,
}: {
  state: ClavisState;
  call: CallFn;
  open: boolean;
  redactContent: boolean;
  onToggleRedact: () => void;
  contentDelay: number;
  onContentDelay: (ms: number) => void;
  dark: boolean;
  onToggleDark: () => void;
  onOpenManager: () => void;
  onReopen: () => void;
  managerOnly: boolean;
  /* S4 (U13): the update-event simulators — shown whenever the Manager is
     mounted (the modal is Manager-level); hidden in ?mode=popup. */
  showUpdateControls: boolean;
  onSimulateUpdate: () => void;
  onSimulateUpdateFailure: () => void;
}) {
  const panel = managerOnly ? null : (
    <Popup
      open={open}
      onHide={onOpenManager}
      state={state}
      call={call}
      fill
      onOpenManagerNewItem={() => onOpenManager()}
      onOpenManager={onOpenManager}
      onOpenEntry={() => onOpenManager()}
      onReportSelection={() => undefined}
    />
  );
  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 80, pointerEvents: "none" }}>
      {!managerOnly ? (
      <div
        style={{
          position: "absolute",
          top: "50%",
          left: "50%",
          transform: "translate(-50%, -50%)",
          pointerEvents: "auto",
        }}
      >
        {/* The desktop popup window is the panel itself (fill mode) — the
            desk recipe's square edges inside a fixed 440px-wide frame, with
            the panel owning its height (the real window auto-sizes to the
            rows; the harness frame just wraps whatever height it renders). */}
        <div
          data-clavis-harness-popup
          style={{ width: 440, borderRadius: "var(--radius-panel)", overflow: "hidden", position: "relative" }}
        >
          <div className="clavis-desk-popup" style={{ position: "relative", width: 440 }}>
            {panel}
          </div>
        </div>
      </div>
      ) : null}
      {/* The controls bar (harness chrome, never shipped): toggle + delay,
          anchored to the viewport BOTTOM, outside the centered stage — the
          popup's fixed panel owns the stage and the controls must never
          sit under it (the S2 re-shoot lesson: inside the holder they
          landed under the search field and were unclickable). */}
      <div
        className="clavis-window-frame"
        data-clavis-harness-controls
        style={{
          position: "absolute",
          bottom: "var(--space-4)",
          left: "50%",
          transform: "translateX(-50%)",
          width: 440,
          boxSizing: "border-box",
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          gap: "var(--space-3)",
          padding: "var(--space-2) var(--space-3)",
          fontSize: "var(--text-xs)",
          borderRadius: "var(--radius-panel)",
          pointerEvents: "auto",
        }}
      >
          {/* S5: the popup-only controls hide in ?mode=manager — the
              Manager capture needs only the theme flip (the popup's own
              scope/delay controls belong to its stage, which is skipped). */}
          {!managerOnly ? (
            <label style={{ display: "flex", alignItems: "center", gap: 6, cursor: "pointer" }}>
              <input type="checkbox" checked={redactContent} onChange={onToggleRedact} />
              Redact content from search
            </label>
          ) : null}
          <label style={{ display: "flex", alignItems: "center", gap: 6, cursor: "pointer" }}>
            <input type="checkbox" checked={dark} onChange={onToggleDark} />
            Dark
          </label>
          {showUpdateControls ? (
            <>
              <button type="button" onClick={onSimulateUpdate} title="Emit the clavis:update-progress stage stream (FAKE 1.31.0 → 9.9.9)">
                Simulate update
              </button>
              <button type="button" onClick={onSimulateUpdateFailure} title="Emit the failed stage — the modal's failure panel">
                Update: failed
              </button>
            </>
          ) : null}
          {!managerOnly ? (
            <>
              <label style={{ display: "flex", alignItems: "center", gap: 6 }}>
                contentMatches delay
                <input
                  type="range"
                  min={0}
                  max={2000}
                  step={100}
                  value={contentDelay}
                  onChange={(e) => onContentDelay(Number(e.target.value))}
                  style={{ width: 120 }}
                />
                <span style={{ width: 52 }}>{contentDelay} ms</span>
              </label>
              <button type="button" onClick={onReopen} style={{ marginLeft: "auto" }}>
                Reopen popup
              </button>
              {/* S2: the FAKE clipboard history's switch + capture controls
                  (dev-harness/clip-controls.tsx) — the live-update proof. */}
              <HarnessClipControls />
            </>
          ) : null}
      </div>
    </div>
  );
}

const mountPoint = document.getElementById("root");
if (mountPoint) {
  createRoot(mountPoint).render(
    /* The locale provider (§120) — the harness carries it too, so fa mode
       verifies in the browser round (dir/lang, Vazirmatn, the tree RTL). */
    <LocaleProvider>
      <HarnessRoot />
    </LocaleProvider>
  );
}
