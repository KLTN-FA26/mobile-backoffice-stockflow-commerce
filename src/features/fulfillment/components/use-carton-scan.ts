import { useEffect, useRef, useState } from "react";

import { UI_LABELS } from "@/constants";

import { useScanFeedback } from "@/hooks/use-scan-feedback";

import { cartonCheckErrorMessage } from "../carton-check-errors";
import { lpnInputSchema } from "../carton-check-input-schemas";
import { useCheckCarton } from "../carton-check-mutations";
import { findCarton, isChecked } from "../carton-check-selectors";

import type { CartonCheckSession } from "../carton-check-types";

const S = UI_LABELS.cartonCheck.scan;

/**
 * Scanning LPNs (docs 08 §4.2 step 3; web `useCartonScan`): a scanner sends codes back to back, so they queue and go
 * one at a time. The BE handles each LPN idempotently — a carton already checked answers 200 and writes nothing
 * (BR-05) — so a failed send needs no resend button: scanning again is enough. A foreign LPN → BE 409 in red.
 */
export function useCartonScan(session: CartonCheckSession) {
  const check = useCheckCarton();
  const { feedback, show } = useScanFeedback();
  const alive = useRef(true);
  const queue = useRef<string[]>([]);
  const busy = useRef(false);
  const latest = useRef(session);
  const [queued, setQueued] = useState(0);
  useEffect(() => {
    latest.current = session;
  });
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      queue.current = [];
    };
  }, []);

  const drain = async () => {
    if (busy.current) return;
    busy.current = true;
    while (alive.current && queue.current.length > 0) {
      const lpn = queue.current.shift();
      if (!lpn) break;
      // Before the call: a carton checked or labeled before → the BE writes nothing
      const before = findCarton(latest.current, lpn);
      try {
        await check.mutateAsync({ taskId: latest.current.taskId, lpn });
        show({
          tone: "positive",
          message:
            before && isChecked(before) ? S.repeated(before.lpn) : S.checked(before?.lpn ?? lpn),
        });
      } catch (error: unknown) {
        const message = cartonCheckErrorMessage(error, {
          starterName: latest.current.startedByName,
        });
        show({ tone: "danger", message: `${lpn} — ${message}` });
      }
      if (alive.current) setQueued(queue.current.length);
    }
    busy.current = false;
  };

  const onScan = (raw: string) => {
    const parsed = lpnInputSchema.safeParse(raw);
    if (!parsed.success) {
      show({ tone: "danger", message: parsed.error.issues[0]?.message ?? S.label });
      return;
    }
    queue.current.push(parsed.data);
    setQueued(queue.current.length);
    void drain();
  };

  return { feedback, queued, onScan };
}
