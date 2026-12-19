#!/usr/bin/env node
/**
 * generate-icon-pack.mjs — the curated lucide icon pack generator (UX Round
 * 2 §3.16/U21, v1.32.0).
 *
 * The curated category table below is the owner-facing choice (10 everyday
 * categories, ~140 icons). This script VALIDATES every name against the
 * INSTALLED lucide-react's exports (the §144 lesson: never trust a glyph
 * name without checking the export table — it generated ChevronsCollapseToLine
 * out of a spec that never shipped) and emits editors/icon-pack.ts.
 *
 * Run from frontend/:   bun scripts/generate-icon-pack.mjs
 * The output is checked in (offline builds, no codegen in CI); rerun only
 * when curating (add/remove icons) or bumping lucide-react.
 */
import { writeFileSync } from "node:fs";


/* The curation — 10 categories, ~140 icons, everyday vocabulary. Duplicates
   across categories are refused below (one icon, one home). */
const CATEGORIES = [
  { id: "food", labelKey: "catFood", icons: ["Utensils", "Coffee", "ChefHat", "CookingPot", "Pizza", "Sandwich", "Apple", "Carrot", "Fish", "Egg", "Milk", "Cake", "IceCream", "Popcorn", "Wine", "Beer"] },
  { id: "tech", labelKey: "catTech", icons: ["Laptop", "Monitor", "Smartphone", "Tablet", "Keyboard", "Mouse", "Headphones", "Wifi", "Bluetooth", "BatteryCharging", "Plug", "Cpu", "HardDrive", "Camera", "Gamepad2", "Printer", "Github"] },
  { id: "work", labelKey: "catWork", icons: ["Briefcase", "Building2", "Factory", "ClipboardList", "FileText", "PenLine", "Pencil", "Notebook", "Calendar", "CalendarCheck", "Presentation", "Lightbulb", "Target", "Megaphone", "Rocket"] },
  { id: "home", labelKey: "catHome", icons: ["Home", "DoorOpen", "Bed", "Sofa", "Armchair", "Lamp", "LampDesk", "Refrigerator", "Microwave", "WashingMachine", "Bath", "Blinds", "Hammer", "Paintbrush"] },
  { id: "travel", labelKey: "catTravel", icons: ["Plane", "Car", "Bus", "TrainFront", "Ship", "Bike", "Map", "MapPin", "Compass", "Luggage", "Tent", "Globe", "Navigation", "Fuel"] },
  { id: "money", labelKey: "catMoney", icons: ["Wallet", "CreditCard", "Banknote", "Coins", "PiggyBank", "Receipt", "Percent", "Landmark", "Vault", "HandCoins", "TrendingUp", "BadgeDollarSign"] },
  { id: "people", labelKey: "catPeople", icons: ["User", "Users", "Baby", "Smile", "Heart", "HeartHandshake", "Handshake", "UserPlus", "GraduationCap", "Crown", "ShieldCheck", "Sparkles", "Star", "Music"] },
  { id: "nature", labelKey: "catNature", icons: ["Leaf", "TreePine", "Flower2", "Sun", "Moon", "Cloud", "CloudRain", "Snowflake", "Droplet", "Waves", "Bird", "Dog", "Cat", "Mountain"] },
  { id: "health", labelKey: "catHealth", icons: ["HeartPulse", "Activity", "Stethoscope", "Pill", "Syringe", "Bandage", "Cross", "Dumbbell", "Brain", "Eye", "Thermometer", "Accessibility"] },
  { id: "symbols", labelKey: "catSymbols", icons: ["Tag", "Bookmark", "Link", "Lock", "Key", "Bell", "Flag", "Award", "Gift", "Puzzle", "Zap", "Flame", "Clock", "Search"] },
];

const OUT = new URL("../src/components/clavis/editors/icon-pack.ts", import.meta.url);

/* --- validate against the installed lucide-react (its actual exports —
   the only truth; filenames lie about casing like chef-hat.js) --- */
const lucide = await import("lucide-react");
const exported = new Set(Object.keys(lucide));

const seen = new Map();
const missing = [];
for (const cat of CATEGORIES) {
  for (const name of cat.icons) {
    if (seen.has(name)) {
      console.error(`duplicate icon "${name}" in ${cat.id} (already in ${seen.get(name)}) — one icon, one home`);
      process.exit(1);
    }
    seen.set(name, cat.id);
    if (!/^[A-Z][A-Za-z0-9]*$/.test(name)) {
      console.error(`bad name shape "${name}" — lucide exports are PascalCase`);
      process.exit(1);
    }
    if (!exported.has(name) || typeof lucide[name] !== "object") {
      missing.push(name);
    }
  }
}
if (missing.length > 0) {
  console.error(`NOT in the installed lucide-react: ${missing.join(", ")}`);
  console.error("Fix the curation in this script (the §144 lesson — the export table is the truth).");
  process.exit(1);
}

const total = seen.size;
if (total < 120 || total > 150) {
  console.error(`pack size ${total} outside the spec's 120–150 window`);
  process.exit(1);
}

/* Icon names that collide with JS globals when imported as bare identifiers
   (lucide exports an icon literally named Map) get an Icon-suffixed ALIAS in
   the import — the stored/validated name stays the lucide export name. */
const COLLISIONS = new Set(["Map"]);
const importAs = (name) => (COLLISIONS.has(name) ? `${name} as ${name}Icon` : name);

/* --- emit --- */
const importList = [...seen.keys()].sort((a, b) => a.localeCompare(b));
const imports = importList.map(importAs).join(", ");
const entriesList = importList.map((n) => (COLLISIONS.has(n) ? `${n}: ${n}Icon` : n)).join(", ");
const catBlocks = CATEGORIES.map(
  (c) => `  { id: "${c.id}", labelKey: "${c.labelKey}", icons: [${c.icons.map((i) => `"${i}"`).join(", ")}] },`
).join("\n");
const labelKeys = CATEGORIES.map((c) => `"${c.labelKey}"`).join(" | ");

const head = `/**
 * CLAVIS — the curated lucide icon pack (UX Round 2 §3.16/U21, v1.32.0).
 * GENERATED by scripts/generate-icon-pack.mjs from the curated category
 * table, every name validated against the installed lucide-react — do not
 * edit by hand; rerun the script instead.
 *
 * The pack is the storage contract's OTHER half: an iconName is valid to
 * RENDER only if it is in ICON_NAME_SET (unknown names fall back to the
 * type glyph — old vaults with stray names never break), and the vault
 * still stores whatever the owner picks verbatim (the Go side never
 * validates; this set is the presentation seam, not a storage rule).
 *
 * The icon NAMES are lucide's own export names — data, like the emoji
 * dataset's English names (the §120 GROUP_TABS precedent): the search
 * matches them and the grid titles/arias read them, in every locale.
 * Category labels come from the iconPicker dictionary block (en+fa).
 */
`;

const body = `import type { LucideIcon } from "lucide-react";
import { ${imports} } from "lucide-react";

/** One curated category. The id is stable data; the label resolves through
 *  the dictionary (labelKey is typed against the iconPicker block — a key
 *  missing from en/fa is a compile error, not a runtime blank). */
export interface IconCategory {
  id: string;
  labelKey: ${labelKeys};
  icons: string[];
}

/** The ten everyday categories, in display order. */
export const ICON_CATEGORIES: readonly IconCategory[] = [
${catBlocks}
];

/** Every curated name → its lucide component (the render lookup). */
const ICON_COMPONENTS = { ${entriesList} } as const satisfies Record<string, LucideIcon>;

export const ICON_LOOKUP: ReadonlyMap<string, LucideIcon> = new Map(Object.entries(ICON_COMPONENTS));

/** The validation set — a name renders as an icon ONLY through this gate. */
export const ICON_NAME_SET: ReadonlySet<string> = new Set(Object.keys(ICON_COMPONENTS));
`;

writeFileSync(OUT, head + body, "utf8");
console.log(`icon-pack.ts generated: ${CATEGORIES.length} categories, ${total} icons (all present in the installed lucide-react).`);
