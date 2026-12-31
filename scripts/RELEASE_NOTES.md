**What's new — one round: you can make the whole interface smaller or larger**

1. **Interface size — Settings → Appearance.** A new row beside Dark mode, with three choices: **Small** (everything ~10% smaller), **Normal** (today's look), **Large** (everything ~10% larger). The change is instant — the whole manager window scales the moment you pick, and so does the quick search popup the next time you open it. Nothing restarts, no layout reflows into a different shape: the design scales uniformly, exactly like WhatsApp Desktop's "Interface size".
2. **The choice is yours alone, and it sticks.** It is remembered per device (like the language choice — it never touches your vault or any file of yours), and it survives restarts. Farsi carries the whole row («اندازهٔ رابط کاربری» — «کوچک» / «معمولی» / «بزرگ»).
3. **The popup scales with it.** The quick popup's panel keeps exactly today's layout; the window itself follows the choice (measured: 396 px wide at Small, today's 440 at Normal, 485 at Large) — nothing clips at Large, nothing breaks at Small. The update's default is **Normal**: if you never touch the row, nothing changes at all.

**What was verified, and what was not**

- Everything above was verified in the developer harness in light, dark and Farsi/RTL at all three steps (the real Settings row driven click by click, and the choice proven to ride a restart), and by the automated suites on GitHub's own Windows runners: build, 936 tests, the design-token lint, the string lint, and the AA contrast check all green.
- Not run on a real Windows desktop during development. The app's webview is the same Chromium family the harness runs, but if anything looks wrong on your machine, please open an issue.

**Your move (~2 minutes):** update to v1.56.0 (in-app "Check for updates", or the installer from the release page), open Settings → Appearance → "Interface size", pick Small — the whole manager shrinks ~10% instantly; pick Large — it grows; press Ctrl+Shift+Space at each step — the popup should scale too, nothing clipped. Restart Clavis once — the choice should hold.
