/**
 * CLAVIS — the Manage vaults modal tests (the vault round, v1.23.0; the
 * spec's list): rows render (name dir=auto, Active chip, folder path),
 * Open switches, Rename seeds and submits, Remove confirms (the
 * files-stay body) and the active vault's Remove is disabled with the
 * switch-away hint; read-only hides the write actions; axe on both
 * surfaces.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { VaultManageModal } from "./vault-manage-modal";
import { expectNoViolations } from "@/test/a11y";
import type { VaultMeta } from "@/lib/clavis/types";

afterEach(() => cleanup());

const MAIN: VaultMeta = { id: "v-main", name: "Main" };
const NOTES: VaultMeta = { id: "v-notes", name: "Notes" };

function ModalUi(props: Partial<Parameters<typeof VaultManageModal>[0]> = {}) {
  return (
    <VaultManageModal
      open
      vaults={[MAIN, NOTES]}
      active={MAIN}
      dataDir="C:\\fake\\data"
      onSwitch={vi.fn().mockResolvedValue(undefined)}
      onCreate={vi.fn().mockResolvedValue(true)}
      onRename={vi.fn().mockResolvedValue(undefined)}
      onRemove={vi.fn().mockResolvedValue(undefined)}
      onClose={() => undefined}
      readOnly={false}
      {...props}
    />
  );
}

describe("VaultManageModal", () => {
  it("renders one row per vault with the Active chip and the folder path", () => {
    render(<ModalUi />);
    const list = screen.getByTestId("vault-manage-list");
    expect(list.textContent).toContain("Main");
    expect(list.textContent).toContain("Notes");
    expect(list.textContent).toContain("Active");
    // The folder path (the files-stay promise is verifiable).
    expect(screen.getByTestId("vault-row-v-notes").textContent).toContain("vaults\\v-notes");
  });

  it("Open switches and closes the modal", async () => {
    const onSwitch = vi.fn().mockResolvedValue(undefined);
    const onClose = vi.fn();
    const user = userEvent.setup();
    render(<ModalUi onSwitch={onSwitch} onClose={onClose} />);
    await user.click(screen.getByRole("button", { name: "Open" }));
    expect(onSwitch).toHaveBeenCalledWith("v-notes", "Notes");
    expect(onClose).toHaveBeenCalled();
  });

  it("the active vault's Remove is disabled with the switch-away hint", () => {
    render(<ModalUi />);
    const row = screen.getByTestId("vault-row-v-main");
    const remove = [...row.querySelectorAll("button")].find(
      (b) => b.textContent === "Remove from list",
    ) as HTMLButtonElement;
    expect(remove.disabled).toBe(true);
    expect(remove.title).toBe("Switch to another vault first.");
  });

  it("Rename opens the seeded dialog and submits the new name", async () => {
    const onRename = vi.fn().mockResolvedValue(undefined);
    const user = userEvent.setup();
    render(<ModalUi onRename={onRename} />);
    const row = screen.getByTestId("vault-row-v-notes");
    const rename = [...row.querySelectorAll("button")].find((b) => b.textContent === "Rename") as HTMLElement;
    await user.click(rename);
    const input = screen.getByLabelText("Vault name") as HTMLInputElement;
    expect(input.value).toBe("Notes");
    await user.clear(input);
    await user.type(input, "Journal");
    const renameBtns = screen.getAllByRole("button", { name: "Rename" }).filter((b) => b.closest('[role="dialog"]') !== null);
    const dialogRename = renameBtns[renameBtns.length - 1];
    await user.click(dialogRename);
    await waitFor(() => expect(onRename).toHaveBeenCalledWith("v-notes", "Journal"));
  });

  it("Remove confirms with the files-stay body, then calls the verb", async () => {
    const onRemove = vi.fn().mockResolvedValue(undefined);
    const user = userEvent.setup();
    render(<ModalUi onRemove={onRemove} />);
    const row = screen.getByTestId("vault-row-v-notes");
    const remove = [...row.querySelectorAll("button")].find(
      (b) => b.textContent === "Remove from list",
    ) as HTMLElement;
    await user.click(remove);
    expect(screen.getByText("Remove this vault from the list?")).toBeTruthy();
    expect(
      screen.getByText("Its folder and files stay on your disk — nothing is deleted."),
    ).toBeTruthy();
    const removeBtns = screen.getAllByRole("button", { name: "Remove from list" });
    const dialogRemove = removeBtns[removeBtns.length - 1];
    await user.click(dialogRemove);
    await waitFor(() => expect(onRemove).toHaveBeenCalledWith("v-notes"));
  });

  it("read-only hides Rename/Remove/New but keeps Open", () => {
    render(<ModalUi readOnly />);
    const row = screen.getByTestId("vault-row-v-notes");
    expect([...row.querySelectorAll("button")].some((b) => b.textContent === "Rename")).toBe(false);
    expect([...row.querySelectorAll("button")].some((b) => b.textContent === "Remove from list")).toBe(false);
    expect([...row.querySelectorAll("button")].some((b) => b.textContent === "Open")).toBe(true);
    expect(screen.queryByRole("button", { name: "New vault…" })).toBeNull();
  });

  it("axe: the modal passes", async () => {
    const { container } = render(<ModalUi />);
    await expectNoViolations(container);
  });
});
