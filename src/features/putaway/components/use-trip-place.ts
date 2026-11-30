import { useRef, useState } from "react";

import { PUTAWAY_TRIP_LABELS as T, PUTAWAY_TRIP_STATUS } from "@/constants";

import { ApiError } from "@/lib/api/error";
import { createIdempotencyAttempt } from "@/lib/api/idempotency";

import { toast } from "@/components/shared/Toast";

import { putawayConfirmError } from "../errors";
import { tripErrorMessage } from "../trip-errors";
import { usePlaceTripCarton } from "../trip-mutations";
import { tripPlaceInputSchema } from "../trip-schemas";

import type { PutawayField } from "../errors";

/**
 * Trip codes on a placement (web `TripPlaceCard`); the others are the bin's hard rules, as for one carton, and land
 * under the bin field (`putawayConfirmError`).
 */
const PLACE_TRIP_CODES: ReadonlySet<string> = new Set([
  "PUTAWAY_TRIP_ALREADY_OPEN",
  "PUTAWAY_TRIP_NOT_FOUND",
  "PUTAWAY_TRIP_NOT_YOURS",
  "PUTAWAY_TRIP_INVALID_STATE",
  "PUTAWAY_TASK_ON_ANOTHER_TRIP",
  "PUTAWAY_CARTON_NOT_ON_TRIP",
]);

function placeError(error: unknown): { message: string; stale: boolean; field?: PutawayField } {
  if (error instanceof ApiError && PLACE_TRIP_CODES.has(error.code)) {
    const result = tripErrorMessage(error);
    return error.code === "PUTAWAY_CARTON_NOT_ON_TRIP" ? { ...result, field: "lpn" } : result;
  }
  return putawayConfirmError(error, null);
}

/**
 * Place a carton (IN_PROGRESS, docs 05 §4.5 step 15): the bin in front, then the carton — the LPN scan sends. Any
 * stop order, another bin than the assigned one if it takes the carton (BR-07, BR-17). Same content = same key.
 */
export function useTripPlace(tripId: string, onStale: () => void, onPlaced?: () => void) {
  const place = usePlaceTripCarton();
  const [attempt] = useState(() => createIdempotencyAttempt());
  const [bin, setBin] = useState("");
  const [errors, setErrors] = useState<Partial<Record<PutawayField, string>>>({});
  const busy = useRef(false);
  // The bin just scanned, before React re-renders (a wedge scanner sends the LPN right after)
  const latestBin = useRef("");

  const submit = (values: { locationCode: string; lpn: string }) => {
    if (busy.current) return;
    const parsed = tripPlaceInputSchema.safeParse(values);
    if (!parsed.success) {
      const issues = parsed.error.flatten().fieldErrors;
      return setErrors({ locationCode: issues.locationCode?.[0], lpn: issues.lpn?.[0] });
    }
    busy.current = true;
    setErrors({});
    const idempotencyKey = attempt.keyFor({ tripId, ...parsed.data });
    place.mutate(
      { tripId, values: parsed.data, idempotencyKey },
      {
        onSuccess: (next) => {
          attempt.reset();
          latestBin.current = "";
          setBin("");
          onPlaced?.();
          toast.success(
            next.status === PUTAWAY_TRIP_STATUS.COMPLETED
              ? T.ended.COMPLETED
              : T.place.placed(parsed.data.lpn, parsed.data.locationCode),
          );
        },
        onError: (error) => {
          if (error instanceof ApiError) attempt.settle(error);
          else attempt.reset();
          const result = placeError(error);
          if (result.stale) {
            toast.error(result.message);
            onStale();
          } else if (result.field) setErrors({ [result.field]: result.message });
          else toast.error(result.message);
        },
        onSettled: () => {
          busy.current = false;
        },
      },
    );
  };

  return {
    bin,
    errors,
    pending: place.isPending,
    scanBin: (code: string) => {
      latestBin.current = code;
      setBin(code);
      setErrors({});
    },
    scanLpn: (lpn: string) => submit({ locationCode: latestBin.current, lpn }),
  };
}
