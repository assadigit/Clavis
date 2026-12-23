/**
 * CLAVIS — the locale core (the bilingual fa/en round, §120): the locale
 * type, the per-device persistence (localStorage, the clavis.treeSort
 * rule), the module-level mirror, and the non-React dictionary accessors.
 *
 * This module is REACT-FREE on purpose: pure modules (entry-list/tree.ts)
 * and non-React code (lib/clavis/client.ts) read the dictionary through
 * `currentStrings()` without pulling React into their test graphs. The
 * provider and hooks live in i18n.tsx and keep this mirror in sync.
 */
import { en, type Strings } from "./locales/en";
import { fa } from "./locales/fa";

export type Locale = "en" | "fa";

export const LOCALE_KEY = "clavis.locale";
export const LOCALE_ORDER: readonly Locale[] = ["en", "fa"];

const dictionaries: Record<Locale, Strings> = { en, fa };

/* ---- the per-device persistence (localStorage, the treeSort rule) ---- */

export function readStoredLocale(): Locale {
  try {
    const raw = localStorage.getItem(LOCALE_KEY);
    if (raw !== null && (LOCALE_ORDER as readonly string[]).includes(raw)) return raw as Locale;
  } catch {
    /* private-mode fallback — English for this session */
  }
  return "en";
}

export function writeStoredLocale(locale: Locale): void {
  try {
    localStorage.setItem(LOCALE_KEY, locale);
  } catch {
    /* same private-mode fallback — the choice lives for this session */
  }
}

/* ---- the module-level mirror for non-React readers ---- */

let activeLocale: Locale = "en";

/** The active dictionary for code outside React's tree (toasts in
 *  client.ts, the pure tree.ts drop resolutions). */
export function currentStrings(): Strings {
  return dictionaries[activeLocale];
}

/** The active locale for the same non-React readers. */
export function currentLocale(): Locale {
  return activeLocale;
}

/** Only the provider calls this — the mirror follows the UI. */
export function setActiveLocale(locale: Locale): void {
  activeLocale = locale;
}

/* ---- document dir/lang — the RTL switch (one place, both entries) ---- */

export function applyDocumentLocale(locale: Locale): void {
  const root = document.documentElement;
  root.lang = locale;
  root.dir = locale === "fa" ? "rtl" : "ltr";
}
