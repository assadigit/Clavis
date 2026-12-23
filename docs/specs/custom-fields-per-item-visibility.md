# Spec — custom fields + per-item visibility + learning the §88 icon (v1.17.0, Phase 2.5 desktop)

> Agents: read AGENTS.md in the repo root first, and follow it for this whole task.

Status: **RELEASED — v1.17.0 is live: the repo went public at the owner's direction (public-repo Actions are free, clearing the account billing block), the blocked Release + CI runs re-ran green, and both artifacts are published and verified (see HANDOFF).** The owner answered all five design
questions as recommended (recorded in the Clavis-mobile repo, its DECISIONS
§115–§116, with its two collapsed specs `docs/specs/custom-fields.md` and
`docs/specs/per-item-visibility.md` and the audit
`docs/audits/2026-12-03-phase-2.5-vault-models.md` — read-only reference,
re-cloned with the PAT). This spec is THIS repo's own translation of that
landed design (AGENTS §3): the desktop implementation plan plus the
implementation-level decisions that surfaced while building it. Release:
**v1.17.0**, the lockstep pair with mobile v0.14.0 / versionCode 15.

## Goal

1. **Custom fields on items** — ordered `name → value` pairs the owner adds
   per item (the postal-code case: an item whose whole point is
   "Postal code" → "4656757", and items that need fields the fixed
   Name/Value/Key/Note shape never had).
2. **Per-item visibility** — a vault-stored, per-item choice of how visible
   the item's VALUE is inside the app: **masked** (today's rules, the
   default), **partial** (the last-4 hint), or **full** (the value shown in
   the open). "Not all data are sensitive."
3. **Learn the mobile's §88 `icon` field (Item + Group)** — the desktop at
   v1.16.0 strips the phone's icons on every re-save; v1.17.0 stops that
   (one release fixes the fields sequencing AND the icon hazard).

## Owner decisions this builds on (mobile §116, all as recommended)

- **Q1=A** additive `omitempty` fields on Item; `schemaVersion` stays 1;
  untouched vaults stay byte-identical (D3 keeps its letter).
- **Q2=A** the lockstep window: desktop v1.17.0 and mobile v0.14.0 ship
  before any fields-carrying vault crosses devices; the desktop release
  that learns `fields` + `visibility` learns `icon` in the same version.
- **Q3=A** visibility is vault-stored, per item (`"partial" | "full"`,
  omitempty; absent = today's behavior).
- **Q4=A** the editor UI: a "Custom fields" section (name/value/remove rows,
  "+ Add field") + the three-way visibility control; `showLast4` stays the
  master gate for the partial hint; the postal-code case needs no extra
  mechanism (Name + Value + empty Key; the Key row stays where it is).
- **Q5=A** field VALUES are secret-class in the state envelope (state
  carries `fieldsCount` + field NAMES only; the editor's on-demand read
  returns the item's value + its fields), with the one owner-chosen
  exception: an item marked visibility-`full` carries its value in state
  (the §0.9.4-amendment, spelled into this repo's SPEC §5.2). Copy
  semantics: group dotenv copy gains `FIELDNAME=value` lines (uppercase,
  `_2` dedupe, empty name → `FIELD`); markdown export gains one
  `field.<name>: <value>` header line per field (import tolerates
  absence); Item Copy stays exactly "copy the value".

## Scope

- Go: model (CustomField, Item.Fields/Visibility/Icon, Group.Icon),
  normalize, the redaction envelope (service), getValue, dispatch wiring
  (createItem/updateItem/splitItemForGroup/createItemInGroup), the group
  dotenv copy block, markdown export/import, the search index.
- Frontend: types, the item editor (both presentations — they are one
  component), ValueField, row previews (popup rows, group member rows),
  the search index, the manager/popup wiring that feeds them.
- Docs + the five version places + the release tag.

## Out of scope

- Custom fields on groups; per-FIELD visibility (the +1 was not invoked —
  visibility governs the item's value; field values are always
  secret-class in state, even for full-visibility items).
- A desktop icon PICKER or icon display: v1.17.0 *learns* the §88 field
  (load + carry + re-save, never strip); picking and showing icons stays
  the mobile's surface. Display on the desktop can be a later ask.
- Any copy-behavior change: visibility never changes WHAT is copied, and
  `isSecret` keeps driving the clipboard-privacy verdict (a full-visibility
  secret still gets the §5.2 exclusion formats).
- A schemaVersion bump, sync, network, permissions — untouched.

## Vault format (byte-exact rules)

Item gains (declaration order matters — the JSON keys emit in struct order
and the mobile port mirrors this order):

```
id, name, icon?, key, value, note, categoryId, tags, isSecret, shared?,
fields?, visibility?, pinned, useCount, lastUsedAt, createdAt, updatedAt, deletedAt
```

- `icon string  json:"icon,omitempty"` — the mobile's shipped position
  (after `name`), so a phone-written vault re-saved here stays
  byte-identical.
- `fields []CustomField json:"fields,omitempty"` — `CustomField{Name
  string json:"name"; Value string json:"value"}`, insertion order,
  duplicate names allowed (the dotenv dedupe applies at copy time, not
  storage time — the `key` philosophy).
- `visibility string json:"visibility,omitempty"` — exactly `"partial"` or
  `"full"`; absent/anything else = masked (today's behavior). Normalize
  coerces unknown values to "".

Group gains `icon` after `name` (same rules). `schemaVersion` stays 1;
vaults without the new keys stay byte-identical through load+save
(both were verified by round-trip tests before this release).

## The redaction envelope (SPEC §5.2 amendment — the §0.9.4 rule in this repo's terms)

State snapshots still carry no values and no documents, with two spelled
amendments (both owner-chosen, mobile §116.5):

1. **Field values are secret-class**: an item's state view carries its
   field NAMES (metadata, like `name`/`key`/`note`) and a `fieldsCount`,
   never the field values — a leaked snapshot (log, screenshot, heap dump)
   carries no field data. The editor's once-per-mount on-demand read
   (`getValue`) grows to return the item's value AND its fields.
2. **The full-visibility exception**: an item marked `visibility: "full"`
   carries its value in state ("values never cross in state, except items
   the owner marked full-visibility"). `valueLast4` stays "" for full
   items (the value itself is there); `partial` and default items keep
   today's computation (last 4 UTF-16 units, only when `showLast4` is on
   and the value is ≥ 12 units).

The invariant is testable: a state snapshot's item values are `""` OR the
item is visibility-full; no state item ever carries a field value.

## Display rules (every in-app surface)

- **Rows (popup, list previews where shown):** `full` → the value itself
  (truncated by the row); `partial` → the masked preview with the gated
  last-4 hint (dots when the master gate is off); absent/`masked` →
  today's rule (`isSecret ? dots+hint : nothing`).
- **Group member rows:** same levels — `full` shows the value line without
  a reveal fetch (state carries it; the reveal button hides), `partial`
  shows dots + the gated hint.
- **The editor's value field:** partial or full relax the masked+reveal
  default for secrets (one rule with the mobile's §96 plaintext editor);
  masked keeps today's behavior.
- `showLast4` stays the master gate for every hint; off = no hints
  anywhere.

## Copy semantics

- **Item Copy** — unchanged (the value, exactly).
- **Group dotenv copy (Copy + the manual-copy fallback)** — each member's
  own `KEY=value` line followed by its field lines `FIELDNAME=value`:
  the field name through the AutoKey transformation (uppercase, symbols →
  underscores) with an **empty fallback of `FIELD`** (a field literally
  named "key" still maps to `KEY` — the fallback applies only when the
  transformed name is empty); the WHOLE block (member keys + field keys,
  in order) dedupes through the one `_2` suffix rule, first come first
  served. `lineCount` reports the total emitted lines.
- **Group .txt / group .md exports** — the plain member block, unchanged:
  the file formats are archival and their importers would misread field
  lines as members. (Decision below.)
- **Item .md export** — one `field.<name>: <value>` header line per field,
  after `secret:`, in field order. Values containing a newline, quote,
  backslash or edge whitespace are written dotenv-quoted (the existing
  quoting rule) so they round-trip. **Import** reads `field.*` header
  lines back (order preserved, name case preserved — collected during the
  header walk, not through the lowercasing map), tolerates their absence
  (old exports), and ignores them when the type is not `item`. Known
  limit: a field NAME containing `:` does not round-trip through `.md`
  (the JSON backup does); duplicate field names keep both lines and
  import back in order.

## Search

Field NAMES join the matchable fields (prefix and fuzzy-subsequence, like
`note`), on both the Go and the TS side. Field VALUES are never matched —
the values-never-matched rule extends to them.

## Implementation-level decisions surfaced while building (mine, cheap/reversible, recorded)

1. **Struct positions** as spelled above — icon mirrors the mobile's
   shipped position (byte-compat for phone-written vaults); fields +
   visibility sit after `shared` (the era pattern: v1.6.0's addition,
   then v1.17.0's). The mobile port session mirrors this order.
2. **Envelope shape:** `fields: [{name}]` (a name-only shadow of the
   embedded slice — same mechanism as the `value` shadow) plus
   `fieldsCount`. Redundant with `len(fields)` but it is the shape the
   collapsed spec names; the mobile port mirrors it.
3. **getValue stays one action** (`{"ok":true,"value":…,"fields":[…]}`) —
   the editor's single round trip, the same action name the mobile's T3
   fetch grows.
4. **Patch semantics:** `fields` present = replace (`[]` = clear),
   absent = unchanged; `visibility` present = set (`""` = clear back to
   masked), absent = unchanged — the `icon: ""` clear-key precedent.
5. **Field-key rule:** `FieldKey(name)` = the AutoKey transformation with
   the `FIELD` empty fallback (AutoKey itself keeps `KEY` — a field named
   "key" must not become "FIELD").
6. **Field rows with no name AND no value are dropped on save** (the
   editor's "+ Add field" affordance makes empty rows easy to leave
   behind; the backend re-cleans defensively).
7. **The .txt/.md group exports stay field-free** (above) — the
   interactive copy is the convenience path; the lossless paths are the
   item `.md` and the JSON backup.
8. **Undo/delete snapshots deep-copy the Fields slice** (the Tags
   precedent), and Split/Duplicate copies get their own backing arrays.
9. **The desktop does not render icons in v1.17.0** — preserve, carry in
   state, never strip; no picker, no display (out of scope, above).

## Step-by-step plan

1. **M1 model + normalize** (this repo's format): CustomField, the three
   Item fields, Group.Icon, normalize coercion, byte-identity tests.
2. **M2 envelope:** redactState (fields shadow, fieldsCount, the
   full-visibility exception), ItemValueFields + getValue, dispatch
   wiring, envelope-invariant tests.
3. **M3 copy/markdown:** FieldKey + the field-bearing copy block, Copy /
   GroupCopyText, item .md export/import with `field.*` lines, tests.
4. **M4 search:** field names into the Go and TS indexes, tests.
5. **M5 editor + consumers:** types, the Custom fields section, the
   three-way visibility control, ValueField relaxation, row previews
   (popup, member rows), the dirty guard's fields/visibility comparison,
   vitest suite, a dev-harness browser round.
6. **M6 docs + release:** SPEC §4.2/§5.2/§5.4 amendments, DECISIONS §59,
   CHANGELOG, HANDOFF, BUILD_LOG, the five version places, tag v1.17.0,
   verify the release artifacts.

## Done-criteria checklist

- [x] Old vaults (no fields/visibility/icon) load+save byte-identical.
- [x] A fields+visibility+icon vault round-trips through load+save
      byte-exact; the mobile's icon position is honored.
- [x] The envelope invariant holds, tested: no field values in state;
      values only for full-visibility items; names + fieldsCount cross.
- [x] The editor: Custom fields section (add/edit/remove rows) + the
      three-way control in both presentations; the dirty guard compares
      fields by sequence equality; Enter still saves.
- [x] Search matches field names on both sides; field values never match.
- [x] Group copy emits the field lines (FIELD/_2/dedupe rules); Item Copy
      unchanged; markdown export/import round-trips fields and tolerates
      their absence.
- [x] Every in-app surface honors the level (popup rows, member rows,
      editor); `showLast4` stays the master gate.
- [x] All gates green: gofmt, go vet (host + GOOS=windows), go test
      ./internal/..., frontend tsc + vitest + lint:tokens + check:contrast.
- [x] Docs updated (SPEC, DECISIONS §59, CHANGELOG, HANDOFF, BUILD_LOG);
      v1.17.0 stamped in all five places; tagged; release artifacts
      verified. Pushed (D48-style standing approval).
