/**
 * CLAVIS — the app lock's runtime core (docs/specs/security-protocol.md,
 * scope item 2). The lock state lives HERE, not in the webview: a mutex
 * + a locked flag + the verifier check, set at boot from the store's
 * settings (the app BOOTS LOCKED when the lock is enabled — the state
 * in the vault is the lock's only persistence).
 *
 * The boundary is Go-enforced, not a UI cover: while locked,
 * GetState returns a LOCKED envelope with NO data (the vault's items,
 * groups and settings never cross), and every value-bearing verb
 * (getValue, getGroupDocument, copy, copyText, contentMatches) is
 * refused before it touches the store — as is, since DECISIONS §214
 * (session S1b), the whole import family (both imports, previews
 * included), and since §216 (session S1c) the destructive actions
 * (resetAllData, deleteEntry, purgeEntry, emptyTrash) and the two group
 * copy verbs; the ContentMatches method holds the lock itself, beside
 * dispatch(). The webview renders the lock
 * screen from the locked marker alone — there is nothing else in the
 * envelope to render, and no API to route around.
 *
 * The unlock verbs themselves:
 *   securityVerifyPin(candidate)   → ok (the unlock attempt)
 *   securityLockNow()              → relock (the idle timer + the manual
 *                                    lock button + the popup's hide-on-
 *                                    lock ride this one verb)
 *   securitySetPin(old, new, ...)  → change/remove the PIN (the old PIN
 *                                    required; the only path that writes
 *                                    the lock's settings fields)
 */
package service

import (
	"sync"

	"clavis/internal/store"
)

// lockedMu guards the runtime lock state (set at boot, flipped by the
// verbs, read by every dispatch's refusal gate — cheap and hot).
type lockState struct {
	mu      sync.Mutex
	locked  bool
	enabled bool // the settings mirror, so GetState answers without the store
}

// SecurityBootLock wires the boot state from the opened vault's settings:
// enabled → LOCKED at boot (the spec's boot-lock); disabled → unlocked
// and stays that way until a PIN is set through securitySetPin. Called
// once from main after store.New (SetupVaults' wiring shape).
//
// The zero Service (the tests' plain &Service{Store: st}) starts
// unlocked with the lock off — every pre-security test keeps passing
// unchanged; a test that wants the lock calls SecurityBootLock after
// enabling it through securitySetPin.
func (s *Service) SecurityBootLock() {
	st := s.Store.State().Data.Settings
	s.lock.mu.Lock()
	defer s.lock.mu.Unlock()
	s.lock.enabled = st.SecurityLockEnabled && st.SecurityPinHash != ""
	s.lock.locked = s.lock.enabled
}

// isLocked answers the refusal gate's question (the hot path — the
// mutex is held for a bool read; the verbs below flip it under the same
// lock).
func (s *Service) isLocked() bool {
	s.lock.mu.Lock()
	defer s.lock.mu.Unlock()
	return s.lock.locked
}

// lockEnabled answers whether the app lock feature is on (the state
// snapshot carries it so the lock screen knows whether a PIN exists at
// all).
func (s *Service) lockEnabled() bool {
	s.lock.mu.Lock()
	defer s.lock.mu.Unlock()
	return s.lock.enabled
}

// IsLocked is the shell's exported read (app.go's Dispatch watcher
// compares it across a dispatch to emit the clavis:locked/unlocked
// pair). Same lock, same answer as the refusal gate.
func (s *Service) IsLocked() bool { return s.isLocked() }

// LockEnabled is IsLocked's enabled twin (the shell's tray/menu state).
func (s *Service) LockEnabled() bool { return s.lockEnabled() }

// securityVerifyPin — the unlock attempt. A correct candidate unlocks
// and the response carries the FULL state (the window re-renders into
// the app); a wrong one answers ok=false and stays locked. The check
// rides the store's constant-time verifier; the candidate itself is
// never stored, logged, or echoed.
//
// The locked envelope's one deliberate self-service exception: with the
// lock ENABLED but no verifier set yet (a hand-edited or reset vault),
// the lock cannot unlock against anything — the verb refuses loudly
// rather than unlock on a technicality.
func (s *Service) securityVerifyPin(p map[string]any) map[string]any {
	candidate := getStr(p, "pin")
	s.lock.mu.Lock()
	enabled := s.lock.enabled
	s.lock.mu.Unlock()
	if !enabled {
		return Fail("The app lock is not enabled.", 400)
	}
	verifier := s.Store.State().Data.Settings.SecurityPinHash
	if verifier == "" {
		return Fail("This vault's lock has no PIN set. Disable and re-enable the lock in Settings.", 400)
	}
	if !store.VerifySecurityPin(candidate, verifier) {
		return map[string]any{"ok": false, "locked": true, "status": 401}
	}
	s.lock.mu.Lock()
	s.lock.locked = false
	s.lock.mu.Unlock()
	return s.done(map[string]any{"locked": false})
}

// securityLockNow — the relock verb (the idle timer's, the manual lock
// button's and the popup's hide-on-lock's single path). Idempotent:
// locking a locked app is a no-op, and the verb never fails.
func (s *Service) securityLockNow() map[string]any {
	s.lock.mu.Lock()
	if s.lock.enabled {
		s.lock.locked = true
	}
	enabled := s.lock.enabled
	s.lock.mu.Unlock()
	return s.done(map[string]any{"locked": enabled})
}

// securitySetPin — the lock's ONLY writer (the settings fields never
// ride a plain updateSettings patch; the service drops those keys).
// Four flows through one verb, by payload shape:
//
//	enable  (pin, confirm)                 → derive a fresh verifier, lock ON
//	change  (oldPin, pin, confirm)          → verify the old, derive fresh, stays ON
//	remove  (oldPin)                        → verify the old, lock OFF, verifier cleared
//	turn-off via disable() flow: same as remove
//
// Every flow that touches an EXISTING verifier requires the old PIN —
// a forgotten PIN means the vault must be deleted or reset (the
// documented cost of a lock with no recovery path; the at-rest scope
// cut's flip side).
func (s *Service) securitySetPin(p map[string]any) map[string]any {
	oldPin := getStr(p, "oldPin")
	pin := getStr(p, "pin")
	confirm := getStr(p, "confirm")
	disable := deref(getBool(p, "disable"))

	st := s.Store.State().Data.Settings

	// REMOVE / DISABLE: the old PIN proves the right hands.
	if disable || (pin == "" && oldPin != "") {
		if !st.SecurityLockEnabled {
			return Fail("The app lock is not enabled.", 400)
		}
		if !store.VerifySecurityPin(oldPin, st.SecurityPinHash) {
			return Fail("The current PIN is wrong.", 401)
		}
		if err := s.Store.UpdateSettings(store.SettingsPatch{
			SecurityLockEnabled: boolPtr(false),
			SecurityPinHash:     strPtr(""),
		}); err != nil {
			return FailErr(err)
		}
		s.lock.mu.Lock()
		s.lock.enabled = false
		s.lock.locked = false
		s.lock.mu.Unlock()
		return s.done(nil)
	}

	// CHANGE: an existing lock demands the old PIN.
	if st.SecurityLockEnabled {
		if !store.VerifySecurityPin(oldPin, st.SecurityPinHash) {
			return Fail("The current PIN is wrong.", 401)
		}
	}

	// ENABLE / CHANGE: the new PIN twice, min length, fresh verifier.
	if pin != confirm {
		return Fail("The two PINs do not match.", 400)
	}
	hash, err := store.NewSecurityPinHash(pin)
	if err != nil {
		return FailErr(err)
	}
	idle := 0
	if v := getInt(p, "idleMinutes"); v != nil {
		idle = *v
	}
	if err := s.Store.UpdateSettings(store.SettingsPatch{
		SecurityLockEnabled: boolPtr(true),
		SecurityPinHash:     &hash,
		SecurityIdleMinutes: &idle,
	}); err != nil {
		return FailErr(err)
	}
	s.lock.mu.Lock()
	s.lock.enabled = true
	// Setting a PIN on an unlocked app keeps it unlocked (the Settings
	// tab is already open — the lock arms on the next boot or the next
	// securityLockNow). Setting one on a LOCKED app (the change flow)
	// stays locked.
	s.lock.mu.Unlock()
	return s.done(nil)
}

// securityIdleMinutes — the idle re-lock window for the UI (minutes, 0 =
// never). Read-only, rides the locked envelope too (the Security tab
// is reachable on the lock screen only through unlock — this verb
// exists for the Manager's timer wiring, post-unlock).
func (s *Service) securityIdleMinutes() int {
	return store.ClampSecurityIdleMinutes(s.Store.State().Data.Settings.SecurityIdleMinutes)
}

// boolPtr is Fail-adjacent plumbing (the patch's pointer shape).
func boolPtr(b bool) *bool { return &b }

// strPtr is boolPtr's string twin.
func strPtr(s string) *string { return &s }
