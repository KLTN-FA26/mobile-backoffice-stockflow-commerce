import { UI_LABELS } from "@/constants";

import { isApiBookedLoad } from "../ftl-selectors";
import { handoverBlockReasons } from "../handover-blocks";
import { handoverBlockers } from "../handover-gate";
import { rescanBlockerLine } from "../label-errors";

import type { Load } from "../types";

const L = UI_LABELS.shipping.load;
const F = UI_LABELS.shipping.ftl;

/**
 * Why the handover is locked, one line per reason, in the web `HandoverMissing` words (R7: said right under the button):
 * no lot, parcels to unload, unscanned parcels, no waybill (docs 09 BR-23), an order not cleared to leave (BR-04, BR-18).
 * Empty when nothing blocks. Backend phải re-check (BR-18/BR-23/BR-04).
 */
export function handoverMissingLines(load: Load): string[] {
  return handoverBlockers(load).map((blocker) => {
    switch (blocker.kind) {
      case "empty":
        return L.disabledReason.empty;
      case "unloadPending":
        return F.disabledReason.unloadPending;
      case "labelRescan":
        return rescanBlockerLine(blocker.count, blocker.codes, blocker.more);
      case "waybill":
        return isApiBookedLoad(load) ? L.handoverMissing.waybillApi : L.handoverMissing.waybill;
      case "unscanned":
        return L.handoverMissing.unscanned(blocker.count, blocker.codes.join(", "), blocker.more);
      case "order":
        return `${blocker.order.orderNumber}: ${handoverBlockReasons(blocker.order).join(" ")}`;
    }
  });
}
