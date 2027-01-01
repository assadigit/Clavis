/**
 * CLAVIS — the at-rest vault encryption's frontend pins (docs/specs/
 * at-rest-vault-encryption.md, S2, the done criteria): the Security
 * tab's third card in BOTH states (Plaintext + the Seal CTA /
 * Sealed — this Windows account + the re-export + the unseal), the
 * seal choreography's write-down screen (the once-generated password
 * with its copy button and "store it now" warning) and its
 * save-then-commit step, the unseal confirm dialog, the key-loss
 * screen's own recovery flow (the recovery file + its password →
 * vaultRecover), and the §202 .cvx import fix (a binary read, the
 * magic sniffed on the raw bytes, the content crossing to Go as
 * base64 — plus the plaintext .json path staying f.text()).
 *
 * Fake data only; the call seam and the platform bridge are mocked
 * (the Go tables own the verbs' behavior; backupcrypto_test.go owns
 * the envelope).
 */
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { bytesToBase64 } from "@/lib/clavis/binary";
import { KeyLossScreen } from "./key-loss-screen";
import { SettingsView } from "./settings-view";
import { ImportFlows } from "./settings/import-flows";
import type { CallFn } from "@/lib/clavis/client";
import type { ClavisState } from "@/lib/clavis/types";

vi.mock("@wailsio/runtime", () => ({
  Call: { ByName: vi.fn(async () => ({})) },
  Events: { On: vi.fn(() => () => {}) },
}));

/* The platform seam, mocked where the flows touch it: the shell's
 * save dialog (SaveVaultRecoveryFile), the generated password, and
 * the reshaped .cvx read (base64 in, plaintext JSON out). */
const saveVaultRecoveryFile = vi.fn(
  async (_b64: string): Promise<{ ok: boolean; savedPath?: string; canceled?: boolean; error?: string }> => ({
    ok: true,
    savedPath: "C:\\fake\\clavis-recovery-key.cvx",
  }),
);
const generateEncryptedPassword = vi.fn(
  async (): Promise<{ ok: boolean; password?: string; error?: string }> => ({ ok: true, password: "fake-generated-pw-20ch" }),
);
const decryptEncryptedBackup = vi.fn(
  async (_b64: string, _pw: string): Promise<{ ok: boolean; json?: string; notEncrypted?: boolean; error?: string }> => ({
    ok: true,
    json: `{"schemaVersion":1,"items":[],"groups":[]}`,
  }),
);
vi.mock("@/desktop/platform", () => ({
  platform: {
    saveVaultRecoveryFile: (b64: string) => saveVaultRecoveryFile(b64),
    generateEncryptedPassword: () => generateEncryptedPassword(),
    decryptEncryptedBackup: (b64: string, pw: string) => decryptEncryptedBackup(b64, pw),
    /* S2: the Settings' Clipboard-history card listens to the event; the
       mock tracks the real module's surface SettingsView now touches. */
    onClipHistoryChanged: vi.fn(() => () => {}),
  },
}));

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));

/* A CLAVIS-ENC1-shaped file: the real ASCII magic over REAL BINARY —
 * bytes (0xFF/0x00) that a UTF-8 text read mangles into replacement
 * characters, the exact lossy-decode class §202 closes. */
const RECOVERY_BYTES = new Uint8Array([
  0x43, 0x4c, 0x41, 0x56, 0x49, 0x53, 0x2d, 0x45, 0x4e, 0x43, 0x31, 0x0a, // "CLAVIS-ENC1\n"
  0x7b, 0x22, 0x6b, 0x64, 0x66, 0x22, 0x7d, 0x0a, // a fake header line
  0xff, 0x00, 0xfe, 0x80, 0x9f, // real-binary ciphertext — never text-safe
]);

function state(overrides: Partial<ClavisState> = {}): ClavisState {
  return {
    data: {
      schemaVersion: 1,
      appVersion: "test",
      encryption: { enabled: false },
      settings: {
        shortcut: "Ctrl+Shift+Space",
        startWithWindows: false,
        solidMode: false,
        glassIntensity: 100,
        showLast4: true,
        managerBounds: null,
      },
      categories: [],
      items: [],
      groups: [],
    },
    backups: [],
    readOnly: false,
    readOnlyReason: null,
    recoveredNotice: null,
    dataDir: "C:\\fake\\data",
    appVersion: "test",
    osTransparency: true,
    vault: { id: "v", name: "Main" },
    vaults: [{ id: "v", name: "Main" }],
    ...overrides,
  };
}

/** The call seam mock: a per-action impl table over a recorded queue. */
function callFn(impl: (action: string, payload: Record<string, unknown>) => Record<string, unknown> = () => ({})) {
  const calls: { action: string; payload: Record<string, unknown> }[] = [];
  const fn = vi.fn(async (action: string, payload: Record<string, unknown> = {}) => {
    calls.push({ action, payload });
    return { ok: true, status: 200, ...impl(action, payload) };
  });
  return { call: fn as unknown as CallFn, calls };
}

beforeEach(() => {
  window.localStorage.clear();
  saveVaultRecoveryFile.mockClear();
  generateEncryptedPassword.mockClear();
  decryptEncryptedBackup.mockClear();
});
afterEach(() => {
  cleanup();
});

async function openSecurityTab(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole("tab", { name: "Security" }));
}

describe("the Security tab's third card (both states)", () => {
  it("a plaintext vault shows the state word and the Seal CTA", async () => {
    render(<SettingsView state={state()} call={callFn().call} readOnly={false} />);
    const user = userEvent.setup();
    await openSecurityTab(user);
    expect(screen.getByText("Vault encryption")).toBeTruthy();
    expect(screen.getByText("Plaintext")).toBeTruthy();
    expect(screen.getByRole("button", { name: /seal this vault/i })).toBeTruthy();
  });

  it("a sealed vault shows the Windows-account state, the re-export and the unseal", async () => {
    render(<SettingsView state={state({ vaultSealed: true })} call={callFn().call} readOnly={false} />);
    const user = userEvent.setup();
    await openSecurityTab(user);
    expect(screen.getByText("Sealed — this Windows account")).toBeTruthy();
    expect(screen.getByRole("button", { name: /export a new recovery key/i })).toBeTruthy();
    expect(screen.getByRole("button", { name: /decrypt back to plaintext/i })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /seal this vault/i })).toBeNull();
  });
});

describe("the seal flow (the two screens + the commit)", () => {
  const RECOVERY_B64 = "RkFLRS1DTFYtUkVDT1ZFUlk="; // opaque to the mock — the seam's bytes

  it("the write-down screen shows the once-generated password with its copy button and warning, then the save+commit choreography runs", async () => {
    const { call, calls } = callFn((action) => {
      if (action === "vaultSeal") return { recoveryFile: RECOVERY_B64, password: "fake-generated-pw-20ch", generated: true };
      if (action === "vaultSealCommit") return { sealed: true };
      return {};
    });
    render(<SettingsView state={state()} call={call} readOnly={false} />);
    const user = userEvent.setup();
    await openSecurityTab(user);
    await user.click(screen.getByRole("button", { name: /seal this vault/i }));

    /* Screen 1 — the password choice (scoped to the dialog: the
       encrypted-backup card carries its own generate button). */
    const modal = within(screen.getByRole("dialog", { name: "Seal this vault" }));
    await user.click(modal.getByRole("button", { name: /generate a strong password for me/i }));
    expect(calls.map((c) => c.action)).toContain("vaultSeal");
    expect(calls.find((c) => c.action === "vaultSeal")?.payload).toEqual({ generate: true });

    /* The write-down panel: the password ONCE, its copy button, and
       the store-it-now warning (the Data tab's exact UX). */
    expect(modal.getByText("Your recovery password — shown once")).toBeTruthy();
    expect(modal.getByText(/Copy it somewhere safe NOW/i)).toBeTruthy();
    expect(modal.getByText("fake-generated-pw-20ch")).toBeTruthy();
    expect(modal.getByRole("button", { name: /password copied!/i })).toBeTruthy();

    /* Screen 2 — the recovery file's save through the shell's save
       dialog, then the commit with the SAME base64 bytes (§201). */
    await user.click(modal.getByRole("button", { name: /save the recovery key file/i }));
    expect(saveVaultRecoveryFile).toHaveBeenCalledWith(RECOVERY_B64);
    expect(calls.map((c) => c.action)).toContain("vaultSealCommit");
    expect(calls.find((c) => c.action === "vaultSealCommit")?.payload).toEqual({ recoveryFile: RECOVERY_B64 });
    expect(toast.success).toHaveBeenCalledWith("The vault is sealed.");
  });

  it("a custom password seals without the password ever being shown, and commits after the save", async () => {
    const { call, calls } = callFn((action) => {
      if (action === "vaultSeal") return { recoveryFile: RECOVERY_B64 };
      if (action === "vaultSealCommit") return { sealed: true };
      return {};
    });
    render(<SettingsView state={state()} call={call} readOnly={false} />);
    const user = userEvent.setup();
    await openSecurityTab(user);
    await user.click(screen.getByRole("button", { name: /seal this vault/i }));

    const modal = within(screen.getByRole("dialog", { name: "Seal this vault" }));
    await user.type(modal.getByPlaceholderText("Recovery password"), "fake-custom-pw");
    await user.type(modal.getByPlaceholderText("Repeat the password"), "fake-custom-pw");
    await user.click(modal.getByRole("button", { name: /^seal this vault$/i }));
    expect(calls.find((c) => c.action === "vaultSeal")?.payload).toEqual({ password: "fake-custom-pw" });

    /* The custom write-down: the reminder, never the password. */
    expect(modal.getByText("The recovery key file will use your password")).toBeTruthy();
    expect(screen.queryByText("fake-custom-pw")).toBeNull();
    await user.click(modal.getByRole("button", { name: /save the recovery key file/i }));
    expect(calls.map((c) => c.action)).toContain("vaultSealCommit");
  });

  it("closing the modal with a pending seal discards it (vaultSealCancel); a canceled save dialog stays retryable", async () => {
    const { call, calls } = callFn((action) => {
      if (action === "vaultSeal") return { recoveryFile: RECOVERY_B64, password: "fake-generated-pw-20ch" };
      return {};
    });
    render(<SettingsView state={state()} call={call} readOnly={false} />);
    const user = userEvent.setup();
    await openSecurityTab(user);
    await user.click(screen.getByRole("button", { name: /seal this vault/i }));
    const modal = within(screen.getByRole("dialog", { name: "Seal this vault" }));
    await user.click(modal.getByRole("button", { name: /generate a strong password for me/i }));

    /* The save dialog canceled: the flow stays on the write-down
       screen — retryable, nothing committed. */
    saveVaultRecoveryFile.mockResolvedValueOnce({ ok: false, canceled: true });
    await user.click(modal.getByRole("button", { name: /save the recovery key file/i }));
    expect(calls.map((c) => c.action)).not.toContain("vaultSealCommit");
    expect(modal.getByText("fake-generated-pw-20ch")).toBeTruthy();

    /* Closing the modal (its own X) discards the pending seal. */
    await user.click(screen.getByRole("button", { name: "Close dialog" }));
    expect(calls.map((c) => c.action)).toContain("vaultSealCancel");
  });
});

describe("the recovery-key re-export (the sealed card's spare key)", () => {
  it("generate → vaultRecoveryKeyExport with the generated password → the write-down → the shell save", async () => {
    const RECOVERY_B64 = "UkVDT1ZFUlktU1BBUkU=";
    const { call, calls } = callFn((action) => {
      if (action === "vaultRecoveryKeyExport") return { recoveryFile: RECOVERY_B64 };
      return {};
    });
    render(<SettingsView state={state({ vaultSealed: true })} call={call} readOnly={false} />);
    const user = userEvent.setup();
    await openSecurityTab(user);
    await user.click(screen.getByRole("button", { name: /export a new recovery key/i }));

    const modal = within(screen.getByRole("dialog", { name: "Export a new recovery key" }));
    await user.click(modal.getByRole("button", { name: /generate a strong password for me/i }));
    expect(modal.getByText("Your recovery password — shown once")).toBeTruthy();
    expect(modal.getByText("fake-generated-pw-20ch")).toBeTruthy();

    /* The export rides the generated password (the FE composes generate
       + export over the two existing bindings — no new Go verb). */
    await user.click(modal.getByRole("button", { name: /export a new recovery key$/i }));
    expect(calls.find((c) => c.action === "vaultRecoveryKeyExport")?.payload).toEqual({ password: "fake-generated-pw-20ch" });

    /* The save through the shell's dialog — the same base64 seam. */
    await user.click(modal.getByRole("button", { name: /save the recovery key file/i }));
    expect(saveVaultRecoveryFile).toHaveBeenCalledWith(RECOVERY_B64);
    expect(toast.success).toHaveBeenCalledWith("Recovery key saved: clavis-recovery-key.cvx");
  });
});

describe("the unseal confirm dialog", () => {
  it("confirm dispatches vaultUnseal", async () => {
    const { call, calls } = callFn();
    render(<SettingsView state={state({ vaultSealed: true })} call={call} readOnly={false} />);
    const user = userEvent.setup();
    await openSecurityTab(user);
    await user.click(screen.getByRole("button", { name: /decrypt back to plaintext/i }));
    expect(screen.getByText("The vault file on disk becomes readable without Clavis. Keep the recovery key file — if you seal this vault again, a fresh recovery key is written and becomes the one that matters.")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: /yes, decrypt it/i }));
    expect(calls.map((c) => c.action)).toContain("vaultUnseal");
  });

  it("the dialog's Cancel never dispatches the verb", async () => {
    const { call, calls } = callFn();
    render(<SettingsView state={state({ vaultSealed: true })} call={call} readOnly={false} />);
    const user = userEvent.setup();
    await openSecurityTab(user);
    await user.click(screen.getByRole("button", { name: /decrypt back to plaintext/i }));
    await user.click(screen.getByRole("button", { name: /^cancel$/i }));
    expect(calls.map((c) => c.action)).not.toContain("vaultUnseal");
  });
});

describe("the key-loss screen (its own screen, never the corruption banner)", () => {
  it("renders the reason verbatim and runs the recovery flow: the file's bytes cross as base64", async () => {
    const { call, calls } = callFn();
    const { container } = render(
      <KeyLossScreen call={call} reason="This vault was sealed under a different Windows account or PC. Use your recovery key to open it." variant="manager" />,
    );
    const user = userEvent.setup();
    expect(screen.getByText(/use your recovery key to open it/i)).toBeTruthy();

    const input = container.querySelector('input[accept=".cvx"]') as HTMLInputElement;
    await user.upload(input, new File([RECOVERY_BYTES], "clavis-recovery-key.cvx"));
    expect(screen.getByText("clavis-recovery-key.cvx")).toBeTruthy();

    await user.type(screen.getByPlaceholderText("Recovery password"), "fake-recovery-pw");
    await user.click(screen.getByRole("button", { name: /open with the recovery key/i }));
    const recover = calls.find((c) => c.action === "vaultRecover");
    expect(recover?.payload).toEqual({ recoveryFile: bytesToBase64(RECOVERY_BYTES), password: "fake-recovery-pw" });
  });

  it("a failed recovery renders Go's refusal verbatim and stays", async () => {
    const failed = vi.fn(async () => ({ ok: false, status: 400, error: "That password did not open the recovery key file." })) as unknown as CallFn;
    const { container } = render(<KeyLossScreen call={failed} reason={null} variant="popup" />);
    const user = userEvent.setup();
    /* No reason on the state: the localized fallback line renders. */
    expect(screen.getByText("This vault was sealed under a different Windows account or PC. Use your recovery key to open it.")).toBeTruthy();
    const input = container.querySelector('input[accept=".cvx"]') as HTMLInputElement;
    await user.upload(input, new File([RECOVERY_BYTES], "k.cvx"));
    await user.type(screen.getByPlaceholderText("Recovery password"), "wrong");
    await user.click(screen.getByRole("button", { name: /open with the recovery key/i }));
    expect(await screen.findByText("That password did not open the recovery key file.")).toBeTruthy();
  });

  it("a file without the CLAVIS-ENC1 magic is refused by name and consumes nothing", async () => {
    const { call, calls } = callFn();
    const { container } = render(<KeyLossScreen call={call} reason={null} variant="popup" />);
    const user = userEvent.setup();
    const input = container.querySelector('input[accept=".cvx"]') as HTMLInputElement;
    await user.upload(input, new File([new Uint8Array([0x7b, 0x22, 0x6a, 0x7d])], "not-a-key.cvx"));
    expect(await screen.findByText(/not a Clavis recovery key/i)).toBeTruthy();
    expect(calls.length).toBe(0);
  });
});

describe("the §202 .cvx import fix (binary read, base64 contract)", () => {
  it("a binary .cvx round-trips as base64 — the raw bytes, never a lossy text decode", async () => {
    const { call } = callFn((action) => {
      if (action === "importBackupPreview") {
        return { preview: { valid: true, incoming: { items: 0, groups: 0, categories: 0 } } };
      }
      return {};
    });
    const { container } = render(<ImportFlows state={state()} call={call} readOnly={false} />);
    const user = userEvent.setup();
    const input = container.querySelector('input[accept=".json,.cvx,application/json"]') as HTMLInputElement;

    /* The file: the real ASCII magic over bytes a UTF-8 text read
       mangles (0xFF/0x00 — the old f.text() produced replacement chars
       here, breaking the GCM tag before Go saw the bytes). */
    const bytes = new Uint8Array([...RECOVERY_BYTES, ...new Uint8Array(256).fill(0xff)]);
    await user.upload(input, new File([bytes], "clavis-backup-fake-20260128-1200.cvx"));

    /* The password modal takes over; the password opens it. */
    await user.type(screen.getByPlaceholderText("Backup password"), "fake-backup-pw");
    await user.click(screen.getByRole("button", { name: /unlock/i }));

    /* The base64 contract: decryptEncryptedBackup received EXACTLY the
       raw bytes, base64-encoded (§201 — binary never rides a string). */
    expect(decryptEncryptedBackup).toHaveBeenCalledTimes(1);
    const [b64Arg, pwArg] = decryptEncryptedBackup.mock.calls[0];
    expect(pwArg).toBe("fake-backup-pw");
    expect(b64Arg).toBe(bytesToBase64(bytes));

    /* The decrypted JSON feeds the existing preview path — the modal
       the plaintext import has always opened. */
    expect(await screen.findByRole("dialog", { name: "Import backup" })).toBeTruthy();
  });

  it("a plaintext .json still rides f.text() into the preview, untouched", async () => {
    const { call, calls } = callFn((action) => {
      if (action === "importBackupPreview") {
        return { preview: { valid: true, incoming: { items: 1, groups: 0, categories: 0 } } };
      }
      return {};
    });
    const { container } = render(<ImportFlows state={state()} call={call} readOnly={false} />);
    const user = userEvent.setup();
    const input = container.querySelector('input[accept=".json,.cvx,application/json"]') as HTMLInputElement;
    await user.upload(input, new File([`{"schemaVersion":1,"items":[{"id":"a"}]}`], "clavis-backup.json", { type: "application/json" }));
    expect(decryptEncryptedBackup).not.toHaveBeenCalled();
    expect(calls.map((c) => c.action)).toContain("importBackupPreview");
    expect(await screen.findByRole("dialog", { name: "Import backup" })).toBeTruthy();
  });
});
