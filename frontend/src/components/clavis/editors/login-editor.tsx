/**
 * CLAVIS — the "New → Add Login" mode (the owner's round-7 sketch,
 * 2026-12-23): a login-shaped create form — item details (name, folder),
 * a login-credentials box (username, password, authenticator key optional),
 * website rows with add, additional options, and notes.
 *
 * Storage shape (no schema change, §4.2's lenient-loading world): the login
 * rides the EXISTING item model — the password lands in `value` (masked,
 * the vault's own secret class), the username + authenticator key + website
 * rows land as named custom fields (`fields`, the §59 name+value pairs that
 * already round-trip through getValue/createItem), and the note rides
 * `note`. A login created here opens in the ordinary item editor like any
 * other credential — one model, one editor, the login form is only a
 * friendlier door into it.
 */
import { useState } from "react";
import { KeyRound, Link2, Plus, Trash2 } from "lucide-react";
import { Btn, CategorySelect, FieldHint, FieldLabel, TextInput, Toggle } from "../ui-bits";
import { EntryTile } from "../icons";
import { EntryIconPicker } from "./entry-icon-picker";
import { useStrings } from "@/lib/clavis/i18n";
import type { ClavisState, CustomField } from "@/lib/clavis/types";
import type { CallFn } from "@/lib/clavis/client";
import type { Selection } from "../app-types";

interface LoginEditorProps {
  state: ClavisState;
  call: CallFn;
  readOnly: boolean;
  /** Prefilled name (a popup create path can hand one in). */
  prefillName?: string;
  onDone: (sel: Selection) => void;
  onCancel: () => void;
}

/** One website row (the owner's sketch: "[ ] add website" — one field, add
 *  grows the list). */
interface Site {
  url: string;
}

const FIELD_USERNAME = "Username";
const FIELD_AUTH = "Authenticator key";

export function LoginEditor({ state, call, readOnly, prefillName, onDone, onCancel }: LoginEditorProps) {
  const t = useStrings();
  const [name, setName] = useState(prefillName ?? "");
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [authKey, setAuthKey] = useState("");
  const [sites, setSites] = useState<Site[]>([{ url: "" }]);
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  /* The brand icon pack round: the login editor's own glyph draft — the
   *  unified picker's pick lands here and rides createItem (the headline
   *  goal: pick the Gmail icon for a Gmail login). */
  const [icon, setIcon] = useState("");
  const [iconName, setIconName] = useState("");
  const [iconPickerOpen, setIconPickerOpen] = useState(false);
  /* The panel seeds on the ICON kind + the Brands tab while NO glyph is set
   *  (the one-click path the owner described); an existing brand/lucide
   *  iconName seeds icon naturally; an emoji seeds emoji. */
  const seedIconKind = icon === "" && iconName === "";

  const valid = name.trim() !== "";

  async function save() {
    if (!valid || saving) return;
    setSaving(true);
    /* The custom fields carry the non-secret login parts; the password
       rides `value` — the one masked secret. Empty rows never land. */
    const fields: CustomField[] = [];
    if (username.trim() !== "") fields.push({ name: FIELD_USERNAME, value: username.trim() });
    for (const s of sites) {
      if (s.url.trim() !== "") fields.push({ name: "Website", value: s.url.trim() });
    }
    if (authKey.trim() !== "") fields.push({ name: FIELD_AUTH, value: authKey.trim() });
    const res = await call("createItem", {
      input: {
        name: name.trim(),
        key: "",
        value: password,
        note,
        categoryId,
        tags: [] as string[],
        shared: false,
        pinned: false,
        fields,
        visibility: "",
        icon,
        iconName,
        isSecret: true,
      },
    });
    setSaving(false);
    if (res.ok && res.id) {
      onDone({ kind: "item", id: res.id });
      return;
    }
    /* a failed create keeps the draft — the owner loses nothing they typed */
  }

  return (
    <div className="clavis-scroll flex flex-col" style={{ gap: "var(--space-3)", padding: "var(--space-4)", overflowY: "auto" }}>
      {/* ---- item details ---- */}
      <section className="flex flex-col" style={{ gap: "var(--space-2)" }} aria-label={t.loginEditor.detailsAria}>
        <div className="flex flex-col" style={{ gap: "var(--space-1)" }}>
          <div className="flex items-center" style={{ gap: "var(--space-3)" }}>
            {/* The brand icon pack round: the picker trigger beside the Name
                field. The trigger IS the live preview — it renders the draft's
                CURRENT glyph (brand → lucide → emoji → the Key type glyph), so
                a picked Gmail shows in the form immediately. UX Round 17 D1:
                the tile rides the xl 98px preview seat (one seat, one size
                across every editor), so it leads the label + field stack the
                way the inline editors' heading tiles do. */}
            <button
              type="button"
              className="clavis-btn clavis-btn-ghost clavis-focusable clavis-btn-bare"
              onClick={() => setIconPickerOpen((v) => !v)}
              disabled={readOnly || saving}
              aria-label={t.editorFields.icon}
              title={t.editorFields.iconPickHint}
              style={{ padding: 0, flexShrink: 0, lineHeight: 0 }}
            >
              <EntryTile kind="item" isSecret xl icon={icon} iconName={iconName} />
            </button>
            <div className="flex flex-col" style={{ gap: "var(--space-1)", flex: "1 1 auto", minWidth: 0 }}>
              <FieldLabel htmlFor="clavis-login-name">{t.loginEditor.name}</FieldLabel>
              <TextInput
                id="clavis-login-name"
                value={name}
                disabled={readOnly || saving}
                dir="auto"
                autoFocus
                placeholder={t.loginEditor.namePlaceholder}
                style={{ width: "100%" }}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
          </div>
          {iconPickerOpen ? (
            <div className="flex flex-col" style={{ gap: "var(--space-2)" }}>
              <EntryIconPicker
                initialKind={iconName !== "" || seedIconKind ? "icon" : "emoji"}
                seedBrands
                onPickEmoji={(emoji) => {
                  setIcon(emoji);
                  setIconName("");
                  setIconPickerOpen(false);
                }}
                onPickIcon={(name2) => {
                  setIconName(name2);
                  setIcon("");
                  setIconPickerOpen(false);
                }}
                onClear={() => {
                  setIcon("");
                  setIconName("");
                  setIconPickerOpen(false);
                }}
              />
            </div>
          ) : null}
        </div>
        <div className="flex flex-col" style={{ gap: "var(--space-1)" }}>
          <FieldLabel htmlFor="clavis-login-folder">{t.loginEditor.folder}</FieldLabel>
          <CategorySelect
            categoryId={categoryId}
            onChange={(id) => setCategoryId(id)}
            categories={state.data.categories}
            call={call}
            disabled={readOnly || saving}
          />
        </div>
      </section>

      {/* ---- login credentials box ---- */}
      <section
        className="glass-row flex flex-col"
        style={{ gap: "var(--space-2)", padding: "var(--space-3)" }}
        aria-label={t.loginEditor.credentialsAria}
      >
        <div className="flex items-center" style={{ gap: "var(--space-2)" }}>
          <KeyRound size={16} style={{ color: "var(--brand-foreground)", flexShrink: 0 }} />
          <FieldLabel>{t.loginEditor.credentials}</FieldLabel>
        </div>
        <div className="flex flex-col" style={{ gap: "var(--space-1)" }}>
          <FieldLabel htmlFor="clavis-login-username">{t.loginEditor.username}</FieldLabel>
          <TextInput
            id="clavis-login-username"
            value={username}
            disabled={readOnly || saving}
            dir="auto"
            placeholder={t.loginEditor.usernamePlaceholder}
            onChange={(e) => setUsername(e.target.value)}
          />
        </div>
        <div className="flex flex-col" style={{ gap: "var(--space-1)" }}>
          <FieldLabel htmlFor="clavis-login-password">{t.loginEditor.password}</FieldLabel>
          <TextInput
            id="clavis-login-password"
            value={password}
            disabled={readOnly || saving}
            type="password"
            placeholder={t.loginEditor.passwordPlaceholder}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
        <div className="flex flex-col" style={{ gap: "var(--space-1)" }}>
          <FieldLabel htmlFor="clavis-login-auth">{t.loginEditor.authKey}</FieldLabel>
          <TextInput
            id="clavis-login-auth"
            value={authKey}
            disabled={readOnly || saving}
            dir="auto"
            placeholder={t.loginEditor.authKeyPlaceholder}
            onChange={(e) => setAuthKey(e.target.value)}
          />
        </div>
        <FieldHint>{t.loginEditor.authKeyNote}</FieldHint>
      </section>

      {/* ---- website rows ---- */}
      <section className="flex flex-col" style={{ gap: "var(--space-2)" }} aria-label={t.loginEditor.websiteAria}>
        <FieldLabel>{t.loginEditor.website}</FieldLabel>
        {sites.map((s, i) => (
          <div key={i} className="flex items-center" style={{ gap: "var(--space-2)" }}>
            <TextInput
              value={s.url}
              disabled={readOnly || saving}
              dir="auto"
              inputMode="url"
              placeholder={t.loginEditor.websitePlaceholder}
              aria-label={t.loginEditor.websiteAriaRow(i + 1)}
              style={{ flex: "1 1 auto", minWidth: 0 }}
              onChange={(e) =>
                setSites((rows) => {
                  const next = [...rows];
                  next[i] = { url: e.target.value };
                  return next;
                })
              }
            />
            {sites.length > 1 ? (
              /* UX Round 11: the bordered icon-only family is the rounded
                 square (clavis-btn-icon + the row-action compact padding). */
              <Btn
                variant="ghost"
                icon={Trash2}
                disabled={readOnly || saving}
                aria-label={t.loginEditor.removeWebsiteAria(i + 1)}
                onClick={() => setSites((rows) => rows.filter((_, j) => j !== i))}
                className="clavis-btn-icon"
                style={{ padding: "var(--space-1)" }}
              />
            ) : null}
          </div>
        ))}
        <Btn
          variant="glass"
          icon={Plus}
          label={t.loginEditor.addWebsite}
          disabled={readOnly || saving}
          onClick={() => setSites((rows) => [...rows, { url: "" }])}
        />
      </section>

      {/* ---- additional options ---- */}
      <section className="flex flex-col" style={{ gap: "var(--space-2)" }} aria-label={t.loginEditor.optionsAria}>
        <FieldLabel>{t.loginEditor.options}</FieldLabel>
        <Toggle
          checked={note !== ""}
          label={t.loginEditor.noteToggle}
          onChange={(next) => setNote(next ? " " : "")}
          disabled={readOnly || saving}
        />
        {note !== "" ? (
          <TextInput
            value={note.trim() === "" ? "" : note}
            disabled={readOnly || saving}
            dir="auto"
            placeholder={t.loginEditor.notePlaceholder}
            aria-label={t.loginEditor.noteAria}
            onChange={(e) => setNote(e.target.value)}
          />
        ) : null}
      </section>

      <footer className="flex flex-nowrap items-center" style={{ gap: "var(--space-2)", position: "sticky", bottom: "0", marginInline: "calc(-1 * var(--space-4))", paddingInline: "var(--space-4)", paddingTop: "var(--space-3)", paddingBottom: "var(--space-3)", borderTop: "1px solid var(--border-default)", background: "var(--surface-list)" }}>
        <Btn
          variant="success"
          icon={KeyRound}
          label={saving ? t.common.saving : t.loginEditor.save}
          disabled={!valid || readOnly || saving}
          onClick={() => void save()}
        />
        <Btn variant="ghost" label={t.common.cancel} disabled={saving} onClick={onCancel} />
        <span className="t-muted flex-1" style={{ fontSize: "var(--text-xs)", textAlign: "end", minWidth: 0, display: "flex", alignItems: "center", justifyContent: "flex-end", gap: "var(--space-1)" }}>
          <Link2 size={16} style={{ flexShrink: 0 }} />
          {t.loginEditor.savesNote}
        </span>
      </footer>
    </div>
  );
}
