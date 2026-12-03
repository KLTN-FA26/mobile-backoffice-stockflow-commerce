import { useEffect, useRef, useState } from "react";
import { ZodError } from "zod";

import { cartonCheckHoldReasonLabel } from "@/constants";
import { CARTON_PAIR_LABELS as P } from "@/constants/mobile";

import { useScanFeedback } from "@/hooks/use-scan-feedback";
import { ApiError } from "@/lib/api/error";
import { createIdempotencyAttempt } from "@/lib/api/idempotency";

import { cartonCheckErrorMessage } from "../carton-check-errors";
import { lpnInputSchema } from "../carton-check-input-schemas";
import { useCheckCarton, useVerifyCartonLabel } from "../carton-check-mutations";
import { findCarton, isVerified } from "../carton-check-selectors";
import { pairFieldErrorMessage } from "../carton-pair-errors";
import { labelCodeInputSchema } from "../carton-pair-input";
import { isTransientSend, sendWithRetry } from "../carton-pair-retry";
import { classifyCartonScan } from "../carton-scan";

import type { Carton, CartonCheckSession } from "../carton-check-types";
import type { ScanFeedback } from "@/lib/platform/feedback-effects";

/** The carton the next labels are checked against: the last LPN scanned, and whether it is already "Đã kiểm". */
type Current = { lpn: string; done: boolean };

const danger = (message: string): ScanFeedback => ({ tone: "danger", message });
const positive = (message: string): ScanFeedback => ({ tone: "positive", message });

/**
 * One scan input for the whole carton check (owner, 2026-12-03; as `usePickScan`): an LPN, then the codes on shipping
 * labels one after another. `classifyCartonScan` reads a code by the session's cartons: the LPN of one → the current
 * carton (`carton-checks`; one already "Đã kiểm" is a quiet green, nothing sent); a label code → `carton-label-scans`
 * with the CURRENT LPN, the BE stays the judge (`LABEL_NOT_FOR_CARTON`, `LABEL_VOIDED`…); a label before any LPN → "Hãy
 * quét LPN trước"; an LPN-shaped code of no carton here is still sent (BE: CARTON_NOT_IN_TASK); any other code → "Mã
 * không thuộc phiên kiểm này". The current carton stays after a pass (the same label again is a quiet success). Scans run one by one, the same code queued twice counts
 * once; a lost send is retried silently with the same `Idempotency-Key`. Backend phải re-check.
 */
export function useCartonScan(session: CartonCheckSession) {
  const check = useCheckCarton();
  const verify = useVerifyCartonLabel();
  const { feedback, show } = useScanFeedback();
  const [attempt] = useState(() => createIdempotencyAttempt());
  const [current, setCurrentState] = useState<Current | null>(null);
  const [pending, setPending] = useState(false);
  const alive = useRef(true);
  const live = useRef({ session, current: null as Current | null });
  const chain = useRef<Promise<void>>(Promise.resolve());
  const queued = useRef(new Set<string>());
  const inFlight = useRef(0);
  useEffect(() => {
    live.current.session = session;
  });
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const setCurrent = (next: Current | null) => {
    live.current.current = next;
    if (alive.current) setCurrentState(next);
  };
  const say = (next: ScanFeedback) => {
    if (alive.current) show(next);
  };
  const send = <T>(call: () => Promise<T>) => sendWithRetry(call, () => alive.current);
  const failure = (error: unknown, scannedCode?: string) => {
    if (isTransientSend(error) || error instanceof ZodError) return P.notSent;
    return pairFieldErrorMessage(error, (e) =>
      cartonCheckErrorMessage(e, { starterName: live.current.session.startedByName, scannedCode }),
    );
  };

  // No `carton`: an LPN-shaped code the session lacks is sent anyway (BE: CARTON_NOT_IN_TASK, tells the manager)
  const scanLpn = async (code: string, carton?: Carton) => {
    const lpn = carton?.lpn ?? code.trim();
    if (carton && isVerified(carton)) {
      setCurrent({ lpn, done: true });
      return say(positive(P.lpnDone(lpn)));
    }
    const parsed = lpnInputSchema.safeParse(lpn);
    if (!parsed.success) return say(danger(parsed.error.issues[0]?.message ?? P.unknown));
    try {
      const taskId = live.current.session.taskId;
      const next = await send(() => check.mutateAsync({ taskId, lpn: parsed.data }));
      const checked = findCarton(next, lpn);
      const done = !!checked && isVerified(checked);
      setCurrent({ lpn, done });
      say(positive(done ? P.lpnDone(lpn) : P.lpnOk(lpn)));
    } catch (error: unknown) {
      say(danger(failure(error)));
    }
  };

  const scanLabel = async (code: string) => {
    const carton = live.current.current;
    const { holdReason, taskId } = live.current.session;
    if (!carton) return say(danger(P.needLpn));
    if (holdReason) return say(danger(P.held(cartonCheckHoldReasonLabel(holdReason))));
    const parsed = labelCodeInputSchema.safeParse(code);
    if (!parsed.success) return say(danger(parsed.error.issues[0]?.message ?? P.unknown));
    const idempotencyKey = attempt.keyFor({ taskId, lpn: carton.lpn, labelCode: parsed.data });
    try {
      await send(() =>
        verify.mutateAsync({ taskId, lpn: carton.lpn, labelCode: parsed.data, idempotencyKey }),
      );
      attempt.reset();
      setCurrent({ lpn: carton.lpn, done: true });
      say(positive(carton.done ? P.alreadyDone : P.verified(carton.lpn)));
    } catch (error: unknown) {
      if (error instanceof ApiError) attempt.settle(error);
      else attempt.reset();
      say(danger(failure(error, parsed.data)));
    }
  };

  const handle = async (code: string) => {
    const result = classifyCartonScan(code, live.current.session.cartons);
    if (result.kind === "lpn") return scanLpn(code, result.carton);
    if (result.kind === "foreignLpn") return scanLpn(code);
    if (result.kind === "label") return scanLabel(code);
    say(danger(P.unknown));
  };

  const scan = (raw: string) => {
    const key = raw.trim().toUpperCase();
    if (queued.current.has(key)) return;
    queued.current.add(key);
    inFlight.current += 1;
    setPending(true);
    chain.current = chain.current
      .then(() => handle(raw))
      .catch(() => undefined)
      .finally(() => {
        queued.current.delete(key);
        inFlight.current -= 1;
        if (inFlight.current === 0 && alive.current) setPending(false);
      });
  };

  return {
    current,
    pending,
    feedback,
    scan,
    /** Drops the current carton: a label scanned next says "Hãy quét LPN trước". */
    forgetCarton: () => setCurrent(null),
  };
}
