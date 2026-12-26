/**
 * CLAVIS — "Start from scratch" (v1.7.0, DECISIONS.md §47): the reset the
 * user asked for ("a clean slate, or at least a reset button to start
 * everything from scratch"). Erases every credential, group and category,
 * the Trash, the deletion memory AND every automatic backup — after it no
 * file in the data folder can bring a previous-version credential back.
 * App settings stay unless the confirmation dialog's box is checked.
 */
"use client";

import { useState } from "react";
import { toast } from "sonner";
import { AlertTriangle, Eraser } from "lucide-react";
import type { CallFn } from "@/lib/clavis/client";
import type { ClavisState } from "@/lib/clavis/types";
import { Ix } from "../icons";
import { Btn, CheckBox, FieldLabel, Modal, SectionHeader } from "../ui-bits";
import { useStrings } from "@/lib/clavis/i18n";

export function StartFromScratchCard({
  state,
  call,
  readOnly,
}: {
  state: ClavisState;
  call: CallFn;
  readOnly: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [alsoResetSettings, setAlsoResetSettings] = useState(false);
  const t = useStrings();
  const [working, setWorking] = useState(false);

  async function doReset() {
    if (working) return;
    setWorking(true);
    const res = await call("resetAllData", { keepSettings: !alsoResetSettings });
    setWorking(false);
    if (res.ok) {
      setOpen(false);
      toast.success(t.resetData.erasedToast);
    }
  }

  const nBackups = state.backups.length;

  return (
    <div className="flex flex-col" style={{ gap: "var(--space-2)" }}>
      <SectionHeader icon={Eraser} title={t.resetData.title} />
      <p className="t-muted" style={{ margin: 0, fontSize: "var(--text-sm)" }}>
        {t.resetData.description}
      </p>
      <div className="flex flex-wrap items-center" style={{ gap: "var(--space-2)" }}>
        {/* U10 (UX Round 2 S4): the solid-red erase trigger — the pastel
             resting state is gone from this control (the spec's call); the
             modal's final confirm below matches it. */}
        <Btn
          variant="dangerSolid"
          label={t.resetData.eraseButton}
          onClick={() => {
            setAlsoResetSettings(false);
            setOpen(true);
          }}
          disabled={readOnly}
          title={t.resetData.eraseButtonTitle}
        />
      </div>

      <Modal
        open={open}
        onClose={() => {
          if (!working) setOpen(false);
        }}
        title={t.resetData.modalTitle}
        footer={
          <>
            <Btn variant="ghost" label={t.common.cancel} onClick={() => setOpen(false)} disabled={working} />
            {/* U10 (S4): the final confirm rides the same solid danger —
                white on danger-fill at rest, deepening on hover. */}
            <Btn
              variant="dangerSolid"
              label={t.resetData.confirm}
              onClick={() => void doReset()}
              disabled={working}
            />
          </>
        }
      >
        <p className="t-muted" style={{ margin: "0 0 var(--space-3) 0", fontSize: "var(--text-sm)" }}>
          {t.resetData.erasesTitle}
        </p>
        <ul
          className="flex flex-col"
          style={{ gap: "var(--space-1)", margin: "0 0 var(--space-3) 0", padding: 0, paddingInlineStart: "var(--space-4)", listStyle: "disc",   /* logical (§120) */ fontSize: "var(--text-sm)" }}
        >
          <li>{t.resetData.bulletEntries}</li>
          <li>{t.resetData.bulletDeletionMemory}</li>
          <li>
            {nBackups === 0
              ? t.resetData.bulletBackupsZero
              : t.resetData.bulletBackups(nBackups)}
          </li>
        </ul>
        <div className="flex flex-col" style={{ gap: "var(--space-2)", marginBottom: "var(--space-3)" }}>
          <FieldLabel>{t.resetData.keepLine}</FieldLabel>
          <CheckBox
            checked={alsoResetSettings}
            onChange={setAlsoResetSettings}
            label={t.resetData.alsoReset}
          />
        </div>
        {/* D3: the erase-flow's cannot-undo warning adopts the contract's
            warning-subtle surface (the quiet amber wash, gated since D1). */}
        <p
          className="t-warning flex items-center"
          style={{ gap: "var(--space-2)", margin: 0, fontSize: "var(--text-xs)", padding: "var(--space-2) var(--space-3)", background: "var(--status-warning-subtle-bg)", borderRadius: "var(--radius-row)" }}
        >
          <Ix icon={AlertTriangle} size="sm" />
          {t.resetData.cannotUndo}
        </p>
      </Modal>
    </div>
  );
}
