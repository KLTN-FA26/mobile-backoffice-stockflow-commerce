import { PACK_STATUS, UI_LABELS, cartonCheckHoldReasonLabel } from "@/constants";
import { CARTON_PRINT_LABELS } from "@/constants/mobile";

import { completionReadiness } from "./carton-check-selectors";

import type { CartonCheckSession } from "./carton-check-types";

const B = CARTON_PRINT_LABELS.blocked;

/**
 * Why "Đã kiểm thùng" is locked, ONE line, in the order the BE checks (docs 08 §4.4 bước 8, BE-1): the order on hold, the set not
 * printed or out of date (on the web — mobile never prints), a carton with no label, a carton whose label is to be printed again, nothing to
 * ship. `null` = nothing locks it here. UI-only — Backend phải re-check (409 `PACK_ORDER_ON_HOLD`, `PACK_PRINT_SET_NOT_PRINTED`,
 * `PACK_PRINT_SET_STALE`, `LABEL_NOT_PRINTED`, `LABEL_REPRINT_NEEDED`, `PACK_NOTHING_TO_SHIP`).
 */
export function completeBlockedReason(session: CartonCheckSession): string | null {
  if (session.status !== PACK_STATUS.IN_PROGRESS) return null;
  if (session.holdReason) {
    return UI_LABELS.cartonCheck.hold.blocked(cartonCheckHoldReasonLabel(session.holdReason));
  }
  const ready = completionReadiness(session);
  if (!ready.printed) return B.notPrinted;
  if (ready.stale) return B.stale;
  if (ready.unlabeled.length > 0) return B.noLabel(ready.unlabeled.length);
  if (ready.needsReprint.length > 0) return B.reprint(ready.needsReprint.length);
  if (ready.toShip.length === 0) return B.nothing;
  return null;
}
