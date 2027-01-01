/**
 * CLAVIS — Settings › General › the "Clipboard history" card
 * (docs/specs/clipboard-history.md, S2 M1).
 *
 * One switch, off by default. The switch is the PER-PC file the Go side
 * owns (internal/cliphistory/settings.go) — NOT a vault setting: this card
 * never writes the vault, so it works on a read-only vault, and importing a
 * backup or switching vault can never turn recording on (the spec's D5).
 *
 * The verbs ride the call() seam (Dispatch) like every other action:
 * clipHistoryGet reads the switch at mount, clipHistorySetEnabled{on}
 * flips it. The event clavis:cliphistory-changed keeps the switch honest
 * (its payload is the switch state itself — no re-fetch, so no preview
 * ever crosses into this window for a card that shows none). A failed
 * change (the lock's 423, a watcher that cannot start) leaves the switch
 * where it was — the manager's call wrapper toasts the reason; the card
 * never builds an error of its own, so nothing textual can leak through it.
 */
"use client";

import { useEffect, useRef, useState } from "react";
import { ClipboardList } from "lucide-react";
import type { CallFn } from "@/lib/clavis/client";
import { platform } from "@/desktop/platform";
import { useStrings } from "@/lib/clavis/i18n";
import { Ix } from "../icons";
import { Toggle } from "../ui-bits";

export function ClipboardHistoryCard({ call }: { call: CallFn }) {
  const t = useStrings();
  /* null = not read yet, or unreadable: the switch rests OFF and inert
     until the Go side's own answer lands — never a guess. */
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const enabledRef = useRef<boolean | null>(null);
  enabledRef.current = enabled;

  useEffect(() => {
    let alive = true;
    void (async () => {
      const res = await call("clipHistoryGet");
      if (!alive) return;
      setEnabled(res?.ok && typeof res.enabled === "boolean" ? res.enabled : null);
    })();
    const off = platform.onClipHistoryChanged(({ enabled: on }) => {
      if (typeof on === "boolean") setEnabled(on);
    });
    return () => {
      alive = false;
      off();
    };
  }, [call]);

  async function flip(on: boolean) {
    if (busy || enabledRef.current === null) return;
    setBusy(true);
    const res = await call("clipHistorySetEnabled", { on });
    /* The answer is what really runs (a watcher that cannot start rolls
       the switch back and answers ok:false): the switch only ever shows
       the Go side's own state. */
    if (res?.ok && typeof res.enabled === "boolean") setEnabled(res.enabled);
    setBusy(false);
  }

  return (
    <div className="flex flex-col" style={{ gap: "var(--space-2)" }}>
      <Toggle
        checked={enabled === true}
        onChange={(v) => void flip(v)}
        label={
          <span className="flex items-center" style={{ gap: "var(--space-2)" }}>
            <Ix icon={ClipboardList} size="sm" /> {t.clipHistory.title}
          </span>
        }
        note={t.clipHistory.helper}
        disabled={enabled === null || busy}
      />
      {/* Where the list is reached from — the helper says what is kept,
          this says how to open it (the mini window's Ctrl+H). */}
      <p className="t-muted" style={{ margin: 0, fontSize: "var(--text-xs)" }}>
        {t.clipHistory.howTo}
      </p>
    </div>
  );
}
