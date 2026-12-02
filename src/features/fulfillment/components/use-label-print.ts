import { useRef, useState } from "react";

import { CARTON_PAIR_LABELS as P } from "@/constants/mobile";

import { openShippingLabels } from "../carton-check-api";
import { cartonCheckErrorMessage } from "../carton-check-errors";
import { useIssueCartonLabels, usePrintShippingLabels } from "../carton-check-mutations";
import { isLiveCarton } from "../carton-check-selectors";

import type { CartonCheckSession } from "../carton-check-types";

/** Fetches the labels' PDF and opens the phone's print / share box (one box per call). */
export function useOpenLabelsPdf() {
  const print = usePrintShippingLabels();
  return async (taskId: string, lpns?: readonly string[]) => {
    await openShippingLabels(await print.mutateAsync({ taskId, lpns }));
  };
}

/**
 * Printing the session's labels (mục 6, SPEC-0212 §1.1): issue the labels of the cartons that have none, then ONE PDF of
 * exactly those cartons in ONE print box.
 *
 * A1 · LC-IN-0212 (owner confirmed 02/12): the labels are printed when the session starts, so `issueAndPrint(started)`
 * runs after "Bắt đầu"; cartons that arrive later show "In nhãn thùng mới (n)" and run the same function. Printing does
 * not lock the order (owner 02/12).
 *
 * A held order is not asked (the BE refuses `PACK_ORDER_ON_HOLD`; the station says so). A failed send keeps its cartons,
 * so "Thử in lại" fetches only the PDF again. Errors are one short sentence under the button, never a toast.
 */
export function useLabelPrint(starterName?: string | null) {
  const issue = useIssueCartonLabels();
  const openPdf = useOpenLabelsPdf();
  const [unprinted, setUnprinted] = useState<readonly string[] | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const running = useRef(false);

  const guarded = async (work: () => Promise<void>) => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setMessage(null);
    try {
      await work();
    } finally {
      running.current = false;
      setBusy(false);
    }
  };
  const printPdf = async (taskId: string, lpns: readonly string[]) => {
    try {
      await openPdf(taskId, lpns);
      setUnprinted(null);
    } catch (error: unknown) {
      setUnprinted(lpns);
      setMessage(cartonCheckErrorMessage(error, { starterName }) || P.print.notReady);
    }
  };

  const issueAndPrint = (session: CartonCheckSession) =>
    guarded(async () => {
      if (session.holdReason) return;
      const fresh = session.cartons.filter((c) => isLiveCarton(c) && c.labelVersion === 0);
      if (fresh.length === 0) return;
      const lpns = fresh.map((carton) => carton.lpn);
      try {
        await issue.mutateAsync({ taskId: session.taskId });
      } catch (error: unknown) {
        return setMessage(cartonCheckErrorMessage(error, { starterName }));
      }
      await printPdf(session.taskId, lpns);
    });

  const retry = (taskId: string) =>
    guarded(async () => {
      if (unprinted) await printPdf(taskId, unprinted);
    });

  return {
    busy,
    message,
    canRetry: unprinted !== null,
    issueAndPrint: (session: CartonCheckSession) => void issueAndPrint(session),
    retry: (taskId: string) => void retry(taskId),
  };
}
