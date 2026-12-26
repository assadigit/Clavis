/**
 * The 2026-12-26 enlargement round (§181) — in-situ capture driver for the
 * desktop dev harness: every empty seat at its NEW enlarged size, both
 * themes, including the right panel's new no-selection hero.
 * Usage: node scripts/r19-capture.mjs
 * Saves to docs/assets/2026-12-26-eu-<seat>-<theme>.png
 */
import { execFileSync } from "node:child_process";

const OUT = "/home/z/my-project/clavis-desktop/docs/assets";
const BASE = "http://localhost:5199/dev-harness.html";

function ab(...args) {
  return execFileSync("agent-browser", [...args], { encoding: "utf8", timeout: 60000 });
}
function shot(name) {
  execFileSync("agent-browser", ["screenshot", `${OUT}/2026-12-26-eu-${name}.png`], { timeout: 60000 });
  console.log("saved", name);
}
function openManager(theme, seed) {
  const q = seed ? `?mode=manager&seed=${seed}` : "?mode=manager";
  ab("open", `${BASE}${q}`);
  ab("wait", "600");
  if (theme === "dark") {
    ab("eval", `(() => {
      const labels = [...document.querySelectorAll('label')];
      const darkLabel = labels.find(l => l.textContent.toLowerCase().includes('dark'));
      if (darkLabel) { darkLabel.click(); return 'dark clicked'; }
      return 'no dark label';
    })()`);
    ab("wait", "400");
  }
}
function clickNav(marker) {
  return ab("eval", `(() => {
    const btns = [...document.querySelectorAll('button')];
    const b = btns.find(r => r.textContent.trim().includes(${JSON.stringify(marker)}) && r.closest('nav,aside,[aria-label]'));
    if (b) { b.click(); return 'ok'; }
    const any = btns.find(r => r.textContent.trim() === ${JSON.stringify(marker)});
    if (any) { any.click(); return 'ok-any'; }
    return 'missing';
  })()`);
}
function typeQuery(q) {
  ab("eval", `(() => {
    const input = document.querySelector('input[placeholder*="Search"], input[type="text"], input[placeholder*="search"]');
    if (!input) return 'no input';
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
    setter.call(input, ${JSON.stringify(q)});
    input.dispatchEvent(new Event('input', { bubbles: true }));
    return 'typed';
  })()`);
  ab("wait", "400");
}

execFileSync("mkdir", ["-p", OUT]);
execFileSync("agent-browser", ["set", "viewport", "1280", "760"]);

/* 1. The welcome vault seat (liveCount === 0) — the corrected vault art at 352px. */
for (const theme of ["light", "dark"]) {
  openManager(theme, "empty");
  shot(`all-${theme}`);
}

/* 2. The list seats (seed=seats: one never-used unpinned item + empty Scratch
      folder): Favorites the star, Recent the clock, Shared the NEW glass
      keys, Trash the bin — all at the 264px step. */
for (const theme of ["light", "dark"]) {
  openManager(theme, "seats");
  console.log(clickNav("Favorites"), "favorites");
  ab("wait", "400");
  shot(`favorites-${theme}`);
  clickNav("Recent");
  ab("wait", "400");
  shot(`recent-${theme}`);
  clickNav("Shared");
  ab("wait", "400");
  shot(`shared-${theme}`);
  clickNav("Trash");
  ab("wait", "400");
  shot(`trash-${theme}`);
}

/* 3. The queried no-results — the magnifier at 264px. */
for (const theme of ["light", "dark"]) {
  openManager(theme, "seats");
  typeQuery("zzzz");
  shot(`search-${theme}`);
}

/* 4. The tree's open-folder empty — the folder art at 264px (click the
      empty Scratch category in the tree). */
for (const theme of ["light", "dark"]) {
  openManager(theme, "seats");
  console.log(clickNav("Scratch"), "scratch");
  ab("wait", "400");
  shot(`folder-${theme}`);
}

/* 5. The right detail panel's no-selection state — the NEW glass/acrylic
      hero above "Nothing selected" (default FAKE dataset, nothing clicked). */
for (const theme of ["light", "dark"]) {
  openManager(theme, null);
  shot(`nothing-selected-${theme}`);
}
console.log("ALL CAPTURES DONE");
