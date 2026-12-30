/**
 * CLAVIS — the folder import's review window test
 * (markdown-import-and-preview.md §5, session S3, sub-agent A; DECISIONS
 * §217). Pins the window's whole vocabulary against the Go contract's
 * codes (internal/store/folderimport.go): the title and one row per
 * picked file with the three statuses and every reason worded; the
 * duplicate twin line both ways (a live entry vs an earlier picked file)
 * and the "as <name>" line when the entry wears another name; the
 * contract's choices per duplicate reason with the default pressed; the
 * per-row pick and the apply-to-all checkbox byte-checked against the
 * importFolderApply payload ({folderId, files, resolution}); the Import
 * N files label counting new + duplicates; N = 0 standing disabled with
 * the nothing-importable line; read-only keeping the preview but not the
 * apply; Cancel / the scrim / Esc firing no apply; a failed preview
 * toasting Go's refusal words and closing (never a fake window); the
 * success toast wording added / replaced / skipped and a failed apply
 * staying open; the keyboard walk (checkbox → choice buttons → primary,
 * Enter applies); axe on the open window, plain and apply-to-all. FAKE
 * data only — the call fn is scripted with FAKE previews; the Wails
 * runtime is mocked.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { en } from "@/lib/clavis/locales/en";
import { expectNoViolations } from "@/test/a11y";
import type { CallFn } from "@/lib/clavis/client";
import { FolderImportModal } from "./folder-import-modal";
import type { FolderImportFilePayload, FolderImportPreview } from "./folder-import-modal";

vi.mock("@wailsio/runtime", () => ({
  Call: { ByName: vi.fn(async () => ({})) },
  Events: { On: vi.fn(() => () => {}) },
}));

vi.mock("sonner", () => ({
  Toaster: () => null,
  toast: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn(), dismiss: vi.fn() }),
}));

/* ---- FAKE data: 12 picked files, the mixed review (2 new + 4 duplicates
 * + 6 can't-import, every reason code exercised once) ---- */
const FAKE_FILES: FolderImportFilePayload[] = [
  { name: "FAKE alpha.md", content: "# FAKE alpha\n\nFAKE body." },
  /* a Clavis-header file whose entry wears another name — the as-line */
  { name: "FAKE clavis-header.md", content: "---\nname: FAKE Named Item\n---\nFAKE body." },
  { name: "FAKE beta.md", content: "FAKE beta text" },
  { name: "FAKE gamma.md", content: "FAKE gamma v2 text" },
  { name: "FAKE delta.md", content: "FAKE delta text" },
  /* the second picked file with the same name — the picked twin */
  { name: "FAKE beta.md", content: "FAKE beta text" },
  { name: "FAKE empty.md", content: "" },
  { name: "FAKE binary.md", content: "FAKE\u0000binary" },
  { name: "FAKE extra.md", content: "FAKE extra" },
  { name: "FAKE huge.md", content: "FAKE huge" },
  { name: "FAKE photo.png", content: "FAKE png bytes" },
  { name: "FAKE odd.md", content: "---\ntype: FAKE-odd\n---\nFAKE odd" },
];

const FAKE_MIXED_PREVIEW: FolderImportPreview = {
  rows: [
    { index: 0, name: "FAKE alpha.md", size: 512, status: "new", kind: "document", entryName: "FAKE alpha", choices: [], default: "" },
    { index: 1, name: "FAKE clavis-header.md", size: 256, status: "new", kind: "item", entryName: "FAKE Named Item", choices: [], default: "" },
    { index: 2, name: "FAKE beta.md", size: 2048, status: "duplicate", reason: "identical", kind: "document", entryName: "FAKE beta", existingKind: "document", existingName: "FAKE beta", choices: ["skip", "keepBoth"], default: "skip" },
    { index: 3, name: "FAKE gamma.md", size: 4096, status: "duplicate", reason: "differentText", kind: "document", entryName: "FAKE gamma", existingKind: "document", existingName: "FAKE gamma", choices: ["skip", "replace", "keepBoth"], default: "keepBoth" },
    { index: 4, name: "FAKE delta.md", size: 1024, status: "duplicate", reason: "existingNotDocument", kind: "document", entryName: "FAKE delta", existingKind: "group", existingName: "FAKE delta", choices: ["skip", "keepBoth"], default: "keepBoth" },
    { index: 5, name: "FAKE beta.md", size: 1024, status: "duplicate", reason: "identical", kind: "document", entryName: "FAKE beta", existingKind: "document", existingName: "FAKE beta", twinIsPicked: true, choices: ["skip", "keepBoth"], default: "skip" },
    { index: 6, name: "FAKE empty.md", size: 0, status: "cantImport", reason: "empty", kind: "", entryName: "", choices: [], default: "" },
    { index: 7, name: "FAKE binary.md", size: 64, status: "cantImport", reason: "notText", kind: "", entryName: "", choices: [], default: "" },
    { index: 8, name: "FAKE extra.md", size: 32, status: "cantImport", reason: "tooManyFiles", kind: "", entryName: "", choices: [], default: "" },
    { index: 9, name: "FAKE huge.md", size: 999999, status: "cantImport", reason: "overSizeLimit", kind: "", entryName: "", choices: [], default: "" },
    { index: 10, name: "FAKE photo.png", size: 77, status: "cantImport", reason: "unsupported", kind: "", entryName: "", choices: [], default: "" },
    { index: 11, name: "FAKE odd.md", size: 44, status: "cantImport", reason: "brokenHeader", kind: "", entryName: "", choices: [], default: "" },
  ],
  new: 2,
  duplicates: 4,
  cantImport: 6,
};

/* The N = 0 batch: every row can't import. */
const FAKE_ALL_CANT_FILES: FolderImportFilePayload[] = [
  { name: "FAKE empty.md", content: "" },
  { name: "FAKE photo.png", content: "FAKE png bytes" },
];

const FAKE_ALL_CANT_PREVIEW: FolderImportPreview = {
  rows: [
    { index: 0, name: "FAKE empty.md", size: 0, status: "cantImport", reason: "empty", kind: "", entryName: "", choices: [], default: "" },
    { index: 1, name: "FAKE photo.png", size: 77, status: "cantImport", reason: "unsupported", kind: "", entryName: "", choices: [], default: "" },
  ],
  new: 0,
  duplicates: 0,
  cantImport: 2,
};

/* The scripted apply's FAKE summary (the toast words it). */
const FAKE_SUMMARY = { added: 3, replaced: 1, skipped: 2, cantImport: 6 };

interface FakeScript {
  preview?: FolderImportPreview;
  files?: FolderImportFilePayload[];
  previewError?: string;
  applyError?: string;
  readOnly?: boolean;
}

function setup(script: FakeScript = {}) {
  const call = vi.fn(async (action: string) => {
    if (action === "importFolderPreview") {
      if (script.previewError) return { ok: false, status: 423, error: script.previewError };
      return { ok: true, status: 200, preview: script.preview ?? FAKE_MIXED_PREVIEW };
    }
    if (action === "importFolderApply") {
      if (script.applyError) return { ok: false, status: 423, error: script.applyError };
      return { ok: true, status: 200, summary: FAKE_SUMMARY };
    }
    return { ok: true, status: 200 };
  }) as unknown as CallFn;
  const onClose = vi.fn();
  const { container } = render(
    <FolderImportModal
      open
      folderId="fake-folder-1"
      folderName="FAKE prompt folder"
      files={script.files ?? FAKE_FILES}
      call={call}
      readOnly={script.readOnly ?? false}
      onClose={onClose}
    />,
  );
  return { call, onClose, container };
}

/** The glass-row a file's name sits in. */
function rowOf(name: string, nth = 0): HTMLElement {
  return screen.getAllByText(name)[nth].closest(".glass-row") as HTMLElement;
}

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(() => {
  cleanup();
});

describe("FolderImportModal — the review window (S3 §5)", () => {
  it("renders the title, one row per file, the statuses and every reason code worded — the twin line both ways, the as-line, the limits and the hints", async () => {
    const { call } = setup();
    await screen.findByText("FAKE alpha.md");
    expect(screen.getByText(en.folderImport.title("FAKE prompt folder"))).toBeTruthy();
    /* the preview rides the caller's payload byte-for-byte */
    expect(call).toHaveBeenCalledWith("importFolderPreview", {
      folderId: "fake-folder-1",
      files: FAKE_FILES,
    });
    /* one row per file: every name present once — the same-named pair twice */
    expect(screen.getAllByText("FAKE beta.md")).toHaveLength(2);
    for (const name of ["FAKE alpha.md", "FAKE clavis-header.md", "FAKE gamma.md", "FAKE delta.md", "FAKE empty.md", "FAKE binary.md", "FAKE extra.md", "FAKE huge.md", "FAKE photo.png", "FAKE odd.md"]) {
      expect(screen.getByText(name)).toBeTruthy();
    }
    /* the statuses: 2 New, 4 Duplicate, 6 Can't import */
    expect(screen.getAllByText(en.folderImport.statusNew)).toHaveLength(2);
    expect(screen.getAllByText(en.folderImport.statusDuplicate)).toHaveLength(4);
    expect(screen.getAllByText(en.folderImport.statusCantImport)).toHaveLength(6);
    /* the six can't-import reasons, each worded once */
    expect(screen.getByText(en.folderImport.reasonEmpty)).toBeTruthy();
    expect(screen.getByText(en.folderImport.reasonNotText)).toBeTruthy();
    expect(screen.getByText(en.folderImport.reasonTooManyFiles)).toBeTruthy();
    expect(screen.getByText(en.folderImport.reasonOverSizeLimit)).toBeTruthy();
    expect(screen.getByText(en.folderImport.reasonUnsupported)).toBeTruthy();
    expect(screen.getByText(en.folderImport.reasonBrokenHeader)).toBeTruthy();
    /* the duplicate reasons + who the twin is, both ways */
    expect(screen.getByText(`${en.folderImport.dupIdentical} — ${en.folderImport.duplicateOf("FAKE beta")}`)).toBeTruthy();
    expect(screen.getByText(`${en.folderImport.dupIdentical} — ${en.folderImport.duplicatePicked("FAKE beta")}`)).toBeTruthy();
    expect(screen.getByText(`${en.folderImport.dupDifferent} — ${en.folderImport.duplicateOf("FAKE gamma")}`)).toBeTruthy();
    expect(screen.getByText(`${en.folderImport.dupNotDocument} — ${en.folderImport.duplicateOf("FAKE delta")}`)).toBeTruthy();
    /* the sizes, the dictionary's own bytes words */
    expect(screen.getByText(en.settings.bytes(512))).toBeTruthy();
    expect(screen.getByText(en.settings.bytes(2048))).toBeTruthy();
    /* the as-line only where the entry wears a different name */
    expect(screen.getAllByText(en.folderImport.entryAs("FAKE Named Item"))).toHaveLength(1);
    /* the limits and the two honest hints, once each */
    expect(screen.getByText(en.folderImport.limitsNote)).toBeTruthy();
    expect(screen.getByText(`${en.folderImport.keepBothHint} ${en.folderImport.replaceHint}`)).toBeTruthy();
    /* the primary counts new + duplicates (2 + 4) */
    expect(screen.getByRole("button", { name: en.folderImport.importN(6) })).toBeTruthy();
  });

  it("offers exactly the contract's choices per duplicate reason, the default pressed", async () => {
    setup();
    await screen.findByText("FAKE gamma.md");
    /* identical (the live twin and the picked twin alike): Skip · Keep
       both — Replace is never offered — the default Skip pressed */
    for (const nth of [0, 1]) {
      const pair = within(rowOf("FAKE beta.md", nth)).getByRole("group");
      expect(within(pair).getByRole("button", { name: en.folderImport.choiceSkip }).getAttribute("aria-pressed")).toBe("true");
      expect(within(pair).getByRole("button", { name: en.folderImport.choiceKeepBoth }).getAttribute("aria-pressed")).toBe("false");
      expect(within(pair).queryByRole("button", { name: en.folderImport.choiceReplace })).toBeNull();
    }
    /* differentText: all three, the default Keep both */
    const different = within(rowOf("FAKE gamma.md")).getByRole("group");
    expect(within(different).getAllByRole("button")).toHaveLength(3);
    expect(within(different).getByRole("button", { name: en.folderImport.choiceKeepBoth }).getAttribute("aria-pressed")).toBe("true");
    expect(within(different).getByRole("button", { name: en.folderImport.choiceReplace }).getAttribute("aria-pressed")).toBe("false");
    /* existingNotDocument: Skip · Keep both, the default Keep both */
    const notDoc = within(rowOf("FAKE delta.md")).getByRole("group");
    expect(within(notDoc).queryByRole("button", { name: en.folderImport.choiceReplace })).toBeNull();
    expect(within(notDoc).getByRole("button", { name: en.folderImport.choiceKeepBoth }).getAttribute("aria-pressed")).toBe("true");
    /* only the four duplicate rows carry a pair */
    expect(screen.getAllByRole("group")).toHaveLength(4);
  });

  it("a per-row pick rides the apply payload — the untouched duplicate rows ride their defaults", async () => {
    const user = userEvent.setup();
    const { call } = setup();
    await screen.findByText("FAKE gamma.md");
    await user.click(within(rowOf("FAKE gamma.md")).getByRole("button", { name: en.folderImport.choiceReplace }));
    await user.click(screen.getByRole("button", { name: en.folderImport.importN(6) }));
    await waitFor(() =>
      expect(call).toHaveBeenCalledWith("importFolderApply", {
        folderId: "fake-folder-1",
        files: FAKE_FILES,
        resolution: {
          applyToAll: false,
          perFile: [
            { index: 2, choice: "skip" },
            { index: 3, choice: "replace" },
            { index: 4, choice: "keepBoth" },
            { index: 5, choice: "skip" },
          ],
        },
      }),
    );
  });

  it("apply-to-all: the checkbox reveals the three-choice pair; the resolution is the one global choice", async () => {
    const user = userEvent.setup();
    const { call } = setup();
    await screen.findByText("FAKE alpha.md");
    await user.click(screen.getByRole("checkbox", { name: en.common.applyToAll }));
    /* the for-every row carries the whole three-choice pair, Skip pressed */
    const everyPair = screen.getByRole("group", { name: en.folderImport.forEvery });
    expect(within(everyPair).getByRole("button", { name: en.folderImport.choiceSkip }).getAttribute("aria-pressed")).toBe("true");
    expect(within(everyPair).getByRole("button", { name: en.folderImport.choiceReplace })).toBeTruthy();
    expect(within(everyPair).getByRole("button", { name: en.folderImport.choiceKeepBoth })).toBeTruthy();
    await user.click(within(everyPair).getByRole("button", { name: en.folderImport.choiceReplace }));
    /* the per-row pairs lock to the global choice, honestly: the rows
       that do not offer it (identical) show their default's word */
    const betaRow = rowOf("FAKE beta.md", 0);
    expect(within(betaRow).getByText(en.folderImport.choiceSkip)).toBeTruthy();
    expect(within(betaRow).queryByRole("group")).toBeNull();
    expect(within(rowOf("FAKE gamma.md")).getByText(en.folderImport.choiceReplace)).toBeTruthy();
    await user.click(screen.getByRole("button", { name: en.folderImport.importN(6) }));
    await waitFor(() =>
      expect(call).toHaveBeenCalledWith("importFolderApply", {
        folderId: "fake-folder-1",
        files: FAKE_FILES,
        resolution: { applyToAll: true, choice: "replace" },
      }),
    );
  });

  it("N = 0 — every row can't import: the primary stands disabled, the line says so, the window still shows", async () => {
    const { call } = setup({ preview: FAKE_ALL_CANT_PREVIEW, files: FAKE_ALL_CANT_FILES });
    await screen.findByText("FAKE empty.md");
    expect(call).toHaveBeenCalledWith("importFolderPreview", {
      folderId: "fake-folder-1",
      files: FAKE_ALL_CANT_FILES,
    });
    const primary = screen.getByRole("button", { name: en.folderImport.importN(0) });
    expect(primary.hasAttribute("disabled")).toBe(true);
    expect(screen.getByText(en.folderImport.nothingImportable)).toBeTruthy();
    expect(screen.getByText("FAKE photo.png")).toBeTruthy();
    /* no duplicates: no checkbox, no pairs */
    expect(screen.queryByRole("checkbox")).toBeNull();
    expect(screen.queryByRole("group")).toBeNull();
  });

  it("a read-only vault: the preview still renders, the Import button stands disabled — the apply is never offered", async () => {
    const { call } = setup({ readOnly: true });
    await screen.findByText("FAKE alpha.md");
    const primary = screen.getByRole("button", { name: en.folderImport.importN(6) });
    expect(primary.hasAttribute("disabled")).toBe(true);
    fireEvent.click(primary);
    expect(call).not.toHaveBeenCalledWith("importFolderApply", expect.anything());
  });

  it("Cancel, the scrim and Esc close with nothing applied", async () => {
    const user = userEvent.setup();
    const { call, onClose, container } = setup();
    await screen.findByText("FAKE alpha.md");
    await user.click(screen.getByRole("button", { name: en.common.cancel }));
    expect(onClose).toHaveBeenCalledTimes(1);
    fireEvent.mouseDown(container.querySelector(".clavis-scrim") as HTMLElement);
    expect(onClose).toHaveBeenCalledTimes(2);
    await user.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalledTimes(3);
    expect(call).not.toHaveBeenCalledWith("importFolderApply", expect.anything());
  });

  it("a failed preview toasts Go's refusal words and closes — never a fake window", async () => {
    const { call, onClose } = setup({ previewError: "Clavis is locked. Unlock it first." });
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Clavis is locked. Unlock it first."));
    expect(onClose).toHaveBeenCalled();
    expect(call).not.toHaveBeenCalledWith("importFolderApply", expect.anything());
    /* no fabricated review list: the loading line is all that shows */
    expect(screen.queryByText("FAKE alpha.md")).toBeNull();
    expect(screen.getByText(en.common.loading)).toBeTruthy();
  });

  it("a successful apply words the summary toast (added / replaced / skipped) and closes", async () => {
    const user = userEvent.setup();
    const { onClose } = setup();
    await screen.findByText("FAKE alpha.md");
    await user.click(screen.getByRole("button", { name: en.folderImport.importN(6) }));
    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith(
        en.folderImport.importedToast(FAKE_SUMMARY.added, FAKE_SUMMARY.replaced, FAKE_SUMMARY.skipped),
      ),
    );
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("a failed apply toasts Go's words and the window stays open", async () => {
    const user = userEvent.setup();
    const { onClose } = setup({ applyError: "Clavis is locked. Unlock it first." });
    await screen.findByText("FAKE alpha.md");
    await user.click(screen.getByRole("button", { name: en.folderImport.importN(6) }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Clavis is locked. Unlock it first."));
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByText("FAKE alpha.md")).toBeTruthy();
  });

  it("keyboard: Tab reaches the checkbox, the choice buttons and the primary; Enter on the primary applies", async () => {
    const user = userEvent.setup();
    const { call } = setup();
    await screen.findByText("FAKE alpha.md");
    /* the modal lands focus on its close X; walk Tab to the primary */
    const primary = screen.getByRole("button", { name: en.folderImport.importN(6) });
    const visited: string[] = [];
    for (let i = 0; i < 60 && document.activeElement !== primary; i++) {
      await user.tab();
      const el = document.activeElement as HTMLElement | null;
      if (el) visited.push(el.getAttribute("aria-label") ?? el.textContent ?? "");
    }
    expect(document.activeElement).toBe(primary);
    expect(visited).toContain(en.common.applyToAll);
    expect(visited).toContain(en.folderImport.choiceSkip);
    expect(visited).toContain(en.folderImport.choiceReplace);
    await user.keyboard("{Enter}");
    await waitFor(() => expect(call).toHaveBeenCalledWith("importFolderApply", expect.anything()));
  });

  it("axe: the open window carries no violations — and none with apply-to-all checked", async () => {
    const user = userEvent.setup();
    setup();
    await screen.findByText("FAKE alpha.md");
    await expectNoViolations(document.body);
    await user.click(screen.getByRole("checkbox", { name: en.common.applyToAll }));
    await expectNoViolations(document.body);
  });
});
