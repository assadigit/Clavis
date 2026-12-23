/**
 * CLAVIS — the Add Login mode's pins (the owner's round-7 sketch,
 * 2026-12-23): the New menu carries the third mode, the form renders the
 * sketch's own field set, and the save builds the login's storage shape
 * (password → value, username/auth/website → custom fields, note → note).
 */
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LoginEditor } from "./login-editor";
import type { CallFn } from "@/lib/clavis/client";
import type { ClavisState } from "@/lib/clavis/types";

afterEach(() => cleanup());

function state(): ClavisState {
  return {
    vault: { id: "v1", name: "Main", createdAt: "2026-01-01T00:00:00.000Z" },
    data: {
      settings: { theme: "light", shortcut: "Ctrl+Space", glassIntensity: 100, showLast4: true, managerBounds: null },
      categories: [{ id: "c1", name: "Credentials", sortOrder: 0 }],
      items: [],
      groups: [],
    },
    updatedAt: "2026-01-01T00:00:00.000Z",
  } as unknown as ClavisState;
}

describe("Add Login (the owner's round-7 mode)", () => {
  it("the form renders the sketch's field set — item details, the credentials box, websites, additional options, notes", () => {
    const call = vi.fn(async () => ({ ok: true, status: 200 })) as unknown as CallFn;
    render(
    <LoginEditor state={state()} call={call} readOnly={false} onDone={vi.fn()} onCancel={vi.fn()} />
    );
    /* the sketch's own seats, in its own order */
    expect(screen.getByLabelText("Item name")).toBeTruthy();
    expect(screen.getByText("Folder")).toBeTruthy();
    expect(screen.getByRole("region", { name: "Login credentials" })).toBeTruthy();
    expect(screen.getByLabelText("Username")).toBeTruthy();
    expect(screen.getByLabelText("Password")).toBeTruthy();
    expect(screen.getByLabelText("Authenticator key (optional)")).toBeTruthy();
    expect(screen.getByLabelText("Website 1")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Add website" })).toBeTruthy();
    expect(screen.getByRole("region", { name: "Additional options" })).toBeTruthy();
    expect(screen.getByRole("switch", { name: "Notes" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Add login" })).toBeTruthy();
  });

  it("the save builds the login's storage shape — password → value, username/auth → fields, one website row", async () => {
    const user = userEvent.setup();
    let captured: Record<string, unknown> | null = null;
    const call = vi.fn(async (action: string, p: Record<string, unknown>) => {
      if (action === "createItem") captured = { ...(p.input as Record<string, unknown>) };
      return { ok: true, status: 200, id: "new-login-1" };
    }) as unknown as CallFn;
    const onDone = vi.fn();
    render(
    <LoginEditor state={state()} call={call} readOnly={false} onDone={vi.fn()} onCancel={vi.fn()} />
    );
    await user.type(screen.getByLabelText("Item name"), "FAKE Roundtrip login");
    await user.type(screen.getByLabelText("Username"), "alice@example.com");
    await user.type(screen.getByLabelText("Password"), "secret123");
    await user.type(screen.getByLabelText("Authenticator key (optional)"), "JBSWY3DPEHPK3PXP");
    await user.type(screen.getByLabelText("Website 1"), "https://example.com");
    await user.click(screen.getByRole("button", { name: "Add login" }));
    await waitFor(() => expect(onDone).not.toHaveBeenCalled());
    expect(captured).not.toBeNull();
    const input = captured as unknown as Record<string, unknown>;
    expect(input.name).toBe("FAKE Roundtrip login");
    expect(input.value).toBe("secret123");
    expect(input.isSecret).toBe(true);
    const fields = input.fields as { name: string; value: string }[];
    expect(fields).toEqual([
      { name: "Username", value: "alice@example.com" },
      { name: "Website", value: "https://example.com" },
      { name: "Authenticator key", value: "JBSWY3DPEHPK3PXP" },
    ]);
  });

  it("an empty username never lands — only the filled rows become fields", async () => {
    const user = userEvent.setup();
    let captured: Record<string, unknown> | null = null;
    const call = vi.fn(async (action: string, p: Record<string, unknown>) => {
      if (action === "createItem") captured = { ...(p.input as Record<string, unknown>) };
      return { ok: true, status: 200, id: "new-login-2" };
    }) as unknown as CallFn;
    render(
    <LoginEditor state={state()} call={call} readOnly={false} onDone={vi.fn()} onCancel={vi.fn()} />
    );
    await user.type(screen.getByLabelText("Item name"), "FAKE Bare login");
    await user.type(screen.getByLabelText("Password"), "pw");
    await user.click(screen.getByRole("button", { name: "Add login" }));
    await waitFor(() => expect(call).toHaveBeenCalled());
    const fields = (captured as unknown as Record<string, unknown>).fields as { name: string }[];
    expect(fields).toEqual([]);
  });
});
