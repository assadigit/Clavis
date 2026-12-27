/**
 * CLAVIS — the theme background contract (b.png, the dark-edges fix):
 * the native window backgrounds follow the theme's own outermost
 * surfaces, because Windows 11's corner rounding exposes them in the
 * corner wedges. The dark bytes ARE the design tokens; the light bytes
 * are what always shipped.
 */
package main

import (
	"testing"

	"github.com/wailsapp/wails/v3/pkg/application"
)

func TestThemeBackgroundsMatchTheTokens(t *testing.T) {
	cases := []struct {
		name string
		got  application.RGBA
		want application.RGBA
	}{
		{"popup dark = --surface-card #1B232F", themePopupBackground(true), application.NewRGBA(0x1B, 0x23, 0x2F, 0xFF)},
		{"popup light = the shipped white", themePopupBackground(false), application.NewRGBA(0xFF, 0xFF, 0xFF, 0xFF)},
		{"manager dark = --backdrop-base #0F141C", themeManagerBackground(true), application.NewRGBA(0x0F, 0x14, 0x1C, 0xFF)},
		{"manager light = the shipped canvas", themeManagerBackground(false), application.NewRGBA(0xF3, 0xF6, 0xF9, 0xFF)},
	}
	for _, tc := range cases {
		if tc.got != tc.want {
			t.Errorf("%s: got %#02X%02X%02X%02X, want %#02X%02X%02X%02X",
				tc.name, tc.got.Red, tc.got.Green, tc.got.Blue, tc.got.Alpha,
				tc.want.Red, tc.want.Green, tc.want.Blue, tc.want.Alpha)
		}
	}
}
