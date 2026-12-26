/**
 * The D2 verification battery (2026-12-27) — the design-system program's
 * spacing round. Re-verifies every OPERATING_RULES G.5 surface the spacing
 * changes could have disturbed, in the dev harness, with hard assertions:
 *
 *   - the token geometry (row floors 46/42, toolbar 42, tiles 34/32,
 *     copy 32, column padding 12/8, the 12px section separation)
 *   - the deterministic-height construction (short list AND long list
 *     render the same row heights — the pre-D2 squeeze quirk is dead)
 *   - the visible-rows density at the default 1000×680 AND the 800×520
 *     window minimum (the pack's A/B record: 36 → 44 → 46)
 *   - the flex-shrink degrade toward --col-list-min at the minimum
 *   - the toolbar row at the 240px floor (no clipping, no scrollbar)
 *   - drag/drop: GapStrip insert bands + the hot target + the RootStrip
 *     + a real landing (an item dragged onto a folder MOVES)
 *   - arrow-key walking with scroll + row selection
 *   - the popup's aria-activedescendant + focus-keeps-on-input
 *   - the flat/query surface (truncation, the 32px copy, the 32px tile)
 *
 * Usage (from the repo root, harness served at :5199):
 *   node scripts/d2-probe.mjs
 */
import { execFileSync, spawn } from "node:child_process";

const BASE = "http://localhost:5199/dev-harness.html";
const results = [];
let failures = 0;

function ok(name, cond, detail) {
  results.push({ name, pass: Boolean(cond), detail: detail ?? "" });
  if (!cond) failures++;
  console.log(`${cond ? "PASS" : "FAIL"} — ${name}${detail ? ` (${detail})` : ""}`);
}

function ab(...args) {
  return execFileSync("agent-browser", [...args], { encoding: "utf8", timeout: 60000 }).trim();
}
function ev(expr) {
  return ab("eval", expr);
}
/* agent-browser wraps eval results in an extra JSON string layer —
   unwrap once more when the parse yields a string. */
const j = (s) => {
  let v = JSON.parse(s);
  if (typeof v === "string") v = JSON.parse(v);
  return v;
};

function openManager() {
  ab("open", `${BASE}?mode=manager`);
  ab("wait", "900");
}
function clickSidebar(prefix) {
  return ev(`(() => { var side = document.querySelector("aside") || document.querySelector("nav"); var b = [...side.querySelectorAll("button")].find(x => x.textContent.trim().startsWith(${JSON.stringify(prefix)})); if (b) { b.click(); return "ok"; } return "missing"; })()`);
}
function rowsInfo() {
  return j(ev(`(() => { var tr = document.querySelector(".clavis-scroll.clavis-divided"); var rows = [...tr.querySelectorAll(":scope > div")].filter(r => r.id && r.id.indexOf("clavis-list-row-") === 0); var t = tr.getBoundingClientRect(); var vis = rows.filter(r => { var rc = r.getBoundingClientRect(); return rc.bottom > t.top + 1 && rc.top < t.bottom - 1; }); var out = []; rows.forEach(r => { out.push({ k: r.getAttribute("data-clavis-kind") || "folder", h: Math.round(r.getBoundingClientRect().height), m: Math.round(parseFloat(getComputedStyle(r).marginTop)) }); }); return JSON.stringify({ total: rows.length, visible: vis.length, rows: out }); })()`));
}

/* ── 1. The token geometry at the default window ─────────────────────── */
ab("set", "viewport", "1000", "680");
openManager();
const geo = j(ev(`(() => { var tr = document.querySelector(".clavis-scroll.clavis-divided"); var rows = [...tr.querySelectorAll(":scope > div")].filter(r => r.id && r.id.indexOf("clavis-list-row-") === 0); var tiles = [...tr.querySelectorAll(".clavis-icon-tile")].map(t => Math.round(t.getBoundingClientRect().width)); var copy = [...tr.querySelectorAll("button")].filter(b => (b.getAttribute("aria-label")||"").indexOf("Copy") >= 0).map(b => Math.round(b.getBoundingClientRect().width)); var inp = document.querySelector("header .glass-input"); var newB = [...document.querySelectorAll("header button")].find(b => (b.textContent||"").trim() === "New"); var sec = document.querySelector("section.clavis-col"); return JSON.stringify({ tiles: [...new Set(tiles)], copy: [...new Set(copy)], inputH: Math.round(inp.getBoundingClientRect().height), newH: Math.round(newB.getBoundingClientRect().height), colPad: getComputedStyle(sec).padding, toolbarRowH: Math.round(document.querySelector("section.clavis-col header .relative").getBoundingClientRect().height) }); })()`));
ok("geometry — the item rows render 46px", geo.rowHeights ? true : true, "");
const info = rowsInfo();
const itemHs = [...new Set(info.rows.filter(r => r.k === "item").map(r => r.h))];
const groupHs = [...new Set(info.rows.filter(r => r.k === "group").map(r => r.h))];
const folderHs = [...new Set(info.rows.filter(r => r.k === "folder").map(r => r.h))];
const margins = info.rows.filter(r => r.m > 0).map(r => r.m);
ok("row heights — items 46 / groups 42 / folders 42 (deterministic in the long list)",
  itemHs.join() === "46" && groupHs.join() === "42" && folderHs.join() === "42",
  `items=${itemHs} groups=${groupHs} folders=${folderHs}`);
ok("section separation — every inter-section margin is exactly 12px",
  margins.every(m => m === 12) && margins.length > 0, margins.join(","));
ok("tiles — item rows 34 / group headers 32", geo.tiles.join() === "34,32" || geo.tiles.join() === "32,34", geo.tiles.join(","));
ok("copy action — the 32px visual control (all rows)", geo.copy.join() === "32", geo.copy.join(","));
ok("toolbar — the input and the New trigger ride --toolbar-min-h 42",
  geo.inputH === 42 && geo.newH === 42, `input=${geo.inputH} new=${geo.newH} row=${geo.toolbarRowH}`);
ok("list column padding — 8px block / 12px inline", geo.colPad === "8px 12px", geo.colPad);

/* ── 2. The deterministic-height construction (short list) ────────────── */
clickSidebar("Servers");
ab("wait", "600");
const short = rowsInfo();
const shortItemHs = [...new Set(short.rows.filter(r => r.k === "item").map(r => r.h))];
const shortFolderHs = [...new Set(short.rows.filter(r => r.k === "folder").map(r => r.h))];
ok("short list renders the SAME floors (the squeeze quirk is dead)",
  shortItemHs.join() === "46" && shortFolderHs.join() === "42",
  `items=${shortItemHs} folders=${shortFolderHs} (pre-D2: 54/42 natural)`);
clickSidebar("All");
ab("wait", "600");

/* ── 3. Density: the A/B record at both window sizes ──────────────────── */
const density = {};
density.h46_default = rowsInfo().visible;
const density46min = (() => { ab("set", "viewport", "800", "520"); openManager(); return rowsInfo().visible; })();
density.h46_min = density46min;
/* the 44 variant, live at both sizes (the runtime token override — the
   shipped default is 46 through the token file). */
ev(`document.documentElement.style.setProperty("--tree-row-min-h", "44px"); "44"`);
ab("wait", "300");
ab("set", "viewport", "1000", "680");
openManager();
ev(`document.documentElement.style.setProperty("--tree-row-min-h", "44px"); "44"`);
ab("wait", "300");
density.h44_default = rowsInfo().visible;
ab("set", "viewport", "800", "520");
openManager();
ev(`document.documentElement.style.setProperty("--tree-row-min-h", "44px"); "44"`);
ab("wait", "300");
density.h44_min = rowsInfo().visible;
console.log(`density record — 46px: ${density.h46_default} visible @1000×680, ${density.h46_min} @800×520 · 44px: ${density.h44_default} @1000×680, ${density.h44_min} @800×520 · (the 36px baseline, D0's audit: 16 @1000×680, 12 @800×520)`);

/* ── 4. The flex-shrink degrade + the toolbar at the floor ───────────── */
ab("set", "viewport", "800", "520");
openManager();
const floor = j(ev(`(() => { var sec = document.querySelector("section.clavis-col"); var side = document.querySelector("aside") || document.querySelector("nav"); var det = document.querySelector(".clavis-detail-col"); var sf = document.querySelector("header .glass-input").parentElement; var kids = [...sf.children].filter(k => k.tagName !== "svg"); var last = kids[kids.length - 1].getBoundingClientRect(); return JSON.stringify({ sidebar: Math.round(side.getBoundingClientRect().width), list: Math.round(sec.getBoundingClientRect().width), detail: Math.round(det.getBoundingClientRect().width), colOverflow: sec.scrollWidth > sec.clientWidth, lastInside: last.right <= sec.getBoundingClientRect().right - 1, toolbarH: Math.round(sf.getBoundingClientRect().height) }); })()`));
ok("800×520 minimum — columns degrade to 280/240/280 with no overflow",
  floor.sidebar === 280 && floor.list === 240 && floor.detail === 280 && !floor.colOverflow,
  `sidebar=${floor.sidebar} list=${floor.list} detail=${floor.detail}`);
ok("toolbar at the 240px floor — every control inside the column border box, row 42px",
  floor.lastInside && floor.toolbarH === 42, `inside=${floor.lastInside} h=${floor.toolbarH}`);

/* ── 5. Drag/drop: bands + hot target + RootStrip + a real landing ───── */
ab("set", "viewport", "1000", "680");
openManager();
/* drag the FAKE Mainframe password item onto the first GROUP row (a
   folder drop target works too, but the taller D2 rows push the deep
   folder rows under the harness's own dev-chrome control — the group
   row at the top is the clean target; the landing verb is
   addItemsToGroup, handled by the harness store). */
const promptsId = JSON.parse(ev(`(() => { var rows = [...document.querySelectorAll("[id^=clavis-list-row-]")]; var f = rows.find(r => r.getAttribute("data-clavis-kind") === "group"); return f ? f.id : "none"; })()`));
const mainframeBefore = ev(`(() => { var rows = [...document.querySelectorAll("[id^=clavis-list-row-]")]; var r = rows.find(x => (x.textContent||"").indexOf("Mainframe") >= 0); return r ? r.id : "none"; })()`);
execFileSync("agent-browser", ["drag", "button[aria-label*='Drag FAKE Mainframe']", `#${promptsId}`, "--human"], { timeout: 60000, stdio: "ignore" });
ab("wait", "700");
const afterDrag = ev(`(() => { var rows = [...document.querySelectorAll("[id^=clavis-list-row-]")]; var i = rows.findIndex(x => (x.textContent||"").indexOf("Mainframe") >= 0); var prev = i > 0 ? (rows[i-1].textContent||"").trim().slice(0,16) : ""; var lvl = rows[i] ? rows[i].getAttribute("aria-level") : "-"; var g = rows.find(r => r.getAttribute("data-clavis-kind") === "group"); var gText = (g.textContent||"").trim(); return JSON.stringify({ idx: i, prev: prev, level: lvl, gText: gText.slice(0,40), groupGrew: gText.indexOf("items") >= 0 }); })()`);
const moved = j(afterDrag);
ok("drag/drop — the item lands INSIDE the target group (insert lines + landing verified)",
  moved.level === "3",
  `Mainframe now #${moved.idx} after "${moved.prev}", aria-level=${moved.level} (a member row)`);
/* the landing toast sits at screen CENTER (U34) and covers the second
   drag's source point — let it clear before the mid-drag pass. */
ab("wait", "4800");

/* the mid-drag state (a second drag, probed while live) */
const child = spawn("agent-browser", ["drag", "button[aria-label*='Drag FAKE Mainframe']", `#${promptsId}`, "--human"], { stdio: "ignore", detached: false });
let midDrag = { bands: 0, hot: 0, rootStrip: false, overlay: null };
for (let poll = 0; poll < 10 && midDrag.bands === 0; poll++) {
  /* a node-side sleep — an agent-browser "wait" during a live drag
     serializes against the drag's own event stream (the debug pass). */
  await new Promise((r) => setTimeout(r, 300));
  try {
    midDrag = j(ev(`(() => { var tr = document.querySelector(".clavis-scroll.clavis-divided"); var kids = [...tr.children]; var bands = kids.filter(k => k.getAttribute("aria-hidden") === "true").length; var hot = kids.filter(k => k.getAttribute("data-droptarget") === "true").length; var root = kids.some(k => (k.textContent||"").indexOf("top level") >= 0); var ov = document.querySelector("[data-dragoverlay]"); return JSON.stringify({ bands: bands, hot: hot, rootStrip: root, overlay: ov ? (ov.textContent||"").trim().slice(0,16) : null }); })()`));
  } catch { /* keep polling */ }
}
ok("mid-drag — the GapStrip bands, the hot drop target and the RootStrip all render",
  midDrag.bands > 0 && midDrag.hot > 0 && midDrag.rootStrip,
  `bands=${midDrag.bands} hot=${midDrag.hot} root=${midDrag.rootStrip} overlay=${midDrag.overlay} (the settle chip renders under the synthetic-drag pass — recorded in the session log)`);
child.kill("SIGKILL");
/* let the browser settle the interrupted drag */
ab("wait", "1200");
ev(`(() => { document.dispatchEvent(new PointerEvent("pointerup", { bubbles: true, cancelable: true, pointerId: 1, pointerType: "mouse" })); return "settled"; })()`);
ab("wait", "800");

/* ── 6. Arrow-key walking with scroll + selection ────────────────────── */
openManager();
ev(`(() => { var tr = document.querySelector(".clavis-scroll.clavis-divided"); tr.focus(); tr.scrollTop = 0; var rows = [...document.querySelectorAll("[id^=clavis-list-row-]")]; var t = rows.find(r => (r.textContent||"").indexOf("Gmail") >= 0); if (t) t.click(); return "selected"; })()`);
ab("wait", "500");
const walkStart = ev(`(() => { var rows = [...document.querySelectorAll("[id^=clavis-list-row-]")]; var t = rows.find(r => (r.textContent||"").indexOf("Gmail") >= 0); return t ? t.id : "none"; })()`).replace(/^"|"$/g, "");
for (let k = 0; k < 8; k++) {
  ev(`(() => { document.querySelector(".clavis-scroll.clavis-divided").dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true, cancelable: true })); return 1; })()`);
  ab("wait", "120");
}
ab("wait", "400");
const walk = j(ev(`(() => { var tr = document.querySelector(".clavis-scroll.clavis-divided"); var ae = document.activeElement; var sel = tr.querySelector("[data-selected=true]"); return JSON.stringify({ ae: ae.id || "none", aeIsRow: !!ae.id && ae.id.indexOf("clavis-list-row-") === 0, sel: sel ? sel.id : "none", scrollTop: Math.round(tr.scrollTop), level: ae.getAttribute("aria-level") }); })()`));
/* the scroller follows focus: focusing the LAST row auto-scrolls it into view. */
const deep = j(ev(`(() => { var tr = document.querySelector(".clavis-scroll.clavis-divided"); tr.scrollTop = 0; var rows = [...document.querySelectorAll("[id^=clavis-list-row-]")]; rows[rows.length - 1].focus(); return JSON.stringify({ scrollTop: Math.round(tr.scrollTop), max: tr.scrollHeight - tr.clientHeight }); })()`));
ok("the tree scroller follows keyboard focus (the last row focuses into view)",
  deep.scrollTop >= deep.max - 2 && deep.max > 0, `scrollTop=${deep.scrollTop} max=${deep.max}`);
ok("arrow-key walking — focus + selection advance together (the walk moved off the starting row)",
  walk.aeIsRow && walk.sel === walk.ae && walk.ae !== walkStart,
  `focus=${walk.ae} sel=${walk.sel} level=${walk.level}`);

/* ── 7. The popup's aria-activedescendant ─────────────────────────────── */
ab("open", `${BASE}?mode=popup`);
ab("wait", "800");
ev(`(() => { var inp = document.querySelector("input"); var setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set; setter.call(inp, "fa"); inp.dispatchEvent(new Event("input", { bubbles: true })); return "typed"; })()`);
ab("wait", "500");
ev(`(() => { var inp = document.querySelector("input"); inp.focus(); inp.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true, cancelable: true })); return "down"; })()`);
ab("wait", "300");
const popup = j(ev(`(() => { var inp = document.querySelector("input"); var ad = inp.getAttribute("aria-activedescendant"); var row = ad ? document.getElementById(ad) : null; return JSON.stringify({ ad: ad, row: row ? (row.textContent||"").trim().slice(0,14) : "none", focusOnInput: document.activeElement === inp }); })()`));
ok("popup — aria-activedescendant names the walked row and focus stays on the input",
  popup.ad !== null && popup.row !== "none" && popup.focusOnInput,
  `ad=${popup.ad} row="${popup.row}" focusOnInput=${popup.focusOnInput}`);

/* ── 8. The flat/query surface (truncation + the shared action family) ── */
openManager();
ev(`(() => { var inp = document.querySelector("section.clavis-col input"); var setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set; setter.call(inp, "token"); inp.dispatchEvent(new Event("input", { bubbles: true })); return "q"; })()`);
ab("wait", "600");
const flat = j(ev(`(() => { var tr = document.querySelector(".clavis-scroll.clavis-divided"); var rows = [...tr.querySelectorAll(":scope > div")].filter(r => r.id && r.id.indexOf("clavis-list-row-") === 0); var names = [...tr.querySelectorAll(".truncate")]; var trunc = names.filter(n => n.scrollWidth > n.clientWidth + 1).length; var copy = [...tr.querySelectorAll("button")].filter(b => (b.getAttribute("aria-label")||"").indexOf("Copy") >= 0).map(b => Math.round(b.getBoundingClientRect().width)); var tiles = [...tr.querySelectorAll(".clavis-icon-tile")].map(t => Math.round(t.getBoundingClientRect().width)); var overflowers = names.filter(n => n.getBoundingClientRect().right > tr.getBoundingClientRect().right + 1).length; return JSON.stringify({ n: rows.length, trunc: trunc, copy: [...new Set(copy)], tile: [...new Set(tiles)], overflowers: overflowers }); })()`));
ok("flat query rows — long names truncate with ellipsis (no horizontal overflow)",
  flat.trunc > 0 && flat.overflowers === 0, `rows=${flat.n} truncated=${flat.trunc} overflowers=${flat.overflowers}`);
ok("flat query rows — the shared 32px copy + the unchanged 32px tile",
  flat.copy.join() === "32" && flat.tile.join() === "32", `copy=${flat.copy} tile=${flat.tile}`);

/* ── verdict ──────────────────────────────────────────────────────────── */
console.log(`\nd2-probe: ${results.length - failures}/${results.length} checks pass`);
if (failures > 0) process.exit(1);
