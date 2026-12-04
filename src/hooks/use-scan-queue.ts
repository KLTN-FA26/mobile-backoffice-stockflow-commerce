import { useEffect, useRef, useState } from "react";

/** False once the component is gone: an async scan must not set state or say anything after that. */
export function useIsAlive() {
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  return alive;
}

/**
 * The queue behind a station's one scan input (picking, carton check, putaway): codes are handled one after another
 * — a camera or wedge scanner keeps sending while a request is on its way — and the same code queued twice counts
 * once (the key is the trimmed, upper-cased code; it is free again once its turn is over). A failing handler never
 * stops the queue (it is the handler's job to say what went wrong). `pending` is true while anything is queued or
 * running; nothing is set after the component is gone.
 */
export function useScanQueue(handle: (code: string) => Promise<void>) {
  const [pending, setPending] = useState(false);
  const latest = useRef(handle);
  const alive = useIsAlive();
  const chain = useRef<Promise<void>>(Promise.resolve());
  const queued = useRef(new Set<string>());
  const inFlight = useRef(0);
  useEffect(() => {
    latest.current = handle;
  });

  const scan = (raw: string) => {
    const key = raw.trim().toUpperCase();
    if (queued.current.has(key)) return;
    queued.current.add(key);
    inFlight.current += 1;
    setPending(true);
    chain.current = chain.current
      .then(() => latest.current(raw))
      .catch(() => undefined)
      .finally(() => {
        queued.current.delete(key);
        inFlight.current -= 1;
        if (inFlight.current === 0 && alive.current) setPending(false);
      });
  };

  return { scan, pending };
}
