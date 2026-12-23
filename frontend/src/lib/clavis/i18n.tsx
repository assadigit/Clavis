/**
 * CLAVIS — the locale seam (the bilingual fa/en round, §120 / the
 * mobile's docs/specs/bilingual-fa-en.md). One context, both entries;
 * NO i18n framework — a typed nested dictionary (`t.tree.rootDrop`) and
 * a React context are the whole mechanism.
 *
 * `useStrings()` returns the active dictionary. WITHOUT a provider it
 * returns English — every existing test renders components bare, and
 * those suites assert English bytes; the fallback is what keeps them
 * passing unchanged (§120's "snapshot sanity" gate).
 *
 * `currentStrings()` (in the React-free i18n-core.ts) serves non-React
 * readers: client.ts's toasts and the pure tree.ts drop resolutions.
 *
 * The language is a PER-DEVICE choice persisted in localStorage
 * (`clavis.locale`, the clavis.treeSort mechanism) — never the vault's
 * Settings struct, exactly like the theme (§120 §5).
 *
 * RTL: the provider applies `document.documentElement.dir/lang` in a
 * layout effect (before paint — no LTR flash on a persisted fa boot);
 * the layout itself follows via logical properties (the
 * design-tokens.css audit) and the webview honors `dir` natively.
 */
import { createContext, useContext, useLayoutEffect, useState, type ReactNode } from "react";
import { en, type Strings } from "./locales/en";
import { fa } from "./locales/fa";
import { applyDocumentLocale, readStoredLocale, setActiveLocale, writeStoredLocale, type Locale } from "./i18n-core";

const dictionaries: Record<Locale, Strings> = { en, fa };

/* The React-free half is the seam for pure modules — re-exported so
   consumers import everything from one place. */
export { currentLocale, currentStrings } from "./i18n-core";
export { LOCALE_KEY, LOCALE_ORDER } from "./i18n-core";
export type { Locale } from "./i18n-core";

/* ---- the context ---- */

interface LocaleContextValue {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  /** UI-chrome numbers in the active locale's digits (fa-IR for Farsi). */
  digits: (n: number) => string;
  /** True when the active locale lays out right-to-left. */
  rtl: boolean;
}

const LocaleContext = createContext<LocaleContextValue | null>(null);

export function LocaleProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(readStoredLocale);

  /* Keep the module-level mirror current so currentStrings() (client.ts
     toasts, tree.ts resolutions) speaks the same language as the UI. */
  setActiveLocale(locale);

  /* dir/lang before paint — a persisted fa boot never flashes LTR. */
  useLayoutEffect(() => {
    applyDocumentLocale(locale);
  }, [locale]);

  const setLocale = (next: Locale) => {
    setLocaleState(next);
    writeStoredLocale(next);
    applyDocumentLocale(next);
  };

  return (
    <LocaleContext.Provider
      value={{
        locale,
        setLocale,
        rtl: locale === "fa",
        digits: (n: number) => n.toLocaleString(locale === "fa" ? "fa-IR" : undefined),
      }}
    >
      {children}
    </LocaleContext.Provider>
  );
}

/** The locale + its controls. Falls back to English outside a provider. */
export function useLocale(): LocaleContextValue {
  return (
    useContext(LocaleContext) ?? {
      locale: "en",
      setLocale: () => undefined,
      rtl: false,
      digits: (n: number) => n.toLocaleString(),
    }
  );
}

/** The active dictionary. Falls back to English outside a provider. */
export function useStrings(): Strings {
  const { locale } = useLocale();
  return dictionaries[locale];
}
