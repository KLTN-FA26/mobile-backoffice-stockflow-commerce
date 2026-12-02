import { useEffect, useRef, useState } from "react";
import { ZodError } from "zod";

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

import type { CartonCheckSession } from "../carton-check-types";

type Fields = { lpn?: string; label?: string };

/**
 * One carton, two scans (mục 6, SPEC-0212 §1.1; as the picking card's location → LPN): the top field sends the LPN
 * (`carton-checks`) and opens the bottom one; the bottom field sends the shipping-label code (`carton-label-scans`) and a
 * pass clears both — no confirm button. A refusal lands as one short sentence under its own field; the code stays on
 * the other field's state. A send that did not reach the BE is retried silently, the same `Idempotency-Key` (same
 * content, same key), and only after the last retry says "scan again". Backend phải re-check (every rule is the BE's).
 */
export function useCartonPairScan(session: CartonCheckSession) {
  const check = useCheckCarton();
  const verify = useVerifyCartonLabel();
  const { feedback, show } = useScanFeedback();
  const [attempt] = useState(() => createIdempotencyAttempt());
  const [lpn, setLpn] = useState("");
  const [errors, setErrors] = useState<Fields>({});
  const [pending, setPending] = useState(false);
  const busy = useRef(false);
  const alive = useRef(true);
  // The LPN just accepted, before a re-render (a scanner sends the label right after); and whether it was already done
  const latest = useRef({ lpn: "", wasVerified: false });
  const sessionRef = useRef(session);
  useEffect(() => {
    sessionRef.current = session;
  });
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const send = <T>(call: () => Promise<T>) => sendWithRetry(call, () => alive.current);

  const failure = (error: unknown, scannedCode?: string) => {
    if (isTransientSend(error) || error instanceof ZodError) return P.notSent;
    return pairFieldErrorMessage(error, (e) =>
      cartonCheckErrorMessage(e, { starterName: sessionRef.current.startedByName, scannedCode }),
    );
  };

  const run = async (work: () => Promise<void>) => {
    if (busy.current) return;
    busy.current = true;
    setPending(true);
    try {
      await work();
    } finally {
      busy.current = false;
      if (alive.current) setPending(false);
    }
  };

  const scanLpn = (raw: string) =>
    run(async () => {
      const parsed = lpnInputSchema.safeParse(raw);
      if (!parsed.success) return setErrors({ lpn: parsed.error.issues[0]?.message ?? P.lpn.hint });
      setErrors({});
      try {
        const next = await send(() =>
          check.mutateAsync({ taskId: sessionRef.current.taskId, lpn: parsed.data }),
        );
        const carton = findCarton(next, parsed.data);
        latest.current = {
          lpn: carton?.lpn ?? parsed.data,
          wasVerified: !!carton && isVerified(carton),
        };
        if (alive.current) setLpn(latest.current.lpn);
      } catch (error: unknown) {
        if (alive.current) setErrors({ lpn: failure(error) });
      }
    });

  const scanLabel = (raw: string) =>
    run(async () => {
      const { lpn: current, wasVerified } = latest.current;
      if (!current) return setErrors({ label: P.label.needLpn });
      const parsed = labelCodeInputSchema.safeParse(raw);
      if (!parsed.success)
        return setErrors({ label: parsed.error.issues[0]?.message ?? P.label.hint });
      setErrors({});
      const taskId = sessionRef.current.taskId;
      const idempotencyKey = attempt.keyFor({ taskId, lpn: current, labelCode: parsed.data });
      try {
        await send(() =>
          verify.mutateAsync({ taskId, lpn: current, labelCode: parsed.data, idempotencyKey }),
        );
        attempt.reset();
        latest.current = { lpn: "", wasVerified: false };
        if (!alive.current) return;
        setLpn("");
        show({ tone: "positive", message: wasVerified ? P.alreadyDone : P.verified(current) });
      } catch (error: unknown) {
        if (error instanceof ApiError) attempt.settle(error);
        else attempt.reset();
        if (alive.current) setErrors({ label: failure(error, parsed.data) });
      }
    });

  return {
    lpn,
    errors,
    pending,
    feedback,
    scanLpn: (raw: string) => void scanLpn(raw),
    scanLabel: (raw: string) => void scanLabel(raw),
    rescanLpn: () => {
      latest.current = { lpn: "", wasVerified: false };
      setLpn("");
      setErrors({});
    },
  };
}
