import { useEffect, useRef, useState } from "react";

import { UI_LABELS } from "@/constants";

import { useScanFeedback } from "@/hooks/use-scan-feedback";
import { ApiError } from "@/lib/api/error";

import { isScanQueueFatal, isTransientError, shippingErrorMessage } from "../errors";
import { scanPackageInputSchema } from "../input-schemas";
import { useScanPackage } from "../mutations";
import { forgetScanId, scanIdFor } from "../scan-ids";
import { isLabelLoaded, reconcileLoad } from "../selectors";

const S = UI_LABELS.shipping.scan;

/**
 * Scanning parcels onto the truck (docs 09 §4.1 step 3; web `ScanPanel`, same queue): codes queue and go one at a time,
 * a code already waiting is dropped. Each scan has its own `scanId`; after a transient failure the same code keeps it, so
 * scanning it again is the resend and the BE does not write twice; a 4xx is final and the next scan gets a new id. Only a
 * load that lists the parcel counts as loaded. A fatal error (load no longer LOADING, rights, network) moves the rest
 * of the queue to the rejected list; so does leaving the screen.
 */
export function useLoadScan(
  loadId: string,
  onReject: (codes: readonly string[], message: string) => void,
) {
  const scan = useScanPackage();
  const { feedback, show } = useScanFeedback();
  const alive = useRef(true);
  const queue = useRef<string[]>([]);
  const busy = useRef(false);
  const [queued, setQueued] = useState(0);
  // The cleanup on unmount calls the latest `onReject`
  const onRejectRef = useRef(onReject);
  useEffect(() => {
    onRejectRef.current = onReject;
  });

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      // Codes still waiting when the field goes away go to the list to scan again (the one in flight reports itself)
      onRejectRef.current(queue.current.slice(busy.current ? 1 : 0), S.notSent);
      queue.current = [];
    };
  }, []);

  const drain = async () => {
    if (busy.current) return;
    busy.current = true;
    while (alive.current && queue.current.length > 0) {
      const packageCode = queue.current[0] ?? "";
      const scanId = scanIdFor(loadId, packageCode);
      try {
        const next = await scan.mutateAsync({ loadId, packageCode, scanId });
        forgetScanId(loadId, packageCode);
        // The BE answers an already-recorded scanId again without loading the parcel: check the load lists it
        if (isLabelLoaded(next, packageCode)) {
          const { loaded, expected } = reconcileLoad(next);
          show({
            tone: "positive",
            message: `${packageCode} — ${S.accepted} (${loaded}/${expected})`,
          });
        } else {
          show({ tone: "danger", message: `${packageCode} — ${S.notLoaded}` });
          onRejectRef.current([packageCode], S.notLoaded);
        }
      } catch (error: unknown) {
        if (!isTransientError(error)) forgetScanId(loadId, packageCode);
        if (!(error instanceof ApiError)) {
          // A reply off the contract (the BE may have the code): not a rejection, the load reloads
          show({ tone: "danger", message: `${packageCode} — ${S.invalidResponse}` });
        } else {
          const message = isTransientError(error)
            ? S.notSent
            : shippingErrorMessage(error, packageCode);
          show({ tone: "danger", message: `${packageCode} — ${message}` });
          onRejectRef.current([packageCode], message);
        }
        if (isScanQueueFatal(error)) {
          onRejectRef.current(queue.current.slice(1), S.notSent);
          queue.current = [packageCode];
        }
      }
      queue.current.shift();
      if (alive.current) setQueued(queue.current.length);
    }
    busy.current = false;
  };

  const onScan = (raw: string) => {
    const parsed = scanPackageInputSchema.safeParse({ packageCode: raw });
    if (!parsed.success) {
      show({ tone: "danger", message: parsed.error.issues[0]?.message ?? S.placeholder });
      return;
    }
    const { packageCode } = parsed.data;
    if (queue.current.includes(packageCode)) return;
    queue.current.push(packageCode);
    setQueued(queue.current.length);
    void drain();
  };

  return { feedback, pending: queued > 0, onScan };
}
