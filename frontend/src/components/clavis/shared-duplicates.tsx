/**
 * CLAVIS — the Shared view's home panel (v1.8.0, DECISIONS.md §48).
 *
 * The intelligent half of shared credentials: values never cross to the
 * webview (§5.2), so the DUPLICATE SCAN runs in the backend and this panel
 * presents its name-only results. When the same secret exists as separate
 * copies across several groups (the bulk-paste world), each detected
 * cluster offers a one-click consolidation: keep one copy, mark it shared,
 * point every group at it — and from then on, changing the value once
 * updates everywhere (the §5.6 shared-item edit modal governs those edits).
 *
 * The scan re-runs automatically whenever the state snapshot moves (every
 * mutation returns a fresh state), so the suggestions can never go stale
 * while the panel is open.
 */
"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Check, GitMerge, Key, Link2, RefreshCw } from "lucide-react";
import { groupsContaining, sharedItems } from "./derive";
import { Ix } from "./icons";
import { Btn, Modal } from "./ui-bits";
import { maskFromLast4 } from "./derive";
import type { CallFn } from "@/lib/clavis/client";
import { useStrings } from "@/lib/clavis/i18n";
import type { ClavisState, SharedDuplicateCluster } from "@/lib/clavis/types";

export interface SharedHomeProps {
  state: ClavisState;
  call: CallFn;
  readOnly: boolean;
}

function GroupChips({ names }: { names: string[] }) {
  const t = useStrings();
  return (
    <span className="flex flex-wrap items-center" style={{ gap: "var(--space-1)" }}>
      {names.length === 0 ? (
        <span className="t-muted" style={{ fontSize: "var(--text-xs)" }}>
          {t.sharedHome.notInGroup}
        </span>
      ) : (
        names.map((n) => (
          <span
            key={n}
            className="glass-chip inline-flex items-center"
            style={{ gap: "var(--space-1)", padding: "calc(var(--space-1) / 2) var(--space-2)", fontSize: "var(--text-xs)" }}
          >
            <Ix icon={Link2} size="sm" style={{ width: "var(--text-xs)", height: "var(--text-xs)", color: "var(--brand-foreground)" }} />
            {n}
          </span>
        ))
      )}
    </span>
  );
}

/** One detected duplicate set: what it is, where the copies live, and the
 *  merge action (behind its own confirmation modal). */
function ClusterCard({
  cluster,
  readOnly,
  busy,
  onMerge,
}: {
  cluster: SharedDuplicateCluster;
  readOnly: boolean;
  busy: boolean;
  onMerge: (cluster: SharedDuplicateCluster) => void;
}) {
  const t = useStrings();
  return (
    <article
      className="glass-row flex flex-col"
      style={{ gap: "var(--space-2)", padding: "var(--space-3)" }}
      aria-label={t.sharedHome.duplicateAria(cluster.name)}
    >
      <div className="flex flex-wrap items-center" style={{ gap: "var(--space-2)" }}>
        <Ix icon={Key} size="sm" style={{ color: "var(--brand-foreground)" }} />
        <span className="truncate" style={{ fontSize: "var(--text-sm)", fontWeight: "var(--weight-semibold)" }}>
          {cluster.name}
        </span>
        <span className="t-muted" style={{ fontFamily: "var(--font-value)", fontSize: "var(--text-xs)", flexShrink: 0 }}>
          {maskFromLast4(cluster.valueLast4)}
        </span>
        <span
          className="glass-chip"
          style={{ padding: "calc(var(--space-1) / 2) var(--space-2)", fontSize: "var(--text-xs)", flexShrink: 0 }}
        >
          {t.sharedHome.copies(cluster.copies)}
        </span>
      </div>
      <p className="t-muted" style={{ margin: 0, fontSize: "var(--text-xs)" }}>
        {t.sharedHome.sameValueIn(cluster.groupNames.length)} {t.sharedHome.times(cluster.copies)}
      </p>
      <ul className="flex flex-col" style={{ gap: "var(--space-1)", margin: 0, padding: 0, listStyle: "none" }}>
        {cluster.members.map((m) => (
          <li key={m.itemId} className="flex flex-wrap items-center justify-between" style={{ gap: "var(--space-2)" }}>
            <span className="truncate" style={{ fontSize: "var(--text-sm)" }}>
              {m.name}
            </span>
            <GroupChips names={m.groupNames} />
          </li>
        ))}
      </ul>
      <div className="flex justify-end">
        <Btn
          variant="primary"
          icon={GitMerge}
          label={t.sharedHome.mergeInto}
          onClick={() => onMerge(cluster)}
          disabled={readOnly || busy}
        />
      </div>
    </article>
  );
}

export function SharedHome({ state, call, readOnly }: SharedHomeProps) {
  const t = useStrings();
  /* null = the first scan is still running; [] = scanned and clean. */
  const [clusters, setClusters] = useState<SharedDuplicateCluster[] | null>(null);
  const [confirming, setConfirming] = useState<SharedDuplicateCluster | null>(null);
  const [merging, setMerging] = useState(false);
  /* The owner's 66.png ask: the one-click Unshare's in-flight row. */
  const [unsharingId, setUnsharingId] = useState<string | null>(null);

  const scan = useCallback(async () => {
    const res = await call("detectSharedDuplicates");
    setClusters(res.ok ? res.clusters ?? [] : []);
  }, [call]);

  /* Auto-scan on mount and after every mutation (each dispatched action
     returns a fresh state; the scan itself returns no state, so this can
     never loop). Results are name-only — values stay in the backend. */
  useEffect(() => {
    let alive = true;
    void call("detectSharedDuplicates").then((res) => {
      if (alive) setClusters(res.ok ? res.clusters ?? [] : []);
    });
    return () => {
      alive = false;
    };
  }, [call, state]);

  /* The direct Unshare (the owner's 66.png ask): a minimal patch that
     only flips the flag — the fresh state in the response empties both
     the Shared list and the sidebar count live, and the item stays in
     every group that references it (the flag only drives the Shared
     view, DECISIONS §44). */
  async function unshare(id: string, name: string) {
    if (readOnly || unsharingId !== null) return;
    setUnsharingId(id);
    const res = await call("updateItem", { id, patch: { shared: false } });
    setUnsharingId(null);
    if (res.ok) {
      toast.success(t.sharedHome.unsharedToast(name));
    }
  }

  async function merge(cluster: SharedDuplicateCluster) {
    if (merging || readOnly) return;
    setMerging(true);
    const res = await call("mergeSharedDuplicates", {
      itemIds: cluster.members.map((m) => m.itemId),
    });
    setMerging(false);
    if (res.ok) {
      setConfirming(null);
      toast.success(
        t.sharedHome.mergedToast(cluster.copies, cluster.name)
      );
      /* The state in the response refreshes the app; the scan effect above
         re-runs on the new state and the cluster disappears. */
    } else {
      /* A stale confirmation (a copy was edited or deleted in between):
         the central call already surfaced the error; close the modal so
         the fresh scan tells the truth. */
      setConfirming(null);
    }
  }

  const sharedCount = sharedItems(state.data).length;

  return (
    <div
      className="clavis-scroll flex flex-col"
      style={{ gap: "var(--space-4)", overflowY: "auto", padding: "var(--space-4)", flex: 1, minHeight: 0 }}
    >
      <header className="flex flex-col" style={{ gap: "var(--space-2)" }}>
        <div className="flex items-center" style={{ gap: "var(--space-3)" }}>
          <Ix icon={Link2} size="lg" style={{ color: "var(--brand-foreground)" }} />
          <h2 style={{ margin: 0, fontSize: "var(--text-lg)", fontWeight: "var(--weight-semibold)" }}>
            {t.sharedHome.title}
          </h2>
        </div>
        <p className="t-muted" style={{ margin: 0, fontSize: "var(--text-sm)", lineHeight: "var(--leading-relaxed)" }}>
          {t.sharedHome.lead}
          {sharedCount > 0 ? (
            <> {t.sharedHome.youHave(sharedCount)}</>
          ) : null}
        </p>
      </header>

      {/* The owner's 66.png ask, made direct: every shared credential in
          one list with a one-click Unshare — no editor round-trip, no
          modal chain, no "did the save land?" ambiguity. */}
      <section className="flex flex-col" style={{ gap: "var(--space-2)" }} aria-label={t.sharedHome.yourShared}>
        <span className="t-muted" style={{ fontSize: "var(--text-xs)", fontWeight: "var(--weight-medium)", letterSpacing: "var(--tracking-label)", textTransform: "uppercase" }}>
          {t.sharedHome.yourShared}
        </span>
        {sharedItems(state.data).length === 0 ? (
          <p className="t-muted" style={{ margin: 0, fontSize: "var(--text-sm)" }}>
            {t.sharedHome.noneYet}
          </p>
        ) : (
          sharedItems(state.data).map((i) => (
            <div
              key={i.id}
              className="glass-row flex flex-wrap items-center justify-between"
              style={{ gap: "var(--space-2)", padding: "var(--space-2) var(--space-3)" }}
              aria-label={t.sharedHome.duplicateAria(i.name)}
            >
              <span className="flex min-w-0 flex-1 flex-wrap items-center" style={{ gap: "var(--space-2)" }}>
                <Ix icon={Link2} size="sm" style={{ color: "var(--brand-foreground)", flexShrink: 0 }} />
                <span className="truncate" style={{ fontSize: "var(--text-sm)", fontWeight: "var(--weight-medium)" }}>
                  {i.name}
                </span>
                <GroupChips names={groupsContaining(state.data, i.id).map((g) => g.name)} />
              </span>
              <Btn
                variant="ghost"
                label={t.sharedHome.unshare}
                title={t.sharedHome.unshareTitle(i.name)}
                onClick={() => void unshare(i.id, i.name)}
                disabled={readOnly || unsharingId !== null}
              />
            </div>
          ))
        )}
      </section>

      <section className="flex flex-col" style={{ gap: "var(--space-2)" }} aria-label={t.sharedHome.duplicatesAria}>
        <div className="flex items-center justify-between" style={{ gap: "var(--space-2)" }}>
          <span className="t-muted" style={{ fontSize: "var(--text-xs)", fontWeight: "var(--weight-medium)", letterSpacing: "var(--tracking-label)", textTransform: "uppercase" }}>
            {t.sharedHome.duplicates}
          </span>
          <Btn
            variant="ghost"
            icon={RefreshCw}
            label={t.sharedHome.scanAgain}
            onClick={() => void scan()}
            title={t.sharedHome.scanAgainTitle}
          />
        </div>

        {clusters === null ? (
          <p className="t-muted" role="status" style={{ margin: 0, fontSize: "var(--text-sm)" }}>
            {t.sharedHome.scanning}
          </p>
        ) : clusters.length === 0 ? (
          <div className="flex items-center" style={{ gap: "var(--space-2)", padding: "var(--space-2) 0" }}>
            <Ix icon={Check} size="sm" style={{ color: "var(--brand-foreground)" }} />
            <span className="t-muted" style={{ fontSize: "var(--text-sm)" }}>
              {t.sharedHome.noDuplicates}
            </span>
          </div>
        ) : (
          <>
            <p className="t-muted" style={{ margin: 0, fontSize: "var(--text-sm)" }}>
              {t.sharedHome.foundLead(clusters.length)}{" "}
              {t.sharedHome.foundMid(clusters.length)}{" "}
              {t.sharedHome.foundTail}
            </p>
            {clusters.map((c) => (
              <ClusterCard key={c.itemId} cluster={c} readOnly={readOnly} busy={merging} onMerge={setConfirming} />
            ))}
          </>
        )}
      </section>

      <Modal
        open={confirming !== null}
        onClose={() => setConfirming(null)}
        title={t.sharedHome.mergeDialogTitle(confirming?.copies ?? 0)}
        width="min(500px, calc(100vw - var(--space-6)))"
        footer={
          <>
            <Btn variant="ghost" label={t.common.cancel} onClick={() => setConfirming(null)} disabled={merging} />
            <Btn
              variant="primary"
              icon={GitMerge}
              label={merging ? t.sharedHome.merging : t.sharedHome.mergeIntoOne}
              onClick={() => confirming && void merge(confirming)}
              disabled={merging || readOnly}
            />
          </>
        }
      >
        {confirming ? (
          <>
            <p className="t-muted" style={{ margin: "0 0 var(--space-3) 0", fontSize: "var(--text-sm)" }}>
              {t.sharedHome.theseHold(confirming.copies)}{" "}
              <strong dir="auto">“{confirming.name}”</strong>{" "}
              {t.sharedHome.keepAs}
            </p>
            <ul className="flex flex-col" style={{ gap: "var(--space-1)", margin: "0 0 var(--space-3) 0", padding: 0, listStyle: "none" }}>
              {confirming.groupNames.map((n) => (
                <li key={n} className="glass-row flex items-center" style={{ gap: "var(--space-2)", padding: "var(--space-2) var(--space-3)" }}>
                  <Ix icon={Link2} size="sm" style={{ color: "var(--brand-foreground)" }} />
                  <span style={{ fontSize: "var(--text-sm)" }}>{n}</span>
                </li>
              ))}
            </ul>
            <p className="t-muted" style={{ margin: 0, fontSize: "var(--text-sm)", lineHeight: "var(--leading-relaxed)" }}>
              {t.sharedHome.extraCopies(Math.max(confirming.copies - 1, 0))}{" "}
              {t.sharedHome.trashTail}
            </p>
            <p className="t-muted" style={{ margin: "var(--space-3) 0 0 0", fontSize: "var(--text-sm)", lineHeight: "var(--leading-relaxed)" }}>
              {t.sharedHome.matchingNote}
            </p>
          </>
        ) : null}
      </Modal>
    </div>
  );
}
