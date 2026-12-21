/**
 * CLAVIS — UX Round 4 S4 (U46): the "copyText" dispatch verb's pins
 * (spec §3.13, DECISIONS §154).
 *
 * The verb writes an editor DRAFT string (a custom field's value, an
 * item's name) through the SAME privacy seam the entry copy rides
 * (Service.writeToClipboard → internal/clipboard's §5.2 formats + the
 * 60 s auto-clear) — the one-voice rule: never a raw webview clipboard
 * write. Pinned here, at the seam:
 *   - the caller's secret verdict selects the §5.2 privacy formatting
 *     exactly as the entry copy's own ContainsSecret does (the parity
 *     pin: both verbs land the same boolean on the same seam);
 *   - the text rides the seam VERBATIM and the envelope carries metadata
 *     only (copied) — the payload never crosses back;
 *   - a failed write answers copied:false with ok:true (the envelope's
 *     shape, mirroring the "copy" verb);
 *   - an empty string is refused;
 *   - read-only: the store's version never moves for a draft copy (the
 *     entry copy's "copy" verb DOES move it — MarkUsed rides success
 *     there; a draft is not the entry's use).
 */
package service

import (
	"fmt"
	"testing"
)

type seamWrite struct {
	text   string
	secret bool
}

func TestCopyTextDispatch(t *testing.T) {
	s := newTestService(t)
	var writes []seamWrite
	s.SetClipboardSeam(func(text string, secret bool) bool {
		writes = append(writes, seamWrite{text, secret})
		return true
	})

	res := dispatchJSON(t, s, "copyText", `{"text":"ghp_FAKE118944","secret":true}`)
	if res["ok"] != true || res["copied"] != true {
		t.Fatalf("copyText failed: %v", res)
	}
	if len(writes) != 1 || writes[0].text != "ghp_FAKE118944" || !writes[0].secret {
		t.Fatalf("the seam saw %v (want one write, text verbatim, secret verdict on)", writes)
	}

	res = dispatchJSON(t, s, "copyText", `{"text":"FAKE name","secret":false}`)
	if res["ok"] != true || res["copied"] != true {
		t.Fatalf("copyText (name copy) failed: %v", res)
	}
	if len(writes) != 2 || writes[1].secret {
		t.Fatalf("the non-secret verdict lost: %v", writes)
	}

	/* The envelope carries metadata only — the payload never rides the
	   response (the map has exactly the ok/copied shape of the verb). */
	for _, k := range []string{"value", "text"} {
		if _, present := res[k]; present {
			t.Fatalf("the envelope carries %q — metadata only", k)
		}
	}
}

func TestCopyTextPrivacyParityWithEntryCopy(t *testing.T) {
	/* The entry copy derives ContainsSecret from the stored entry; the
	   draft verb takes the caller's verdict. Both must land the SAME
	   boolean on the SAME seam — the §5.2 formatting decision is one
	   decision, made in one place. */
	s := newTestService(t)
	id := mustCreateItem(t, s, "FAKE GitHub token", "ghp_FAKE118944", true)
	var writes []seamWrite
	s.SetClipboardSeam(func(text string, secret bool) bool {
		writes = append(writes, seamWrite{text, secret})
		return true
	})

	if res := dispatchJSON(t, s, "copy", fmt.Sprintf(`{"kind":"item","id":%q}`, id)); res["ok"] != true {
		t.Fatalf("entry copy failed: %v", res["error"])
	}
	if res := dispatchJSON(t, s, "copyText", `{"text":"ghp_FAKE118944","secret":true}`); res["ok"] != true {
		t.Fatalf("copyText failed: %v", res["error"])
	}
	if len(writes) != 2 {
		t.Fatalf("expected the entry copy + the draft copy, saw %d writes", len(writes))
	}
	if writes[0].secret != true || writes[1].secret != true {
		t.Fatalf("the privacy verdicts diverged: %v", writes)
	}
	/* The entry copy wrote the stored VALUE through the seam; the draft
	   verb wrote the same string verbatim — the same bytes, the same
	   formatting. */
	if writes[0].text != writes[1].text {
		t.Fatalf("the seam saw %q then %q", writes[0].text, writes[1].text)
	}
}

func TestCopyTextFailedWriteAndReadonly(t *testing.T) {
	s := newTestService(t)
	/* A failed clipboard write answers ok:true + copied:false — the
	   envelope shape the "copy" verb itself uses. */
	s.SetClipboardSeam(func(string, bool) bool { return false })
	res := dispatchJSON(t, s, "copyText", `{"text":"FAKE","secret":true}`)
	if res["ok"] != true || res["copied"] != false {
		t.Fatalf("a failed write must answer ok:true, copied:false — got %v", res)
	}

	/* An empty string is refused (the UI disables the button; the verb is
	   the belt to that brace). */
	if res := dispatchJSON(t, s, "copyText", `{"text":"","secret":false}`); res["ok"] != false {
		t.Fatalf("an empty text must be refused, got %v", res)
	}

	/* Read-only: a draft copy never moves the store's version (no
	   useCount bump — the entry copy's own verb does bump it on success;
	   a DRAFT is not the entry's use). */
	s2 := newTestService(t)
	before := s2.Store.Version()
	s2.SetClipboardSeam(func(string, bool) bool { return true })
	if res := dispatchJSON(t, s2, "copyText", `{"text":"FAKE","secret":true}`); res["ok"] != true {
		t.Fatalf("copyText failed: %v", res["error"])
	}
	if s2.Store.Version() != before {
		t.Fatalf("copyText moved the store's snapshot generation (a draft copy is read-only)")
	}
}
