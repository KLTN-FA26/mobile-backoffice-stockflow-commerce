import { useEffect, useRef, useState } from "react";

import { PUTAWAY_TRIP_LABELS as T, PUTAWAY_TRIP_STATUS } from "@/constants";
import { PUTAWAY_BIN_SCAN_LABELS as B } from "@/constants/mobile";

import { useScanFeedback } from "@/hooks/use-scan-feedback";
import { useIsAlive, useScanQueue } from "@/hooks/use-scan-queue";
import { ApiError } from "@/lib/api/error";
import { createIdempotencyAttempt } from "@/lib/api/idempotency";

import { toast } from "@/components/shared/Toast";

import { putawayConfirmError } from "../errors";
import { classifyPutawayCode } from "../putaway-scan";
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
 * Place cartons into one bin (IN_PROGRESS, docs 05 §4.5 step 15; scan by bin, owner 2026-12-06): the bin was scanned on
 * the trip and its screen is open, so every LPN scanned here is sent with it at once. A bin code scanned here moves to
 * that bin (`onBin`): the worker always knows which bin the cartons go into. Any stop order, a bin other than the one
 * assigned if it takes the carton (BR-07, BR-17). Same content = same key; a refusal is said on the input and the
 * camera; a trip changed elsewhere toasts and reloads.
 */
export function useTripPlace({
  tripId,
  bin,
  tripLpns,
  onStale,
  onBin,
}: {
  tripId: string;
  bin: string;
  tripLpns: readonly string[];
  onStale: () => void;
  onBin: (code: string) => void;
}) {
  const place = usePlaceTripCarton();
  const { feedback, show } = useScanFeedback();
  const alive = useIsAlive();
  const [attempt] = useState(() => createIdempotencyAttempt());
  // Read by queued scans, which may run before the next render
  const live = useRef({ bin, tripLpns, onStale, onBin });
  useEffect(() => {
    live.current = { bin, tripLpns, onStale, onBin };
  });

  const say = (next: Parameters<typeof show>[0]) => {
    if (alive.current) show(next);
  };

  const send = async (values: { lpn: string; locationCode: string }) => {
    const parsed = tripPlaceInputSchema.safeParse(values);
    if (!parsed.success) {
      return say({ tone: "danger", message: parsed.error.issues[0]?.message ?? "" });
    }
    const idempotencyKey = attempt.keyFor({ tripId, ...parsed.data });
    try {
      const next = await place.mutateAsync({ tripId, values: parsed.data, idempotencyKey });
      attempt.reset();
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
    }
  };

  const handle = async (code: string) => {
    const { bin: current, tripLpns: lpns } = live.current;
    const kind = classifyPutawayCode(code, lpns);
    if (kind === "unknown") return;
    if (kind === "lpn") return send({ lpn: code, locationCode: current });
    if (code.trim().toUpperCase() === current.trim().toUpperCase()) {
      return say({ tone: "positive", message: B.sameBin(current) });
    }
    live.current.onBin(code.trim());
  };

  const { scan, pending: scanning } = useScanQueue(handle);

  return { feedback, pending: place.isPending || scanning, scan };
}
