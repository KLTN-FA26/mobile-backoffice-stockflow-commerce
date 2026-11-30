import { ApiError } from "@/lib/api/error";

import { toast } from "@/components/shared/Toast";

import { tripErrorMessage } from "../trip-errors";

/**
 * Trip-level actions (start, close, reassign, unload; web `tripCallbacks`): an error toasts; a trip changed elsewhere
 * reloads (`onStale`). Invalidation belongs to the mutation factory.
 */
export function tripCallbacks(onStale: () => void, done?: () => void) {
  return {
    onSuccess: () => done?.(),
    onError: (error: unknown) => {
      const result = tripErrorMessage(error);
      toast.error(result.message);
      if (result.stale) onStale();
      done?.();
    },
  };
}

/** A failure that says nothing about the carton (network, server, lock): keep the code to send again (scanning.md). */
export function isTransient(error: unknown): boolean {
  if (!(error instanceof ApiError)) return true;
  return (
    error.status === 0 ||
    error.status >= 500 ||
    ["LOCK_TIMEOUT", "OPTIMISTIC_LOCK"].includes(error.code)
  );
}
