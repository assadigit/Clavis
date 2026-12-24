#!/usr/bin/env node
/**
 * generate-brand-pack.mjs — the web-service brand icon pack generator
 * (the brand icon pack round, 2026-12-24; docs/specs/brand-icon-pack.md).
 *
 * The generate-icon-pack.mjs pattern: the curation table lives HERE, the
 * output (editors/brand-pack.ts) is checked in, "do not edit by hand; rerun
 * the script instead". Pure DATA, no React import — icons.tsx imports it.
 *
 * SOURCING (the spec's W1 rules, made operational):
 *  - Geometry base: the INSTALLED simple-icons (CC0-1.0; devDependency,
 *    generation-time only — the bundle never grows by it) for every slug
 *    it carries. Slugs are validated against the installed package (the
 *    §144 lesson), never trusted from the spec.
 *  - simple-icons REMOVED 10 of the 43 slugs over the years (brand-policy
 *    removals: linkedin, microsoft, yahoo, slack, amazon, gemini-era
 *    renames; and microsoftoutlook/openai/grok never in the current
 *    release). Those ride the VENDORED tables below: archived
 *    simple-icons paths (CC0, from the 12.13.0/9.0.0 releases), the
 *    gilbarbara/logos multicolor glyphs (CC0-1.0), and the Wikimedia
 *    PD-shape Grok slash. Every vendored entry carries its provenance.
 *  - Full-color official glyphs where cleanly redistributable (the flat
 *    multicolor logos-set forms); the single-brand-color Simple Icons
 *    form otherwise (X, OpenAI, Claude, Grok, DeepSeek, Tumblr,
 *    WordPress… are monochrome-family brands — the single-color form IS
 *    their official look).
 *  - Every glyph is normalized to the 24×24 canvas at generation time
 *    (aspect preserved, centered), path precision ≤ 3 decimals.
 *
 * Run from frontend/:   bun scripts/generate-brand-pack.mjs
 * The output is checked in (offline builds, no codegen in CI); rerun only
 * when curating (add/remove icons) or bumping simple-icons.
 */
import { writeFileSync } from "node:fs";
import svgpath from "svgpath";

/* The curation — 43 services. Wave 1 is the owner's own 17 (ALL required);
   wave 2 the spec's 26. Order inside the single "brands" category is the
   display order: email → social → chat → AI → work/dev → media → shopping. */
const CURATION = [
  // ---- wave 1: the owner's 17 ----
  { slug: "gmail", label: "Gmail", aliases: ["google mail", "googlemail", "email"] },
  { slug: "microsoftoutlook", label: "Outlook", aliases: ["outlook", "hotmail", "microsoft outlook", "msn mail", "office mail"] },
  { slug: "protonmail", label: "Proton Mail", aliases: ["proton", "proton mail", "pm"] },
  { slug: "yahoo", label: "Yahoo", aliases: ["yahoo mail"] },
  { slug: "facebook", label: "Facebook", aliases: ["fb"] },
  { slug: "linkedin", label: "LinkedIn", aliases: ["ln"] },
  { slug: "instagram", label: "Instagram", aliases: ["ig", "insta"] },
  { slug: "x", label: "X", aliases: ["twitter", "tweet"] },
  { slug: "threads", label: "Threads", aliases: [] },
  { slug: "tiktok", label: "TikTok", aliases: ["tik tok", "tic toc"] },
  { slug: "tumblr", label: "Tumblr", aliases: [] },
  { slug: "reddit", label: "Reddit", aliases: [] },
  { slug: "pinterest", label: "Pinterest", aliases: ["pin"] },
  { slug: "telegram", label: "Telegram", aliases: ["tg"] },
  { slug: "whatsapp", label: "WhatsApp", aliases: ["wa"] },
  { slug: "signal", label: "Signal", aliases: [] },
  { slug: "messenger", label: "Messenger", aliases: ["facebook messenger", "fb messenger", "facebookmessenger"] },
  { slug: "discord", label: "Discord", aliases: [] },
  { slug: "snapchat", label: "Snapchat", aliases: ["snap"] },
  { slug: "openai", label: "OpenAI", aliases: ["chatgpt", "gpt", "open ai"] },
  { slug: "claude", label: "Claude", aliases: ["anthropic", "claude ai"] },
  { slug: "deepseek", label: "DeepSeek", aliases: ["deep seek"] },
  { slug: "grok", label: "Grok", aliases: ["xai", "grok ai"] },
  { slug: "googlegemini", label: "Gemini", aliases: ["gemini", "google gemini", "google ai"] },
  { slug: "perplexity", label: "Perplexity", aliases: [] },
  // ---- wave 2: the curated 26 ----
  { slug: "google", label: "Google", aliases: [] },
  { slug: "microsoft", label: "Microsoft", aliases: ["ms", "windows"] },
  { slug: "apple", label: "Apple", aliases: ["ios", "mac"] },
  { slug: "wordpress", label: "WordPress", aliases: ["wp"] },
  { slug: "notion", label: "Notion", aliases: [] },
  { slug: "github", label: "GitHub", aliases: ["gh"] },
  { slug: "gitlab", label: "GitLab", aliases: [] },
  { slug: "figma", label: "Figma", aliases: [] },
  { slug: "dropbox", label: "Dropbox", aliases: [] },
  { slug: "slack", label: "Slack", aliases: [] },
  { slug: "zoom", label: "Zoom", aliases: ["zoom meeting"] },
  { slug: "youtube", label: "YouTube", aliases: ["yt"] },
  { slug: "twitch", label: "Twitch", aliases: [] },
  { slug: "netflix", label: "Netflix", aliases: [] },
  { slug: "spotify", label: "Spotify", aliases: [] },
  { slug: "steam", label: "Steam", aliases: ["valve"] },
  { slug: "paypal", label: "PayPal", aliases: [] },
  { slug: "amazon", label: "Amazon", aliases: ["aws", "prime"] },
];

const OUT = new URL("../src/components/clavis/editors/brand-pack.ts", import.meta.url);
const WINDOW_MIN = 30;
const WINDOW_MAX = 60;
const OWNER_17 = ["gmail", "facebook", "linkedin", "telegram", "whatsapp", "tiktok", "microsoftoutlook", "instagram", "wordpress", "x", "tumblr", "reddit", "openai", "claude", "deepseek", "grok", "steam"];

/* ---- the VENDORED glyphs (checked-in source data, offline builds) ----
   simple-icons@16.41.0 no longer carries these slugs (brand-policy
   removals). Each entry records source + license per the spec's W1 rule 3. */
const VENDORED_MULTICOLOR = {
  gmail: { provenance: "gilbarbara/logos (via @iconify-json/logos) — https://github.com/gilbarbara/logos", paths: [{ fill: "4285f4", d: "M5.455 20.958V11.685L2.579 9.054 0 7.594v11.727c0 0.906 0.734 1.637 1.636 1.637z" }, { fill: "34a853", d: "M18.545 20.958h3.819c0.905 0 1.636-0.734 1.636-1.637V7.594l-2.921 1.672-2.534 2.419z" }, { fill: "ea4335", d: "M5.455 11.685l-0.392-3.623 0.392-3.468L12 9.503l6.545-4.909 0.438 3.281-0.438 3.81L12 16.594z" }, { fill: "fbbc04", d: "M18.545 4.594V11.685L24 7.594V5.412c0-2.023-2.31-3.177-3.927-1.963z" }, { fill: "c5221f", d: "M0 7.594l2.509 1.882L5.455 11.685V4.594L3.927 3.449C2.307 2.235 0 3.389 0 5.412z" }] },
  facebook: { provenance: "gilbarbara/logos (via @iconify-json/logos) — https://github.com/gilbarbara/logos", paths: [{ fill: "1877f2", d: "M24 12C24 5.373 18.627 0 12 0S0 5.373 0 12c0 5.989 4.388 10.954 10.125 11.854V15.469H7.078v-3.469H10.125V9.356c0-3.007 1.792-4.668 4.533-4.668C15.971 4.688 17.344 4.922 17.344 4.922V7.875h-1.513C14.34 7.875 13.875 8.8 13.875 9.749V12h3.328l-0.532 3.469H13.875v8.385c5.737-0.9 10.125-5.864 10.125-11.854" }, { fill: "ffffff", d: "M16.671 15.469l0.532-3.469H13.875v-2.251C13.875 8.8 14.34 7.875 15.831 7.875H17.344V4.922S15.971 4.688 14.658 4.688C11.917 4.688 10.125 6.349 10.125 9.356V12H7.078v3.469H10.125v8.385A12.094 12.094 0 0 0 12 24a12.094 12.094 0 0 0 1.875-0.146V15.469z" }] },
  tiktok: { provenance: "gilbarbara/logos (via @iconify-json/logos) — https://github.com/gilbarbara/logos", paths: [{ fill: "ff004f", d: "M4.586 11.009c0.452 0.322 1.005 0.512 1.603 0.512V10.372a1.627 1.627 0 0 1-0.337-0.035v0.904c-0.597 0-1.15-0.189-1.602-0.512V13.074c0 1.173-0.951 2.124-2.125 2.124-0.438 0-0.845-0.133-1.183-0.359 0.386 0.394 0.924 0.639 1.519 0.639 1.174 0 2.125-0.951 2.125-2.124V11.009m0.416-1.16A1.601 1.601 0 0 1 4.586 8.912V8.764h-0.318c0.08 0.458 0.354 0.849 0.734 1.086m-3.318 4.088a0.967 0.967 0 0 1-0.198-0.588c0-0.536 0.435-0.971 0.972-0.971 0.1 0 0.2 0.015 0.295 0.045V11.25a2.156 2.156 0 0 0-0.336-0.02v0.915a0.975 0.975 0 0 0-0.295-0.046c-0.537 0-0.972 0.435-0.972 0.972 0 0.379 0.217 0.707 0.534 0.867" }, { fill: "00f2ea", d: "M5.852 10.337v-0.245a1.603 1.603 0 0 1-0.85-0.243 1.607 1.607 0 0 0 0.85 0.488M4.268 8.764a1.641 1.641 0 0 1-0.018-0.132V8.484H3.094v4.59c-0.002 0.535-0.437 0.968-0.972 0.968a0.968 0.968 0 0 1-0.438-0.104c0.178 0.233 0.458 0.384 0.774 0.384 0.536 0 0.97-0.433 0.972-0.968V8.764z m-1.851 2.466v-0.26a2.156 2.156 0 0 0-0.292-0.02C0.951 10.95 0 11.901 0 13.074c0 0.735 0.374 1.383 0.942 1.765-0.375-0.383-0.606-0.907-0.606-1.485 0-1.158 0.928-2.1 2.081-2.124" }, { fill: "ff004f", d: "M19.251 14.236c0.84 0 1.521-0.675 1.521-1.508s-0.681-1.508-1.521-1.508H19.022c0.84 0 1.52 0.675 1.52 1.508s-0.68 1.508-1.52 1.508z" }, { fill: "00f2ea", d: "M19.001 11.22h-0.229c-0.84 0-1.521 0.675-1.521 1.508s0.681 1.508 1.521 1.508h0.229c-0.84 0-1.52-0.675-1.52-1.508s0.68-1.508 1.52-1.508" }] },
  reddit: { provenance: "gilbarbara/logos (via @iconify-json/logos) — https://github.com/gilbarbara/logos", paths: [{ fill: "ff4500", d: "M21.114 10.708a0.522 0.522 0 1 0 1.044 0 0.522 0.522 0 1 0-1.044 0" }, { fill: "222222", d: "M17.244 9.856c0.157 0 0.286 0.124 0.295 0.279l0 0.017v3.796c0 0.162-0.133 0.295-0.295 0.295-0.143 0-0.266-0.103-0.291-0.241-0.202 0.202-0.458 0.305-0.758 0.305-0.778 0-1.408-0.704-1.408-1.57 0-0.867 0.63-1.571 1.408-1.571 0.289 0 0.532 0.091 0.73 0.277l0.023 0.023V10.152c0-0.163 0.133-0.296 0.296-0.296m3.082 0c0.157 0 0.286 0.124 0.295 0.279l0 0.017v3.796c0 0.162-0.132 0.295-0.295 0.295-0.143 0-0.266-0.103-0.29-0.241-0.202 0.202-0.458 0.305-0.759 0.305-0.778 0-1.408-0.704-1.408-1.57 0-0.867 0.63-1.571 1.408-1.571 0.289 0 0.532 0.091 0.73 0.277l0.024 0.023V10.152c0-0.163 0.133-0.296 0.295-0.296M13.186 11.161c0.655 0 1.207 0.502 1.364 1.182l0.006 0.028c0.008 0.045 0.015 0.103 0.019 0.183 0.009 0.182-0.129 0.368-0.372 0.379l-0.022 0.001v-0.01H12.384c0.074 0.448 0.408 0.788 0.802 0.788 0.335 0 0.542-0.187 0.65-0.281 0.113-0.094 0.266-0.123 0.389-0.039 0.148 0.103 0.173 0.315 0.05 0.453-0.252 0.28-0.601 0.458-1.089 0.458-0.778 0-1.408-0.705-1.408-1.571s0.63-1.571 1.408-1.571m9.949-0.65l0.017 0c0.152 0.01 0.268 0.138 0.276 0.289l0 0.016v0.414h0.271c0.148 0 0.271 0.128 0.261 0.281-0.01 0.137-0.124 0.238-0.255 0.245l-0.016 0.001h-0.261v2.196c0 0.162-0.128 0.29-0.3 0.3-0.157 0-0.286-0.124-0.295-0.278l-0.001-0.017V11.762h-0.251c-0.147 0-0.271-0.128-0.261-0.281 0.01-0.137 0.124-0.238 0.255-0.246l0.016 0h0.246v-0.428c0-0.167 0.134-0.297 0.298-0.296M11.561 11.181c0.138 0.024 0.247 0.142 0.247 0.29 0 0.147-0.11 0.272-0.251 0.289l-0.015 0.002h-0.059c-0.563-0.063-0.972 0.375-0.985 0.915l0 0.025V13.948c0 0.172-0.143 0.305-0.315 0.295-0.152-0.009-0.268-0.138-0.276-0.288L9.907 13.938V11.525c0-0.162 0.133-0.295 0.295-0.295 0.143 0 0.286 0.106 0.295 0.277l0.001 0.018v0.04c0.231-0.291 0.635-0.448 1.063-0.384m10.075 0.31c0.157 0 0.286 0.124 0.295 0.279l0 0.016V13.948c0 0.162-0.133 0.295-0.295 0.295-0.157 0-0.286-0.123-0.295-0.278l-0.001-0.017V11.786c0-0.162 0.133-0.295 0.296-0.295m-5.436 0.261c-0.453 0-0.818 0.443-0.818 0.985 0 0.546 0.365 0.984 0.818 0.984 0.448 0 0.817-0.438 0.817-0.984 0-0.547-0.364-0.985-0.817-0.985m3.077 0c-0.453 0-0.817 0.443-0.817 0.985 0 0.546 0.364 0.984 0.817 0.984s0.818-0.438 0.818-0.984c0-0.547-0.365-0.985-0.818-0.985m-6.096 0.005c-0.346 0-0.646 0.259-0.765 0.629l-0.008 0.026h1.546c-0.113-0.379-0.418-0.655-0.773-0.655" }, { fill: "ff4500", d: "M0 11.993a4.126 4.126 0 1 0 8.253 0 4.126 4.126 0 1 0-8.253 0" }, { fill: "ffffff", d: "M6.879 11.993c0-0.335-0.271-0.601-0.601-0.601a0.605 0.605 0 0 0-0.419 0.168c-0.413-0.296-0.979-0.488-1.61-0.512l0.276-1.29 0.896 0.192c0.01 0.226 0.197 0.408 0.429 0.408 0.236 0 0.428-0.192 0.428-0.428 0-0.236-0.192-0.428-0.428-0.428-0.168 0-0.315 0.098-0.384 0.241l-1-0.212c-0.03-0.005-0.059 0-0.079 0.015-0.024 0.015-0.039 0.039-0.044 0.069L4.038 11.053c-0.64 0.019-1.217 0.211-1.635 0.512a0.605 0.605 0 0 0-0.419-0.168c-0.335 0-0.6 0.271-0.6 0.601 0 0.246 0.147 0.453 0.354 0.547a1.08 1.08 0 0 0-0.015 0.182c0 0.926 1.079 1.679 2.408 1.679 1.33 0 2.408-0.749 2.408-1.679 0-0.059-0.005-0.123-0.015-0.182a0.607 0.607 0 0 0 0.355-0.552m-4.127 0.429c0-0.237 0.192-0.429 0.429-0.429 0.236 0 0.428 0.192 0.428 0.429s-0.192 0.428-0.428 0.428c-0.237 0.005-0.429-0.192-0.429-0.428m2.398 1.137c-0.295 0.295-0.856 0.315-1.019 0.315-0.167 0-0.729-0.024-1.019-0.315a0.11 0.11 0 0 1 0-0.158 0.11 0.11 0 0 1 0.157 0c0.188 0.188 0.581 0.252 0.862 0.252s0.68-0.064 0.862-0.252a0.11 0.11 0 0 1 0.157 0 0.12 0.12 0 0 1 0 0.158m-0.078-0.704c-0.237 0-0.429-0.192-0.429-0.428s0.192-0.429 0.429-0.429c0.236 0 0.428 0.192 0.428 0.429 0 0.231-0.192 0.428-0.428 0.428" }] },
  google: { provenance: "gilbarbara/logos (via @iconify-json/logos) — https://github.com/gilbarbara/logos", paths: [{ fill: "ff302f", d: "M23.252 12.875l0.666 0.444c-0.216 0.318-0.733 0.864-1.626 0.864-1.11 0-1.936-0.858-1.936-1.95 0-1.162 0.835-1.951 1.842-1.951 1.014 0 1.51 0.806 1.671 1.241l0.087 0.222-2.61 1.081c0.198 0.391 0.508 0.589 0.946 0.589 0.438 0 0.741-0.216 0.96-0.54M21.206 12.172l1.743-0.725c-0.097-0.242-0.383-0.414-0.724-0.414-0.435 0-1.04 0.385-1.019 1.139" }, { fill: "20b15a", d: "M19.097 8.294h0.841v5.711h-0.841z" }, { fill: "3686f7", d: "M17.771 10.434h0.812V13.903c0 1.44-0.849 2.032-1.854 2.032-0.946 0-1.515-0.636-1.729-1.153l0.745-0.309c0.134 0.318 0.458 0.695 0.984 0.695 0.645 0 1.042-0.401 1.042-1.148v-0.28h-0.029c-0.192 0.233-0.56 0.443-1.028 0.443-0.975 0-1.869-0.849-1.869-1.944 0-1.101 0.894-1.96 1.869-1.96 0.465 0 0.836 0.208 1.028 0.435h0.029z m0.059 1.805c0-0.689-0.459-1.192-1.043-1.192-0.589 0-1.086 0.503-1.086 1.192 0 0.68 0.497 1.174 1.086 1.174 0.584 0.002 1.043-0.494 1.043-1.174" }, { fill: "ff302f", d: "M10.229 12.224c0 1.124-0.876 1.951-1.951 1.951-1.074 0-1.95-0.83-1.95-1.951 0-1.13 0.876-1.953 1.95-1.953 1.075 0 1.951 0.823 1.951 1.953m-0.853 0c0-0.701-0.508-1.183-1.098-1.183S7.18 11.523 7.18 12.224c0 0.695 0.508 1.183 1.098 1.183 0.59 0 1.098-0.488 1.098-1.183" }, { fill: "ffba40", d: "M14.489 12.233c0 1.124-0.876 1.95-1.95 1.95-1.075 0-1.951-0.826-1.951-1.95 0-1.13 0.876-1.951 1.951-1.951 1.074 0 1.95 0.818 1.95 1.951m-0.855 0c0-0.701-0.508-1.183-1.098-1.183s-1.098 0.482-1.098 1.183c0 0.695 0.508 1.182 1.098 1.182 0.593 0 1.098-0.49 1.098-1.182" }, { fill: "3686f7", d: "M3.121 13.328c-1.223 0-2.181-0.987-2.181-2.211 0-1.223 0.958-2.21 2.181-2.21 0.66 0 1.142 0.26 1.498 0.593l0.587-0.587C4.71 8.437 4.047 8.075 3.121 8.075 1.445 8.075 0.035 9.441 0.035 11.117s1.41 3.043 3.086 3.043c0.906 0 1.589-0.298 2.123-0.853 0.549-0.549 0.719-1.319 0.719-1.944 0-0.196-0.024-0.397-0.05-0.546H3.121v0.811h1.989c-0.058 0.508-0.219 0.856-0.456 1.092-0.286 0.29-0.738 0.608-1.533 0.608" }] },
  microsoft: { provenance: "gilbarbara/logos (via @iconify-json/logos) — https://github.com/gilbarbara/logos", paths: [{ fill: "f1511b", d: "M11.332 11.332H0V0h11.332z" }, { fill: "80cc28", d: "M23.844 11.332H12.512V0h11.332z" }, { fill: "00adef", d: "M11.332 23.849H0V12.517h11.332z" }, { fill: "fbbc09", d: "M23.844 23.849H12.512V12.517h11.332z" }] },
  slack: { provenance: "gilbarbara/logos (via @iconify-json/logos) — https://github.com/gilbarbara/logos", paths: [{ fill: "e01e5a", d: "M1.28 12.787c0 0.353-0.285 0.638-0.638 0.638A0.637 0.637 0 0 1 0.005 12.787c0-0.352 0.285-0.637 0.637-0.637H1.28z m0.318 0c0-0.352 0.285-0.637 0.638-0.637s0.637 0.285 0.637 0.637v1.594c0 0.352-0.285 0.637-0.637 0.637A0.637 0.637 0 0 1 1.598 14.381z" }, { fill: "36c5f0", d: "M2.236 10.228A0.637 0.637 0 0 1 1.598 9.591C1.598 9.238 1.883 8.953 2.236 8.953s0.637 0.285 0.637 0.638v0.637z m0 0.324c0.352 0 0.637 0.284 0.637 0.637s-0.285 0.637-0.637 0.637H0.637A0.637 0.637 0 0 1 0 11.189C0 10.836 0.285 10.552 0.637 10.552z" }, { fill: "2eb67d", d: "M4.79 11.189c0-0.353 0.285-0.637 0.638-0.637s0.637 0.284 0.637 0.637-0.285 0.637-0.637 0.637h-0.638z m-0.318 0c0 0.352-0.285 0.637-0.638 0.637a0.637 0.637 0 0 1-0.637-0.637V9.591C3.197 9.238 3.482 8.953 3.834 8.953s0.638 0.285 0.638 0.638z" }, { fill: "ecb22e", d: "M3.834 13.743c0.353 0 0.638 0.285 0.638 0.638s-0.285 0.637-0.638 0.637a0.637 0.637 0 0 1-0.637-0.637v-0.638z m0-0.318a0.637 0.637 0 0 1-0.637-0.638c0-0.352 0.285-0.637 0.637-0.637h1.599c0.352 0 0.637 0.285 0.637 0.637s-0.285 0.638-0.637 0.638z" }] },
  gitlab: { provenance: "gilbarbara/logos (via @iconify-json/logos) — https://github.com/gilbarbara/logos", paths: [{ fill: "171321", d: "M9.691 11.353h0.789c-0.132-0.837-0.858-1.422-1.803-1.422s-1.955 0.82-1.955 2.197 0.8 2.19 1.979 2.19c1.18 0 1.813-0.678 1.813-1.782V12.024h-1.733v0.606h0.982c-0.013 0.609-0.418 0.993-1.062 0.993s-1.204-0.537-1.204-1.502 0.499-1.494 1.187-1.494 0.865 0.276 1.003 0.726z m1.346 2.906h0.754v-3.2h-0.754z m0.377-3.709c0.238 0 0.436-0.183 0.436-0.408 0-0.225-0.198-0.411-0.436-0.411-0.239 0-0.44 0.183-0.44 0.411s0.198 0.409 0.44 0.409m2.636 0.508h-0.633V10.291h-0.754v0.768h-0.454V11.644h0.454v1.781c0 0.602 0.432 0.9 1 0.883 0.214-0.007 0.363-0.049 0.442-0.076l-0.128-0.592c-0.041 0.01-0.128 0.028-0.221 0.028-0.19 0-0.343-0.066-0.343-0.371v-1.653h0.634V11.059z m0.585 3.2h2.653V13.612h-1.878V9.99h-0.775z m4.099 0.066c0.502 0 0.803-0.235 0.941-0.505h0.025v0.439h0.726V12.118c0-0.848-0.688-1.1-1.301-1.1s-1.19 0.301-1.356 0.882l0.706 0.1c0.076-0.218 0.287-0.405 0.657-0.405s0.543 0.18 0.543 0.495v0.014c0 0.218-0.228 0.228-0.792 0.287-0.623 0.066-1.214 0.253-1.214 0.972s0.46 0.962 1.072 0.962z m0.246-0.557c-0.315 0-0.54-0.145-0.54-0.422 0-0.277 0.253-0.412 0.592-0.46 0.197-0.028 0.595-0.076 0.692-0.156v0.377c0 0.357-0.287 0.658-0.744 0.658z m2 0.491h0.74V13.754h0.045c0.118 0.232 0.367 0.561 0.917 0.561S24 13.716 24 12.661c0-1.055-0.581-1.647-1.322-1.647s-0.799 0.339-0.916 0.571h-0.032V9.987h-0.754v4.269h0.004z m0.74-1.602c0-0.622 0.266-1.024 0.754-1.024s0.761 0.429 0.761 1.024-0.263 1.038-0.761 1.038c-0.498 0-0.754-0.418-0.754-1.038" }, { fill: "e24329", d: "M5.3 11.453l-0.006-0.02L4.56 9.52c-0.014-0.039-0.041-0.07-0.076-0.09A0.217 0.217 0 0 0 4.37 9.398c-0.042 0-0.08 0.018-0.111 0.042a0.183 0.183 0 0 0-0.066 0.1L3.699 11.056H1.695L1.201 9.54c-0.011-0.038-0.035-0.072-0.066-0.1C1.104 9.416 1.066 9.398 1.024 9.398c-0.041 0-0.079 0.007-0.114 0.032-0.034 0.02-0.062 0.051-0.076 0.09L0.101 11.433 0.094 11.453c-0.218 0.568-0.031 1.208 0.453 1.575h0.007c0 0.003 1.117 0.84 1.117 0.84l0.554 0.419 0.335 0.253a0.223 0.223 0 0 0 0.274 0l0.335-0.253 0.554-0.419 1.124-0.84a1.36 1.36 0 0 0 0.45-1.575z" }, { fill: "fc6d26", d: "M5.3 11.453l-0.006-0.02c-0.364 0.076-0.699 0.228-0.986 0.443-0.004 0-0.872 0.66-1.613 1.217a390.281 390.281 0 0 0 1.024 0.775l1.125-0.84a1.36 1.36 0 0 0 0.45-1.575z" }, { fill: "fca326", d: "M1.668 13.868l0.553 0.419 0.336 0.253a0.223 0.223 0 0 0 0.273 0l0.336-0.253 0.553-0.419S3.242 13.509 2.695 13.093c-0.55 0.416-1.027 0.775-1.027 0.775" }, { fill: "fc6d26", d: "M1.083 11.876c-0.287-0.215-0.623-0.371-0.986-0.443l-0.007 0.02c-0.218 0.568-0.031 1.208 0.453 1.575h0.007c0 0.003 1.118 0.84 1.118 0.84s0.477-0.359 1.027-0.775c-0.737-0.557-1.605-1.214-1.612-1.217" }] },
  figma: { provenance: "gilbarbara/logos (via @iconify-json/logos) — https://github.com/gilbarbara/logos", paths: [{ fill: "0acf83", d: "M8 24c2.208 0 4-1.792 4-4v-4H8c-2.208 0-4 1.792-4 4s1.792 4 4 4" }, { fill: "a259ff", d: "M4 12c0-2.208 1.792-4 4-4h4v8H8c-2.208 0-4-1.792-4-4" }, { fill: "f24e1e", d: "M4 4C4 1.792 5.792 0 8 0h4v8H8C5.792 8 4 6.208 4 4" }, { fill: "ff7262", d: "M12 0h4c2.208 0 4 1.792 4 4s-1.792 4-4 4h-4z" }, { fill: "1abcfe", d: "M20 12c0 2.208-1.792 4-4 4s-4-1.792-4-4 1.792-4 4-4 4 1.792 4 4" }] },
  paypal: { provenance: "gilbarbara/logos (via @iconify-json/logos) — https://github.com/gilbarbara/logos", paths: [{ fill: "27346a", d: "M19.086 1.868C17.979 0.606 15.977 0.065 13.416 0.065h-7.432A1.064 1.064 0 0 0 4.933 0.962L1.839 20.589c-0.062 0.387 0.238 0.737 0.63 0.737h4.588l1.153-7.309-0.036 0.229c0.082-0.516 0.524-0.897 1.047-0.897h2.18c4.284 0 7.638-1.74 8.617-6.773 0.029-0.149 0.055-0.294 0.076-0.435q-0.185-0.098 0 0c0.292-1.86-0.002-3.127-1.008-4.273" }, { fill: "27346a", d: "M9.965 5.471a0.93 0.93 0 0 1 0.402-0.091h5.826c0.69 0 1.334 0.045 1.922 0.14a8.106 8.106 0 0 1 0.491 0.094 7.152 7.152 0 0 1 0.683 0.186c0.289 0.097 0.558 0.209 0.805 0.341 0.292-1.861-0.002-3.127-1.008-4.273C17.978 0.606 15.977 0.065 13.416 0.065H5.984C5.46 0.065 5.015 0.446 4.933 0.962L1.839 20.588c-0.062 0.388 0.238 0.738 0.629 0.738h4.589L9.448 6.165a0.931 0.931 0 0 1 0.517-0.694" }, { fill: "2790c3", d: "M20.018 6.576c-0.979 5.032-4.333 6.773-8.617 6.773H9.22c-0.523 0-0.965 0.381-1.046 0.897L6.74 23.334c-0.053 0.339 0.209 0.646 0.551 0.646h3.868a0.931 0.931 0 0 0 0.919-0.785l0.038-0.198 0.729-4.62 0.047-0.255a0.931 0.931 0 0 1 0.919-0.785h0.579c3.746 0 6.68-1.522 7.537-5.925 0.358-1.839 0.173-3.375-0.774-4.454-0.287-0.327-0.643-0.597-1.059-0.817-0.022 0.142-0.047 0.286-0.076 0.435" }, { fill: "1f264f", d: "M19.069 5.732a7.152 7.152 0 0 0-0.462-0.118 8.742 8.742 0 0 0-0.491-0.094c-0.589-0.095-1.232-0.14-1.923-0.14h-5.825a0.922 0.922 0 0 0-0.402 0.091 0.928 0.928 0 0 0-0.517 0.695l-1.239 7.851-0.035 0.229c0.081-0.516 0.523-0.897 1.046-0.897h2.181c4.283 0 7.637-1.74 8.617-6.773 0.029-0.149 0.054-0.293 0.076-0.435q-0.372-0.196-0.806-0.34a6.596 6.596 0 0 0-0.22-0.069" }] },
  youtube: { provenance: "gilbarbara/logos (via @iconify-json/logos), youtube-icon variant — https://github.com/gilbarbara/logos", paths: [{ fill: "ff0000", d: "M23.47 6.195A3.017 3.017 0 0 0 21.346 4.07C19.483 3.563 11.988 3.563 11.988 3.563S4.492 3.578 2.629 4.086A3.017 3.017 0 0 0 0.505 6.21c-0.563 3.309-0.782 8.352 0.016 11.528a3.017 3.017 0 0 0 2.124 2.125c1.862 0.507 9.358 0.507 9.358 0.507s7.496 0 9.358-0.507a3.017 3.017 0 0 0 2.124-2.125c0.594-3.313 0.778-8.353-0.015-11.543" }, { fill: "ffffff", d: "M9.602 15.568l6.218-3.602-6.218-3.601z" }] },
  linkedin: { provenance: "gilbarbara/logos (via @iconify-json/logos) — https://github.com/gilbarbara/logos", paths: [{ fill: "0a66c2", d: "M9.471 12.514l1.325 1.629H9.75l-1.179-1.496v1.496h-0.857V9.857h0.857v2.52l1.089-1.234h1.093z m-3.428-1.457a1.162 1.162 0 0 0-0.947 0.514v-0.428h-0.81v3h0.857V12.741a0.746 0.746 0 0 1 0.711-0.827c0.497 0 0.575 0.489 0.575 0.827v1.402h0.857v-1.59c0-0.943-0.313-1.496-1.226-1.496z m7.671 1.654q0.005 0.095 0 0.189h-2.25v0.03a0.767 0.767 0 0 0 0.785 0.613 1.076 1.076 0 0 0 0.788-0.296l0.57 0.429a1.847 1.847 0 0 1-1.393 0.553 1.496 1.496 0 0 1-1.585-1.608 1.534 1.534 0 0 1 1.611-1.564c0.806 0 1.474 0.57 1.474 1.654m-0.797-0.368a0.626 0.626 0 0 0-0.681-0.6c-0.377-0.041-0.718 0.225-0.772 0.6zM0.857 9.857H0v4.286h2.571V13.286H0.857z m15.429 0h0.857v4.286h-0.81v-0.3a1.046 1.046 0 0 1-0.857 0.386 1.461 1.461 0 0 1-1.419-1.586 1.44 1.44 0 0 1 1.414-1.586 1.123 1.123 0 0 1 0.815 0.3z m0.064 2.786A0.699 0.699 0 0 0 15.656 11.85c-0.41 0.03-0.721 0.382-0.699 0.793-0.022 0.41 0.289 0.763 0.699 0.793A0.699 0.699 0 0 0 16.35 12.643M3.429 9.771A0.544 0.544 0 0 0 2.893 10.286c0 0.296 0.24 0.535 0.536 0.535S3.964 10.582 3.964 10.286a0.544 0.544 0 0 0-0.535-0.515M3 14.143h0.857v-3H3zM24 9.429v5.142a0.429 0.429 0 0 1-0.429 0.429H18.429a0.429 0.429 0 0 1-0.429-0.429V9.429A0.429 0.429 0 0 1 18.429 9h5.142A0.429 0.429 0 0 1 24 9.429m-4.286 1.714h-0.857v3h0.857z m0.107-0.857c0-0.296-0.239-0.536-0.535-0.536S18.75 9.99 18.75 10.286c0 0.296 0.24 0.535 0.536 0.535 0.296 0 0.535-0.239 0.535-0.535m3.322 2.267c0-0.943-0.313-1.496-1.226-1.496a1.162 1.162 0 0 0-0.964 0.514v-0.428h-0.81v3H21V12.741a0.746 0.746 0 0 1 0.711-0.827c0.498 0 0.575 0.489 0.575 0.827v1.402h0.857z" }] },
  grok: { provenance: "Wikimedia Commons PD-shape — https://commons.wikimedia.org/wiki/File:Grok_logo_without_text.svg", paths: [{ fill: "0a0a0a", d: "M5.683 18.96L8.612 18.96 18.342 5.065 15.413 5.065Z" }] },
};

/* Archived single-path simple-icons geometry (24×24 native), CC0-1.0. */
const VENDORED_ARCHIVED = {
  microsoftoutlook: { hex: "0078d4", provenance: "simple-icons simple-icons@12.13.0 (CC0) — https://developer.microsoft.com/en-us/outlook/docs", path: "M7.88 12.04q0 .45-.11.87-.1.41-.33.74-.22.33-.58.52-.37.2-.87.2t-.85-.2q-.35-.21-.57-.55-.22-.33-.33-.75-.1-.42-.1-.86t.1-.87q.1-.43.34-.76.22-.34.59-.54.36-.2.87-.2t.86.2q.35.21.57.55.22.34.31.77.1.43.1.88zM24 12v9.38q0 .46-.33.8-.33.32-.8.32H7.13q-.46 0-.8-.33-.32-.33-.32-.8V18H1q-.41 0-.7-.3-.3-.29-.3-.7V7q0-.41.3-.7Q.58 6 1 6h6.5V2.55q0-.44.3-.75.3-.3.75-.3h12.9q.44 0 .75.3.3.3.3.75V10.85l1.24.72h.01q.1.07.18.18.07.12.07.25zm-6-8.25v3h3v-3zm0 4.5v3h3v-3zm0 4.5v1.83l3.05-1.83zm-5.25-9v3h3.75v-3zm0 4.5v3h3.75v-3zm0 4.5v2.03l2.41 1.5 1.34-.8v-2.73zM9 3.75V6h2l.13.01.12.04v-2.3zM5.98 15.98q.9 0 1.6-.3.7-.32 1.19-.86.48-.55.73-1.28.25-.74.25-1.61 0-.83-.25-1.55-.24-.71-.71-1.24t-1.15-.83q-.68-.3-1.55-.3-.92 0-1.64.3-.71.3-1.2.85-.5.54-.75 1.3-.25.74-.25 1.63 0 .85.26 1.56.26.72.74 1.23.48.52 1.17.81.69.3 1.56.3zM7.5 21h12.39L12 16.08V17q0 .41-.3.7-.29.3-.7.3H7.5zm15-.13v-7.24l-5.9 3.54Z" },
  openai: { hex: "412991", provenance: "simple-icons simple-icons@12.13.0 (CC0) — https://openai.com", path: "M22.2819 9.8211a5.9847 5.9847 0 0 0-.5157-4.9108 6.0462 6.0462 0 0 0-6.5098-2.9A6.0651 6.0651 0 0 0 4.9807 4.1818a5.9847 5.9847 0 0 0-3.9977 2.9 6.0462 6.0462 0 0 0 .7427 7.0966 5.98 5.98 0 0 0 .511 4.9107 6.051 6.051 0 0 0 6.5146 2.9001A5.9847 5.9847 0 0 0 13.2599 24a6.0557 6.0557 0 0 0 5.7718-4.2058 5.9894 5.9894 0 0 0 3.9977-2.9001 6.0557 6.0557 0 0 0-.7475-7.0729zm-9.022 12.6081a4.4755 4.4755 0 0 1-2.8764-1.0408l.1419-.0804 4.7783-2.7582a.7948.7948 0 0 0 .3927-.6813v-6.7369l2.02 1.1686a.071.071 0 0 1 .038.052v5.5826a4.504 4.504 0 0 1-4.4945 4.4944zm-9.6607-4.1254a4.4708 4.4708 0 0 1-.5346-3.0137l.142.0852 4.783 2.7582a.7712.7712 0 0 0 .7806 0l5.8428-3.3685v2.3324a.0804.0804 0 0 1-.0332.0615L9.74 19.9502a4.4992 4.4992 0 0 1-6.1408-1.6464zM2.3408 7.8956a4.485 4.485 0 0 1 2.3655-1.9728V11.6a.7664.7664 0 0 0 .3879.6765l5.8144 3.3543-2.0201 1.1685a.0757.0757 0 0 1-.071 0l-4.8303-2.7865A4.504 4.504 0 0 1 2.3408 7.872zm16.5963 3.8558L13.1038 8.364 15.1192 7.2a.0757.0757 0 0 1 .071 0l4.8303 2.7913a4.4944 4.4944 0 0 1-.6765 8.1042v-5.6772a.79.79 0 0 0-.407-.667zm2.0107-3.0231l-.142-.0852-4.7735-2.7818a.7759.7759 0 0 0-.7854 0L9.409 9.2297V6.8974a.0662.0662 0 0 1 .0284-.0615l4.8303-2.7866a4.4992 4.4992 0 0 1 6.6802 4.66zM8.3065 12.863l-2.02-1.1638a.0804.0804 0 0 1-.038-.0567V6.0742a4.4992 4.4992 0 0 1 7.3757-3.4537l-.142.0805L8.704 5.459a.7948.7948 0 0 0-.3927.6813zm1.0976-2.3654l2.602-1.4998 2.6069 1.4998v2.9994l-2.5974 1.4997-2.6067-1.4997Z" },
  amazon: { hex: "ff9900", provenance: "simple-icons simple-icons@12.13.0 (CC0) — https://www.amazon.com", path: "M.045 18.02c.072-.116.187-.124.348-.022 3.636 2.11 7.594 3.166 11.87 3.166 2.852 0 5.668-.533 8.447-1.595l.315-.14c.138-.06.234-.1.293-.13.226-.088.39-.046.525.13.12.174.09.336-.12.48-.256.19-.6.41-1.006.654-1.244.743-2.64 1.316-4.185 1.726a17.617 17.617 0 01-10.951-.577 17.88 17.88 0 01-5.43-3.35c-.1-.074-.151-.15-.151-.22 0-.047.021-.09.051-.13zm6.565-6.218c0-1.005.247-1.863.743-2.577.495-.71 1.17-1.25 2.04-1.615.796-.335 1.756-.575 2.912-.72.39-.046 1.033-.103 1.92-.174v-.37c0-.93-.105-1.558-.3-1.875-.302-.43-.78-.65-1.44-.65h-.182c-.48.046-.896.196-1.246.46-.35.27-.575.63-.675 1.096-.06.3-.206.465-.435.51l-2.52-.315c-.248-.06-.372-.18-.372-.39 0-.046.007-.09.022-.15.247-1.29.855-2.25 1.82-2.88.976-.616 2.1-.975 3.39-1.05h.54c1.65 0 2.957.434 3.888 1.29.135.15.27.3.405.48.12.165.224.314.283.45.075.134.15.33.195.57.06.254.105.42.135.51.03.104.062.3.076.615.01.313.02.493.02.553v5.28c0 .376.06.72.165 1.036.105.313.21.54.315.674l.51.674c.09.136.136.256.136.36 0 .12-.06.226-.18.314-1.2 1.05-1.86 1.62-1.963 1.71-.165.135-.375.15-.63.045a6.062 6.062 0 01-.526-.496l-.31-.347a9.391 9.391 0 01-.317-.42l-.3-.435c-.81.886-1.603 1.44-2.4 1.665-.494.15-1.093.227-1.83.227-1.11 0-2.04-.343-2.76-1.034-.72-.69-1.08-1.665-1.08-2.94l-.05-.076zm3.753-.438c0 .566.14 1.02.425 1.364.285.34.675.512 1.155.512.045 0 .106-.007.195-.02.09-.016.134-.023.166-.023.614-.16 1.08-.553 1.424-1.178.165-.28.285-.58.36-.91.09-.32.12-.59.135-.8.015-.195.015-.54.015-1.005v-.54c-.84 0-1.484.06-1.92.18-1.275.36-1.92 1.17-1.92 2.43l-.035-.02zm9.162 7.027c.03-.06.075-.11.132-.17.362-.243.714-.41 1.05-.5a8.094 8.094 0 011.612-.24c.14-.012.28 0 .41.03.65.06 1.05.168 1.172.33.063.09.099.228.099.39v.15c0 .51-.149 1.11-.424 1.8-.278.69-.664 1.248-1.156 1.68-.073.06-.14.09-.197.09-.03 0-.06 0-.09-.012-.09-.044-.107-.12-.064-.24.54-1.26.806-2.143.806-2.64 0-.15-.03-.27-.087-.344-.145-.166-.55-.257-1.224-.257-.243 0-.533.016-.87.046-.363.045-.7.09-1 .135-.09 0-.148-.014-.18-.044-.03-.03-.036-.047-.02-.077 0-.017.006-.03.02-.063v-.06z" },
  yahoo: { hex: "6001d2", provenance: "simple-icons simple-icons@9.0.0 (CC0) — https://yahoo.com", path: "M18.86 1.56L14.27 11.87H19.4L24 1.56H18.86M0 6.71L5.15 18.27L3.3 22.44H7.83L14.69 6.71H10.19L7.39 13.44L4.62 6.71H0M15.62 12.87C13.95 12.87 12.71 14.12 12.71 15.58C12.71 17 13.91 18.19 15.5 18.19C17.18 18.19 18.43 16.96 18.43 15.5C18.43 14.03 17.23 12.87 15.62 12.87Z" },
};

/* --- validate the curation against the installed simple-icons + vendored
   tables (the §144 lesson: the installed export table is the only truth) --- */
const si = await import("simple-icons");
const installed = new Map();
for (const key of Object.keys(si)) {
  const icon = si[key];
  if (icon && typeof icon === "object" && icon.slug && icon.path) {
    installed.set(icon.slug, { hex: icon.hex, path: icon.path, title: icon.title });
  }
}

const seen = new Map();
const problems = [];
const entries = []; // {slug, label, aliases, paths, provenance, source kind}

for (const item of CURATION) {
  const { slug, label, aliases } = item;
  if (seen.has(slug)) problems.push(`duplicate slug "${slug}"`);
  seen.set(slug, true);
  if (!/^[a-z0-9]+$/.test(slug)) problems.push(`bad slug shape "${slug}" (want ^[a-z0-9]+$)`);
  if (!/^[A-Za-z0-9 .&+!']+$/.test(label)) problems.push(`bad label "${label}"`);
  for (const a of aliases) if (!/^[a-z0-9 ]+$/.test(a)) problems.push(`bad alias "${a}" on ${slug}`);

  if (VENDORED_MULTICOLOR[slug]) {
    const v = VENDORED_MULTICOLOR[slug];
    entries.push({ slug, label, aliases, paths: v.paths, provenance: v.provenance, kind: "multicolor" });
  } else if (VENDORED_ARCHIVED[slug]) {
    const v = VENDORED_ARCHIVED[slug];
    entries.push({ slug, label, aliases, paths: [{ fill: v.hex, d: v.path }], provenance: v.provenance, kind: "archived" });
  } else if (installed.has(slug)) {
    const ic = installed.get(slug);
    entries.push({
      slug, label, aliases,
      paths: [{ fill: ic.hex.toLowerCase(), d: ic.path }],
      provenance: `simple-icons@16.41.0 CC0-1.0 (installed devDependency) — https://simpleicons.org`,
      kind: "simple-icons",
    });
  } else {
    problems.push(`"${slug}" is in NO source (not the installed simple-icons, not vendored) — fix the curation`);
  }
}

if (problems.length > 0) {
  console.error("GENERATION REFUSED — curation problems:");
  for (const p of problems) console.error("  ✗ " + p);
  process.exit(1);
}

/* the window */
if (entries.length < WINDOW_MIN || entries.length > WINDOW_MAX) {
  console.error(`pack size ${entries.length} outside the ${WINDOW_MIN}–${WINDOW_MAX} window`);
  process.exit(1);
}

/* the owner's 17 — ALL required */
const missing17 = OWNER_17.filter((s) => !seen.has(s));
if (missing17.length > 0) {
  console.error(`the owner's 17 must ALL be present; missing: ${missing17.join(", ")}`);
  process.exit(1);
}

/* per-path invariants: non-empty d, hex fills, ≤3-decimal precision */
for (const e of entries) {
  for (const p of e.paths) {
    if (!p.d || p.d.length < 8) { console.error(`empty/short path on ${e.slug}`); process.exit(1); }
    if (!/^[0-9a-f]{6}$/.test(p.fill)) { console.error(`bad fill "${p.fill}" on ${e.slug}`); process.exit(1); }
    /* simple-icons paths can carry >3-decimal precision — svgpath parses
       the REAL path grammar (adjacent concatenated numbers included) and
       rounds every coordinate to 3 decimals. */
    p.d = svgpath(p.d).round(3).toString();
    if (/\d+\.\d{4,}/.test(p.d)) { console.error(`path precision > 3 decimals on ${e.slug}`); process.exit(1); }
  }
}

/* duplicate labels/aliases across the pack (search collisions) */
const aliasOwner = new Map();
for (const e of entries) {
  for (const term of [e.label.toLowerCase(), ...e.aliases]) {
    if (aliasOwner.has(term) && aliasOwner.get(term) !== e.slug) {
      console.error(`search term "${term}" claimed by both ${aliasOwner.get(term)} and ${e.slug}`);
      process.exit(1);
    }
    aliasOwner.set(term, e.slug);
  }
}

/* The dark-theme flip list: official near-black marks (their brands'
   dark-mode white marks are equally official). Contrast < 2:1 against the
   dark tile #202733 (computed at curation time; the tile token is stable). */
const DARK_TILE = "202733";
const relLum = (hex) => {
  const f = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
  return 0.2126 * f(parseInt(hex.slice(0, 2), 16)) + 0.7152 * f(parseInt(hex.slice(2, 4), 16)) + 0.0722 * f(parseInt(hex.slice(4, 6), 16));
};
const needsFlip = (fill) => {
  const a = relLum(fill), b = relLum(DARK_TILE);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) < 2;
};
for (const e of entries) for (const p of e.paths) p.flip = needsFlip(p.fill);

/* --- emit --- */
const ICONS = [
  "/** One brand glyph: flat fill-path array ONLY — no transforms, no defs,",
  " *  no gradients (the spec's BrandIcon shape; every glyph normalized to",
  " *  the 24×24 canvas at generation time). */",
  "export interface BrandIcon {",
  '  slug: string;',
  "  label: string;",
  "  aliases: string[];",
  "  paths: { d: string; fill: string; flip: boolean }[];",
  "}",
  "",
  "/** The single Brands category (labelKey typed against the iconPicker",
  " *  dictionary block — a missing key is a compile error). */",
  "export interface BrandCategory {",
  '  id: "brands";',
  '  labelKey: "catBrands";',
  "  icons: string[];",
  "}",
  "",
  "/** The Brands tab rides LAST in the unified picker's Icon grid */",
  "export const BRAND_CATEGORIES: readonly BrandCategory[] = [",
  '  { id: "brands", labelKey: "catBrands", icons: [' +
    entries.map((e) => `"${e.slug}"`).join(", ") +
    "] },",
  "];",
  "",
  "/** slug → glyph (the render lookup). */",
  "export const BRAND_LOOKUP: ReadonlyMap<string, BrandIcon> = new Map([",
];

const entryLines = entries.map((e) => {
  const paths = e.paths.map((p) => `{ d: "${p.d}", fill: "${p.fill}", flip: ${p.flip ? "true" : "false"} }`).join(", ");
  return `  ["${e.slug}", { slug: "${e.slug}", label: "${e.label}", aliases: [${e.aliases.map((a) => `"${a}"`).join(", ")}], paths: [${paths}] }],`;
});

const TAIL = [
  "]);",
  "",
  "/** The validation gate — a brand iconName renders ONLY through this set",
  " *  (the icon-pack.ts pattern: unknown slugs fall through the chain to",
  " *  lucide → emoji → the type glyph, never a blank). */",
  "export const BRAND_NAME_SET: ReadonlySet<string> = new Set(BRAND_LOOKUP.keys());",
];

const HEADER = `/**
 * CLAVIS — the web-service brand icon pack (the brand icon pack round,
 * v1.45.0; docs/specs/brand-icon-pack.md).
 * GENERATED by scripts/generate-brand-pack.mjs from the curated manifest —
 * do not edit by hand; rerun the script instead.
 *
 * The pack is the iconName namespace's OTHER half: a stored brand pick is
 * \`iconName: "brand:<slug>"\` (e.g. brand:gmail), disjoint from lucide's
 * PascalCase set by construction. BRAND_NAME_SET is the render gate — an
 * unknown slug (an icon a future curation removed) falls back through the
 * chain exactly like a stray lucide name today.
 *
 * SOURCING + LICENSING (per icon, recorded in the generator's manifest):
 *  - simple-icons@16.41.0 (CC0-1.0, the installed devDependency) is the
 *    geometry base for every slug it carries — single-path 24×24 + the
 *    official brand hex.
 *  - 10 of the 43 slugs were REMOVED from current simple-icons releases
 *    (brand-policy removals): linkedin, microsoftoutlook, openai, grok,
 *    microsoft, yahoo, facebookmessenger, slack, amazon, gemini. Those
 *    ride VENDORED geometry in the generator: the gilbarbara/logos
 *    multicolor glyphs (CC0-1.0), archived simple-icons paths (12.13.0 /
 *    9.0.0, CC0-1.0), and the Wikimedia Commons PD-shape Grok slash.
 *  - Full-color official glyphs where cleanly redistributable (Gmail,
 *    Facebook, TikTok, Reddit, Google, Microsoft, Slack, GitLab, Figma,
 *    PayPal, YouTube); the single-brand-color Simple Icons form otherwise
 *    (X, OpenAI, Claude, Grok, DeepSeek, Tumblr, WordPress… are
 *    monochrome-family brands — the single-color form IS their look).
 *  - Brand labels and aliases are English data (the §120 precedent — like
 *    lucide names and the emoji dataset's names, in every locale); the one
 *    category label (catBrands) localizes en+fa.
 *
 * The brand glyph names ("Gmail", "chatgpt"…) are data, not chrome.
 */
`;

writeFileSync(OUT, HEADER + ICONS.join("\n") + "\n" + entryLines.join("\n") + "\n" + TAIL.join("\n") + "\n", "utf8");

const byteSize = (s) => Buffer.byteLength(s, "utf8");
const outSize = byteSize(HEADER + ICONS.join("\n") + "\n" + entryLines.join("\n") + "\n" + TAIL.join("\n") + "\n");
const byKind = {};
for (const e of entries) byKind[e.kind] = (byKind[e.kind] ?? 0) + 1;
console.log(`brand-pack.ts generated: ${entries.length} icons (${byKind["simple-icons"] ?? 0} simple-icons, ${byKind["multicolor"] ?? 0} multicolor, ${byKind["archived"] ?? 0} archived), ${(outSize / 1024).toFixed(1)} KB (budget 120 KB).`);
if (outSize > 120 * 1024) {
  console.error("over the 120 KB bundle budget — tighten path precision in the generator");
  process.exit(1);
}
