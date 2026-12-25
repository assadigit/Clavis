/**
 * The brand icon pack round — BEFORE/AFTER capture driver (desktop dev
 * harness). Drives agent-browser against the harness at :5199.
 *
 * Usage: node scripts/brand-capture.mjs <before|after>
 *
 * Seats walked (the spec's W4 list): the login editor (trigger + panel +
 * the Brands tab), the tree row + detail header with the brand tile, the
 * popup row, the member row — light theme for all, dark for the login
 * editor + the item detail header. The AFTER pass additionally captures
 * the picker's Brands tab grid and a picked-glyph login editor.
 */
import { execFileSync } from "node:child_process";

const SUFFIX = process.argv[2] ?? "before";
const OUT = `/home/z/my-project/docs/assets`;
const BASE = "http://localhost:5199/dev-harness.html";

function ab(...args) {
  return execFileSync("agent-browser", [...args], { encoding: "utf8", timeout: 60000 });
}
function shot(name) {
  execFileSync("agent-browser", ["screenshot", `${OUT}/2026-12-24-brand-${SUFFIX}-${name}.png`], { timeout: 60000 });
  console.log("shot", name);
}

function openManager(theme) {
  ab("open", `${BASE}?mode=manager`);
  ab("wait", "600");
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
    return 'missing: ' + ${JSON.stringify(marker)};
  })()`);
}
function clickButton(marker) {
  return ab("eval", `(() => {
    const btn = [...document.querySelectorAll('button')].find(
      (b) => (b.getAttribute('aria-label') || '').includes(${JSON.stringify(marker)}) ||
              (b.title || '').includes(${JSON.stringify(marker)}) ||
              b.textContent.includes(${JSON.stringify(marker)})
    );
    if (btn) { btn.click(); return 'ok'; }
    return 'missing: ' + ${JSON.stringify(marker)};
  })()`);
}

function closeModals() {
  ab("eval", "document.body.dispatchEvent(new KeyboardEvent('keydown', {key:'Escape', bubbles:true}))");
  ab("wait", "300");
  ab("eval", "document.body.dispatchEvent(new KeyboardEvent('keydown', {key:'Escape', bubbles:true}))");
  ab("wait", "300");
}

/* 1. The login editor (the round's headline seat) — light. BEFORE: the
      bare form, no trigger. AFTER: the trigger beside the Name input. */
openManager("light");
console.log(clickButton("New"));
ab("wait", "400");
console.log(clickButton("Add Login"));
ab("wait", "700");
shot("login-editor");
if (SUFFIX === "after") {
  /* The picker panel open on icon+Brands (the seeding) + the Brands tab grid. */
  console.log(clickButton("Pick an emoji or icon"));
  ab("wait", "500");
  shot("login-editor-picker-brands");
  /* Alias search proof: type "chatgpt" in the picker search. */
  ab("eval", `(() => {
    const input = document.querySelector('.clavis-emoji-panel input[type=search]');
    if (input) {
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
      setter.call(input, 'chatgpt');
      input.dispatchEvent(new Event('input', { bubbles: true }));
      return 'typed';
    }
    return 'no search input';
  })()`);
  ab("wait", "400");
  shot("login-editor-picker-search");
  /* Close, pick Gmail via the grid (clear the search first). */
  ab("eval", `(() => {
    const input = document.querySelector('.clavis-emoji-panel input[type=search]');
    if (input) {
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
      setter.call(input, 'gmail');
      input.dispatchEvent(new Event('input', { bubbles: true }));
      return 'typed gmail';
    }
    return 'no search input';
  })()`);
  ab("wait", "400");
  console.log(ab("eval", `(() => {
    const cell = [...document.querySelectorAll('.clavis-emoji-cell')].find(c => (c.getAttribute('aria-label') || '').includes('Gmail'));
    if (cell) { cell.click(); return 'picked'; }
    return 'no gmail cell';
  })()`));
  ab("wait", "500");
  shot("login-editor-picked-gmail");
}
closeModals();

/* 2. The tree row + detail header with the brand tile. BEFORE: the FAKE
      GitHub token row (its lucide Github tile). AFTER: a brand-carrying
      FAKE row (Gmail). */
openManager("light");
const rowMarker = SUFFIX === "after" ? "FAKE Gmail login" : "FAKE GitHub token";
console.log(clickRow(rowMarker));
ab("wait", "800");
shot("tree-row-detail");

/* 3. The member row (the group editor's members) — the Deploy set's
      members. AFTER: one carries a brand pick. */
console.log(clickRow("FAKE Deploy set"));
ab("wait", "800");
shot("member-rows");
closeModals();

/* 4. The popup — the quick-search rows. */
ab("open", `${BASE}?mode=popup`);
ab("wait", "700");
shot("popup-rows");

/* 5. Dark theme: the login editor + the item detail header. */
openManager("dark");
console.log(clickButton("New"));
ab("wait", "400");
console.log(clickButton("Add Login"));
ab("wait", "700");
shot("login-editor-dark");
closeModals();
openManager("dark");
const rowMarker2 = SUFFIX === "after" ? "FAKE Gmail login" : "FAKE GitHub token";
console.log(clickRow(rowMarker2));
ab("wait", "800");
shot("tree-row-detail-dark");

console.log(`done: ${SUFFIX}`);
