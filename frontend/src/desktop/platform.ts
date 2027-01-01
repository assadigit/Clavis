/**
 * CLAVIS — desktop platform bridge: window controls, cross-window events,
 * folder import/export, native dialogs. Thin wrappers over Call.ByName.
 */
import { Call, Events } from "@wailsio/runtime";

export interface ImportedFile {
  name: string;
  content: string;
}

export const platform = {
  hidePopup(): void {
    void Call.ByName("main.Clavis.HidePopup");
  },
  setPopupSize(w: number, h: number): void {
    void Call.ByName("main.Clavis.SetPopupSize", w, h);
  },
  showManager(): void {
    void Call.ByName("main.Clavis.ShowManager");
  },
  hideManager(): void {
    void Call.ByName("main.Clavis.HideManager");
  },
  minimiseManager(): void {
    void Call.ByName("main.Clavis.MinimiseManager");
  },
  toggleMaximiseManager(): void {
    void Call.ByName("main.Clavis.ToggleMaximiseManager");
  },
  openDataFolder(): void {
    void Call.ByName("main.Clavis.OpenDataFolder");
  },
  async exportAllMarkdown(): Promise<{ ok: boolean; count?: number; canceled?: boolean; error?: string }> {
    return (await Call.ByName("main.Clavis.ExportAllMarkdown")) as {
      ok: boolean;
      count?: number;
      canceled?: boolean;
      error?: string;
    };
  },
  async pickImportFolder(): Promise<{ ok: boolean; files?: ImportedFile[]; canceled?: boolean; error?: string }> {
    return (await Call.ByName("main.Clavis.PickImportFolder")) as {
      ok: boolean;
      files?: ImportedFile[];
      canceled?: boolean;
      error?: string;
    };
  },
  managerNewItem(prefillName?: string): void {
    void Call.ByName("main.Clavis.ManagerNewItem", prefillName ?? "");
  },
  managerOpenEntry(kind: "item" | "group", id: string): void {
    void Call.ByName("main.Clavis.ManagerOpenEntry", kind, id);
  },
  /* ---- the vault verbs (v1.23.0, the vault round) ---- */
  /** The vault list + active vault + the one-time migration notice. The
   *  four write verbs ride the Manager's call() seam (Dispatch), so they
   *  have no platform bridges — only the boot-time list does. */
  async listVaults(): Promise<{
    ok: boolean;
    error?: string;
    vaults: { id: string; name: string }[];
    activeId: string;
    activeName: string;
    migrated: boolean;
  }> {
    return (await Call.ByName("main.Clavis.ListVaults")) as {
      ok: boolean;
      error?: string;
      vaults: { id: string; name: string }[];
      activeId: string;
      activeName: string;
      migrated: boolean;
    };
  },

  /* ---- self-update (DECISIONS.md §34) ---- */
  async checkUpdate(force: boolean): Promise<{
    ok: boolean;
    error?: string;
    current: string;
    latest: string;
    available: boolean;
    notes: string;
    url: string;
    mode: string;
    installable: boolean;
    checkedAt: string;
  }> {
    return (await Call.ByName("main.Clavis.CheckUpdate", force)) as {
      ok: boolean;
      error?: string;
      current: string;
      latest: string;
      available: boolean;
      notes: string;
      url: string;
      mode: string;
      installable: boolean;
      checkedAt: string;
    };
  },
  async installUpdate(): Promise<{ ok: boolean; error?: string; restarting?: boolean; mode?: string }> {
    return (await Call.ByName("main.Clavis.InstallUpdate")) as {
      ok: boolean;
      error?: string;
      restarting?: boolean;
      mode?: string;
    };
  },
  async openReleasePage(url: string): Promise<boolean> {
    return ((await Call.ByName("main.Clavis.OpenReleasePage", url)) as boolean) ?? false;
  },
  /** Go → JS events. */
  onPopupShown(cb: () => void): () => void {
    return Events.On("clavis:popup-shown", cb);
  },
  onPopupHidden(cb: () => void): () => void {
    return Events.On("clavis:popup-hidden", cb);
  },
  /* v1.3.2 cross-window sync: any dispatch that changed the vault is
     broadcast to every window (the Manager and the popup keep separate
     snapshots), and the Manager is told when it is shown again. */
  onDataChanged(cb: () => void): () => void {
    return Events.On("clavis:data-changed", cb);
  },
  onManagerShown(cb: () => void): () => void {
    return Events.On("clavis:manager-shown", cb);
  },
  onManagerNewItem(cb: (prefill: string) => void): () => void {
    return Events.On("clavis:manager-new-item", (e: { data: unknown }) => cb(String(e.data ?? "")));
  },
  onManagerOpenEntry(cb: (kind: string, id: string) => void): () => void {
    return Events.On("clavis:manager-open-entry", (e: { data: { kind?: string; id?: string } }) =>
      cb(String(e.data?.kind ?? "item"), String(e.data?.id ?? ""))
    );
  },
  onShortcutConflict(cb: (message: string) => void): () => void {
    return Events.On("clavis:shortcut-conflict", (e: { data: unknown }) => cb(String(e.data ?? "")));
  },
  /* The tray-stability round (step 6): the boot-conflict retry won — the
   * hotkey came back on its own after a dying predecessor let go. The
   * Manager dismisses its conflict banner (the conflict is over). */
  onShortcutRecovered(cb: () => void): () => void {
    return Events.On("clavis:shortcut-recovered", () => cb());
  },
  onUpdateProgress(cb: (p: { stage: string; pct: number; error?: string }) => void): () => void {
    return Events.On("clavis:update-progress", (e: { data: { stage?: string; pct?: number; error?: string } }) =>
      cb({
        stage: String(e.data?.stage ?? ""),
        pct: Number(e.data?.pct ?? 0),
        error: e.data?.error,
      })
    );
  },
  /** Open an http(s) link in the default browser (§40). Only http/https
   *  pass — the Go side validates the scheme again. */
  openUrl(url: string): void {
    void Call.ByName("main.Clavis.OpenURL", url);
  },
  /* ---- the security protocol (docs/specs/security-protocol.md) ----
   * The lock's verbs ride the call() seam (Dispatch) except the shell's
   * own dialogs; passwords cross ARGUMENTS ONLY — never a log, never an
   * event payload. */
  async exportEncrypted(password: string): Promise<{ ok: boolean; savedPath?: string; canceled?: boolean; error?: string }> {
    return (await Call.ByName("main.Clavis.ExportEncrypted", password)) as {
      ok: boolean;
      savedPath?: string;
      canceled?: boolean;
      error?: string;
    };
  },
  async generateEncryptedPassword(): Promise<{ ok: boolean; password?: string; error?: string }> {
    return (await Call.ByName("main.Clavis.GenerateEncryptedPassword")) as {
      ok: boolean;
      password?: string;
      error?: string;
    };
  },
  async decryptEncryptedBackup(contentB64: string, password: string): Promise<{ ok: boolean; json?: string; notEncrypted?: boolean; error?: string }> {
    return (await Call.ByName("main.Clavis.DecryptEncryptedBackup", contentB64, password)) as {
      ok: boolean;
      json?: string;
      notEncrypted?: boolean;
      error?: string;
    };
  },
  /* ---- the at-rest vault encryption (docs/specs/at-rest-vault-
   * encryption.md §4, S2) ----
   * The recovery key file's save through the shell's save dialog: the
   * file's BYTES cross as base64 (DECISIONS §201 — binary never rides a
   * JSON/string argument; the Go binding decodes and writes them to the
   * dialog's path). The password never rides this seam at all. */
  async saveVaultRecoveryFile(contentB64: string): Promise<{ ok: boolean; savedPath?: string; canceled?: boolean; error?: string }> {
    return (await Call.ByName("main.Clavis.SaveVaultRecoveryFile", contentB64)) as {
      ok: boolean;
      savedPath?: string;
      canceled?: boolean;
      error?: string;
    };
  },
  /** The lock's cross-window broadcast pair: Go emits clavis:locked /
   * clavis:unlocked when the runtime lock flips through any path (the
   * unlock, the idle re-lock, the manual button). */
  onLocked(cb: () => void): () => void {
    return Events.On("clavis:locked", () => cb());
  },
  onUnlocked(cb: () => void): () => void {
    return Events.On("clavis:unlocked", () => cb());
  },
  /** The clipboard history's event (docs/specs/clipboard-history.md, S1):
   *  Go emits it on every list change and every switch change; the payload
   *  is the switch state only — a window that lists re-fetches through
   *  clipHistoryGet. Nothing textual ever rides it. */
  onClipHistoryChanged(cb: (p: { enabled: boolean | undefined }) => void): () => void {
    return Events.On("clavis:cliphistory-changed", (e: { data: { enabled?: boolean } }) =>
      cb({ enabled: typeof e.data?.enabled === "boolean" ? e.data.enabled : undefined }),
    );
  },
  onUpdateAvailable(cb: (a: { current: string; latest: string; url: string; notes: string }) => void): () => void {
    return Events.On("clavis:update-available", (e: { data: { current?: string; latest?: string; url?: string; notes?: string } }) =>
      cb({
        current: String(e.data?.current ?? ""),
        latest: String(e.data?.latest ?? ""),
        url: String(e.data?.url ?? ""),
        notes: String(e.data?.notes ?? ""),
      })
    );
  },
};
