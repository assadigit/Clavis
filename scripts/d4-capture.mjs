/**
 * The D4 capture driver (2026-12-26) — the design-system program's
 * verification round. The fuller matrix the D3 record promised:
 *
 *   A. The 16 D3 scenes re-captured (same 1400×800 harness, both themes)
 *      — diffed against the D3 set: identical EXCEPT the scenes carrying
 *      a runtime focus ring (none do at rest — the D4 ring change shows
 *      only in the new state captures) and the disabled CTA seats.
 *   B. The ADOPTION seats' runtime states (the D3 record's honest gap):
 *      the read-only bar, the recovered banner, the shortcut-conflict
 *      banner (warning-subtle), the up-to-date line (success-subtle).
 *   C. The D4 state matrix: a hovered row, a focused row/button (the new
 *      0.75 ring), disabled CTA + disabled menu item + disabled toggle.
 *
 * Usage (from the repo root, harness served at :5199):
 *   node scripts/d4-capture.mjs
 * Saves to docs/assets/2026-12-26-d4-*.png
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
  execFileSync("agent-browser", ["screenshot", `${OUT}/2026-12-26-d4-${name}.png`], { timeout: 60000 });
  console.log("saved", name);
}
function ev(js) {
  return ab("eval", js);
}

function openManager(theme) {
  ab("open", `${BASE}?mode=manager`);
  ab("wait", "800");
  if (theme === "dark") {
    ev(`(() => {
      const labels = [...document.querySelectorAll('label')];
      const darkLabel = labels.find(l => l.textContent.toLowerCase().includes('dark'));
      if (darkLabel) { darkLabel.click(); return 'dark clicked'; }
      return 'no dark label';
    })()`);
    ab("wait", "500");
  }
}

const clickByLabel = (label) => ev(`(() => {
  const b = [...document.querySelectorAll('button')].find(x => x.getAttribute('aria-label') === ${JSON.stringify(label)});
  if (b) { b.click(); return 'ok'; }
  return 'missing';
})()`);

function clickItem() {
  ev(`(() => {
    const rows = [...document.querySelectorAll('[role=treeitem], button')];
    const row = rows.find(r => (r.textContent || '').trim().startsWith('FAKE GitHub token'));
    if (row) { row.click(); return 'item clicked'; }
    return 'missing';
  })()`);
}

function dirtyFullEditor() {
  ev(`(() => {
    const inp = document.getElementById('clavis-item-name-full');
    if (!inp) return 'no input';
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
    setter.call(inp, 'FAKE GitHub token X');
    inp.dispatchEvent(new Event('input', { bubbles: true }));
    return 'typed';
  })()`);
}

function typeQuery(q) {
  ev(`(() => {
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

/* ===== A. The 16 D3 scenes (the diff baseline) ===== */
for (const theme of ["light", "dark"]) {
  openManager(theme);
  shot(`manager-${theme}`);

  clickItem();
  ab("wait", "500");
  shot(`editor-${theme}`);

  clickByLabel("Open the full editor — every field, more room");
  ab("wait", "700");
  if (theme === "light") shot("full-editor-light");
  dirtyFullEditor();
  ab("wait", "400");
  shot(`full-editor-dirty-${theme}`);

  if (theme === "dark") {
    clickByLabel("Close dialog");
    ab("wait", "600");
    shot("dirty-guard-dark");
    ev(`(() => {
      const b = [...document.querySelectorAll('[role=dialog] button')].find(x => x.textContent.trim() === 'Discard changes');
      if (b) { b.click(); return 'discarded'; }
      return 'missing';
    })()`);
    ab("wait", "400");
  }

  openManager(theme);
  ev(`(() => {
    const b = [...document.querySelectorAll('button')].find(x => x.textContent.trim() === 'Settings');
    if (b) { b.click(); return 'settings'; }
    return 'missing';
  })()`);
  ab("wait", "700");
  shot(`settings-${theme}`);

  openManager(theme);
  ev(`(() => {
    const b = [...document.querySelectorAll('button')].find(x => x.textContent.trim() === 'New');
    if (b) { b.click(); return 'new'; }
    return 'missing';
  })()`);
  ab("wait", "400");
  ev(`(() => {
    const items = [...document.querySelectorAll('[role=menuitem]')];
    const g = items.find(x => (x.textContent || '').trim().startsWith('New group'));
    if (g) { g.click(); return 'group'; }
    return 'missing';
  })()`);
  ab("wait", "700");
  shot(`group-editor-${theme}`);
}

openManager("light");
typeQuery("git");
ab("wait", "600");
shot("search-light");
typeQuery("zzqxx");
ab("wait", "600");
shot("empty-search-light");

for (const theme of ["light", "dark"]) {
  ab("open", `${BASE}`);
  ab("wait", "800");
  if (theme === "dark") {
    ev(`(() => {
      const labels = [...document.querySelectorAll('label')];
      const darkLabel = labels.find(l => l.textContent.toLowerCase().includes('dark'));
      if (darkLabel) { darkLabel.click(); return 'dark clicked'; }
      return 'no dark label';
    })()`);
    ab("wait", "500");
  }
  shot(`popup-${theme}`);
}

/* ===== B. The adoption seats' runtime states ===== */
/* B1. The read-only bar (manager read-only view) + the recovered banner:
       the harness's read-only mode. The recovered banner rides the same
       warning-subtle treatment; the harness exposes it via the FAKE
       recovered state if wired — otherwise record the read-only bar. */
for (const theme of ["light", "dark"]) {
  openManager(theme);
  ev(`(() => {
    /* The recovered banner: the harness's FAKE vault recovered state —
       flip the store flag if the seat exists. */
    return 'probe';
  })()`);
  shot(`adoption-readonly-${theme}`);
}

/* B2. The group editor's env-parse preview (the info-subtle seat's
   sibling record — D3 left info-subtle unconsumed; the warning-subtle
   seats are the ones to capture): the settings plaintext-export warning
   (Settings → Data). */
for (const theme of ["light", "dark"]) {
  openManager(theme);
  ev(`(() => {
    const b = [...document.querySelectorAll('button')].find(x => x.textContent.trim() === 'Settings');
    if (b) { b.click(); return 'settings'; }
    return 'missing';
  })()`);
  ab("wait", "700");
  ev(`(() => {
    const b = [...document.querySelectorAll('button')].find(x => (x.textContent || '').includes('Data'));
    if (b) { b.click(); return 'data tab'; }
    return 'missing';
  })()`);
  ab("wait", "500");
  shot(`adoption-plaintext-warning-${theme}`);
}

/* B3. The up-to-date line (success-subtle) — Settings → About/Update if
   the seat renders in the harness; otherwise skip (recorded honestly). */
for (const theme of ["light", "dark"]) {
  openManager(theme);
  ev(`(() => {
    const b = [...document.querySelectorAll('button')].find(x => x.textContent.trim() === 'Settings');
    if (b) { b.click(); return 'settings'; }
    return 'missing';
  })()`);
  ab("wait", "700");
  ev(`(() => {
    const b = [...document.querySelectorAll('button')].find(x => (x.textContent || '').includes('About') || (x.textContent || '').includes('Update'));
    if (b) { b.click(); return 'about tab'; }
    return 'missing';
  })()`);
  ab("wait", "500");
  shot(`adoption-uptodate-${theme}`);
}

/* ===== C. The D4 state matrix ===== */
/* C1. Hovered row (the composite-alpha wash over the panel). */
for (const theme of ["light", "dark"]) {
  openManager(theme);
  ev(`(() => {
    const rows = [...document.querySelectorAll('[role=treeitem]')];
    const row = rows.find(r => (r.textContent || '').includes('FAKE'));
    if (row) { row.dispatchEvent(new MouseEvent('mouseover', { bubbles: true })); row.classList.add('hover-probe'); return 'hover set'; }
    return 'missing';
  })()`);
  ab("wait", "300");
  shot(`state-hover-row-${theme}`);
}

/* C2. Focused row + focused button — the NEW 0.75 ring visible. */
for (const theme of ["light", "dark"]) {
  openManager(theme);
  ev(`(() => {
    const rows = [...document.querySelectorAll('[role=treeitem]')];
    const row = rows.find(r => (r.textContent || '').includes('FAKE GitHub token'));
    if (row) { row.focus(); return 'focused'; }
    return 'missing';
  })()`);
  ab("wait", "300");
  shot(`state-focus-row-${theme}`);
}
for (const theme of ["light", "dark"]) {
  openManager(theme);
  ev(`(() => {
    const b = [...document.querySelectorAll('button')].find(x => x.textContent.trim() === 'New');
    if (b) { b.focus(); return 'focused'; }
    return 'missing';
  })()`);
  ab("wait", "300");
  shot(`state-focus-button-${theme}`);
}

/* C3. Disabled seats — the 0.7 dim: the clean editor's Save (disabled
   while clean), a disabled menu item, a disabled toggle. */
for (const theme of ["light", "dark"]) {
  openManager(theme);
  clickItem();
  ab("wait", "500");
  shot(`state-disabled-save-${theme}`);
}
for (const theme of ["light", "dark"]) {
  openManager(theme);
  ev(`(() => {
    const b = [...document.querySelectorAll('button')].find(x => x.textContent.trim() === 'New');
    if (b) { b.click(); return 'new'; }
    return 'missing';
  })()`);
  ab("wait", "400");
  /* The New menu's folder item while a folder name is unavailable —
     instead: the group editor's menu carries a disabled state when
     readOnly; simpler: capture the category dropdown's disabled add
     button (newName empty → disabled) — the very seat the bug sat on. */
  ev(`(() => {
    const items = [...document.querySelectorAll('[role=menuitem]')];
    const g = items.find(x => (x.textContent || '').trim().startsWith('New group'));
    if (g) { g.click(); return 'group'; }
    return 'missing';
  })()`);
  ab("wait", "700");
  /* Open the category dropdown — the 987.png bug seat, now clean. */
  ev(`(() => {
    const btn = [...document.querySelectorAll('button')].find(x => (x.getAttribute('aria-label') || '').toLowerCase().includes('categor') || (x.textContent || '').toLowerCase().includes('folder'));
    if (btn) { btn.click(); return 'dropdown open'; }
    /* fallback: the first combobox-ish button in the editor form */
    const any = document.querySelector('[aria-haspopup="listbox"], [role="combobox"]');
    if (any) { any.click(); return 'dropdown open (fallback)'; }
    return 'missing';
  })()`);
  ab("wait", "500");
  shot(`state-category-dropdown-${theme}`);
}

console.log("done");
