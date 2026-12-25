/**
 * UX Round 12 — BEFORE/AFTER capture + border-probe driver (desktop dev
 * harness). Drives agent-browser against the harness at :5199.
 *
 * Usage: node scripts/r12-capture.mjs <before|after>
 *
 * The owner's standing ask (ff.png): EVERY text editor — regardless of
 * the item's kind — wears the faint-blue --editor-border frame. This
 * driver walks every editor seat the app has and PROBES the computed
 * border-color of every visible .glass-input / .clavis-rich-area in the
 * DOM at each state, then saves the probe JSON + screenshots.
 *
 * Seats walked: the manager search field, the item editor (value,
 * custom fields, tags, the folder select), the full-modal editor (name,
 * note), the group editor (group name, quick-add pair), the create-group
 * items-mode env paste box, the Add Login form (six fields), the
 * document panel (rich area + plain box) — light theme for all, dark
 * theme for the item editor + the document panel.
 */
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";

const SUFFIX = process.argv[2] ?? "after";
const OUT = process.argv[3] ?? `/home/z/my-project/clavis-repo/docs/assets`;
const TMP = process.argv[4] ?? `/tmp`;
const BASE = "http://localhost:5199/dev-harness.html";

function ab(...args) {
  return execFileSync("agent-browser", [...args], { encoding: "utf8", timeout: 60000 });
}
function shot(name) {
  execFileSync("agent-browser", ["screenshot", `${OUT}/2026-12-24-r12-${SUFFIX}-${name}.png`], { timeout: 60000 });
  console.log("shot", name);
}

/** The probe: every visible input-family seat's computed border vs the
    two candidate tokens, resolved in THIS document (theme-aware). */
const PROBE = `(() => {
  const resolve = (v) => {
    const d = document.createElement('div');
    d.style.cssText = 'display:none;border:1px solid ' + v;
    document.body.appendChild(d);
    const c = getComputedStyle(d).borderColor;
    d.remove();
    return c;
  };
  const ed = resolve('var(--editor-border)');
  const gl = resolve('var(--glass-border)');
  const pr = resolve('var(--color-primary)');
  const seats = [...document.querySelectorAll('.glass-input, .clavis-rich-area')]
    .filter((el) => el.offsetParent !== null)
    .map((el) => {
      const cs = getComputedStyle(el);
      const label =
        el.getAttribute('aria-label') ||
        el.id ||
        el.getAttribute('placeholder') ||
        (el.closest('[aria-label]') && el.closest('[aria-label]').getAttribute('aria-label')) ||
        el.tagName.toLowerCase();
      return {
        id: String(label).slice(0, 64),
        tag: el.tagName,
        rich: el.classList.contains('clavis-rich-area'),
        border: cs.borderColor,
        isEditor: cs.borderColor === ed,
        isGlass: cs.borderColor === gl,
        isFocus: cs.borderColor === pr,
      };
    });
  return JSON.stringify({ editor: ed, glass: gl, primary: pr, n: seats.length, seats });
})()`;

function probe(view) {
  const raw = ab("eval", PROBE).trim();
  /* agent-browser prints eval results as a (possibly double-encoded) JSON
     string — decode once, then parse the object. */
  let text = raw;
  try {
    text = JSON.parse(raw);
  } catch {
    /* already plain JSON text */
  }
  const json = JSON.parse(typeof text === "string" ? text : raw);
  writeFileSync(`${TMP}/r12-${SUFFIX}-${view}.json`, JSON.stringify(json, null, 2));
  const blue = json.seats.filter((s) => s.isEditor).length;
  const gray = json.seats.filter((s) => s.isGlass).length;
  const other = json.n - blue - gray;
  console.log(`probe ${view}: ${json.n} seats — editor-blue ${blue}, glass-gray ${gray}, other ${other}`);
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

const results = [];
function run(view, probeToo = true) {
  if (probeToo) results.push({ view, json: probe(view) });
}

/* 1. The manager + the inline item editor (value, custom fields, tags,
      folder select, the search field) — light. */
openManager("light");
console.log(clickRow("FAKE Postal code"));
ab("wait", "800");
run("item-editor");
shot("item-editor");

/* 2. The full-modal editor (the Name input; the note behind the
      disclosure gets opened). */
console.log(clickButton("Full editor"));
ab("wait", "800");
console.log(clickButton("Note · Optional"));
ab("wait", "400");
run("item-full-editor");
shot("item-full-editor");
closeModals();

/* 3. The group editor (group name + the quick-add pair). */
openManager("light");
console.log(clickRow("FAKE Deploy set"));
ab("wait", "800");
run("group-editor");
shot("group-editor");

/* 4. The create-group items mode (the env paste box + the name). */
openManager("light");
console.log(clickButton("New"));
ab("wait", "400");
console.log(clickButton("New group"));
ab("wait", "700");
run("create-group");
shot("create-group");
closeModals();

/* 5. The Add Login form (name, username, password, auth key, website). */
openManager("light");
console.log(clickButton("New"));
ab("wait", "400");
console.log(clickButton("Add Login"));
ab("wait", "700");
run("add-login");
shot("add-login");
closeModals();

/* 6. The document panel — rich area first, then the plain box (the mode
      pair swap) — light. */
openManager("light");
console.log(clickRow("FAKE Launch brief"));
ab("wait", "800");
run("docpanel-rich");
shot("docpanel-rich");
console.log(clickButton("Plain"));
ab("wait", "400");
run("docpanel-plain");
shot("docpanel-plain");

/* 7. Dark theme: the item editor + the document panel (rich). */
openManager("dark");
console.log(clickRow("FAKE Postal code"));
ab("wait", "800");
run("item-editor-dark");
shot("item-editor-dark");
openManager("dark");
console.log(clickRow("FAKE Launch brief"));
ab("wait", "800");
run("docpanel-rich-dark");
shot("docpanel-rich-dark");

execFileSync("agent-browser", ["close"]);

/* ---- the verdict ---- */
let total = 0, blue = 0, focus = 0, gray = 0, other = 0;
const graySeats = [];
for (const { view, json } of results) {
  total += json.n;
  for (const s of json.seats) {
    if (s.isEditor) blue++;
    else if (s.isFocus) focus++;
    else if (s.isGlass) { gray++; graySeats.push(`${view}: ${s.id} (${s.tag})`); }
    else other++;
  }
}
console.log("\n==== VERDICT ====");
console.log(
  `probed seats: ${total} — editor-blue: ${blue}, focus-primary (the autoFocus names, by design): ${focus}, glass-gray: ${gray}, other: ${other}`,
);
if (graySeats.length > 0) {
  console.log("gray survivors:");
  for (const s of graySeats) console.log("  " + s);
}
if (SUFFIX === "after" && (gray > 0 || other > 0)) {
  console.log("FAIL: seats without the faint-blue frame remain.");
  process.exit(1);
}
if (SUFFIX === "after") console.log("PASS: every probed text editor wears the faint-blue frame (focus keeps its primary affordance).");
