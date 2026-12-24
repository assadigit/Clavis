# v1.45.0 release notes — the web-service brand icon pack round (2026-12-24)

## The notes (to patch to the release)

**The brand icon pack — 43 web-service icons join your icon pack (2026-12-24).**

**What you'll notice**

- **Your icon pack has a new "Brands" tab.** Open any icon picker (an item, a group, or the new-login form), switch to the Icon kind, and the last tab is now **Brands** — 43 recognizable web-service logos: Gmail, Outlook, Proton Mail, Yahoo, Facebook, LinkedIn, Instagram, X, Threads, TikTok, Tumblr, Reddit, Pinterest, Telegram, WhatsApp, Signal, Messenger, Discord, Snapchat, OpenAI, Claude, DeepSeek, Grok, Gemini, Perplexity, Google, Microsoft, Apple, WordPress, Notion, GitHub, GitLab, Figma, Dropbox, Slack, Zoom, YouTube, Twitch, Netflix, Spotify, Steam, PayPal and Amazon.
- **The Add Login form can carry the service's icon — your original ask.** Next to the Item name box there's a new icon button. Click it, pick the Gmail icon, and it shows right there in the form; save, and the login wears it everywhere: the list row, the detail header, the quick-search popup, and the group member rows.
- **Search by nickname.** The picker's search box matches brand names and their nicknames: type `chatgpt` to find OpenAI, `google mail` or `gmail` for Gmail, `hotmail` or `outlook` for Outlook, `twitter` for X, `xai` for Grok, `wp` for WordPress, `tic toc` for TikTok.
- **One consistent family.** Every icon is the service's own mark (never a wordmark), on one 24×24 canvas, official colors, inside the same rounded-square tile your other icons use. Full-color where the brand is colorful (the Gmail envelope, the TikTok note, the Microsoft squares); the brand's own single color where that IS the look (X, OpenAI, Claude, Steam). In dark mode, the near-black marks (X, Steam, GitHub, Grok…) switch to their white dark-mode form so they never vanish.
- **Old data is safe.** The icon rides the same single field as today's icons (a `brand:` namespace on it), so nothing about your vault's structure changed, and a future icon removal would just fall back to the entry's type glyph — never a blank. The phone app shows the fallback glyph for now; its own brand round is a separate lane.

**Try it (30 seconds):** New → Add Login → type a name → click the icon button beside Item name → pick the Gmail icon → Add login. The Gmail mark now leads the row, the detail header, and the quick-search popup.

**Honest notes:** 10 of the 43 brands are no longer shipped by the icon library this pack is built on (Simple Icons removed them for brand-policy reasons) — those ride checked-in copies from freely-licensed sources (the CC0 gilbarbara/logos set, archived Simple Icons releases, and the public-domain Grok mark), each with its source recorded in the generator. The phone twin (Clavis-mobile) renders the fallback glyph for `brand:` values until its own round.

---

> **FLIGHT STATUS:** filled in by the flight (the run numbers, the byte-verified digests, the Release id).
