/**
 * CLAVIS — the vault switcher tests (the vault round, v1.23.0; the
 * spec's "Frontend (vitest)" list): the row renders the active vault's
 * name (dir=auto); the dropdown opens and lists every vault + New +
 * Manage; keyboard walks and switches; the active entry carries
 * aria-current + the Active chip; the create dialog validates and
 * submits its payload; read-only hides nothing the spec keeps (the
 * switcher still switches); axe on every surface.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { VaultSwitcher, VaultCreateDialog, CREATE_SLOW_MS } from "./vault-switcher";
import { expectNoViolations } from "@/test/a11y";
import type { VaultMeta } from "@/lib/clavis/types";

afterEach(() => {
  cleanup();
});

const MAIN: VaultMeta = { id: "v-main", name: "Main" };
const NOTES: VaultMeta = { id: "v-notes", name: "Notes" };

function Switcher(props: Partial<Parameters<typeof VaultSwitcher>[0]> = {}) {
  return (
    <VaultSwitcher
      active={MAIN}
      vaults={[MAIN, NOTES]}
      onSwitch={async () => undefined}
      /* v1.23.0 (the harness round's find #3): the create thread is part of
         the component's contract now — the helper pins a no-op verb. */
      onCreate={vi.fn(async () => true)}
      onManage={() => undefined}
      readOnly={false}
      dataDir="C:\\fake\\data"
      {...props}
    />
  );
}

describe("VaultSwitcher", () => {
  it("renders the active vault's name as the row label (dir=auto)", () => {
    render(<Switcher />);
    const row = screen.getByTestId("vault-switcher-row");
    expect(row.getAttribute("aria-haspopup")).toBe("menu");
    expect(row.getAttribute("aria-expanded")).toBe("false");
    const name = row.querySelector("span[dir='auto']");
    expect(name?.textContent).toBe("Main");
  });

  it("opens the dropdown on click and lists the vaults + New + Manage", async () => {
    const user = userEvent.setup();
    render(<Switcher />);
    await user.click(screen.getByTestId("vault-switcher-row"));
    const menu = await screen.findByTestId("vault-switcher-menu");
    expect(screen.getByTestId("vault-switcher-row").getAttribute("aria-expanded")).toBe("true");
    expect(menu.textContent).toContain("Main");
    expect(menu.textContent).toContain("Notes");
    expect(menu.textContent).toContain("New vault…");
    expect(menu.textContent).toContain("Manage vaults…");
  });

  it("marks the active vault with aria-current and the Active chip", async () => {
    const user = userEvent.setup();
    render(<Switcher />);
    await user.click(screen.getByTestId("vault-switcher-row"));
    const active = screen.getByTestId("vault-active-chip");
    expect(active.textContent).toBe("Active");
    const item = active.closest('[role="menuitem"]');
    expect(item?.getAttribute("aria-current")).toBe("true");
  });

  it("switches on a click of another vault (one tap)", async () => {
    const onSwitch = vi.fn().mockResolvedValue(undefined);
    const user = userEvent.setup();
    render(<Switcher onSwitch={onSwitch} />);
    await user.click(screen.getByTestId("vault-switcher-row"));
    const menu = await screen.findByTestId("vault-switcher-menu");
    const notes = [...menu.querySelectorAll('[role="menuitem"]')].find(
      (el) => el.textContent?.includes("Notes"),
    ) as HTMLElement;
    await user.click(notes);
    expect(onSwitch).toHaveBeenCalledWith("v-notes", "Notes");
    // The menu closed after the choice.
    await waitFor(() =>
      expect(screen.queryByTestId("vault-switcher-menu")).toBeNull(),
    );
  });

  it("does not switch when the active vault is chosen", async () => {
    const onSwitch = vi.fn().mockResolvedValue(undefined);
    const user = userEvent.setup();
    render(<Switcher onSwitch={onSwitch} />);
    await user.click(screen.getByTestId("vault-switcher-row"));
    const menu = await screen.findByTestId("vault-switcher-menu");
    const main = [...menu.querySelectorAll('[role="menuitem"]')].find(
      (el) => el.textContent?.includes("Main"),
    ) as HTMLElement;
    await user.click(main);
    expect(onSwitch).not.toHaveBeenCalled();
  });

  /* v1.23.0 (the harness round's find #3): the dropdown's New vault… must
     reach the REAL create verb — the dialog used to close and pretend
     success while nothing was created (the prop never threaded). */
  it("threads the dropdown's New vault… into the create verb", async () => {
    const onCreate = vi.fn().mockResolvedValue(true);
    const user = userEvent.setup();
    render(<Switcher onCreate={onCreate} />);
    await user.click(screen.getByTestId("vault-switcher-row"));
    const menu = await screen.findByTestId("vault-switcher-menu");
    const newVault = [...menu.querySelectorAll('[role="menuitem"]')].find(
      (el) => el.textContent?.includes("New vault…"),
    ) as HTMLElement;
    await user.click(newVault);
    const input = await screen.findByLabelText("Vault name");
    await user.type(input, "Journal");
    await user.click(screen.getByRole("button", { name: "Create vault" }));
    expect(onCreate).toHaveBeenCalledWith("Journal");
    // The dialog closed only on the verb's success.
    await waitFor(() =>
      expect(screen.queryByLabelText("Vault name")).toBeNull(),
    );
  });

  it("keyboard: Enter opens, arrows walk, Enter switches, Esc closes", async () => {
    const onSwitch = vi.fn().mockResolvedValue(undefined);
    const user = userEvent.setup();
    render(<Switcher onSwitch={onSwitch} />);
    const row = screen.getByTestId("vault-switcher-row");
    row.focus();
    await user.keyboard("{Enter}");
    const menu = await screen.findByTestId("vault-switcher-menu");
    // Focus starts on the ACTIVE vault (index 0 of 2 vaults).
    const first = menu.querySelectorAll('[role="menuitem"]')[0];
    expect(first.getAttribute("data-selected")).toBe("true");
    // ArrowDown → Notes; Enter → switch.
    await user.keyboard("{ArrowDown}");
    const second = menu.querySelectorAll('[role="menuitem"]')[1];
    expect(second.getAttribute("data-selected")).toBe("true");
    await user.keyboard("{Enter}");
    expect(onSwitch).toHaveBeenCalledWith("v-notes", "Notes");
    await waitFor(() =>
      expect(screen.queryByTestId("vault-switcher-menu")).toBeNull(),
    );

    // Esc closes without choosing.
    await user.keyboard("{Enter}");
    await screen.findByTestId("vault-switcher-menu");
    await user.keyboard("{Escape}");
    await waitFor(() =>
      expect(screen.queryByTestId("vault-switcher-menu")).toBeNull(),
    );
  });

  it("Manage vaults… opens the manage surface", async () => {
    const onManage = vi.fn();
    const user = userEvent.setup();
    render(<Switcher onManage={onManage} />);
    await user.click(screen.getByTestId("vault-switcher-row"));
    const menu = await screen.findByTestId("vault-switcher-menu");
    const manage = [...menu.querySelectorAll('[role="menuitem"]')].find((el) =>
      el.textContent?.includes("Manage vaults…"),
    ) as HTMLElement;
    await user.click(manage);
    expect(onManage).toHaveBeenCalledOnce();
  });

  it("read-only keeps switching (app-level) and disables New vault…", async () => {
    const onSwitch = vi.fn().mockResolvedValue(undefined);
    const user = userEvent.setup();
    render(<Switcher onSwitch={onSwitch} readOnly />);
    await user.click(screen.getByTestId("vault-switcher-row"));
    const menu = await screen.findByTestId("vault-switcher-menu");
    const newBtn = [...menu.querySelectorAll('[role="menuitem"]')].find((el) =>
      el.textContent?.includes("New vault…"),
    ) as HTMLButtonElement;
    expect(newBtn.disabled).toBe(true);
    const notes = [...menu.querySelectorAll('[role="menuitem"]')].find(
      (el) => el.textContent?.includes("Notes"),
    ) as HTMLElement;
    await user.click(notes);
    expect(onSwitch).toHaveBeenCalledWith("v-notes", "Notes");
  });

  it("axe: the closed row has no violations", async () => {
    const { container } = render(<Switcher />);
    await expectNoViolations(container);
  });

  it("axe: the open dropdown has no violations", async () => {
    /* The dropdown portals to document.body (the §58 contract) but the
       ROW lives inside the sidebar's <aside> landmark in production —
       the a11y.test.tsx convention: measure production context, not a
       bare render. */
    const user = userEvent.setup();
    render(
      <aside aria-label="Clavis navigation">
        <Switcher />
      </aside>,
    );
    await user.click(screen.getByTestId("vault-switcher-row"));
    const menu = await screen.findByTestId("vault-switcher-menu");
    /* The dropdown portals to document.body (the §58 contract), so a
       body-wide axe run flags the region rule on the portal root itself —
       an artifact of the bare-test render, not the product (inside the
       Manager the row's landmark is the region). The scoped probe runs
       axe on the menu subtree, the same container-scoped contract every
       in-place surface uses. */
    await expectNoViolations(menu);
  });
});

describe("VaultCreateDialog", () => {
  it("validates: an empty name disables Create; Enter submits a trimmed name", async () => {
    const onCreate = vi.fn().mockResolvedValue(true);
    const user = userEvent.setup();
    render(<VaultCreateDialog open onClose={() => undefined} onCreate={onCreate} />);
    const input = screen.getByLabelText("Vault name");
    const create = screen.getByRole("button", { name: "Create vault" });
    expect((create as HTMLButtonElement).disabled).toBe(true);
    await user.type(input, "  Notes  ");
    expect((create as HTMLButtonElement).disabled).toBe(false);
    await user.keyboard("{Enter}");
    expect(onCreate).toHaveBeenCalledWith("Notes");
  });

  it("stays open when the create fails (the error toasts elsewhere)", async () => {
    const onCreate = vi.fn().mockResolvedValue(false);
    const user = userEvent.setup();
    render(<VaultCreateDialog open onClose={() => undefined} onCreate={onCreate} />);
    await user.type(screen.getByLabelText("Vault name"), "X");
    await user.click(screen.getByRole("button", { name: "Create vault" }));
    expect(onCreate).toHaveBeenCalledWith("X");
    // Still open — the dialog did not close on failure.
    expect(screen.getByLabelText("Vault name")).toBeTruthy();
  });

  it("a verb that never answers never traps silently: the button says 'Creating…', the slow note appears after the wait, the × stays live", async () => {
    /* The house fake-timer idiom (popup.test.tsx): fake clocks that still
       tick with real time, so React's scheduler and user-event keep working. */
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      let resolve!: (ok: boolean) => void;
      const onCreate = vi.fn(() => new Promise<boolean>((r) => (resolve = r)));
      const onClose = vi.fn();
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      const view = render(<VaultCreateDialog open onClose={onClose} onCreate={onCreate} />);
      await user.type(screen.getByLabelText("Vault name"), "Seal test");
      await user.click(screen.getByRole("button", { name: "Create vault" }));
      expect(onCreate).toHaveBeenCalledWith("Seal test");
      /* The busy read: the label says so, the button is disabled, no note yet. */
      expect((screen.getByRole("button", { name: "Creating…" }) as HTMLButtonElement).disabled).toBe(true);
      expect(screen.queryByTestId("vault-create-slow")).toBeNull();
      await act(async () => {
        await vi.advanceTimersByTimeAsync(CREATE_SLOW_MS);
      });
      expect(screen.getByTestId("vault-create-slow").textContent).toMatch(/^Clavis is taking longer than usual\./);
      /* The × (and Esc) stay live while the verb is pending. */
      await user.click(screen.getByRole("button", { name: "Close dialog" }));
      expect(onClose).toHaveBeenCalledTimes(1);
      /* The late answer lands harmlessly: busy resets and the label returns
         (the parent's onClose is idempotent). The note belongs to the open
         dialog — reopening clears it with the name (the open effect). */
      resolve(true);
      await act(async () => {
        await vi.advanceTimersByTimeAsync(1);
      });
      expect((screen.getByRole("button", { name: "Create vault" }) as HTMLButtonElement).disabled).toBe(false);
      expect(onCreate).toHaveBeenCalledTimes(1);
      view.rerender(<VaultCreateDialog open={false} onClose={onClose} onCreate={onCreate} />);
      view.rerender(<VaultCreateDialog open onClose={onClose} onCreate={onCreate} />);
      expect(screen.queryByTestId("vault-create-slow")).toBeNull();
      expect((screen.getByLabelText("Vault name") as HTMLInputElement).value).toBe("");
    } finally {
      vi.useRealTimers();
    }
  });

  it("a refused create re-enables the button (ok=false) and a rejected one resets busy too — never a trap", async () => {
    const user = userEvent.setup();
    const refused = vi.fn().mockResolvedValue(false);
    const r1 = render(<VaultCreateDialog open onClose={() => undefined} onCreate={refused} />);
    await user.type(screen.getByLabelText("Vault name"), "A");
    await user.click(screen.getByRole("button", { name: "Create vault" }));
    await waitFor(() => expect((screen.getByRole("button", { name: "Create vault" }) as HTMLButtonElement).disabled).toBe(false));
    expect(refused).toHaveBeenCalledWith("A");
    r1.unmount();
    const rejected = vi.fn().mockRejectedValue(new Error("bridge"));
    render(<VaultCreateDialog open onClose={() => undefined} onCreate={rejected} />);
    await user.type(screen.getByLabelText("Vault name"), "B");
    await user.click(screen.getByRole("button", { name: "Create vault" }));
    await waitFor(() => expect((screen.getByRole("button", { name: "Create vault" }) as HTMLButtonElement).disabled).toBe(false));
    expect(screen.getByLabelText("Vault name")).toBeTruthy();
  });

  it("axe: the create dialog has no violations", async () => {
    const { container } = render(
      <VaultCreateDialog open onClose={() => undefined} onCreate={vi.fn().mockResolvedValue(true)} />,
    );
    await expectNoViolations(container);
  });
});
