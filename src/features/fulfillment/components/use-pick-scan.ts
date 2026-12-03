import { useEffect, useRef, useState } from "react";

import { PICK_SCAN_LABELS as L, PICK_SCAN_LIMITS } from "@/constants/mobile";

import { useScanFeedback } from "@/hooks/use-scan-feedback";
import { ApiError } from "@/lib/api/error";
import { createIdempotencyAttempt, idempotencyKeyStillUsable } from "@/lib/api/idempotency";

import { confirmLineError } from "../pick-line-errors";
import { useConfirmPickLine } from "../pick-line-mutations";
import { confirmPickInputSchema } from "../pick-line-schemas";
import { openLineCount, sameScannedCode } from "../pick-line-selectors";
import { classifyPickScan, nextBin, pickScanRefusal, withDone } from "../pick-scan";

import type { PickLine, PickRouteStop } from "../types";
import type { IdempotencyAttempt } from "@/lib/api/idempotency";

const danger = (message: string) => ({ tone: "danger" as const, message });
const positive = (message: string) => ({ tone: "positive" as const, message });

/**
 * One scan input for the whole picking session (PICK-LPN-0303): the LPN of any open line of the task confirms that line
 * at once, in any order, with no bin scan — the request carries the line's own location (`{ locationCode, lpn }`; the
 * BE still asks for it today, and a BE that makes it optional takes it too). The BE stays the final authority. A code
 * that is no carton of the task, or a carton already picked, is refused here in one short sentence, nothing sent. Scans
 * are handled one after another (a camera or scanner keeps sending while a confirmation is on its way) and the same code
 * queued twice counts once. `next` is only the bin to walk to (BE route when it loads, walking order otherwise).
 */
export function usePickScan(
  taskId: string,
  lines: readonly PickLine[] | undefined,
  route: readonly PickRouteStop[] | undefined,
) {
  const confirm = useConfirmPickLine();
  const { feedback, show } = useScanFeedback();
  // One key per line: a retry of the same line after a lost connection reuses that line's key, other lines never share it
  const attempts = useRef(new Map<string, IdempotencyAttempt>());
  // When each carton was confirmed in this session, for the silent repeat window
  const doneAt = useRef(new Map<string, number>());
  const [done, setDone] = useState<ReadonlySet<string>>(new Set());
  // Read by the queued scans, which may run before the next render
  const latest = useRef({ done, lines: lines ?? [] });
  useEffect(() => {
    latest.current.lines = lines ?? [];
  });
  const chain = useRef<Promise<void>>(Promise.resolve());
  const queued = useRef(new Set<string>());

  const send = async (line: PickLine, locationCode: string) => {
    const parsed = confirmPickInputSchema.safeParse({ locationCode, lpn: line.lpn });
    if (!parsed.success) return show(danger(parsed.error.issues[0]?.message ?? L.unknown));
    const attempt = attempts.current.get(line.lineId) ?? createIdempotencyAttempt();
    attempts.current.set(line.lineId, attempt);
    const idempotencyKey = attempt.keyFor({ lineId: line.lineId, ...parsed.data });
    try {
      await confirm.mutateAsync({
        taskId,
        lineId: line.lineId,
        values: parsed.data,
        idempotencyKey,
      });
    } catch (error: unknown) {
      // A definitive refusal drops the key; a lost connection (or anything unknown) keeps it for the rescan
      if (error instanceof ApiError) {
        attempt.settle(error);
        if (!idempotencyKeyStillUsable(error)) attempts.current.delete(line.lineId);
      }
      const unsent = error instanceof ApiError && error.code === "NETWORK_ERROR";
      return show(danger(unsent ? L.notSent : confirmLineError(error, line).message));
    }
    attempts.current.delete(line.lineId);
    doneAt.current.set(line.lineId, Date.now());
    latest.current.done = new Set(latest.current.done).add(line.lineId);
    setDone(latest.current.done);
    const left = openLineCount(withDone(latest.current.lines, latest.current.done));
    show(positive(left > 0 ? L.picked(line.lpn ?? "", left) : L.pickedLast(line.lpn ?? "")));
  };

  // The camera keeps seeing the carton it just confirmed: say nothing, the green banner stays
  const justPicked = (code: string) =>
    latest.current.lines.some(
      (line) =>
        !!line.lpn &&
        sameScannedCode(code, line.lpn) &&
        Date.now() - (doneAt.current.get(line.lineId) ?? -Infinity) <
          PICK_SCAN_LIMITS.recentRepeatMs,
    );

  const handle = async (code: string) => {
    const view = withDone(latest.current.lines, latest.current.done);
    const result = classifyPickScan(code, view);
    if (result.kind === "alreadyPicked" && justPicked(code)) return;
    if (result.kind === "confirm") return send(result.line, result.locationCode);
    show(danger(pickScanRefusal(result)));
  };

  const scan = (raw: string) => {
    const key = raw.trim().toUpperCase();
    if (queued.current.has(key)) return;
    queued.current.add(key);
    chain.current = chain.current
      .then(() => handle(raw))
      .catch(() => undefined)
      .finally(() => queued.current.delete(key));
  };

  return {
    feedback,
    scan,
    pending: confirm.isPending,
    next: nextBin(withDone(lines ?? [], done), route),
  };
}

export type PickScan = ReturnType<typeof usePickScan>;
