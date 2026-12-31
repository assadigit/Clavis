/**
 * CLAVIS — theme + interface-scale control.
 * The app follows the Bitwarden design system: a flat light theme by default
 * and a Bitwarden dark theme when the `solid` class is present on <html>
 * (Settings → Appearance → Dark mode; previously "solid mode").
 *
 * ui-scale (docs/specs/ui-scale.md, S1): the "Interface size" setting —
 * Small / Normal / Large as a document-level zoom (0.9 / 1.0 / 1.1) on
 * <html>, the WhatsApp-Desktop behavior: the whole UI scales uniformly,
 * no token surgery, no new dependency. Normal = today (zoom 1).
 *
 * The persistence is the locale's per-device rule (i18n-core.ts, §120):
 * localStorage `clavis.uiScale`, parse-defended, default "normal" — a
 * display preference, NEVER the vault's Settings struct and never a Go
 * setting. Both windows read it at load; the manager's settings row is
 * the only writer; the popup re-reads it at every show (it follows the
 * choice without offering it).
 */
export function applyTheme(solid: boolean): void {
  document.documentElement.classList.toggle("solid", solid);
}

/* ---- the interface scale ---- */

export type UiScale = "small" | "normal" | "large";

export const UI_SCALE_KEY = "clavis.uiScale";
export const UI_SCALE_ORDER: readonly UiScale[] = ["small", "normal", "large"];

/** The zoom factor each step renders at (Small 0.9 / Normal 1 / Large 1.1). */
const UI_SCALE_FACTORS: Record<UiScale, number> = { small: 0.9, normal: 1, large: 1.1 };

export function uiScaleFactor(scale: UiScale): number {
  return UI_SCALE_FACTORS[scale];
}

export function readStoredUiScale(): UiScale {
  try {
    const raw = localStorage.getItem(UI_SCALE_KEY);
    if (raw !== null && (UI_SCALE_ORDER as readonly string[]).includes(raw)) return raw as UiScale;
  } catch {
    /* private-mode fallback — Normal for this session */
  }
  return "normal";
}

export function writeStoredUiScale(scale: UiScale): void {
  try {
    localStorage.setItem(UI_SCALE_KEY, scale);
  } catch {
    /* same private-mode fallback — the choice lives for this session */
  }
}

/* ---- the module-level mirror (the i18n-core activeLocale pattern) ---- */

let activeUiScale: UiScale = "normal";

/** The applied step — "normal" until an entry (or the settings row) applies one. */
export function currentUiScale(): UiScale {
  return activeUiScale;
}

/** The APPLIED step's zoom factor. popup-root's size report multiplies a
 *  layout CSS-px size by this to get the size the user actually sees (and
 *  the native window's DIP): under a root zoom Chromium keeps offsetWidth
 *  in layout space while the initial containing block scales by 1/z, so a
 *  raw layout report would size the window one zoom-step wide of the panel. */
export function currentUiScaleFactor(): number {
  return UI_SCALE_FACTORS[activeUiScale];
}

export function applyUiScale(scale: UiScale): void {
  activeUiScale = scale;
  document.documentElement.style.zoom = String(UI_SCALE_FACTORS[scale]);
}
