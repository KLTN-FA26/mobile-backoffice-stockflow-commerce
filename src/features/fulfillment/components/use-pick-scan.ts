import { useEffect, useRef, useState } from "react";

import { PICK_LINE_ERROR_MESSAGES, PICK_LINE_STATUS } from "@/constants";
import { PICK_SCAN_LABELS as L } from "@/constants/mobile";

import { useScanFeedback } from "@/hooks/use-scan-feedback";
import { ApiError } from "@/lib/api/error";
import { createIdempotencyAttempt, idempotencyKeyStillUsable } from "@/lib/api/idempotency";

import { confirmLineError } from "../pick-line-errors";
import { useConfirmPickLine } from "../pick-line-mutations";
import { confirmPickInputSchema } from "../pick-line-schemas";
import { openLineCount } from "../pick-line-selectors";
import { classifyPickScan, nextBin, withDone } from "../pick-scan";

import type { PickLine, PickRouteStop } from "../types";
import type { IdempotencyAttempt } from "@/lib/api/idempotency";

const danger = (message: string) => ({ tone: "danger" as const, message });
const positive = (message: string) => ({ tone: "positive" as const, message });

/**
 * One scan input for the whole picking session (PICK-LPN-0303): the LPN of any open line of the task confirms that line
 * at once, in any order, with no bin scan — the request carries the line's own location (`{ locationCode, lpn }`; the
 * BE still asks for it today, and a BE that makes it optional takes it too). The BE stays the final authority. A code
 * that is no carton of the task is refused here in one short sentence, nothing sent. A carton already picked (or
 * staged / put back) that is scanned again — a camera left on it — is still a successful scan: the same quiet green
 * "Đã lấy thùng <LPN>", never red, nothing sent. A line confirmed here is marked done locally at once, so a duplicate
 * scan that arrives before the list reloads never posts twice; the mark is dropped as soon as the reloaded line is in
 * any status other than Open (the BE data is the truth again). `PICK_LINE_NOT_OPEN` (the line changed elsewhere) only
 * reloads, silently. Scans are handled one after another (a camera or scanner keeps sending while a confirmation is on
 * its way) and the same code queued twice counts once. `next` is only the bin to walk to (BE route when it loads,
 * walking order otherwise).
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
  // Lines confirmed here whose reloaded copy may still say Open: a duplicate scan must not post again
  const [done, setDone] = useState<ReadonlySet<string>>(new Set());
  // Read by the queued scans, which may run before the next render
  const latest = useRef({ done, lines: lines ?? [] });
  const markDone = (next: ReadonlySet<string>) => {
    latest.current.done = next;
    setDone(next);
  };
  // Drops the mark of every line the BE data shows in any status other than Open (picked, short, reset elsewhere...)
  const pruneDone = () => {
    const gone = latest.current.lines.filter(
      (line) => latest.current.done.has(line.lineId) && line.status !== PICK_LINE_STATUS.OPEN,
    );
    if (gone.length === 0) return;
    const next = new Set(latest.current.done);
    for (const line of gone) next.delete(line.lineId);
    markDone(next);
  };
  useEffect(() => {
    latest.current.lines = lines ?? [];
    pruneDone();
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
        // The line is no longer open (taken by an earlier scan or elsewhere): the list reloads, nothing to say
        if (error.code === "PICK_LINE_NOT_OPEN") return;
      }
      const unsent = error instanceof ApiError && error.code === "NETWORK_ERROR";
      return show(danger(unsent ? L.notSent : confirmLineError(error, line).message));
    }
    attempts.current.delete(line.lineId);
    markDone(new Set(latest.current.done).add(line.lineId));
    const left = openLineCount(withDone(latest.current.lines, latest.current.done));
    show(positive(left > 0 ? L.picked(line.lpn ?? "", left) : L.pickedLast(line.lpn ?? "")));
  };

  const handle = async (code: string) => {
    // The reloaded data is the truth: a line that is no longer Open loses its local mark before the scan is read
    pruneDone();
    const result = classifyPickScan(code, withDone(latest.current.lines, latest.current.done));
    if (result.kind === "confirm") return send(result.line, result.locationCode);
    if (result.kind === "alreadyPicked")
      return show(positive(PICK_LINE_ERROR_MESSAGES.alreadyPicked(result.lpn)));
    show(danger(L.unknown));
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
