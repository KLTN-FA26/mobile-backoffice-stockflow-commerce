import { useRef, useState } from "react";

import { useScanFeedback } from "@/hooks/use-scan-feedback";
import { newIdempotencyKey } from "@/lib/api/idempotency";

import { toast } from "@/components/shared/Toast";

import { tripErrorMessage } from "../trip-errors";
import { useLoadTripCarton } from "../trip-mutations";
import { tripLoadInputSchema } from "../trip-schemas";

import { isTransient } from "./trip-callbacks";

type Load = { lpn: string; key: string };

/**
 * Loading the cart (docs 05 §4.5 step 11): scanned LPNs go one at a time; a transient failure stops the queue and
 * keeps the code (same key) for "Gửi lại" / "Bỏ qua"; a refusal shows in red; a trip changed elsewhere reloads.
 * Loading a carton already on the cart changes nothing on the BE, so a resend is safe.
 */
export function useTripLoad(tripId: string, onStale: () => void) {
  const load = useLoadTripCarton();
  const { feedback, show } = useScanFeedback();
  const [pending, setPending] = useState<Load | null>(null);
  const queue = useRef<Load[]>([]);
  const busy = useRef(false);
  const halted = useRef(false);
  const hold = (item: Load | null) => {
    halted.current = item !== null;
    setPending(item);
  };

  function send(item: Load) {
    hold(null);
    const parsed = tripLoadInputSchema.safeParse({ lpn: item.lpn });
    if (!parsed.success) {
      show({ tone: "danger", message: parsed.error.issues[0]?.message ?? "" });
      return next();
    }
    busy.current = true;
    load.mutate(
      { tripId, lpn: parsed.data.lpn, idempotencyKey: item.key },
      {
        onSuccess: () => {
          busy.current = false;
          show({ tone: "positive", message: parsed.data.lpn });
          next();
        },
        onError: (error) => {
          busy.current = false;
          if (isTransient(error)) return hold(item);
          const result = tripErrorMessage(error);
          if (result.stale) {
            toast.error(result.message);
            onStale();
          } else show({ tone: "danger", message: result.message });
          next();
        },
      },
    );
  }

  function next() {
    const item = queue.current.shift();
    if (item !== undefined) send(item);
  }

  return {
    feedback,
    sending: load.isPending,
    pending: pending?.lpn ?? null,
    submit: (lpn: string) => {
      const item = { lpn, key: newIdempotencyKey() };
      if (busy.current || halted.current) queue.current.push(item);
      else send(item);
    },
    resend: () => {
      if (pending !== null && !busy.current) send(pending);
    },
    skip: () => {
      hold(null);
      next();
    },
  };
}
