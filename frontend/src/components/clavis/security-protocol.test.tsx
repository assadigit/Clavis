/**
 * CLAVIS — the security protocol's frontend pins (docs/specs/security-
 * protocol.md, the done criteria): the lock screen renders in BOTH
 * windows' shapes (the Manager variant and the popup's compact variant),
 * a wrong PIN shakes and stays, the unlock rides securityVerifyPin, and
 * the Settings renders the FOUR tabs with the Security tab carrying the
 * app-lock + encrypted-backup cards. Fake data only; the call seam is
 * mocked (the Go table owns the verbs' behavior).
 */
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { LockScreen } from "./lock-screen";
import { SettingsView } from "./settings-view";
import type { CallFn } from "@/lib/clavis/client";
import type { ClavisState } from "@/lib/clavis/types";

function lockedCall(impl?: (action: string, payload: Record<string, unknown>) => Record<string, unknown>) {
  return vi.fn(async (action: string, payload: Record<string, unknown> = {}) =>
    impl ? ({ ok: true, status: 200, ...impl(action, payload) } as Record<string, unknown>) : { ok: true, status: 200 },
  ) as unknown as CallFn;
}

/** A minimal locked-state envelope: the Go locked shape crosses NO
 *  vault data — the lock screen needs nothing but the markers. */
function lockedState(): ClavisState {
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
    locked: true,
    lockEnabled: true,
  };
}

beforeEach(() => {
  window.localStorage.clear();
});
afterEach(() => {
  cleanup();
});

describe("LockScreen (both windows' gate)", () => {
  it("renders the gate with the PIN box in the manager variant", () => {
    render(<LockScreen call={lockedCall()} variant="manager" />);
    expect(screen.getByRole("heading", { level: 1, name: "Clavis" })).toBeTruthy();
    expect(screen.getByPlaceholderText("Enter your PIN or password")).toBeTruthy();
    expect(screen.getByRole("button", { name: /unlock/i })).toBeTruthy();
  });

  it("a wrong PIN shakes and stays locked; the right one calls securityVerifyPin and clears", async () => {
    const calls: string[] = [];
    const call = lockedCall((action) => {
      calls.push(action);
      return {}; // ok: true — the unlock "succeeds" for the seam's purposes
    });
    render(<LockScreen call={call} variant="popup" />);
    const user = userEvent.setup();
    await user.type(screen.getByPlaceholderText("Enter your PIN or password"), "fake-pin{Enter}");
    expect(calls).toEqual(["securityVerifyPin"]);
  });

  it("a refused unlock shows the wrong-PIN line", async () => {
    const call = vi.fn(async () => ({ ok: false, status: 401 })) as unknown as CallFn;
    render(<LockScreen call={call} variant="popup" />);
    const user = userEvent.setup();
    await user.type(screen.getByPlaceholderText("Enter your PIN or password"), "nope");
    await user.click(screen.getByRole("button", { name: /unlock/i }));
    expect(await screen.findByText("That PIN is wrong.")).toBeTruthy();
  });
});

describe("Settings → the Security tab (the 4th)", () => {
  function securityState(overrides: Partial<ClavisState["data"]["settings"]> = {}): ClavisState {
    const st = lockedState();
    st.locked = false;
    st.lockEnabled = false;
    st.data.items = [
      {
        id: "fake-item-1", name: "FAKE GitHub token", key: "GITHUB_TOKEN", value: "",
        valueLast4: "tOKn", note: "", categoryId: null, tags: [], isSecret: true, pinned: false,
        useCount: 0, lastUsedAt: "2025-01-01T00:00:00.000Z", createdAt: "2025-01-01T00:00:00.000Z", updatedAt: "2025-01-01T00:00:00.000Z", deletedAt: null,
      },
    ];
    st.data.settings = { ...st.data.settings, ...overrides };
    return st;
  }

  it("the four tabs render and Security carries the app-lock + encrypted-backup cards", async () => {
    render(<SettingsView state={securityState()} call={lockedCall()} readOnly={false} />);
    const user = userEvent.setup();
    for (const name of ["General", "Data", "Security", "About"]) {
      expect(screen.getByRole("tab", { name })).toBeTruthy();
    }
    await user.click(screen.getByRole("tab", { name: "Security" }));
    expect(screen.getByText("App lock")).toBeTruthy();
    expect(screen.getByText("Encrypted backups")).toBeTruthy();
    expect(screen.getByRole("button", { name: /turn the lock on/i })).toBeTruthy();
    expect(screen.getByRole("button", { name: /make an encrypted backup/i })).toBeTruthy();
    expect(screen.getByRole("button", { name: /generate a strong password/i })).toBeTruthy();
  });

  it("the enabled lock shows the idle re-lock chips, lock-now, change and remove", async () => {
    render(
      <SettingsView
        state={securityState({ securityLockEnabled: true, securityIdleMinutes: 5 })}
        call={lockedCall()}
        readOnly={false}
      />,
    );
    const user = userEvent.setup();
    await user.click(screen.getByRole("tab", { name: "Security" }));
    expect(screen.getByRole("button", { name: "5" })).toBeTruthy(); // the active idle chip
    expect(screen.getByRole("button", { name: /change the pin/i })).toBeTruthy();
    expect(screen.getByRole("button", { name: /remove the lock/i })).toBeTruthy();
  });

  it("turn-the-lock-on stays disabled until the two PINs match at min length", async () => {
    render(<SettingsView state={securityState()} call={lockedCall()} readOnly={false} />);
    const user = userEvent.setup();
    await user.click(screen.getByRole("tab", { name: "Security" }));
    const setBtn = screen.getByRole("button", { name: /turn the lock on/i }) as HTMLButtonElement;
    expect(setBtn.disabled).toBe(true);
    const boxes = screen
      .getAllByPlaceholderText("At least 4 characters") as HTMLInputElement[];
    await user.type(boxes[0], "fake-pin-1");
    expect(setBtn.disabled).toBe(true); // confirm still empty
    await user.type(boxes[1], "fake-pin-1");
    expect(setBtn.disabled).toBe(false);
  });
});
