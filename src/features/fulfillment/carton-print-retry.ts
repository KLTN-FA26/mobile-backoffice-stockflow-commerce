/**
 * Mục 6: a send that did not reach the BE (network, 5xx) is retried silently — elderly users see no error, and the
 * caller reuses the same `Idempotency-Key`, so a send that did arrive is not written twice. After the last wait the
 * error goes up and the field asks to scan again.
 */

import { ApiError } from "@/lib/api/error";

/** Waits between silent retries. */
export const CARTON_PAIR_RETRY_MS = [1000, 2000, 4000, 8000] as const;

const sleep = (ms: number) =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });

export const isTransientSend = (error: unknown): boolean =>
  error instanceof ApiError && (error.status === 0 || error.status >= 500);

export async function sendWithRetry<T>(call: () => Promise<T>, alive: () => boolean): Promise<T> {
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await call();
    } catch (error: unknown) {
      const wait = CARTON_PAIR_RETRY_MS[attempt];
      if (!isTransientSend(error) || wait === undefined || !alive()) throw error;
      await sleep(wait);
      if (!alive()) throw error;
    }
  }
}
