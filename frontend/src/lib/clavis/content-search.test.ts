/**
 * CLAVIS — the §71 W2 useContentIds hook tests (v1.26.0, the §59
 * amendment, search-only). The hook is the scope gate's frontend half:
 *
 *  - OFF scope (enabled = false) → the backend is NEVER called and the
 *    hook answers null — "Redact content from search" ON is metadata-only
 *    by construction (G1's "the frontend never calls it");
 *  - a word-bearing query calls "contentMatches" once per keystroke with
 *    the ids-only payload, and exposes Go's id set;
 *  - a stale answer (the user kept typing) is discarded — only the LAST
 *    query's ids ever merge;
 *  - a filter-only query (#tag / @folder) never calls;
 *  - a failed answer leaves no ids (the merge is a no-op).
 */
import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useContentIds } from "./content-search";
import type { CallFn } from "./client";

function fakeCall(ids: string[], log: string[] = []): CallFn {
  return (async (action: string, payload?: Record<string, unknown>) => {
    log.push(`${action}:${String(payload?.query ?? "")}`);
    return { ok: true, status: 200, ids };
  }) as unknown as CallFn;
}

describe("useContentIds (§71 W2 — the scope gate)", () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("enabled = false (the toggle ON): the backend is never called, ids stay null", async () => {
    const log: string[] = [];
    const { result } = renderHook(() =>
      useContentIds("prod-db-7", false, fakeCall(["i2"], log)),
    );
    await act(async () => {});
    expect(result.current).toBeNull();
    expect(log).toEqual([]);
  });

  it("a word-bearing query asks once and exposes Go's id set", async () => {
    const { result } = renderHook(() => useContentIds("prod-db-7", true, fakeCall(["i2", "g7"])));
    await waitFor(() => expect(result.current).not.toBeNull());
    expect(result.current).toBeInstanceOf(Set);
    expect([...(result.current as Set<string>)]).toEqual(["i2", "g7"]);
  });

  it("a stale answer is discarded — only the LAST query's ids land", async () => {
    let n = 0;
    const call: CallFn = (async (_action: string, payload?: Record<string, unknown>) => {
      n += 1;
      const slow = n === 1;
      // The FIRST (stale) query resolves late; the second resolves at once.
      if (slow) await new Promise((r) => setTimeout(r, 40));
      return { ok: true, status: 200, ids: [`slow-${String(payload?.query)}`] };
    }) as unknown as CallFn;
    const { result, rerender } = renderHook(({ q }: { q: string }) => useContentIds(q, true, call), {
      initialProps: { q: "first" },
    });
    rerender({ q: "second" });
    await waitFor(() => expect(result.current).not.toBeNull());
    expect([...(result.current as Set<string>)]).toEqual(["slow-second"]);
  });

  it("a filter-only query (#tag) never calls", () => {
    const log: string[] = [];
    /* renderHook's own act runs the mount effect; the fake call pushes to
       the log SYNCHRONOUSLY at call time, so a (wrong) call would already
       be in the log here — no async flush needed at all. */
    renderHook(() => useContentIds("#aws", true, fakeCall(["i2"], log)));
    expect(log).toEqual([]);
  });

  it("a failed answer leaves no ids (the merge is a no-op)", async () => {
    const log: string[] = [];
    const failing: CallFn = (async (action: string) => {
      log.push(action);
      return { ok: false, status: 0, error: "down" };
    }) as unknown as CallFn;
    const { result } = renderHook(() => useContentIds("prod-db-7", true, failing));
    /* waitFor is the suite's fake-timer-safe async seam: once the action
       is in the log, the .then has run too — and the hook must still hold
       NO ids. */
    await waitFor(() => expect(log).toContain("contentMatches"));
    expect(result.current).toBeNull();
  });
});
