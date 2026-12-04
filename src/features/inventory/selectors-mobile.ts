import { INVENTORY_LABELS } from "@/constants/inventory";

/**
 * Mobile-only (web dropped it with its status column rework). Ledger stock status codes are shown verbatim:
 * `AVAILABLE → EXPIRED` when the row changes status (e.g. BE expiry sweep STATUS_CHANGE), the one known side otherwise.
 */
export function movementStatusLabel(status?: string | null, toStatus?: string | null): string {
  if (status && toStatus && status !== toStatus) {
    return `${status} ${INVENTORY_LABELS.statusTransition} ${toStatus}`;
  }
  return status || toStatus || INVENTORY_LABELS.missing;
}
