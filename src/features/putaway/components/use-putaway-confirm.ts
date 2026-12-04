import { useEffect, useRef, useState } from "react";

import { PUTAWAY_FIELD_MESSAGES as F } from "@/constants";
import { PUTAWAY_SCAN_LABELS as S } from "@/constants/mobile";

import { useScanFeedback } from "@/hooks/use-scan-feedback";
import { useIsAlive, useScanQueue } from "@/hooks/use-scan-queue";
import { ApiError } from "@/lib/api/error";
import { createIdempotencyAttempt } from "@/lib/api/idempotency";

import { toast } from "@/components/shared/Toast";

import { putawayConfirmError } from "../errors";
import { useConfirmPutaway } from "../mutations";
import {
  EMPTY_HELD,
  classifyPutawayCode,
  holdCode,
  nextPutawayCode,
  type PutawayHeld,
} from "../putaway-scan";
import { putawayConfirmInputSchema } from "../schemas";

import type { PutawayTask } from "../types";

const danger = (message: string) => ({ tone: "danger" as const, message });
const positive = (message: string) => ({ tone: "positive" as const, message });

/**
 * Put one carton away (BE `POST /putaway-tasks/{id}/confirmations`, docs 05 §4.4; web `usePutawayConfirm`): the LPN and
 * the bin — no quantity (BR-08). One scan input for both (owner, 2026-12-04; as `usePickScan`): `classifyPutawayCode`
 * tells a carton's LPN from a bin, they may come in either order and the second one sends with the first. zod checks
 * the format; the right carton / a bin that takes it is the BE's call and its refusal is said at once, on the input and on
 * the camera, and drops the wrong code (the bin after a bin refusal — the worker scans another — the LPN after a wrong
 * carton); a lost connection keeps both, a scan or the button sends again. A stale task toasts and reloads. The
 * `Idempotency-Key` follows the content: the same values send the same key again, other values get a new one. Scans run
 * one after another and the same code queued twice counts once.
 */
export function usePutawayConfirm(task: PutawayTask, onStale: () => void) {
  const confirm = useConfirmPutaway();
  const { feedback, show } = useScanFeedback();
  const alive = useIsAlive();
  const [attempt] = useState(() => createIdempotencyAttempt());
  const [held, setHeld] = useState<PutawayHeld>(EMPTY_HELD);
  const [alternative, setAlternative] = useState<string | null>(null);
  const busy = useRef(false);
  // Read by queued scans and by the button, which may run before the next render
  const latest = useRef(held);
  const live = useRef({ task, onStale });
  useEffect(() => {
    live.current = { task, onStale };
  });

  const hold = (next: PutawayHeld) => {
    // The BE's "use this bin instead" belonged to the bin refused: another bin takes it away
    if (alive.current && next.locationCode !== latest.current.locationCode) setAlternative(null);
    latest.current = next;
    if (alive.current) setHeld(next);
  };
  const say = (next: Parameters<typeof show>[0]) => {
    if (alive.current) show(next);
  };

  const send = async (values: PutawayHeld) => {
    // The scanner's Enter and the button together, or a double tap: one request (scanning.md)
    if (busy.current) return;
    const parsed = putawayConfirmInputSchema.safeParse(values);
    if (!parsed.success) {
      return say(danger(parsed.error.issues[0]?.message ?? F.lpnRequired));
    }
    busy.current = true;
    const { task: current, onStale: reload } = live.current;
    const idempotencyKey = attempt.keyFor({ taskId: current.id, ...parsed.data });
    try {
      await confirm.mutateAsync({ taskId: current.id, values: parsed.data, idempotencyKey });
      attempt.reset();
      hold(EMPTY_HELD);
      say(positive(S.placed(parsed.data.lpn, parsed.data.locationCode)));
    } catch (error: unknown) {
      if (error instanceof ApiError) attempt.settle(error);
      else attempt.reset();
      const result = putawayConfirmError(error, current.lpn);
      if (result.stale) {
        toast.error(result.message);
        reload();
      } else {
        say(danger(result.message));
        // The refused code goes, the other stays: scan another bin, or the right carton
        if (result.field === "lpn") hold({ ...latest.current, lpn: "" });
        if (result.field === "locationCode") hold({ ...latest.current, locationCode: "" });
        if (alive.current) setAlternative(result.alternative ?? null);
      }
    } finally {
      busy.current = false;
    }
  };

  const handle = async (code: string) => {
    const kind = classifyPutawayCode(code, [live.current.task.lpn]);
    if (kind === "unknown") return;
    const next = holdCode(latest.current, kind, code);
    hold(next);
    // The second code of the pair sends; the first only says it was taken
    if (nextPutawayCode(next) === "send") return send(next);
    say(positive(kind === "lpn" ? S.gotLpn(code) : S.gotBin(code)));
  };

  const { scan, pending: scanning } = useScanQueue(handle);

  return {
    held,
    feedback,
    alternative,
    pending: confirm.isPending || scanning,
    next: nextPutawayCode(held),
    scan,
    /** A one-tap bin (suggestion, alternative, the bin just used): fills the bin, the carton scan sends. */
    chooseBin: (code: string) => hold({ ...latest.current, locationCode: code }),
    /** The button: sends the pair held; a missing code is said, not sent. */
    submit: () => void send(latest.current),
  };
}

export type PutawayConfirmState = ReturnType<typeof usePutawayConfirm>;
