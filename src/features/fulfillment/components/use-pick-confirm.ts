import { useRef, useState } from "react";

import { PICK_LINE_ERROR_MESSAGES } from "@/constants";

import { ApiError } from "@/lib/api/error";
import { createIdempotencyAttempt } from "@/lib/api/idempotency";

import { toast } from "@/components/shared/Toast";

import { confirmLineError } from "../pick-line-errors";
import { useConfirmPickLine } from "../pick-line-mutations";
import { confirmPickInputSchema } from "../pick-line-schemas";
import { sameScannedCode } from "../pick-line-selectors";

import type { PickLine } from "../types";

/**
 * Confirm one line (docs 07 §4.2 step 5; web `usePickLineConfirm` + `useLocationScan`): the location, checked against
 * the line as the BE does (trim, any case) — wrong → said at the field, no next step; right → the line's own code. Then
 * the carton's LPN sends. No quantity: a line is one whole carton (BR-04). A BE refusal lands on its field; a stale line
 * toasts (the data reloads). The `Idempotency-Key` follows the content.
 */
export function usePickConfirm(
  taskId: string,
  line: PickLine,
  onConfirmed: (line: PickLine) => void,
) {
  const confirm = useConfirmPickLine();
  const [attempt] = useState(() => createIdempotencyAttempt());
  const [location, setLocation] = useState("");
  const [errors, setErrors] = useState<{ locationCode?: string; lpn?: string }>({});
  const [banner, setBanner] = useState<string | null>(null);
  const busy = useRef(false);
  // The location just accepted, before a re-render (a scanner sends the LPN right after)
  const latest = useRef("");

  const scanLocation = (code: string) => {
    if (!sameScannedCode(code, line.locationCode)) {
      return setErrors({
        locationCode: PICK_LINE_ERROR_MESSAGES.locationMismatch(line.locationCode),
      });
    }
    latest.current = line.locationCode;
    setLocation(line.locationCode);
    setErrors({});
  };

  const scanLpn = (code: string) => {
    if (busy.current) return;
    const parsed = confirmPickInputSchema.safeParse({ locationCode: latest.current, lpn: code });
    if (!parsed.success) {
      const issues = parsed.error.flatten().fieldErrors;
      return setErrors({ locationCode: issues.locationCode?.[0], lpn: issues.lpn?.[0] });
    }
    busy.current = true;
    setBanner(null);
    const idempotencyKey = attempt.keyFor({ lineId: line.lineId, ...parsed.data });
    confirm.mutate(
      { taskId, lineId: line.lineId, values: parsed.data, idempotencyKey },
      {
        onSuccess: () => {
          attempt.reset();
          onConfirmed(line);
        },
        onError: (error) => {
          if (error instanceof ApiError) attempt.settle(error);
          else attempt.reset();
          const result = confirmLineError(error, line);
          if (result.field) {
            if (result.field === "locationCode") {
              latest.current = "";
              setLocation("");
            }
            setErrors({ [result.field]: result.message });
          } else if (result.stale) toast.error(result.message);
          else setBanner(result.message);
        },
        onSettled: () => {
          busy.current = false;
        },
      },
    );
  };

  return {
    location,
    errors,
    banner,
    pending: confirm.isPending,
    scanLocation,
    scanLpn,
    rescan: () => {
      latest.current = "";
      setLocation("");
      setErrors({});
    },
  };
}
