import { UI_LABELS } from "@/constants";
import { HANDOVER_PACK_LABELS as H } from "@/constants/mobile";

import { handoverBlockReasons } from "../handover-blocks";
import { handoverBlockers } from "../handover-gate";
import { reprintBlockerLine } from "../pack-errors";

import type { Load } from "../types";

const L = UI_LABELS.shipping.load;

/**
 * Why the handover is locked, one line per reason (R7: said right under the button): no lot, no waybill / driver / plate, cartons
 * whose label is to be printed again, the pack of documents not printed or out of date (said as "on the web": mobile never prints
 * and links nowhere, MOB-LINK), an order not cleared to leave (BR-04, BR-18). Empty when nothing blocks. Backend phải re-check
 * (BR-18/BR-23/BR-04, BE-2).
 */
export function handoverMissingLines(load: Load): string[] {
  return handoverBlockers(load).map((blocker) => {
    switch (blocker.kind) {
      case "empty":
        return L.disabledReason.empty;
      case "waybill":
        return H.missing.WAYBILL;
      case "driver":
        return H.missing.DRIVER;
      case "plate":
        return H.missing.PLATE;
      case "reprint":
        return reprintBlockerLine(blocker.count, blocker.codes, blocker.more);
      case "documents":
        return H.notPrinted;
      case "documentsOutdated":
        return H.outdated;
      case "order":
        return `${blocker.order.orderNumber}: ${handoverBlockReasons(blocker.order).join(" ")}`;
    }
  });
}
