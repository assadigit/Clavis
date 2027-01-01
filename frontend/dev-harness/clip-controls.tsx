/**
 * CLAVIS — dev harness: the clipboard-history controls (docs/specs/
 * clipboard-history.md, S2). Dev tool only — never shipped.
 *
 * The controls bar's switch checkbox and three buttons drive the FAKE
 * engine (dev-harness/fake-clip-history.ts): the checkbox flips the switch
 * through the same fake verb the real Settings card uses, the buttons seed
 * the capture set, fill the list to its cap and land a fresh copy while the
 * popup's list is open (the live-update proof). The checkbox follows the
 * event, so a flip made through the REAL Settings card on the same page
 * shows here too. FAKE data only.
 */
import { useEffect, useState } from "react";
import { platform } from "@/desktop/platform";
import { fakeClipHistory, harnessClipCopy, harnessClipEnabled, harnessClipFill, harnessClipSeed } from "./fake-clip-history";

export function HarnessClipControls() {
  const [on, setOn] = useState(harnessClipEnabled);
  useEffect(
    () => platform.onClipHistoryChanged(({ enabled }) => setOn(typeof enabled === "boolean" ? enabled : harnessClipEnabled())),
    [],
  );
  return (
    <>
      <label style={{ display: "flex", alignItems: "center", gap: 6, cursor: "pointer" }} title="The per-PC switch — the same fake verb the real Settings card rides">
        <input
          type="checkbox"
          checked={on}
          onChange={(e) => {
            fakeClipHistory("clipHistorySetEnabled", { on: e.target.checked });
          }}
        />
        Clipboard history
      </label>
      <button type="button" onClick={harnessClipSeed} title="Land the FAKE capture set (mixed scripts, ages, one private)">
        Seed FAKE copies
      </button>
      <button type="button" onClick={harnessClipFill} title="Fill the list to its cap of 20 — the scroll capture">
        Fill 20
      </button>
      <button type="button" onClick={harnessClipCopy} title="A fresh FAKE copy lands now — the live-update proof while the list is open">
        FAKE copy
      </button>
    </>
  );
}
