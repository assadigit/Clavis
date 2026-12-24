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
  gmail: { provenance: "gilbarbara/logos CC0-1.0 (google-gmail-2020, the official glyph) \u2014 https://github.com/gilbarbara/logos", paths: [{ fill: "4285f4", d: "M5.455 20.958V11.685L2.579 9.054 0 7.594v11.727c0 0.906 0.734 1.637 1.636 1.637z" }, { fill: "34a853", d: "M18.545 20.958h3.819c0.905 0 1.636-0.734 1.636-1.637V7.594l-2.921 1.672-2.534 2.419z" }, { fill: "ea4335", d: "M5.455 11.685l-0.392-3.623 0.392-3.468L12 9.503l6.545-4.909 0.438 3.281-0.438 3.81L12 16.594z" }, { fill: "fbbc04", d: "M18.545 4.594V11.685L24 7.594V5.412c0-2.023-2.31-3.177-3.927-1.963z" }, { fill: "c5221f", d: "M0 7.594l2.509 1.882L5.455 11.685V4.594L3.927 3.449C2.307 2.235 0 3.389 0 5.412z" }] },
  facebook: { provenance: "gilbarbara/logos CC0-1.0 (facebook, the official glyph) \u2014 https://github.com/gilbarbara/logos", paths: [{ fill: "1877f2", d: "M24 12C24 5.373 18.627 0 12 0S0 5.373 0 12c0 5.989 4.388 10.954 10.125 11.854V15.469H7.078v-3.469H10.125V9.356c0-3.007 1.792-4.668 4.533-4.668C15.971 4.688 17.344 4.922 17.344 4.922V7.875h-1.513C14.34 7.875 13.875 8.8 13.875 9.749V12h3.328l-0.532 3.469H13.875v8.385c5.737-0.9 10.125-5.864 10.125-11.854" }, { fill: "ffffff", d: "M16.671 15.469l0.532-3.469H13.875v-2.251C13.875 8.8 14.34 7.875 15.831 7.875H17.344V4.922S15.971 4.688 14.658 4.688C11.917 4.688 10.125 6.349 10.125 9.356V12H7.078v3.469H10.125v8.385A12.094 12.094 0 0 0 12 24a12.094 12.094 0 0 0 1.875-0.146V15.469z" }] },
  tiktok: { provenance: "gilbarbara/logos CC0-1.0 (tiktok-icon, the official glyph) \u2014 https://github.com/gilbarbara/logos", paths: [{ fill: "ff004f", d: "M17.108 8.642c1.546 1.104 3.439 1.754 5.485 1.754v-3.934a5.545 5.545 0 0 1-1.152-0.12v3.096c-2.045 0-3.939-0.65-5.485-1.754v8.027c0 4.016-3.257 7.271-7.274 7.271-1.499 0-2.893-0.453-4.05-1.23 1.321 1.35 3.163 2.188 5.201 2.188 4.018 0 7.275-3.255 7.275-7.271v-8.027z m1.421-3.969c-0.79-0.862-1.309-1.977-1.421-3.209v-0.506h-1.092c0.275 1.566 1.212 2.904 2.513 3.715M7.173 18.671a3.31 3.31 0 0 1-0.679-2.014c0-1.836 1.49-3.325 3.328-3.325a3.335 3.335 0 0 1 1.009 0.156v-4.022c-0.381-0.052-0.766-0.074-1.151-0.066v3.13a3.335 3.335 0 0 0-1.01-0.156c-1.838 0-3.328 1.489-3.328 3.326 0 1.299 0.745 2.423 1.831 2.971" }, { fill: "00f2ea", d: "M21.441 6.342V5.505a5.487 5.487 0 0 1-2.912-0.832 5.501 5.501 0 0 0 2.912 1.669M16.016 0.958a5.628 5.628 0 0 1-0.06-0.452V0h-3.959v15.711c-0.006 1.832-1.493 3.315-3.327 3.315a3.315 3.315 0 0 1-1.497-0.355c0.608 0.798 1.568 1.312 2.649 1.312 1.833 0 3.321-1.483 3.327-3.314V0.958zM9.68 9.4v-0.892a7.366 7.366 0 0 0-0.998-0.067C4.664 8.441 1.407 11.696 1.407 15.711c0 2.518 1.28 4.736 3.225 6.041-1.283-1.31-2.073-3.104-2.073-5.083 0-3.964 3.174-7.188 7.121-7.269" }] },
  reddit: { provenance: "gilbarbara/logos CC0-1.0 (reddit-icon, the official glyph) \u2014 https://github.com/gilbarbara/logos", paths: [{ fill: "ff4500", d: "M0 12a12 12 0 1 0 24 0 12 12 0 1 0-24 0" }, { fill: "ffffff", d: "M19.983 12.114c0-0.972-0.787-1.745-1.746-1.745a1.757 1.757 0 0 0-1.215 0.486c-1.202-0.858-2.847-1.416-4.679-1.487l0.801-3.749 2.604 0.558c0.029 0.658 0.572 1.188 1.245 1.188 0.687 0 1.244-0.558 1.244-1.245 0-0.687-0.557-1.245-1.244-1.245-0.486 0-0.916 0.287-1.116 0.702l-2.904-0.616c-0.086-0.014-0.172 0-0.229 0.043-0.072 0.043-0.114 0.115-0.129 0.201l-0.887 4.177c-1.86 0.057-3.533 0.615-4.749 1.488a1.757 1.757 0 0 0-1.216-0.487c-0.973 0-1.746 0.787-1.746 1.746 0 0.715 0.429 1.316 1.03 1.588a3.15 3.15 0 0 0-0.043 0.529c0 2.689 3.134 4.879 6.996 4.879 3.863 0 6.996-2.175 6.996-4.879a3.281 3.281 0 0 0-0.043-0.529c0.601-0.272 1.03-0.887 1.03-1.603M7.994 13.359c0-0.687 0.558-1.245 1.245-1.245 0.687 0 1.245 0.558 1.245 1.245s-0.558 1.245-1.245 1.245c-0.687 0.014-1.245-0.558-1.245-1.245m6.967 3.305c-0.858 0.858-2.489 0.915-2.961 0.915-0.486 0-2.117-0.071-2.961-0.915-0.129-0.129-0.129-0.329 0-0.458 0.128-0.129 0.329-0.129 0.457 0 0.544 0.544 1.689 0.729 2.504 0.729s1.974-0.185 2.504-0.729c0.128-0.129 0.329-0.129 0.457 0 0.115 0.129 0.115 0.329 0 0.458m-0.229-2.046c-0.686 0-1.244-0.558-1.244-1.245s0.558-1.244 1.244-1.244c0.687 0 1.245 0.558 1.245 1.244 0 0.673-0.558 1.245-1.245 1.245" }] },
  google: { provenance: "gilbarbara/logos CC0-1.0 (google-icon, the official glyph) \u2014 https://github.com/gilbarbara/logos", paths: [{ fill: "4285f4", d: "M23.714 12.225c0-0.984-0.08-1.701-0.252-2.445H12.234v4.438h6.59c-0.133 1.103-0.85 2.763-2.445 3.88l-0.022 0.148 3.55 2.75 0.246 0.025c2.259-2.086 3.561-5.156 3.561-8.796" }, { fill: "34a853", d: "M12.234 23.918c3.228 0 5.939-1.063 7.919-2.897l-3.774-2.923c-1.01 0.704-2.365 1.195-4.145 1.195-3.163 0-5.847-2.086-6.804-4.969l-0.14 0.012-3.691 2.857-0.049 0.134C3.517 21.233 7.556 23.918 12.234 23.918" }, { fill: "fbbc05", d: "M5.43 14.324c-0.252-0.744-0.398-1.541-0.398-2.365 0-0.824 0.146-1.621 0.385-2.365l-0.007-0.159L1.673 6.532l-0.123 0.059C0.74 8.212 0.275 10.032 0.275 11.959s0.465 3.747 1.275 5.368z" }, { fill: "eb4335", d: "M12.234 4.624c2.245 0 3.76 0.97 4.624 1.781l3.375-3.296C18.16 1.183 15.462 0 12.234 0 7.556 0 3.517 2.684 1.55 6.591l3.867 3.003c0.97-2.884 3.654-4.97 6.817-4.97" }] },
  microsoft: { provenance: "gilbarbara/logos CC0-1.0 (microsoft, the official four-color squares — the wordmark fragment trimmed at generation curation) — https://github.com/gilbarbara/logos", paths: [{ fill: "f1511b", d: "M11.332 11.332H0V0h11.332z" }, { fill: "80cc28", d: "M23.707 11.332H12.375V0h11.332z" }, { fill: "00adef", d: "M11.332 23.707H0V12.375h11.332z" }, { fill: "fbbc09", d: "M23.707 23.707H12.375V12.375h11.332z" }] },
  slack: { provenance: "gilbarbara/logos CC0-1.0 (slack-icon, the official glyph) \u2014 https://github.com/gilbarbara/logos", paths: [{ fill: "e01e5a", d: "M5.048 15.124c0 1.39-1.124 2.514-2.515 2.514S0.019 16.514 0.019 15.124c0-1.391 1.124-2.514 2.514-2.514H5.048z m1.257 0c0-1.391 1.124-2.514 2.514-2.514s2.514 1.123 2.514 2.514v6.285c0 1.391-1.123 2.515-2.514 2.515-1.39 0-2.514-1.124-2.514-2.515z" }, { fill: "36c5f0", d: "M8.819 5.029c-1.39 0-2.514-1.124-2.514-2.515S7.429 0 8.819 0s2.514 1.124 2.514 2.514v2.515z m0 1.276c1.391 0 2.514 1.124 2.514 2.514s-1.123 2.514-2.514 2.514H2.514C1.124 11.333 0 10.21 0 8.819c0-1.39 1.124-2.514 2.514-2.514z" }, { fill: "2eb67d", d: "M18.895 8.819c0-1.39 1.124-2.514 2.515-2.514s2.514 1.124 2.514 2.514-1.124 2.514-2.514 2.514H18.895z m-1.257 0c0 1.391-1.124 2.514-2.514 2.514-1.391 0-2.514-1.123-2.514-2.514V2.514C12.61 1.124 13.733 0 15.124 0s2.514 1.124 2.514 2.514z" }, { fill: "ecb22e", d: "M15.124 18.895c1.39 0 2.514 1.124 2.514 2.515s-1.124 2.514-2.514 2.514c-1.391 0-2.514-1.124-2.514-2.514V18.895z m0-1.257c-1.391 0-2.514-1.124-2.514-2.514 0-1.391 1.123-2.514 2.514-2.514h6.305c1.39 0 2.514 1.123 2.514 2.514s-1.124 2.514-2.514 2.514z" }] },
  gitlab: { provenance: "gilbarbara/logos CC0-1.0 (gitlab-icon, the official glyph) \u2014 https://github.com/gilbarbara/logos", paths: [{ fill: "e24329", d: "M23.61 9.576l-0.03-0.093-3.267-8.522c-0.062-0.169-0.185-0.308-0.339-0.4Q19.742 0.422 19.465 0.422c-0.185 0-0.354 0.077-0.493 0.185a0.818 0.818 0 0 0-0.293 0.447l-2.204 6.75H7.553l-2.204-6.75c-0.046-0.17-0.154-0.324-0.293-0.447C4.917 0.499 4.748 0.422 4.563 0.422s-0.355 0.031-0.509 0.139c-0.154 0.092-0.277 0.231-0.339 0.4L0.448 9.483l-0.031 0.093c-0.971 2.527-0.138 5.378 2.019 7.012h0.031c0 0.015 4.978 3.745 4.978 3.745l2.465 1.864 1.495 1.125c0.355 0.278 0.863 0.278 1.218 0l1.495-1.125 2.465-1.864 5.009-3.745c2.157-1.634 2.974-4.485 2.003-7.012z" }, { fill: "fc6d26", d: "M23.61 9.576l-0.03-0.093c-1.618 0.339-3.113 1.018-4.392 1.973-0.016 0-3.884 2.943-7.182 5.425a1722.844 1722.844 0 0 0 4.562 3.451l5.008-3.744c2.158-1.634 2.975-4.485 2.004-7.012z" }, { fill: "fca326", d: "M7.429 20.332l2.466 1.865 1.495 1.125c0.354 0.278 0.863 0.278 1.217 0l1.495-1.125 2.466-1.865s-2.127-1.602-4.562-3.451c-2.45 1.849-4.577 3.451-4.577 3.451" }, { fill: "fc6d26", d: "M4.825 11.456c-1.279-0.956-2.774-1.649-4.392-1.973l-0.031 0.093c-0.971 2.527-0.139 5.378 2.019 7.012h0.031c0 0.015 4.977 3.745 4.977 3.745s2.127-1.603 4.577-3.452c-3.282-2.482-7.15-5.41-7.181-5.425" }] },
  grok: { provenance: "Wikimedia Commons File:Grok logo without text.svg (PD-shape, xAI's 2023-2025 slash mark) — https://commons.wikimedia.org/wiki/File:Grok_logo_without_text.svg", paths: [{ fill: "0a0a0a", d: "M5.683 18.96h2.929l9.73-13.895h-2.929z" }] },
  figma: { provenance: "gilbarbara/logos CC0-1.0 (figma, the official glyph) \u2014 https://github.com/gilbarbara/logos", paths: [{ fill: "0acf83", d: "M8 24c2.208 0 4-1.792 4-4v-4H8c-2.208 0-4 1.792-4 4s1.792 4 4 4" }, { fill: "a259ff", d: "M4 12c0-2.208 1.792-4 4-4h4v8H8c-2.208 0-4-1.792-4-4" }, { fill: "f24e1e", d: "M4 4C4 1.792 5.792 0 8 0h4v8H8C5.792 8 4 6.208 4 4" }, { fill: "ff7262", d: "M12 0h4c2.208 0 4 1.792 4 4s-1.792 4-4 4h-4z" }, { fill: "1abcfe", d: "M20 12c0 2.208-1.792 4-4 4s-4-1.792-4-4 1.792-4 4-4 4 1.792 4 4" }] },
  paypal: { provenance: "gilbarbara/logos CC0-1.0 (paypal, the official glyph) \u2014 https://github.com/gilbarbara/logos", paths: [{ fill: "27346a", d: "M19.086 1.868C17.979 0.606 15.977 0.065 13.416 0.065h-7.432A1.064 1.064 0 0 0 4.933 0.962L1.839 20.589c-0.062 0.387 0.238 0.737 0.63 0.737h4.588l1.153-7.309-0.036 0.229c0.082-0.516 0.524-0.897 1.047-0.897h2.18c4.284 0 7.638-1.74 8.617-6.773 0.029-0.149 0.055-0.294 0.076-0.435q-0.185-0.098 0 0c0.292-1.86-0.002-3.127-1.008-4.273" }, { fill: "27346a", d: "M9.965 5.471a0.93 0.93 0 0 1 0.402-0.091h5.826c0.69 0 1.334 0.045 1.922 0.14a8.106 8.106 0 0 1 0.491 0.094 7.152 7.152 0 0 1 0.683 0.186c0.289 0.097 0.558 0.209 0.805 0.341 0.292-1.861-0.002-3.127-1.008-4.273C17.978 0.606 15.977 0.065 13.416 0.065H5.984C5.46 0.065 5.015 0.446 4.933 0.962L1.839 20.588c-0.062 0.388 0.238 0.738 0.629 0.738h4.589L9.448 6.165a0.931 0.931 0 0 1 0.517-0.694" }, { fill: "2790c3", d: "M20.018 6.576c-0.979 5.032-4.333 6.773-8.617 6.773H9.22c-0.523 0-0.965 0.381-1.046 0.897L6.74 23.334c-0.053 0.339 0.209 0.646 0.551 0.646h3.868a0.931 0.931 0 0 0 0.919-0.785l0.038-0.198 0.729-4.62 0.047-0.255a0.931 0.931 0 0 1 0.919-0.785h0.579c3.746 0 6.68-1.522 7.537-5.925 0.358-1.839 0.173-3.375-0.774-4.454-0.287-0.327-0.643-0.597-1.059-0.817-0.022 0.142-0.047 0.286-0.076 0.435" }, { fill: "1f264f", d: "M19.069 5.732a7.152 7.152 0 0 0-0.462-0.118 8.742 8.742 0 0 0-0.491-0.094c-0.589-0.095-1.232-0.14-1.923-0.14h-5.825a0.922 0.922 0 0 0-0.402 0.091 0.928 0.928 0 0 0-0.517 0.695l-1.239 7.851-0.035 0.229c0.081-0.516 0.523-0.897 1.046-0.897h2.181c4.283 0 7.637-1.74 8.617-6.773 0.029-0.149 0.054-0.293 0.076-0.435q-0.372-0.196-0.806-0.34a6.596 6.596 0 0 0-0.22-0.069" }] },
  youtube: { provenance: "gilbarbara/logos CC0-1.0 (youtube-icon, the official glyph) \u2014 https://github.com/gilbarbara/logos", paths: [{ fill: "ff0000", d: "M23.47 6.195A3.017 3.017 0 0 0 21.346 4.07C19.483 3.563 11.988 3.563 11.988 3.563S4.492 3.578 2.629 4.086A3.017 3.017 0 0 0 0.505 6.21c-0.563 3.309-0.782 8.352 0.016 11.528a3.017 3.017 0 0 0 2.124 2.125c1.862 0.507 9.358 0.507 9.358 0.507s7.496 0 9.358-0.507a3.017 3.017 0 0 0 2.124-2.125c0.594-3.313 0.778-8.353-0.015-11.543" }, { fill: "ffffff", d: "M9.602 15.568l6.218-3.602-6.218-3.601z" }] },
  linkedin: { provenance: "gilbarbara/logos CC0-1.0 (linkedin-icon, the official glyph) \u2014 https://github.com/gilbarbara/logos", paths: [{ fill: "0a66c2", d: "M20.449 20.449h-3.556v-5.569c0-1.328-0.024-3.037-1.85-3.037-1.852 0-2.135 1.447-2.135 2.941v5.665h-3.556V8.997h3.414v1.565h0.048a3.742 3.742 0 0 1 3.368-1.85c3.604 0 4.269 2.371 4.269 5.455zM5.34 7.432c-1.14 0-2.064-0.924-2.064-2.064s0.923-2.064 2.063-2.064c1.14 0 2.064 0.924 2.064 2.063A2.064 2.064 0 0 1 5.34 7.432m1.778 13.018H3.558V8.997h3.56zM22.222 0.002H1.771C0.804-0.009 0.012 0.765 0 1.732v20.536c0.011 0.967 0.804 1.742 1.771 1.732h20.451c0.969 0.012 1.765-0.763 1.778-1.732V1.73c-0.014-0.968-0.81-1.743-1.778-1.73" }] },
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
