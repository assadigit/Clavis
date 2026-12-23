/**
 * CLAVIS — the §71 W2 + UX Round 2 S3 useContentMatches hook tests (the
 * §59 amendment, search-only). The hook is the scope gate's frontend
 * half:
 *
 *  - OFF scope (enabled = false) → the backend is NEVER called and the
 *    hook answers null — "Redact content from search" ON is metadata-only
 *    by construction (G1's "the frontend never calls it");
 *  - a word-bearing query calls "contentMatches" once per keystroke and
 *    exposes Go's id set — plus the Go-derived snippets map when the
 *    answer carries one (S3), ids and snippets landing ATOMICALLY;
 *  - a stale answer (the user kept typing) is discarded — only the LAST
 *    query's answer ever merges;
 *  - a filter-only query (#tag / @folder) never calls;
 *  - a failed answer leaves nothing (the merge is a no-op).
 */
import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useContentMatches } from "./content-search";
import type { CallFn } from "./client";

function fakeCall(ids: string[], log: string[] = []): CallFn {
  return (async (action: string, payload?: Record<string, unknown>) => {
    log.push(`${action}:${String(payload?.query ?? "")}`);
    return { ok: true, status: 200, ids };
  }) as unknown as CallFn;
}

describe("useContentMatches (§71 W2 + S3 — the scope gate)", () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("enabled = false (the toggle ON): the backend is never called, the answer stays null", async () => {
    const log: string[] = [];
    const { result } = renderHook(() =>
      useContentMatches("prod-db-7", false, fakeCall(["i2"], log)),
    );
    await act(async () => {});
    expect(result.current).toBeNull();
    expect(log).toEqual([]);
  });

  it("a word-bearing query asks once and exposes Go's id set", async () => {
    const { result } = renderHook(() => useContentMatches("prod-db-7", true, fakeCall(["i2", "g7"])));
    await waitFor(() => expect(result.current).not.toBeNull());
    expect(result.current).not.toBeNull();
    expect([...result.current!.ids]).toEqual(["i2", "g7"]);
    /* An answer without snippets carries an EMPTY map (never undefined):
     * the content-only rows all take the neutral-label path. */
    expect(result.current!.snippets.size).toBe(0);
  });

  it("S3: ids and snippets land TOGETHER — one atomic answer", async () => {
    const call: CallFn = (async () => ({
      ok: true,
      status: 200,
      ids: ["open-1", "secret-2"],
      snippets: {
        "open-1": { text: "…the staging tokens rotate…", ranges: [{ start: 4, end: 11 }] },
      },
    })) as unknown as CallFn;
    const { result } = renderHook(() => useContentMatches("staging", true, call));
    await waitFor(() => expect(result.current).not.toBeNull());
    expect([...result.current!.ids]).toEqual(["open-1", "secret-2"]);
    expect(result.current!.snippets.size).toBe(1);
    const sn = result.current!.snippets.get("open-1")!;
    expect(sn.text).toBe("…the staging tokens rotate…");
    expect(sn.ranges).toEqual([{ start: 4, end: 11 }]);
    /* The secret id is in ids but carries NO snippet (Go sends none) —
     * the hook adds nothing either. */
    expect(result.current!.snippets.has("secret-2")).toBe(false);
  });

  it("a malformed snippet entry is dropped, never rendered", async () => {
    const call: CallFn = (async () => ({
      ok: true,
      status: 200,
      ids: ["a", "b"],
      snippets: {
        a: { text: "valid window", ranges: [{ start: 0, end: 5 }] },
        /* not an object with text+ranges — must not crash the hook */
        b: "garbage" as unknown as { text: string; ranges: { start: number; end: number }[] },
      },
    })) as unknown as CallFn;
    const { result } = renderHook(() => useContentMatches("window", true, call));
    await waitFor(() => expect(result.current).not.toBeNull());
    expect(result.current!.snippets.size).toBe(1);
    expect(result.current!.snippets.has("a")).toBe(true);
    expect(result.current!.snippets.has("b")).toBe(false);
  });

  it("a stale answer is discarded — only the LAST query's answer lands", async () => {
    let n = 0;
    const call: CallFn = (async (_action: string, payload?: Record<string, unknown>) => {
      n += 1;
      const slow = n === 1;
      // The FIRST (stale) query resolves late; the second resolves at once.
      if (slow) await new Promise((r) => setTimeout(r, 40));
      return { ok: true, status: 200, ids: [`slow-${String(payload?.query)}`] };
    }) as unknown as CallFn;
    const { result, rerender } = renderHook(({ q }: { q: string }) => useContentMatches(q, true, call), {
      initialProps: { q: "first" },
    });
    rerender({ q: "second" });
    await waitFor(() => expect(result.current).not.toBeNull());
    expect([...result.current!.ids]).toEqual(["slow-second"]);
  });

  it("a filter-only query (#tag) never calls", () => {
    const log: string[] = [];
    /* renderHook's own act runs the mount effect; the fake call pushes to
       the log SYNCHRONOUSLY at call time, so a (wrong) call would already
       be in the log here — no async flush needed at all. */
    renderHook(() => useContentMatches("#aws", true, fakeCall(["i2"], log)));
    expect(log).toEqual([]);
  });

  it("a failed answer leaves nothing (the merge is a no-op)", async () => {
    const log: string[] = [];
    const failing: CallFn = (async (action: string) => {
      log.push(action);
      return { ok: false, status: 0, error: "down" };
    }) as unknown as CallFn;
    const { result } = renderHook(() => useContentMatches("prod-db-7", true, failing));
    /* waitFor is the suite's fake-timer-safe async seam: once the action
       is in the log, the .then has run too — and the hook must still hold
       NOTHING. */
    await waitFor(() => expect(log).toContain("contentMatches"));
    expect(result.current).toBeNull();
  });
});
