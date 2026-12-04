import { INVENTORY_LABELS as L } from "@/constants/inventory";

import { formatDateTime } from "@/lib/format";

import { RecordCard } from "@/components/shared";

import { movementTypeLabel } from "../selectors";
import { movementStatusLabel } from "../selectors-mobile";

import type { StockMovement } from "../types";

/**
 * One ledger line (web movement columns → a card, N2): type, SKU · lot · LPN, from → to, when, quantity; the
 * status change and the reference stay in their raw codes, as on web.
 */
export function MovementCard({ movement }: { movement: StockMovement }) {
  const route = `${movement.fromLocation ?? L.missing} → ${movement.toLocation ?? L.missing}`;
  const item = [movement.sku, movement.lotNumber, movement.lpn].filter(Boolean).join(" · ");
  const status =
    movement.status || movement.toStatus
      ? ` · ${movementStatusLabel(movement.status, movement.toStatus)}`
      : "";
  return (
    <RecordCard
      title={movementTypeLabel(movement.type)}
      subtitle={`${item} · ${route}`}
      meta={`${formatDateTime(movement.occurredAt)} · ${movement.referenceType}${status}`}
      metaRight={String(movement.quantity)}
      accessibilityLabel={`${movementTypeLabel(movement.type)} ${movement.sku}`}
    />
  );
}
