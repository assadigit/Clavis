/**
 * CLAVIS — the U20 (UX Round 2, S3) service-surface tests: the
 * "shortcutOpens" settings patch rides the updateSettings dispatch —
 * the searchRedact shape (present-only, the store's patch normalize).
 * The Go hotkey routing (app.go's onHotkey) reads the same setting; its
 * Windows runtime rides CI + the owner's machine (the standing §143
 * sandbox note), the routing RULE is the store's tested field.
 */
package service

import "testing"

func TestUpdateSettingsShortcutOpensPatch(t *testing.T) {
	s := newTestService(t)
	// DEFAULT: the stored "" — which reads as the popup (today's behavior).
	if got := s.GetState().UIState.Settings.ShortcutOpens; got != "" {
		t.Fatalf("shortcutOpens default = %q, want the stored \"\" (popup)", got)
	}
	// The manager choice rides the patch.
	if res := dispatchJSON(t, s, "updateSettings", `{"patch":{"shortcutOpens":"manager"}}`); res["ok"] != true {
		t.Fatalf("updateSettings(manager) failed: %v", res["error"])
	}
	if got := s.GetState().UIState.Settings.ShortcutOpens; got != "manager" {
		t.Fatalf("shortcutOpens = %q after the manager patch", got)
	}
	// Back to popup: the API spelling maps to the stored "" default.
	if res := dispatchJSON(t, s, "updateSettings", `{"patch":{"shortcutOpens":"popup"}}`); res["ok"] != true {
		t.Fatalf("updateSettings(popup) failed: %v", res["error"])
	}
	if got := s.GetState().UIState.Settings.ShortcutOpens; got != "" {
		t.Fatalf("shortcutOpens = %q after the popup patch, want \"\"", got)
	}
	// Garbage never lands — the setting keeps its current choice.
	if res := dispatchJSON(t, s, "updateSettings", `{"patch":{"shortcutOpens":"side-panel"}}`); res["ok"] != true {
		t.Fatalf("updateSettings(garbage) failed: %v", res["error"])
	}
	if got := s.GetState().UIState.Settings.ShortcutOpens; got != "" {
		t.Fatalf("garbage patch must leave the default untouched, got %q", got)
	}
	// The manager choice again, then garbage — the choice SURVIVES garbage.
	if res := dispatchJSON(t, s, "updateSettings", `{"patch":{"shortcutOpens":"manager"}}`); res["ok"] != true {
		t.Fatalf("updateSettings(manager 2) failed: %v", res["error"])
	}
	if res := dispatchJSON(t, s, "updateSettings", `{"patch":{"shortcutOpens":42}}`); res["ok"] != true {
		t.Fatalf("updateSettings(non-string) failed: %v", res["error"])
	}
	if got := s.GetState().UIState.Settings.ShortcutOpens; got != "manager" {
		t.Fatalf("a non-string patch must leave the manager choice untouched, got %q", got)
	}
}
