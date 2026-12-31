/**
 * CLAVIS — the interface-scale module tests (docs/specs/ui-scale.md, S1).
 *
 * Pins the mechanism's contract: the three steps' factors, the parse-
 * defended per-device persistence (the readStoredLocale pattern), the
 * module mirror that popup-root's size report reads, and applyUiScale
 * setting the document-level zoom on <html> (jsdom reflects style.zoom).
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  UI_SCALE_KEY,
  UI_SCALE_ORDER,
  applyUiScale,
  currentUiScale,
  currentUiScaleFactor,
  readStoredUiScale,
  uiScaleFactor,
  writeStoredUiScale,
} from "./glass";

afterEach(() => {
  window.localStorage.clear();
  /* Reset to the module's pre-apply state so tests are order-independent. */
  applyUiScale("normal");
});

describe("the interface scale — steps and factors", () => {
  it("the three steps are Small / Normal / Large at 0.9 / 1 / 1.1 (Normal = today)", () => {
    expect(UI_SCALE_ORDER).toEqual(["small", "normal", "large"]);
    expect(uiScaleFactor("small")).toBe(0.9);
    expect(uiScaleFactor("normal")).toBe(1);
    expect(uiScaleFactor("large")).toBe(1.1);
  });
});

describe("the per-device persistence (the clavis.locale pattern)", () => {
  it("reads Normal when nothing is stored — the default desktop look is unchanged", () => {
    expect(readStoredUiScale()).toBe("normal");
  });

  it("round-trips a stored step", () => {
    writeStoredUiScale("small");
    expect(window.localStorage.getItem(UI_SCALE_KEY)).toBe("small");
    expect(readStoredUiScale()).toBe("small");
  });

  it("parse-defends: garbage reads as Normal, never throws", () => {
    window.localStorage.setItem(UI_SCALE_KEY, "giant");
    expect(readStoredUiScale()).toBe("normal");
    window.localStorage.setItem(UI_SCALE_KEY, "1.1");
    expect(readStoredUiScale()).toBe("normal");
    window.localStorage.setItem(UI_SCALE_KEY, "");
    expect(readStoredUiScale()).toBe("normal");
  });

  it("storage failures fall back to Normal for the session (private mode)", () => {
    const getItem = vi.spyOn(window.localStorage, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    expect(readStoredUiScale()).toBe("normal");
    getItem.mockRestore();
    /* The write is best-effort too: a throwing setItem must not bubble. */
    const setItem = vi.spyOn(window.localStorage, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    expect(() => writeStoredUiScale("large")).not.toThrow();
    setItem.mockRestore();
  });
});

describe("applyUiScale and the mirror", () => {
  it("sets the document-level zoom on <html> and mirrors the step", () => {
    applyUiScale("small");
    expect(document.documentElement.style.zoom).toBe("0.9");
    expect(currentUiScale()).toBe("small");
    applyUiScale("large");
    expect(document.documentElement.style.zoom).toBe("1.1");
    expect(currentUiScale()).toBe("large");
  });

  it("Normal is zoom 1 — today's rendering, an explicit no-op value", () => {
    applyUiScale("normal");
    expect(document.documentElement.style.zoom).toBe("1");
  });

  it("the factor mirror starts at 1 (nothing applied yet) and follows applies", () => {
    expect(currentUiScaleFactor()).toBe(1);
    applyUiScale("small");
    expect(currentUiScaleFactor()).toBe(0.9);
  });
});
