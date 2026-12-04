import { useRef, useState } from "react";

import { CYCLE_COUNT_MOBILE_LABELS as CM } from "@/constants/mobile/inventory";

import { useScanFeedback } from "@/hooks/use-scan-feedback";

import { cycleCountActionError } from "../cycle-count-errors";
import { useAddCycleCountLine, useCountCycleCountLine } from "../cycle-count-mutations";
import { classifyCartonScan } from "../cycle-count-scan";

import type { CycleCount } from "../cycle-count-types";

/**
 * Counting by scan (docs 20 §4.2 b4–b5; web `CycleCountScan`): scan the location, then each carton seen there. A carton
 * on the sheet at this location → present; not on the sheet → an unplanned line here; on the sheet at another location →
 * said, never counted (the manager handles misplacements). A carton that cannot be scanned is marked "Không thấy" on
 * its line. The same LPN arriving again while its request runs is sent once. UI-only — the BE checks the permission,
 * the assignee and the sheet's status.
 */
export function useCycleCountScan(count: CycleCount) {
  const [location, setLocation] = useState<string | null>(null);
  // The location just set, before a re-render: a scanner sends the first LPN right after it
  const here = useRef<string | null>(null);
  const inFlight = useRef(new Set<string>());
  const scan = useScanFeedback();
  const countLine = useCountCycleCountLine(count.id);
  const addLine = useAddCycleCountLine(count.id);

  const changeLocation = () => {
    here.current = null;
    setLocation(null);
    scan.clear();
  };

  const scanLocation = (code: string) => {
    const next = code.toUpperCase();
    here.current = next;
    setLocation(next);
    scan.show({ tone: "positive", message: CM.scanLocationSet(next) });
  };

  const scanCarton = async (code: string, at: string) => {
    const lpn = code.toUpperCase();
    if (inFlight.current.has(lpn)) return;
    const found = classifyCartonScan(count.lines, lpn, at);
    inFlight.current.add(lpn);
    try {
      if (found.kind === "wrong-location") {
        scan.show({ tone: "danger", message: CM.scanWrongLocation(lpn, found.line.locationCode) });
      } else if (found.kind === "present") {
        if (found.line.found !== true) {
          await countLine.mutateAsync({
            lineId: found.line.id,
            input: { found: true, lpn: found.line.lpn ?? lpn },
          });
        }
        scan.show({ tone: "positive", message: CM.scanPresent(lpn) });
      } else {
        await addLine.mutateAsync({ locationCode: at, lpn });
        scan.show({ tone: "positive", message: CM.scanAdded(lpn) });
      }
    } catch (error: unknown) {
      scan.show({ tone: "danger", message: cycleCountActionError(error).detail });
    } finally {
      inFlight.current.delete(lpn);
    }
  };

  const onScan = (code: string) => {
    const at = here.current;
    if (at) void scanCarton(code, at);
    else scanLocation(code);
  };

  return {
    location,
    onScan,
    changeLocation,
    feedback: scan.feedback,
    pending: countLine.isPending || addLine.isPending,
  };
}
