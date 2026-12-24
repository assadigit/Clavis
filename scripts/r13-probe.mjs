/**
 * UX Round 13 — the layout probe driver (desktop dev harness).
 *
 * Usage: node scripts/r13-probe.mjs [suffix] [outDir] [tmpDir]
 *
 * The owner's e34.png report: at the manager's default ~1000px window the
 * rich-text editor's toolbar carries a horizontal scrollbar (the honest
 * floor fires — the 13-tool set outgrew the column), and the sidebar is
 * too narrow while the central list takes too much space. This driver
 * measures the actual geometry at the 1000×680 default window:
 *   - the three columns' rendered widths (sidebar / list / detail),
 *   - every .clavis-tool-bar's clientWidth vs scrollWidth (the overflow
 *     the owner sees), each tool's box size, dividers, gaps.
 * It FAILS (exit 1) on the AFTER run when any toolbar still overflows.
 */
import { execFileSync } from "node:child_process";
import { writeFileSync, mkdirSync } from "node:fs";

const SUFFIX = process.argv[2] ?? "before";
const OUT = process.argv[3] ?? `/home/z/my-project/clavis/docs/assets`;
const TMP = process.argv[4] ?? `/tmp`;
const BASE = "http://localhost:5199/dev-harness.html";
mkdirSync(OUT, { recursive: true });

function ab(...args) {
  return execFileSync("agent-browser", [...args], { encoding: "utf8", timeout: 60000 });
}
function shot(name) {
  execFileSync("agent-browser", ["screenshot", `${OUT}/2026-12-24-r13-${SUFFIX}-${name}.png`], { timeout: 60000 });
  console.log("shot", name);
}

/* The geometry probe: columns + toolbar overflow + per-tool metrics. */
const PROBE = `(() => {
  const aside = document.querySelector('.clavis-detail-col');
  const section = document.querySelector('section[aria-label*="entries" i], section[aria-label*="Entry" i], section.clavis-col');
  const side = document.querySelector('aside') || document.querySelector('nav');
  const bars = [...document.querySelectorAll('.clavis-tool-bar')].filter((el) => el.offsetParent !== null);
  const barStats = bars.map((bar) => {
    const kids = [...bar.children];
    const tools = kids.filter((k) => k.tagName === 'BUTTON');
    const seps = kids.filter((k) => k.classList.contains('clavis-tool-sep'));
    const rects = tools.map((t) => Math.round(t.getBoundingClientRect().width * 10) / 10);
    const cs = getComputedStyle(bar);
    return {
      clientWidth: bar.clientWidth,
      scrollWidth: bar.scrollWidth,
      overflowX: cs.overflowX,
      overflowing: bar.scrollWidth > bar.clientWidth,
      nTools: tools.length,
      nSeps: seps.length,
      toolWidths: [...new Set(rects)],
      gap: cs.gap,
      padding: cs.padding,
      sepWidth: seps.length ? Math.round(seps[0].getBoundingClientRect().width * 10) / 10 : null,
    };
  });
  return JSON.stringify({
    viewport: { w: window.innerWidth, h: window.innerHeight },
    columns: {
      sidebar: side ? Math.round(side.getBoundingClientRect().width) : null,
      list: section ? Math.round(section.getBoundingClientRect().width) : null,
      detail: aside ? Math.round(aside.getBoundingClientRect().width) : null,
    },
    bars: barStats,
  });
})()`;

function evalJSON(expr) {
  const raw = ab("eval", expr).trim();
  let text = raw;
  try {
    text = JSON.parse(raw);
  } catch {
    /* already plain */
  }
  return JSON.parse(typeof text === "string" ? text : raw);
}

function openManager() {
  ab("open", `${BASE}?mode=manager`);
  ab("wait", "700");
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

/* The manager's default window is ~1000×680 — probe at exactly that. */
ab("set", "viewport", "1000", "680");

const views = [];

/* 1. The document panel's rich editor (the rich area + its toolbar). */
openManager();
console.log(clickRow("FAKE Launch brief"));
ab("wait", "800");
let j = evalJSON(PROBE);
views.push({ view: "docpanel-rich", ...j });
shot("docpanel-rich");
console.log(JSON.stringify(j, null, 1));

/* 2. The item editor's value field in RICH mode (the e34.png seat — the
      owner's screenshot: the inline item editor, Rich text selected). */
openManager();
console.log(clickRow("FAKE Postal code"));
ab("wait", "800");
console.log(clickButton("Rich text"));
ab("wait", "500");
j = evalJSON(PROBE);
views.push({ view: "item-value-rich", ...j });
shot("item-value-rich");
console.log(JSON.stringify(j, null, 1));

/* 3. The Recent view — the Clear button next to New (the owner's second
      ask) + the click-through: the rows empty, the count drops, the toast
      lands. */
openManager();
ab("eval", `(() => {
  const rows = [...document.querySelectorAll('button')];
  const recent = rows.find(b => (b.getAttribute('aria-label')||'').includes('Recent') || b.textContent.trim().startsWith('Recent'));
  if (recent) { recent.click(); return 'recent'; }
  return 'no recent nav';
})()`);
ab("wait", "600");
shot("recent-before");
ab("eval", `(() => {
  const btn = [...document.querySelectorAll('button')].find(b => (b.getAttribute('aria-label')||'').includes('Clear the recent list'));
  if (!btn) return 'MISSING clear button';
  if (btn.disabled) return 'clear button disabled';
  btn.click();
  return 'cleared';
})()`);
ab("wait", "700");
shot("recent-after");
const counts = ab("eval", `(() => {
  const rows = [...document.querySelectorAll('[id^=clavis-list-row-]')].length;
  const toast = [...document.querySelectorAll('[data-sonner-toast]')].map(t => t.textContent).join('|');
  return JSON.stringify({ rows, toast });
})()`);
console.log("recent after clear:", counts);

writeFileSync(`${TMP}/r13-${SUFFIX}-probe.json`, JSON.stringify(views, null, 2));

/* The AFTER verdict: no toolbar may overflow at the default window. */
const bad = views.flatMap((v) => v.bars.filter((b) => b.overflowing).map((b) => ({ view: v.view, ...b })));
if (SUFFIX === "after" && bad.length > 0) {
  console.error("FAIL — toolbars still overflowing:", JSON.stringify(bad, null, 1));
  process.exit(1);
}
const widest = views.flatMap((v) => v.bars.map((b) => b.scrollWidth));
console.log(`widest toolbar scrollWidth: ${Math.max(...widest)}`);
console.log(SUFFIX === "after" ? "AFTER probe complete — no overflow" : "BEFORE probe complete");
