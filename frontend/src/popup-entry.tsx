/**
 * CLAVIS — popup entry (desktop).
 *
 * Mount point for the pre-created popup window (§3.1): fonts, global CSS
 * and the PopupRoot component, which owns the load/retry lifecycle and the
 * palette itself. The LocaleProvider (§120) wraps the root: dir/lang on
 * <html>, the dictionary seam, the per-device language.
 */
import { createRoot } from "react-dom/client";
import { PopupRoot } from "@/components/clavis/popup-root";
import { LocaleProvider } from "@/lib/clavis/i18n";

import "@fontsource-variable/inter";
import "@fontsource/jetbrains-mono";
/* The Farsi half (§120): Vazirmatn behind --font-ui under html[lang="fa"]. */
import "@fontsource-variable/vazirmatn";
import "@fontsource/vazirmatn";
import "@/globals.css";

createRoot(document.getElementById("root")!).render(
  <LocaleProvider>
    <PopupRoot />
  </LocaleProvider>
);
