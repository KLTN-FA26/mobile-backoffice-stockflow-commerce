import { useEffect, useRef, useState } from "react";

import { useScanFeedback } from "./use-scan-feedback";

import type { ScanFeedback } from "@/lib/platform/feedback-effects";

/**
 * "Thử quét" of a station (BE `scan-preview`, 04/12/2026): every code typed or read by the continuous camera asks the BE what
 * it is and shows ONE result line, under the field and on the camera. Nothing is written, so nothing needs a retry key and
 * a lost send is only "Quét lại". Codes go one at a time; a code already waiting counts once. `run` answers the line for one
 * code (and may throw); `failure` is the sentence for a thrown error. Backend phải re-check (the answer is the BE's).
 */
export function useTryScan(
  run: (code: string) => Promise<ScanFeedback>,
  failure: (error: unknown) => string,
) {
  const { feedback, show } = useScanFeedback();
  const [pending, setPending] = useState(false);
  const alive = useRef(true);
  const chain = useRef<Promise<void>>(Promise.resolve());
  const queued = useRef(new Set<string>());
  const inFlight = useRef(0);
  // The scan handler outlives renders (queued codes): it must read the latest closures.
  const live = useRef({ run, failure });
  useEffect(() => {
    live.current = { run, failure };
  });
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const handle = async (code: string) => {
    let line: ScanFeedback;
    try {
      line = await live.current.run(code);
    } catch (error: unknown) {
      line = { tone: "danger", message: live.current.failure(error) };
    }
    if (alive.current) show(line);
  };

  const scan = (raw: string) => {
    const key = raw.trim().toUpperCase();
    if (queued.current.has(key)) return;
    queued.current.add(key);
    inFlight.current += 1;
    setPending(true);
    chain.current = chain.current
      .then(() => handle(raw))
      .finally(() => {
        queued.current.delete(key);
        inFlight.current -= 1;
        if (inFlight.current === 0 && alive.current) setPending(false);
      });
  };

  return { pending, feedback, scan };
}
