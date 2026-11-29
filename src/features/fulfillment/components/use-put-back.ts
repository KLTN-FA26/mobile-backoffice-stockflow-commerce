import { useRef, useState } from "react";

import { ApiError } from "@/lib/api/error";
import { createIdempotencyAttempt } from "@/lib/api/idempotency";

import { toast } from "@/components/shared/Toast";

import { putBackError } from "../pick-line-errors";
import { putBackChoices } from "../put-back-choices";
import { usePutBackLine } from "../put-back-mutations";
import { putBackInputSchema } from "../put-back-schemas";

import type { PutBackRow } from "../types";
import type { WarehouseLocation } from "@/lib/references/warehouse-locations";

/**
 * Put one carton back whole (BE `POST …/pick-lines/{lineId}/put-back`, docs 07 §4.5 step 14; web `PutBackDialog`): an
 * active bin of the task's warehouse (by default the one it came from; the quarantine area for a damaged carton) and
 * its scanned LPN. Same content = same `Idempotency-Key`. A bin / LPN refusal lands on its field; a gone line toasts.
 */
export function usePutBack(
  row: PutBackRow,
  locations: { data?: readonly WarehouseLocation[]; isError: boolean },
  onDone: () => void,
) {
  const putBack = usePutBackLine();
  const [attempt] = useState(() => createIdempotencyAttempt());
  const [picked, setPicked] = useState<string | null>(null);
  const [lpn, setLpn] = useState("");
  const [errors, setErrors] = useState<{ locationCode?: string; lpn?: string; form?: string }>({});
  const busy = useRef(false);
  const { fallback, options, defaultCode } = putBackChoices(row, locations.data, locations.isError);
  const locationCode = picked ?? defaultCode;

  const submit = () => {
    if (busy.current) return;
    const parsed = putBackInputSchema.safeParse({ locationCode, lpn });
    if (!parsed.success) {
      const issues = parsed.error.flatten().fieldErrors;
      return setErrors({ locationCode: issues.locationCode?.[0], lpn: issues.lpn?.[0] });
    }
    busy.current = true;
    setErrors({});
    const values = parsed.data;
    putBack.mutate(
      {
        taskId: row.taskId,
        lineId: row.lineId,
        ...values,
        idempotencyKey: attempt.keyFor({ lineId: row.lineId, ...values }),
      },
      {
        onSuccess: () => {
          attempt.reset();
          onDone();
        },
        onError: (error) => {
          if (error instanceof ApiError) attempt.settle(error);
          else attempt.reset();
          const result = putBackError(error, row);
          if (result.field === "lpn") {
            // Web: the refused LPN is cleared, so the same wrong carton is not sent again
            setLpn("");
            setErrors({ lpn: result.message });
          } else if (result.field) setErrors({ locationCode: result.message });
          else if (result.stale) {
            toast.error(result.message);
            onDone();
          } else setErrors({ form: result.message });
        },
        onSettled: () => {
          busy.current = false;
        },
      },
    );
  };

  return {
    putBack,
    picked: locationCode,
    setPicked,
    lpn,
    setLpn,
    errors,
    setErrors,
    fallback,
    options,
    submit,
  };
}
