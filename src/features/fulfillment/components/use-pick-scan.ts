import { useEffect, useRef, useState } from "react";

import { PICK_SCAN_LABELS as L } from "@/constants/mobile";

import { useScanFeedback } from "@/hooks/use-scan-feedback";
import { ApiError } from "@/lib/api/error";
import { createIdempotencyAttempt } from "@/lib/api/idempotency";

import { confirmLineError } from "../pick-line-errors";
import { useConfirmPickLine } from "../pick-line-mutations";
import { confirmPickInputSchema } from "../pick-line-schemas";
import { classifyPickScan, nextBin, openLinesAt, pickScanRefusal, withDone } from "../pick-scan";

import type { PickLine, PickRouteStop } from "../types";

const danger = (message: string) => ({ tone: "danger" as const, message });
const positive = (message: string) => ({ tone: "positive" as const, message });

/**
 * One scan input for the whole picking session (PICK-FAST-0303): a location code makes that bin current, an LPN of an
 * open line at the current bin confirms the line at once (`{ locationCode: bin, lpn }`, as before — the BE stays the
 * final authority), in any order within the bin. Anything else is refused here in one short sentence, nothing sent.
 * Scans are handled one after another (a camera or scanner keeps sending while a confirmation is on its way) and the
 * same code queued twice counts once. After a bin's last carton the bin is released and the next one is offered.
 */
export function usePickScan(
  taskId: string,
  lines: readonly PickLine[] | undefined,
  route: readonly PickRouteStop[] | undefined,
) {
  const confirm = useConfirmPickLine();
  const { feedback, show } = useScanFeedback();
  const [attempt] = useState(() => createIdempotencyAttempt());
  const [bin, setBinState] = useState<string | null>(null);
  const [done, setDone] = useState<ReadonlySet<string>>(new Set());
  // Read by the queued scans, which may run before the next render
  const latest = useRef({ bin, done, lines: lines ?? [], route });
  useEffect(() => {
    latest.current.lines = lines ?? [];
    latest.current.route = route;
  });
  const chain = useRef<Promise<void>>(Promise.resolve());
  const queued = useRef(new Set<string>());

  const setBin = (next: string | null) => {
    latest.current.bin = next;
    setBinState(next);
  };

  const send = async (line: PickLine, locationCode: string) => {
    const parsed = confirmPickInputSchema.safeParse({ locationCode, lpn: line.lpn });
    if (!parsed.success) return show(danger(parsed.error.issues[0]?.message ?? L.unknown));
    const idempotencyKey = attempt.keyFor({ lineId: line.lineId, ...parsed.data });
    try {
      await confirm.mutateAsync({
        taskId,
        lineId: line.lineId,
        values: parsed.data,
        idempotencyKey,
      });
    } catch (error: unknown) {
      if (error instanceof ApiError) attempt.settle(error);
      else attempt.reset();
      const result = confirmLineError(error, line);
      // The BE does not take this bin for the line: the worker scans a bin again
      if (result.field === "locationCode") setBin(null);
      const unsent = error instanceof ApiError && error.code === "NETWORK_ERROR";
      return show(danger(unsent ? L.notSent : result.message));
    }
    attempt.reset();
    latest.current.done = new Set(latest.current.done).add(line.lineId);
    setDone(latest.current.done);
    const rest = withDone(latest.current.lines, latest.current.done);
    const left = openLinesAt(rest, locationCode).length;
    if (left > 0) return show(positive(L.picked(line.lpn ?? "", left)));
    setBin(null);
    show(positive(L.binFinished(locationCode)));
  };

  const handle = async (code: string) => {
    const { bin: current, lines: all, done: finished } = latest.current;
    const result = classifyPickScan(code, withDone(all, finished), current);
    if (result.kind === "bin") {
      setBin(result.locationCode);
      return show(positive(L.binOk(result.locationCode, result.remaining)));
    }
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

  const view = withDone(lines ?? [], done);
  return {
    bin,
    feedback,
    scan,
    pending: confirm.isPending,
    remaining: bin ? openLinesAt(view, bin).length : 0,
    next: nextBin(view, bin, route),
  };
}

export type PickScan = ReturnType<typeof usePickScan>;
