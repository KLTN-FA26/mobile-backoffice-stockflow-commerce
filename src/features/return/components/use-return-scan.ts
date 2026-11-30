import { useEffect, useRef, useState } from "react";

import { RETURN_RECEIPT_LABELS } from "@/constants/labels-return";

import { useScanFeedback } from "@/hooks/use-scan-feedback";
import { ApiError } from "@/lib/api/error";

import { useScanReturnCarton } from "../mutations";
import { lpnKey } from "../receiving";
import { scanProblem } from "../scan-checks";
import { returnScanErrorMessage } from "../scan-errors";

import type { ReturnReceipt } from "../types";

/** A failure that says nothing about the carton (network, server, lock): keep the code to send again. */
function isTransient(error: unknown): boolean {
  if (!(error instanceof ApiError)) return true;
  return (
    error.status === 0 ||
    error.status >= 500 ||
    ["LOCK_TIMEOUT", "OPTIMISTIC_LOCK"].includes(error.code)
  );
}

export type ReturnScanOptions = { condition: string; opened: boolean; counted: string };
type Scan = ReturnScanOptions & { lpn: string };

/**
 * Sends scanned LPNs one at a time, each with the carton state it was scanned with (codes that arrive meanwhile wait
 * their turn), after web's client checks (`scanProblem`); a refused carton shows in red, a transient failure stops the
 * queue and keeps the code for "Gửi lại lần quét này" / "Bỏ qua" (scanning.md). The latest receipt is read through a
 * ref: a queued send runs from an earlier render's callback.
 */
export function useReturnScan(
  receipt: ReturnReceipt,
  options: ReturnScanOptions,
  onSent: () => void,
) {
  const scan = useScanReturnCarton();
  const { feedback, show } = useScanFeedback();
  const [pending, setPending] = useState<Scan | null>(null);
  const queue = useRef<Scan[]>([]);
  const busy = useRef(false);
  const halted = useRef(false);
  const latest = useRef({ receipt, onSent });
  useEffect(() => {
    latest.current = { receipt, onSent };
  });
  const hold = (item: Scan | null) => {
    halted.current = item !== null;
    setPending(item);
  };

  function send(item: Scan) {
    hold(null);
    const current = latest.current.receipt;
    const problem = scanProblem(
      current.candidateCartons,
      current.expectedCartons,
      item.lpn,
      item.opened,
      item.counted,
    );
    if (problem) {
      show({ tone: "danger", message: problem });
      return next();
    }
    busy.current = true;
    scan.mutate(
      {
        id: current.id,
        lpn: item.lpn,
        condition: item.condition || undefined,
        countedQuantity: item.opened ? Number(item.counted) : undefined,
      },
      {
        onSuccess: () => {
          busy.current = false;
          show({ tone: "positive", message: RETURN_RECEIPT_LABELS.success.scanned });
          latest.current.onSent();
          next();
        },
        onError: (error) => {
          busy.current = false;
          // A transient failure stops the queue until "Gửi lại" / "Bỏ qua" (scanning.md, as the packing station).
          if (isTransient(error)) return hold(item);
          show({ tone: "danger", message: returnScanErrorMessage(error, item.opened) });
          next();
        },
      },
    );
  }

  function next() {
    const item = queue.current.shift();
    if (item !== undefined) send(item);
  }

  function submit(raw: string) {
    const item = { ...options, lpn: lpnKey(raw) };
    if (busy.current || halted.current) queue.current.push(item);
    else send(item);
  }

  return {
    submit,
    feedback,
    sending: scan.isPending,
    pending: pending?.lpn ?? null,
    resend: () => {
      if (pending !== null && !busy.current) send(pending);
    },
    skip: () => {
      hold(null);
      next();
    },
  };
}
