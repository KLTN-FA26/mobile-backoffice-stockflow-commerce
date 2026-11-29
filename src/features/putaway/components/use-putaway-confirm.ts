import { useRef, useState } from "react";

import { ApiError } from "@/lib/api/error";
import { createIdempotencyAttempt } from "@/lib/api/idempotency";

import { toast } from "@/components/shared/Toast";

import { putawayConfirmError } from "../errors";
import { useConfirmPutaway } from "../mutations";
import { putawayConfirmInputSchema } from "../schemas";

import type { PutawayField } from "../errors";
import type { PutawayTask } from "../types";

type Values = { lpn: string; locationCode: string };
const EMPTY: Values = { lpn: "", locationCode: "" };

/**
 * Put one carton away (BE `POST /putaway-tasks/{id}/confirmations`, docs 05 §4.4; web `usePutawayConfirm`): the LPN,
 * then the bin — no quantity (BR-08). zod checks the format; the right carton / a bin that takes it is the BE's call,
 * its refusal lands on the field (`putawayConfirmError`). A stale task toasts and reloads. The `Idempotency-Key`
 * follows the content: the same values send the same key again, other values get a new one.
 */
export function usePutawayConfirm(task: PutawayTask, onStale: () => void) {
  const confirm = useConfirmPutaway();
  const [attempt] = useState(() => createIdempotencyAttempt());
  const [values, setValues] = useState<Values>(EMPTY);
  const [errors, setErrors] = useState<Partial<Record<PutawayField, string>>>({});
  const [banner, setBanner] = useState<string | null>(null);
  const [alternative, setAlternative] = useState<string | null>(null);
  const busy = useRef(false);
  // Latest values, written on each scan: a wedge scanner can send the bin before React re-renders
  const latest = useRef<Values>(EMPTY);

  const set = (field: PutawayField, value: string) => {
    latest.current = { ...latest.current, [field]: value };
    setValues(latest.current);
    setErrors((current) => ({ ...current, [field]: undefined }));
    if (field === "locationCode") setAlternative(null);
  };

  /** `next` = the values of a scan that has not reached the state yet (the bin scan sends at once). */
  const submit = (next: Values = latest.current) => {
    // The scanner's Enter and the button together, or a double tap: one request (scanning.md)
    if (busy.current) return;
    const parsed = putawayConfirmInputSchema.safeParse(next);
    if (!parsed.success) {
      const issues = parsed.error.flatten().fieldErrors;
      return setErrors({ lpn: issues.lpn?.[0], locationCode: issues.locationCode?.[0] });
    }
    busy.current = true;
    setBanner(null);
    setAlternative(null);
    const idempotencyKey = attempt.keyFor({ taskId: task.id, ...parsed.data });
    confirm.mutate(
      { taskId: task.id, values: parsed.data, idempotencyKey },
      {
        onSuccess: () => {
          attempt.reset();
          latest.current = EMPTY;
          setValues(EMPTY);
        },
        onError: (error) => {
          if (error instanceof ApiError) attempt.settle(error);
          else attempt.reset();
          const result = putawayConfirmError(error, task.lpn);
          if (result.stale) {
            toast.error(result.message);
            onStale();
          } else if (result.field) {
            setErrors({ [result.field]: result.message });
            setAlternative(result.alternative ?? null);
          } else {
            setBanner(result.message);
          }
        },
        onSettled: () => {
          busy.current = false;
        },
      },
    );
  };

  return {
    values,
    errors,
    banner,
    alternative,
    pending: confirm.isPending,
    setLpn: (lpn: string) => set("lpn", lpn),
    chooseBin: (code: string) => set("locationCode", code),
    /** The bin scan: fill it and send with the LPN already scanned. */
    scanBin: (code: string) => {
      set("locationCode", code);
      submit(latest.current);
    },
    submit: () => submit(),
  };
}

export type PutawayConfirmState = ReturnType<typeof usePutawayConfirm>;
