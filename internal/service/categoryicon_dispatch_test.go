/**
 * CLAVIS — the FOLDER's icon pair through the SERVICE dispatch (UX Round
 * 17 D5): createCategory carries the pair end-to-end into the state
 * envelope, the setCategoryIcon verb writes and clears it (the mobile's
 * verb of the same name), omitempty keeps an unpicked folder's state JSON
 * free of the keys, and an unknown id answers not-found. Failure messages
 * carry ids only.
 */
package service

import (
	"fmt"
	"strings"
	"testing"
)

// categoryIconInEnv reads one folder's pair out of the state envelope (helper).
func categoryIconInEnv(t *testing.T, s *Service, id string) (string, string) {
	t.Helper()
	for _, c := range s.GetState().UIState.Categories {
		if c.ID == id {
			return c.Icon, c.IconName
		}
	}
	t.Fatalf("category %s not in state", id)
	return "", ""
}

func TestCreateCategoryCarriesIconPairThroughDispatch(t *testing.T) {
	s := newTestService(t)
	res := dispatchJSON(t, s, "createCategory", `{"name":"Banks","icon":"🏦","iconName":"iran:bank-melli"}`)
	if res["ok"] != true {
		t.Fatalf("createCategory failed: %v", res["error"])
	}
	id, _ := res["id"].(string)
	if icon, name := categoryIconInEnv(t, s, id); icon != "🏦" || name != "iran:bank-melli" {
		t.Fatalf("the pair must ride createCategory into the state: got %q / %q", icon, name)
	}
}

func TestCreateCategoryWithoutPairStaysAbsentInStateJSON(t *testing.T) {
	s := newTestService(t)
	res := dispatchJSON(t, s, "createCategory", `{"name":"Plain"}`)
	if res["ok"] != true {
		t.Fatalf("createCategory failed: %v", res["error"])
	}
	id, _ := res["id"].(string)
	if icon, name := categoryIconInEnv(t, s, id); icon != "" || name != "" {
		t.Fatalf("an unpicked folder must carry no pair: got %q / %q", icon, name)
	}
	raw := fmt.Sprintf("%v", s.GetState().UIState.Categories)
	if strings.Contains(raw, "iconName:") {
		t.Fatalf("omitempty: an unpicked folder's state must not carry the keys")
	}
}

func TestSetCategoryIconVerbWritesAndClears(t *testing.T) {
	s := newTestService(t)
	res := dispatchJSON(t, s, "createCategory", `{"name":"Work"}`)
	if res["ok"] != true {
		t.Fatalf("createCategory failed: %v", res["error"])
	}
	id, _ := res["id"].(string)
	res = dispatchJSON(t, s, "setCategoryIcon", fmt.Sprintf(`{"id":%q,"icon":"","iconName":"brand:github"}`, id))
	if res["ok"] != true {
		t.Fatalf("setCategoryIcon failed: %v", res["error"])
	}
	if icon, name := categoryIconInEnv(t, s, id); icon != "" || name != "brand:github" {
		t.Fatalf("setCategoryIcon must write the pair: got %q / %q", icon, name)
	}
	res = dispatchJSON(t, s, "setCategoryIcon", fmt.Sprintf(`{"id":%q,"icon":"📁","iconName":""}`, id))
	if res["ok"] != true {
		t.Fatalf("setCategoryIcon (emoji pick) failed: %v", res["error"])
	}
	if icon, name := categoryIconInEnv(t, s, id); icon != "📁" || name != "" {
		t.Fatalf("an emoji pick must clear the name: got %q / %q", icon, name)
	}
	res = dispatchJSON(t, s, "setCategoryIcon", fmt.Sprintf(`{"id":%q,"icon":"","iconName":""}`, id))
	if res["ok"] != true {
		t.Fatalf("setCategoryIcon (clear) failed: %v", res["error"])
	}
	if icon, name := categoryIconInEnv(t, s, id); icon != "" || name != "" {
		t.Fatalf("a cleared pair must read empty: got %q / %q", icon, name)
	}
	res = dispatchJSON(t, s, "setCategoryIcon", `{"id":"no-such-id","icon":"","iconName":"x"}`)
	if res["ok"] == true {
		t.Fatalf("an unknown category id must answer not-found")
	}
	if msg, _ := res["error"].(string); !strings.Contains(strings.ToLower(msg), "not found") {
		t.Fatalf("the refusal must be the store's not-found: got %v", res["error"])
	}
}
