import { useEffect, useRef, useState } from "react";

import { PUTAWAY_TRIP_LABELS as T, PUTAWAY_TRIP_STATUS } from "@/constants";
import { PUTAWAY_SCAN_LABELS as S } from "@/constants/mobile";

import { useScanFeedback } from "@/hooks/use-scan-feedback";
import { useIsAlive, useScanQueue } from "@/hooks/use-scan-queue";
import { ApiError } from "@/lib/api/error";
import { createIdempotencyAttempt } from "@/lib/api/idempotency";

import { toast } from "@/components/shared/Toast";

import { putawayConfirmError } from "../errors";
import {
  EMPTY_HELD,
  classifyPutawayCode,
  holdCode,
  nextPutawayCode,
  type PutawayHeld,
} from "../putaway-scan";
import { tripErrorMessage } from "../trip-errors";
import { usePlaceTripCarton } from "../trip-mutations";
import { tripPlaceInputSchema } from "../trip-schemas";

import type { PutawayField } from "../errors";

/**
 * Trip codes on a placement (web `TripPlaceCard`); the others are the bin's hard rules, as for one carton, and land
 * on the bin (`putawayConfirmError`).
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
 * Place a carton (IN_PROGRESS, docs 05 §4.5 step 15) with one scan input (owner, 2026-12-04; as `usePickScan`): the
 * bin and the carton's LPN come in either order, `classifyPutawayCode` tells them apart (the LPNs of the trip, or
 * anything LPN-shaped, are cartons; every other code is a bin) and the second one sends. Any stop order, another bin
 * than the assigned one if it takes the carton (BR-07, BR-17). Same content = same key. Placed → both codes go, the next
 * carton starts clean (a bin is never carried to another carton). A refusal is said on the input and the camera and
 * drops the code at fault (the bin after a bin refusal, the LPN after `PUTAWAY_CARTON_NOT_ON_TRIP`); a lost
 * connection keeps both and a scan sends again. A trip changed elsewhere toasts and reloads.
 */
export function useTripPlace(
  tripId: string,
  onStale: () => void,
  tripLpns: readonly string[],
  onPlaced?: () => void,
) {
  const place = usePlaceTripCarton();
  const { feedback, show } = useScanFeedback();
  const alive = useIsAlive();
  const [attempt] = useState(() => createIdempotencyAttempt());
  const [held, setHeld] = useState<PutawayHeld>(EMPTY_HELD);
  // Read by queued scans, which may run before the next render
  const latest = useRef(held);
  const live = useRef({ tripLpns, onStale, onPlaced });
  useEffect(() => {
    live.current = { tripLpns, onStale, onPlaced };
  });

  const hold = (next: PutawayHeld) => {
    latest.current = next;
    if (alive.current) setHeld(next);
  };
  const say = (next: Parameters<typeof show>[0]) => {
    if (alive.current) show(next);
  };

  const send = async (values: PutawayHeld) => {
    const parsed = tripPlaceInputSchema.safeParse(values);
    if (!parsed.success) {
      return say({ tone: "danger", message: parsed.error.issues[0]?.message ?? "" });
    }
    const idempotencyKey = attempt.keyFor({ tripId, ...parsed.data });
    try {
      const next = await place.mutateAsync({ tripId, values: parsed.data, idempotencyKey });
      attempt.reset();
      hold(EMPTY_HELD);
      live.current.onPlaced?.();
      say({
        tone: "positive",
        message:
          next.status === PUTAWAY_TRIP_STATUS.COMPLETED
            ? T.ended.COMPLETED
            : T.place.placed(parsed.data.lpn, parsed.data.locationCode),
      });
    } catch (error: unknown) {
      if (error instanceof ApiError) attempt.settle(error);
      else attempt.reset();
      const result = placeError(error);
      if (result.stale) {
        toast.error(result.message);
        live.current.onStale();
        return;
      }
      say({ tone: "danger", message: result.message });
      // The refused code goes, the other stays: scan another bin, or the right carton
      if (result.field === "lpn") hold({ ...latest.current, lpn: "" });
      if (result.field === "locationCode") hold({ ...latest.current, locationCode: "" });
    }
  };

  const handle = async (code: string) => {
    const kind = classifyPutawayCode(code, live.current.tripLpns);
    if (kind === "unknown") return;
    const next = holdCode(latest.current, kind, code);
    hold(next);
    // The second code of the pair sends; the first only says it was taken
    if (nextPutawayCode(next) === "send") return send(next);
    say({ tone: "positive", message: kind === "lpn" ? S.gotLpn(code) : S.gotBin(code) });
  };

  const { scan, pending: scanning } = useScanQueue(handle);

  return {
    held,
    feedback,
    pending: place.isPending || scanning,
    next: nextPutawayCode(held),
    scan,
  };
}
