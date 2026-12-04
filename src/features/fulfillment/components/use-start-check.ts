import { useEffect, useRef, useState } from "react";

import { CARTON_PRINT_LABELS as P } from "@/constants/mobile";

import { cartonCheckErrorMessage } from "../carton-check-errors";
import { useStartCartonCheck } from "../carton-check-mutations";
import { isTransientSend, sendWithRetry } from "../carton-print-retry";

import type { CartonCheckSession } from "../carton-check-types";

/**
 * "Bắt đầu kiểm thùng" for elderly users: no error toast. A send that does not reach the BE is retried silently (the BE
 * answers a repeated start from its starter with the same session); a refusal, or the last retry failing, is one short
 * sentence next to the action (`error`).
 */
export function useStartCheck(session: Pick<CartonCheckSession, "taskId" | "startedByName">) {
  const start = useStartCartonCheck();
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const busy = useRef(false);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const run = async () => {
    if (busy.current) return;
    busy.current = true;
    setStarting(true);
    setError(null);
    try {
      await sendWithRetry(
        () => start.mutateAsync(session.taskId),
        () => alive.current,
      );
    } catch (failure: unknown) {
      if (alive.current)
        setError(
          isTransientSend(failure)
            ? P.startNotSent
            : cartonCheckErrorMessage(failure, { starterName: session.startedByName }),
        );
    } finally {
      busy.current = false;
      if (alive.current) setStarting(false);
    }
  };

  return { starting, error, start: () => void run() };
}
