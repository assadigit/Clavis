/**
 * CLAVIS — theme-aware native window backgrounds (the owner's dark-edges
 * report, b.png).
 *
 * Windows 11 rounds the frameless windows' corners (DECISIONS §58), and
 * whatever the NATIVE window background is shows through in the corner
 * wedges — the webview paints every other pixel itself. That native
 * colour was hardcoded to the light surfaces, so dark mode wore a thin
 * white ring at every corner (brightest on the popup, whose panel is the
 * darkest surface in the app).
 *
 * This file keeps the two windows' native backgrounds glued to the
 * theme's own outermost painted surface: the popup's panel
 * (--surface-card: #1B232F dark) and the manager's canvas
 * (--backdrop-base: #0F141C dark). The light bytes are exactly what
 * always shipped. The re-apply points: window creation (main.go), every
 * SolidMode flip through the Dispatch seam (toggle, import, restore,
 * reset — app.go's version-bump branch), and every vault switch
 * (app_vaults.go's reapplySettingsConsumers, each vault remembers its
 * own theme).
 */
package main

import "github.com/wailsapp/wails/v3/pkg/application"

/* The two surfaces, per theme. The values mirror frontend/src/design-tokens.css:
   the popup paints --surface-card edge to edge (its glass-panel), the manager
   paints --backdrop-base (its canvas). Light stays the shipped bytes. */

// themePopupBackground is the popup window's native background.
func themePopupBackground(solid bool) application.RGBA {
	if solid {
		return application.NewRGBA(0x1B, 0x23, 0x2F, 0xFF) /* --surface-card, dark */
	}
	return application.NewRGBA(0xFF, 0xFF, 0xFF, 0xFF) /* today's light byte */
}

// themeManagerBackground is the manager window's native background.
func themeManagerBackground(solid bool) application.RGBA {
	if solid {
		return application.NewRGBA(0x0F, 0x14, 0x1C, 0xFF) /* --backdrop-base, dark */
	}
	return application.NewRGBA(0xF3, 0xF6, 0xF9, 0xFF) /* --backdrop-base, light */
}

// ApplyThemeBackground repaints both windows' native backgrounds to the
// theme's own surfaces and records the theme as applied (winSolid — the
// Dispatch watcher's memory). Safe before the windows exist (no-op) and
// from any goroutine (SetBackgroundColour is main-thread-marshalled).
func (c *Clavis) ApplyThemeBackground(solid bool) {
	c.winSolid.Store(solid)
	if c.popup != nil {
		c.popup.SetBackgroundColour(themePopupBackground(solid))
	}
	if c.manager != nil {
		c.manager.SetBackgroundColour(themeManagerBackground(solid))
	}
}
