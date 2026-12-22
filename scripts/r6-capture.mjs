/**
 * UX Round 6 — BEFORE/AFTER capture driver (desktop dev harness).
 * Drives agent-browser against the harness at :5199 and saves PNGs.
 * Usage: node scripts/r6-capture.mjs <suffix>   (suffix = "before"|"after")
 * Captures: manager tree row, document panel (plain+rich), editor toolbar
 * (narrow), note section, search box, button families — both themes.
 */
import { execFileSync } from "node:child_process";

const SUFFIX = process.argv[2] ?? "before";
const OUT = `/home/z/my-project/Clavis/docs/assets`;
const BASE = "http://localhost:5199/dev-harness.html";

function ab(...args) {
  return execFileSync("agent-browser", [...args], { encoding: "utf8", timeout: 60000 });
}
function shot(name) {
  execFileSync("agent-browser", ["screenshot", `${OUT}/${name}`], { timeout: 60000 });
}
function openManager(theme, probe) {
  ab("open", `${BASE}?mode=manager`);
  if (theme === "dark") {
    // the controls bar's Dark checkbox flips settings.solidMode -> html.solid
    ab("eval", `(() => {
      const cb = [...document.querySelectorAll('input[type=checkbox]')].find(c => (c.id||'')!=='' || true);
      const labels = [...document.querySelectorAll('label')];
      const darkLabel = labels.find(l => l.textContent.toLowerCase().includes('dark'));
      if (darkLabel) { darkLabel.click(); return 'dark clicked'; }
      return 'no dark label: ' + labels.map(l=>l.textContent.trim()).join('|');
    })()`);
  }
  ab("wait", "300");
}

const results = [];

// View 1+2: document groups (plain + rich), both themes.
for (const theme of ["light", "dark"]) {
  for (const [kind, marker] of [
    ["docpanel", "FAKE Credentials file"],
    ["richdoc", "FAKE Launch brief"],
  ]) {
    openManager(theme);
    const clicked = ab("eval", `(() => {
      const rows = [...document.querySelectorAll('[id^=clavis-list-row-]')];
      const row = rows.find(r => r.textContent.includes(${JSON.stringify(marker)}));
      if (row) { row.click(); return 'ok'; }
      return 'missing';
    })()`);
    ab("wait", "700");
    // verify selection actually landed (aria-current on the row)
    const sel = ab("eval", `[...document.querySelectorAll('[id^=clavis-list-row-]')].filter(r=>r.getAttribute('aria-current')).length`);
    const solid = ab("eval", `document.documentElement.classList.contains('solid')`);
    shot(`2026-12-22-r6-${SUFFIX}-${kind}-${theme}.png`);
    results.push(`${kind}-${theme}: click=${clicked.trim()} selRows=${sel.trim()} solid=${solid.trim()}`);
  }
}

// View 3: a credential item (value/note fields, editor chrome), both themes.
for (const theme of ["light", "dark"]) {
  openManager(theme);
  ab("eval", `(() => {
    const rows = [...document.querySelectorAll('[id^=clavis-list-row-]')];
    const it = rows.find(r => r.textContent.includes('FAKE Github token'));
    if (it) { it.click(); return 'ok'; }
    return 'missing: ' + rows.slice(0,6).map(r=>r.textContent.slice(0,30)).join('|');
  })()`);
  ab("wait", "700");
  shot(`2026-12-22-r6-${SUFFIX}-item-${theme}.png`);
  results.push(`item-${theme}: captured`);
}

console.log(results.join("\n"));
