/**
 * CLAVIS — the U25 (UX Round 3, S3) service-surface tests: the Manager's
 * column widths ride the updateSettings dispatch — the shortcutOpens
 * shape (present-only, the store's patch clamps do the work).
 */
package service

import "testing"

func TestUpdateSettingsColumnWidths(t *testing.T) {
	s := newTestService(t)
	// DEFAULT: the stored 0 — which the frontend's normalizer reads as
	// today's token-math widths (224/416, column-sizes.ts).
	if got := s.GetState().UIState.Settings.SidebarWidth; got != 0 {
		t.Fatalf("sidebarWidth default = %d, want the stored 0", got)
	}
	if got := s.GetState().UIState.Settings.ListWidth; got != 0 {
		t.Fatalf("listWidth default = %d, want the stored 0", got)
	}
	// A drag's commit rides the patch (both widths together).
	if res := dispatchJSON(t, s, "updateSettings", `{"patch":{"sidebarWidth":224,"listWidth":416}}`); res["ok"] != true {
		t.Fatalf("updateSettings(224/416) failed: %v", res["error"])
	}
	if got := s.GetState().UIState.Settings.SidebarWidth; got != 224 {
		t.Fatalf("sidebarWidth = %d after the patch, want 224", got)
	}
	if got := s.GetState().UIState.Settings.ListWidth; got != 416 {
		t.Fatalf("listWidth = %d after the patch, want 416", got)
	}
	// Out-of-range values clamp (the store's patch discipline).
	if res := dispatchJSON(t, s, "updateSettings", `{"patch":{"listWidth":999}}`); res["ok"] != true {
		t.Fatalf("updateSettings(999) failed: %v", res["error"])
	}
	if got := s.GetState().UIState.Settings.ListWidth; got != 560 {
		t.Fatalf("listWidth = %d after the 999 patch, want the 560 clamp", got)
	}
	// A non-number never lands (getInt's present-only shape).
	if res := dispatchJSON(t, s, "updateSettings", `{"patch":{"sidebarWidth":"wide"}}`); res["ok"] != true {
		t.Fatalf("updateSettings(garbage) failed: %v", res["error"])
	}
	if got := s.GetState().UIState.Settings.SidebarWidth; got != 224 {
		t.Fatalf("a non-number patch must leave the width untouched, got %d", got)
	}
	// The double-click reset: 0s clear to the omitempty defaults.
	if res := dispatchJSON(t, s, "updateSettings", `{"patch":{"sidebarWidth":0,"listWidth":0}}`); res["ok"] != true {
		t.Fatalf("updateSettings(0/0) failed: %v", res["error"])
	}
	if got := s.GetState().UIState.Settings.SidebarWidth; got != 0 {
		t.Fatalf("sidebarWidth = %d after the reset, want 0", got)
	}
	if got := s.GetState().UIState.Settings.ListWidth; got != 0 {
		t.Fatalf("listWidth = %d after the reset, want 0", got)
	}
}
