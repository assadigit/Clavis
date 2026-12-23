/**
 * UX Round 11 — BEFORE/AFTER capture driver (desktop dev harness).
 * Drives agent-browser against the harness at :5199 and saves PNGs.
 * Usage: node scripts/r11-capture.mjs <suffix>   (suffix = "before"|"after")
 * Captures: the rich doc panel (toolbar + editor + secret toggle), the
 * group heading meta, the item editor meta + header copy, the full editor
 * (stats + value hint), the member rows, the manage-items arrows, the
 * entry-list header triggers, the modal close — both themes for the key
 * seats.
 */
import { execFileSync } from "node:child_process";

const SUFFIX = process.argv[2] ?? "before";
const OUT = process.argv[3] ?? `/home/z/my-project/clavis/docs/assets`;
const BASE = "http://localhost:5199/dev-harness.html";

function ab(...args) {
  return execFileSync("agent-browser", [...args], { encoding: "utf8", timeout: 60000 });
}
function shot(name) {
  execFileSync("agent-browser", ["screenshot", `${OUT}/2026-12-24-r11-${SUFFIX}-${name}.png`], { timeout: 60000 });
  console.log("saved", name);
}
function openManager(theme) {
  ab("open", `${BASE}?mode=manager`);
  ab("wait", "500");
  if (theme === "dark") {
    ab("eval", `(() => {
      const labels = [...document.querySelectorAll('label')];
      const darkLabel = labels.find(l => l.textContent.toLowerCase().includes('dark'));
      if (darkLabel) { darkLabel.click(); return 'dark clicked'; }
      return 'no dark label';
    })()`);
    ab("wait", "300");
  }
}
function clickRow(marker) {
  return ab("eval", `(() => {
    const rows = [...document.querySelectorAll('[id^=clavis-list-row-]')];
    const row = rows.find(r => r.textContent.includes(${JSON.stringify(marker)}));
    if (row) { row.click(); return 'ok'; }
    return 'missing';
  })()`);
}
async function main() {
  execFileSync("mkdir", ["-p", OUT]);
  execFileSync("agent-browser", ["set", "viewport", "1280", "760"]);

  // 1. The rich document panel: toolbar + rich editor + (before) Secret
  //    toggle — both themes. The heading's doc-stats meta rides the top.
  for (const theme of ["light", "dark"]) {
    openManager(theme);
    console.log(clickRow("FAKE Launch brief"));
    ab("wait", "800");
    shot(`docpanel-${theme}`);
  }

  // 2. The item editor (FAKE Grafana token): header copy rectangle,
  //    metaLine, value field.
  openManager("light");
  console.log(clickRow("FAKE Grafana token"));
  ab("wait", "800");
  shot("item-editor");

  // 3. The full editor: the value field's rich hint + the doc-mode pair
  //    (the modal close rectangle too).
  ab("eval", `(() => {
    const btn = [...document.querySelectorAll('button')].find(b => (b.getAttribute('aria-label')||'').includes('Full editor') || (b.title||'') === 'Full editor' || b.textContent.includes('Full editor'));
    if (btn) { btn.click(); return 'ok'; }
    return 'missing';
  })()`);
  ab("wait", "800");
  shot("item-full-editor");

  // 4. The member rows (group with members): open-link / reveal / delete
  //    rectangles.
  openManager("light");
  console.log(clickRow("FAKE Deploy set"));
  ab("wait", "800");
  shot("group-editor-members");

  // 5. The manage-items modal: the sortable rows' arrow rectangles + the
  //    modal close rectangle.
  ab("eval", `(() => {
    const btn = [...document.querySelectorAll('button')].find(b => (b.title||'').includes('Manage items') || (b.getAttribute('aria-label')||'').includes('Manage items'));
    if (btn) { btn.click(); return 'ok:' + (b.title||''); }
    return 'missing';
  })()`);
  ab("wait", "800");
  shot("manage-items");

  // 6. The entry-list header (tree): collapse-all + sort triggers.
  ab("eval", "document.body.dispatchEvent(new KeyboardEvent('keydown', {key:'Escape', bubbles:true}))");
  openManager("light");
  console.log(clickRow("Credentials"));
  ab("wait", "600");
  shot("entry-list-header");

  // 7. The group heading meta (the memberless doc group: "0 items · used…").
  console.log(clickRow("FAKE Credentials file"));
  ab("wait", "800");
  shot("group-doc-meta");

  // 8. The Add Login editor: the website row's remove rectangle.
  openManager("light");
  ab("eval", `(() => {
    const newBtn = [...document.querySelectorAll('button')].find(b => b.textContent.trim().startsWith('New') || (b.getAttribute('aria-label')||'').startsWith('New'));
    if (newBtn) { newBtn.click(); return 'new ok'; }
    return 'missing';
  })()`);
  ab("wait", "500");
  ab("eval", `(() => {
    const item = [...document.querySelectorAll('button,[role=menuitem],a')].find(b => b.textContent.includes('Login'));
    if (item) { item.click(); return 'login ok'; }
    return 'missing: ' + [...document.querySelectorAll('[role=menuitem]')].map(m=>m.textContent).join('|');
  })()`);
  ab("wait", "800");
  shot("add-login");
  agent_browser_close();
}
function agent_browser_close() {
  try { execFileSync("agent-browser", ["close"]); } catch { /* fine */ }
}
main().catch((e) => { console.error(e); process.exit(1); });
