/**
 * The D3 capture driver (2026-12-27) — the design-system program's
 * component-rollout round. The same 16 scenes as the D0/D1/D2 sets, at the
 * same 1400×800 viewport, so the D2 → D3 comparison is apples-to-apples
 * (a pure name migration must be pixel-identical).
 *
 * Usage (from the repo root, with the harness served at :5199):
 *   node scripts/d3-capture.mjs
 * Saves to docs/assets/2026-12-28-d3-*.png
 */
import { execFileSync } from "node:child_process";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const OUT = resolve(HERE, "..", "docs", "assets");
const BASE = "http://localhost:5199/dev-harness.html";

function ab(...args) {
  return execFileSync("agent-browser", [...args], { encoding: "utf8", timeout: 60000 });
}
function shot(name) {
  execFileSync("agent-browser", ["screenshot", `${OUT}/2026-12-28-d3-${name}.png`], { timeout: 60000 });
  console.log("saved", name);
}

function openManager(theme) {
  ab("open", `${BASE}?mode=manager`);
  ab("wait", "800");
  if (theme === "dark") {
    ab("eval", `(() => {
      const labels = [...document.querySelectorAll('label')];
      const darkLabel = labels.find(l => l.textContent.toLowerCase().includes('dark'));
      if (darkLabel) { darkLabel.click(); return 'dark clicked'; }
      return 'no dark label';
    })()`);
    ab("wait", "500");
  }
}

const clickByLabel = (label) => ab("eval", `(() => {
  const b = [...document.querySelectorAll('button')].find(x => x.getAttribute('aria-label') === ${JSON.stringify(label)});
  if (b) { b.click(); return 'ok'; }
  return 'missing';
})()`);

function clickItem() {
  ab("eval", `(() => {
    const rows = [...document.querySelectorAll('[role=treeitem], button')];
    const row = rows.find(r => (r.textContent || '').trim().startsWith('FAKE GitHub token'));
    if (row) { row.click(); return 'item clicked'; }
    return 'missing';
  })()`);
}

function dirtyFullEditor() {
  ab("eval", `(() => {
    const inp = document.getElementById('clavis-item-name-full');
    if (!inp) return 'no input';
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
    setter.call(inp, 'FAKE GitHub token X');
    inp.dispatchEvent(new Event('input', { bubbles: true }));
    return 'typed';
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
}

execFileSync("mkdir", ["-p", OUT]);
execFileSync("agent-browser", ["set", "viewport", "1400", "800"]);

/* 1+2. The manager tree, both themes. */
for (const theme of ["light", "dark"]) {
  openManager(theme);
  shot(`manager-${theme}`);

  /* 3+4. The item detail panel. */
  clickItem();
  ab("wait", "500");
  shot(`editor-${theme}`);

  /* 5. The full modal editor — clean (light) then dirty (both). */
  clickByLabel("Open the full editor — every field, more room");
  ab("wait", "700");
  if (theme === "light") shot("full-editor-light");
  dirtyFullEditor();
  ab("wait", "400");
  shot(`full-editor-dirty-${theme}`);

  /* 6. The dirty guard (dark). */
  if (theme === "dark") {
    clickByLabel("Close dialog");
    ab("wait", "600");
    shot("dirty-guard-dark");
    ab("eval", `(() => {
      const b = [...document.querySelectorAll('[role=dialog] button')].find(x => x.textContent.trim() === 'Discard changes');
      if (b) { b.click(); return 'discarded'; }
      return 'missing';
    })()`);
    ab("wait", "400");
  }

  /* 7. Settings → Appearance. */
  openManager(theme);
  ab("eval", `(() => {
    const b = [...document.querySelectorAll('button')].find(x => x.textContent.trim() === 'Settings');
    if (b) { b.click(); return 'settings'; }
    return 'missing';
  })()`);
  ab("wait", "700");
  shot(`settings-${theme}`);

  /* 8. The group editor. */
  openManager(theme);
  ab("eval", `(() => {
    const b = [...document.querySelectorAll('button')].find(x => x.textContent.trim() === 'New');
    if (b) { b.click(); return 'new'; }
    return 'missing';
  })()`);
  ab("wait", "400");
  ab("eval", `(() => {
    const items = [...document.querySelectorAll('[role=menuitem]')];
    const g = items.find(x => (x.textContent || '').trim().startsWith('New group'));
    if (g) { g.click(); return 'group'; }
    return 'missing';
  })()`);
  ab("wait", "700");
  shot(`group-editor-${theme}`);
}

/* 9+10. Query rows + no-results empty state (light). */
openManager("light");
typeQuery("git");
ab("wait", "600");
shot("search-light");
typeQuery("zzqxx");
ab("wait", "600");
shot("empty-search-light");

/* 11+12. The quick-search popup, both themes (the D1/D2 staging). */
for (const theme of ["light", "dark"]) {
  ab("open", `${BASE}`);
  ab("wait", "800");
  if (theme === "dark") {
    ab("eval", `(() => {
      const labels = [...document.querySelectorAll('label')];
      const darkLabel = labels.find(l => l.textContent.toLowerCase().includes('dark'));
      if (darkLabel) { darkLabel.click(); return 'dark clicked'; }
      return 'no dark label';
    })()`);
    ab("wait", "500");
  }
  shot(`popup-${theme}`);
}

console.log("done — 16 captures at", OUT);
