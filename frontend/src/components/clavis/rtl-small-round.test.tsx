/**
 * CLAVIS — the RTL small round (DECISIONS §232, the owner's order at the S2
 * close): the shared switch's thumb and the back chevron in the fa mirror.
 *
 * The measured truth (the harness, before the fix): in fa/RTL the OFF thumb
 * already rested at the layout's start side; the ON travel was physical
 * (+20 px) and threw the thumb out of its track on the wrong side. The fix:
 * the ON travel follows the layout direction (useLocale().rtl) — the LTR
 * values stay byte-identical — and one direction-aware BackChevron serves
 * every back arrow (the drill-down header, the clipboard-history header).
 *
 * Every pin is MOUNT-SCOPED (the §228 lesson — no globals: true, RTL's
 * cleanup never runs): each test queries its own container, afterEach cleans
 * up. Fake data only.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useEffect } from "react";
import { act, cleanup, fireEvent, render, within } from "@testing-library/react";
import { Toggle } from "./ui/toggle";
import { BackChevron } from "./icons";
import { Popup } from "./popup";
import { LocaleProvider, useLocale } from "@/lib/clavis/i18n";
import { expectNoViolations } from "@/test/a11y";
import type { ClavisState } from "@/lib/clavis/types";

vi.mock("@wailsio/runtime", () => ({
  Call: { ByName: vi.fn(async () => ({})) },
  Events: { On: vi.fn(() => () => {}) },
}));

/** A probe inside the provider that flips the locale the way the Language
 *  row does (setLocale — the real seam) whenever its target changes. It is
 *  rendered from the START in every tree of a test, at the same position:
 *  a child added later would re-key its siblings (React matches children
 *  by position), remount the component under test and detach the node the
 *  pin holds. */
function FlipTo({ locale }: { locale: "en" | "fa" }) {
  const { setLocale } = useLocale();
  useEffect(() => {
    setLocale(locale);
    /* The provider's setLocale is re-created per render; the target alone
       decides when to speak. */
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locale]);
  return null;
}

const ON_LTR = "translateX(calc(var(--space-4) + var(--space-1)))";
const ON_RTL = "translateX(calc((var(--space-4) + var(--space-1)) * -1))";
const OFF = "translateX(0)";

function state(): ClavisState {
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
      categories: [
        { id: "c1", name: "Credentials", sortOrder: 0 },
        /* The pinned folder that rides the default list (v1.11.0 §51). */
        { id: "c2", name: "Prompts", sortOrder: 1, pinned: true } as ClavisState["data"]["categories"][number],
      ],
      items: [
        {
          id: "i1", name: "GitHub token", key: "GITHUB_TOKEN", value: "",
          valueLast4: "tOKn", note: "", categoryId: "c1", tags: ["github"],
          isSecret: true, pinned: false, useCount: 3,
          lastUsedAt: "2025-01-02T00:00:00.000Z",
          createdAt: "2025-01-01T00:00:00.000Z",
          updatedAt: "2025-01-01T00:00:00.000Z", deletedAt: null,
        },
      ],
      groups: [],
    },
    backups: [],
    readOnly: false,
    readOnlyReason: null,
    recoveredNotice: null,
    dataDir: "C:\\ somewhere",
    appVersion: "test",
    osTransparency: true,
    vault: { id: "test-vault", name: "Main" },
    vaults: [{ id: "test-vault", name: "Main" }],
  };
}

const thumbOf = (el: HTMLElement) => el.querySelector("span span") as HTMLElement;
const glyphOf = (el: HTMLElement) => el.querySelector("svg") as SVGSVGElement;
const chevronClass = (el: HTMLElement) => (glyphOf(el).getAttribute("class") ?? "").match(/lucide-chevron-(left|right)/)?.[0] ?? `(${glyphOf(el).getAttribute("class")})`;

beforeEach(() => {
  /* The provider boots on the stored per-device locale — every test starts
     clean, so a leftover fa from another file can never leak in. */
  window.localStorage.removeItem("clavis.locale");
});

afterEach(() => {
  cleanup();
  window.localStorage.removeItem("clavis.locale");
});

describe("The shared switch's thumb (the RTL small round)", () => {
  it("outside a provider (every bare-mounted suite) the LTR values are byte-identical: OFF rests, ON travels right", () => {
    const off = render(<Toggle checked={false} onChange={vi.fn()} label="Dark mode" />);
    expect(thumbOf(off.container.firstElementChild as HTMLElement).style.transform).toBe(OFF);
    cleanup();
    const on = render(<Toggle checked onChange={vi.fn()} label="Dark mode" />);
    expect(thumbOf(on.container.firstElementChild as HTMLElement).style.transform).toBe(ON_LTR);
  });

  it("in fa/RTL the OFF thumb rests and the ON thumb travels toward the end side — the mirror of LTR", () => {
    window.localStorage.setItem("clavis.locale", "fa");
    const off = render(
      <LocaleProvider>
        <Toggle checked={false} onChange={vi.fn()} label="حالت تاریک" />
      </LocaleProvider>,
    );
    expect(document.documentElement.dir).toBe("rtl");
    expect(thumbOf(off.container.firstElementChild as HTMLElement).style.transform).toBe(OFF);
    cleanup();
    const on = render(
      <LocaleProvider>
        <Toggle checked onChange={vi.fn()} label="حالت تاریک" />
      </LocaleProvider>,
    );
    expect(thumbOf(on.container.firstElementChild as HTMLElement).style.transform).toBe(ON_RTL);
  });

  it("a live Language flip turns the travel the moment it lands, both ways", async () => {
    const tree = (locale: "en" | "fa") => (
      <LocaleProvider>
        <FlipTo locale={locale} />
        <Toggle checked onChange={vi.fn()} label="Dark mode" />
      </LocaleProvider>
    );
    const view = render(tree("en"));
    const thumb = thumbOf(view.container.querySelector('[role="switch"]') as HTMLElement);
    expect(thumb.style.transform).toBe(ON_LTR);
    await act(async () => {
      view.rerender(tree("fa"));
    });
    expect(document.documentElement.dir).toBe("rtl");
    expect(thumb.style.transform).toBe(ON_RTL);
    await act(async () => {
      view.rerender(tree("en"));
    });
    expect(thumb.style.transform).toBe(ON_LTR);
  });

  it("the switch passes axe in fa", async () => {
    window.localStorage.setItem("clavis.locale", "fa");
    const view = render(
      <LocaleProvider>
        <Toggle checked onChange={vi.fn()} label="حالت تاریک" note="پوستهٔ تیره" />
      </LocaleProvider>,
    );
    await expectNoViolations(view.container);
  });
});

describe("The back chevron (the RTL small round)", () => {
  it("BackChevron points left in LTR and right in fa — and follows a live flip", async () => {
    const tree = (locale: "en" | "fa") => (
      <LocaleProvider>
        <FlipTo locale={locale} />
        <BackChevron />
      </LocaleProvider>
    );
    const view = render(tree("en"));
    expect(chevronClass(view.container)).toBe("lucide-chevron-left");
    await act(async () => {
      view.rerender(tree("fa"));
    });
    expect(chevronClass(view.container)).toBe("lucide-chevron-right");
    await act(async () => {
      view.rerender(tree("en"));
    });
    expect(chevronClass(view.container)).toBe("lucide-chevron-left");
  });

  it("the drill-down header's back arrow mirrors: left in English, right in Farsi", async () => {
    const mount = (ui: React.ReactNode) => {
      const view = render(ui);
      /* The pinned Prompts folder rides the default list; clicking its row
         drills into it and the header with the back arrow mounts. */
      const folder = within(view.container).getByText("Prompts");
      act(() => {
        fireEvent.click(folder);
      });
      const back = within(view.container).getByRole("button", { name: /Back|بازگشت/ }) as HTMLElement;
      return { back };
    };
    const en = mount(<Popup open onHide={vi.fn()} state={state()} call={vi.fn(async () => ({ ok: true, status: 200 })) as never} onOpenManagerNewItem={vi.fn()} onOpenManager={vi.fn()} onOpenEntry={vi.fn()} onReportSelection={vi.fn()} fill />);
    expect(chevronClass(en.back)).toBe("lucide-chevron-left");
    cleanup();
    window.localStorage.setItem("clavis.locale", "fa");
    const fa = mount(
      <LocaleProvider>
        <Popup open onHide={vi.fn()} state={state()} call={vi.fn(async () => ({ ok: true, status: 200 })) as never} onOpenManagerNewItem={vi.fn()} onOpenManager={vi.fn()} onOpenEntry={vi.fn()} onReportSelection={vi.fn()} fill />
      </LocaleProvider>,
    );
    expect(chevronClass(fa.back)).toBe("lucide-chevron-right");
  });
});
