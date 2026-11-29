import { useRef, useState } from "react";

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

/**
 * Sends scanned LPNs one at a time (codes that arrive meanwhile wait their turn), after web's client
 * checks (`scanProblem`); a refused carton shows in red, a transient failure keeps the code for
 * "Gửi lại lần quét này" / "Bỏ qua" (scanning.md).
 */
export function useReturnScan(
  receipt: ReturnReceipt,
  options: ReturnScanOptions,
  onSent: () => void,
) {
  const scan = useScanReturnCarton();
  const { feedback, show } = useScanFeedback();
  const [pending, setPending] = useState<string | null>(null);
  const queue = useRef<string[]>([]);
  const busy = useRef(false);
  const halted = useRef(false);
  const hold = (lpn: string | null) => {
    halted.current = lpn !== null;
    setPending(lpn);
  };

  function send(lpn: string) {
    const problem = scanProblem(
      receipt.candidateCartons,
      receipt.expectedCartons,
      lpn,
      options.opened,
      options.counted,
    );
    if (problem) {
      show({ tone: "danger", message: problem });
      return next();
    }
    busy.current = true;
    scan.mutate(
      {
        id: receipt.id,
        lpn,
        condition: options.condition || undefined,
        countedQuantity: options.opened ? Number(options.counted) : undefined,
      },
      {
        onSuccess: () => {
          busy.current = false;
          hold(null);
          show({ tone: "positive", message: RETURN_RECEIPT_LABELS.success.scanned });
          onSent();
          next();
        },
        onError: (error) => {
          busy.current = false;
          // A transient failure stops the queue until "Gửi lại" / "Bỏ qua" (scanning.md, as the packing station).
          if (isTransient(error)) return hold(lpn);
          show({ tone: "danger", message: returnScanErrorMessage(error, options.opened) });
          next();
        },
      },
    );
  }

  function next() {
    const code = queue.current.shift();
    if (code !== undefined) send(code);
  }

  function submit(raw: string) {
    const lpn = lpnKey(raw);
    if (busy.current || halted.current) queue.current.push(lpn);
    else send(lpn);
  }

  return {
    submit,
    feedback,
    sending: scan.isPending,
    pending,
    resend: () => {
      if (pending !== null && !busy.current) send(pending);
    },
    skip: () => {
      hold(null);
      next();
    },
  };
}
