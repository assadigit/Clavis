/**
 * UX Round 14 — BEFORE/AFTER capture driver (desktop dev harness).
 * Drives agent-browser against the harness at :5199.
 *
 * Usage: node scripts/r14-capture.mjs <before|after> <cp1|cp2|cp3>
 *
 * The views per suite (the round's own seats, docs/specs/ux-round-14.md):
 *  cp1 — A1 the row copy box (list rows) + A2 the avatar pair (the item
 *        editor heading's lg tile + the picker trigger), both themes.
 *  cp2 — A8 the Copy+⋯ cluster's top-heading seat + A5 the note indicator
 *        on the meta line + A3 the reveal's no-transform contract +
 *        A4 the note pill's inline disclosure, both themes.
 *  cp3 — A6 the New menu's fourth create + A7 the right-click menu +
 *        A10 the custom-fields wrapper + A11 the chevron honesty.
 *
 * Every view saves a screenshot AND a computed-style probe JSON (the box
 * sizes, the shadows, the radii — the honest numbers, not eyeballs).
 */
import { execFileSync } from "node:child_process";
import { writeFileSync, mkdirSync } from "node:fs";

const PHASE = process.argv[2] ?? "after";
const SUITE = process.argv[3] ?? "cp1";
const OUT = process.argv[4] ?? `/home/z/my-project/repos/Clavis/docs/assets`;
const TMP = process.argv[5] ?? `/tmp`;
const BASE = "http://localhost:5199/dev-harness.html";

mkdirSync(OUT, { recursive: true });

function ab(...args) {
  return execFileSync("agent-browser", [...args], { encoding: "utf8", timeout: 60000 });
}
function shot(name) {
  execFileSync("agent-browser", ["screenshot", `${OUT}/2026-12-25-r14-${SUITE}-${PHASE}-${name}.png`], { timeout: 60000 });
  console.log("shot", name);
}

/* The probe: the round's own boxes, measured in the live DOM.
   - rowcopy: the row's instant-copy button (.clavis-row-action.clavis-btn-icon)
   - lgtile: the heading's avatar (.clavis-icon-tile[data-lg])
   - trigger: the icon/emoji picker trigger (the heading's Sticker button)
   - namecopy: the heading's name-copy button (CopyTextButton)
   - anything else carrying --shadow-action (A1's family) */
const PROBE = `(() => {
  const resolve = (v) => {
    const d = document.createElement('div');
    d.style.cssText = 'display:none;box-shadow:' + v;
    document.body.appendChild(d);
    const c = getComputedStyle(d).boxShadow;
    d.remove();
    return c;
  };
  const shadowAction = resolve('var(--shadow-action)');
  const shadowActionDark = resolve('var(--shadow-action-dark)');
  const box = (el) => {
    if (!el) return null;
    const cs = getComputedStyle(el);
    return {
      w: el.clientWidth, h: el.clientHeight,
      pad: cs.padding, radius: cs.borderRadius,
      border: cs.borderColor + ' ' + cs.borderWidth,
      shadow: cs.boxShadow === 'none' ? 'none' : cs.boxShadow,
      glyph: el.querySelector('svg, span.clavis-icon-emoji') ? 'yes' : 'no',
    };
  };
  const rows = [...document.querySelectorAll('.clavis-row-action.clavis-btn-icon')].filter(e => e.offsetParent !== null);
  const lgtile = document.querySelector('.clavis-icon-tile[data-lg="true"]');
  /* the picker trigger: the heading's ghost button carrying the Sticker svg,
     found by its aria-label/title (the editors own those strings). */
  const trigger = [...document.querySelectorAll('button')].find(b =>
    (b.getAttribute('aria-label') || '').toLowerCase().includes('icon') ||
    (b.getAttribute('aria-label') || '').toLowerCase().includes('emoji'));
  const namecopy = [...document.querySelectorAll('button[aria-label]')].find(b =>
    b.getAttribute('aria-label').toLowerCase().includes('copy') && b.closest('header, .clavis-modal'));
  const shadowSeats = [...document.querySelectorAll('.clavis-btn-icon')]
    .filter(e => e.offsetParent !== null)
    .map(e => getComputedStyle(e).boxShadow)
    .filter(s => s !== 'none');
  return JSON.stringify({
    nRowCopy: rows.length,
    rowcopy: box(rows[0]),
    lgtile: box(lgtile),
    trigger: box(trigger),
    namecopy: box(namecopy),
    shadowAction, shadowActionDark,
    shadowSeatCount: shadowSeats.length,
    shadowSample: shadowSeats.slice(0, 3),
  });
})()`;

function probe(view) {
  const raw = ab("eval", PROBE).trim();
  let text = raw;
  try {
    text = JSON.parse(raw);
  } catch {
    /* already plain JSON text */
  }
  const json = JSON.parse(typeof text === "string" ? text : raw);
  writeFileSync(`${TMP}/r14-${SUITE}-${PHASE}-${view}.json`, JSON.stringify(json, null, 2));
  console.log(`probe ${view}:`, JSON.stringify(json));
  return json;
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
    return 'missing: ' + marker;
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

if (SUITE === "cp1") {
  /* The list rows — A1's copy box, both themes. */
  openManager("light");
  ab("wait", "400");
  probe("list");
  shot("list");
  openManager("dark");
  ab("wait", "400");
  probe("list-dark");
  shot("list-dark");
  /* The item editor heading — A2's avatar pair, both themes. */
  openManager("light");
  console.log(clickRow("FAKE Postal code"));
  ab("wait", "800");
  probe("item-editor");
  shot("item-editor");
  openManager("dark");
  console.log(clickRow("FAKE Postal code"));
  ab("wait", "800");
  probe("item-editor-dark");
  shot("item-editor-dark");
}

if (SUITE === "cp2") {
  /* The item editor: the heading's cluster seat (A8) + the meta line (A5)
     + the value field (A3) + the note pill (A4) — light. */
  openManager("light");
  console.log(clickRow("FAKE Postal code"));
  ab("wait", "800");
  probe("editor-head");
  shot("editor-head");
  /* A3: the value row masked → Reveal → revealed (the same box). The
     secret item carries the mask (the Postal-code fixture is not secret
     — it renders the editing surface directly, no dance). */
  console.log(clickRow("FAKE Prod SSH key"));
  ab("wait", "800");
  shot("value-masked");
  console.log(clickButton("Reveal"));
  ab("wait", "500");
  probe("value-revealed");
  shot("value-revealed");
  /* A4: the note pill's inline disclosure — collapsed → expanded. */
  openManager("light");
  console.log(clickRow("FAKE Recipe box"));
  ab("wait", "800");
  probe("note-pill");
  shot("note-pill");
  /* A5: the note-bearing item's meta line (Recipe box carries a note). */
  probe("meta-note");
  shot("meta-note");
  /* Dark theme: the heading + the revealed value (the secret item). */
  openManager("dark");
  console.log(clickRow("FAKE Prod SSH key"));
  ab("wait", "800");
  console.log(clickButton("Reveal"));
  ab("wait", "500");
  probe("editor-head-dark");
  shot("editor-head-dark");
}

if (SUITE === "cp3") {
  /* The New menu — A6's fourth create. */
  openManager("light");
  console.log(clickButton("New"));
  ab("wait", "500");
  probe("new-menu");
  shot("new-menu");
  closeModals();
  /* A6: the folder create route — New folder opens the category modal. */
  openManager("light");
  console.log(clickButton("New"));
  ab("wait", "400");
  console.log(clickButton("New folder"));
  ab("wait", "600");
  probe("folder-modal");
  shot("folder-modal");
  closeModals();
  /* A7: the right-click context menu on an item row. */
  openManager("light");
  ab("eval", `(() => {
    const rows = [...document.querySelectorAll('[id^=clavis-list-row-]')];
    const row = rows.find(r => r.textContent.includes('FAKE Postal code'));
    if (!row) return 'missing row';
    row.dispatchEvent(new MouseEvent('contextmenu', {bubbles: true, cancelable: true}));
    return 'ok';
  })()`);
  ab("wait", "500");
  probe("context-menu");
  shot("context-menu");
  ab("eval", "document.body.dispatchEvent(new KeyboardEvent('keydown', {key:'Escape', bubbles:true}))");
  ab("wait", "300");
  /* A10: the custom-fields wrapper (Postal code carries two fields). */
  openManager("light");
  console.log(clickRow("FAKE Postal code"));
  ab("wait", "800");
  probe("custom-fields");
  shot("custom-fields");
  /* A11: the chevron honesty — an empty group vs a membered one. */
  openManager("light");
  ab("eval", `(() => {
    const rows = [...document.querySelectorAll('[id^=clavis-list-row-]')];
    const empty = rows.find(r => r.textContent.includes('FAKE Credentials file'));
    if (empty) { empty.click(); return 'ok'; }
    return 'missing';
  })()`);
  ab("wait", "800");
  probe("chevron-empty-group");
  shot("chevron-empty-group");
  openManager("dark");
  console.log(clickRow("FAKE Postal code"));
  ab("wait", "800");
  probe("editor-dark");
  shot("editor-dark");
}

execFileSync("agent-browser", ["close"]);
console.log(`r14 ${SUITE} ${PHASE}: done`);
