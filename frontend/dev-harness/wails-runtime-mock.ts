/**
 * CLAVIS — dev harness: the Wails runtime mock. The harness build aliases
 * "@wailsio/runtime" to this file (see vite.harness.config.ts), so the
 * unmodified app code runs in a plain browser. Dev tool only — never
 * shipped; the production build uses the real runtime.
 *
 * UX Round 2 S4 (U13): Events keeps a REAL registry — handlers registered
 * through Events.On fire through Events.Emit — so the harness can simulate
 * the Go → JS event stream (clavis:update-progress) that drives the
 * Manager-level update progress modal. Call.ByName answers the self-update
 * seam with FAKE data (an available 9.9.9) so the green available state
 * (U12) and the modal flow are capturable without Windows.
 */
type Handler = (payload: unknown) => void;
const handlers = new Map<string, Set<Handler>>();

export const Call = {
  ByName: async (name: string, ..._args: unknown[]): Promise<unknown> => {
    /* The self-update seam's FAKE answers (FAKE data only — the harness
       never touches the network). */
    if (name === "main.Clavis.CheckUpdate") {
      return {
        ok: true,
        current: "1.31.0",
        latest: "9.9.9",
        available: true,
        notes: "FAKE harness release notes — the U12 green state and the U13 progress modal are the capture targets.",
        url: "https://github.com/assadigit/Clavis/releases/tag/v9.9.9",
        mode: "installed",
        installable: true,
        checkedAt: new Date().toISOString(),
      };
    }
    if (name === "main.Clavis.InstallUpdate") {
      /* The Go side emits the stage stream; mirror it (the app would exit
         after "installing" — the harness leaves the modal resting there). */
      simulateUpdateProgress();
      return { ok: true, restarting: true, mode: "installed" };
    }
    if (name === "main.Clavis.OpenURL" || name === "main.Clavis.OpenReleasePage") {
      return true;
    }
    return {};
  },
};

export const Events = {
  On: (name: string, handler: Handler): (() => void) => {
    let set = handlers.get(name);
    if (!set) {
      set = new Set();
      handlers.set(name, set);
    }
    set.add(handler);
    return () => set?.delete(handler);
  },
};

/** Fire a Go → JS event at every registered handler (the harness's own
 *  simulation entry — the mock's InstallUpdate and the harness controls
 *  both ride it). */
export function Emit(name: string, data: unknown): void {
  const payload = { data };
  for (const h of handlers.get(name) ?? []) h(payload);
}

/** The FAKE update stage stream — Go's app_update.go emits, mirrored with
 *  pauses so the progress is catchable in a capture. */
export function simulateUpdateProgress(): void {
  const steps: Array<[string, number]> = [
    ["starting", 0],
    ["downloading", 12],
    ["downloading", 34],
    ["downloading", 61],
    ["downloading", 88],
    ["downloading", 100],
    ["downloaded", 100],
    ["installing", 100],
  ];
  steps.forEach(([stage, pct], i) => {
    window.setTimeout(() => Emit("clavis:update-progress", { stage, pct }), i * 700);
  });
}

/** The failure beat — the modal's failure panel (retry + release page). */
export function simulateUpdateFailure(): void {
  Emit("clavis:update-progress", { stage: "failed", pct: 0 });
}
