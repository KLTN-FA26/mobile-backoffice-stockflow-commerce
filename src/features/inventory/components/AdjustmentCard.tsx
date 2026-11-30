import { INVENTORY_LABELS as L } from "@/constants/inventory";

import { formatDateTime } from "@/lib/format";

import { RecordCard, StatusDot } from "@/components/shared";

import { adjustmentReasonLabel, formatAdjustmentDelta } from "../selectors";

import type { StockAdjustment } from "../types";

/** One adjustment (web adjustment columns → a card, N2): number, status, item, the whole-carton delta, reason. */
export function AdjustmentCard({ item, onPress }: { item: StockAdjustment; onPress: () => void }) {
  return (
    <RecordCard
      title={item.number}
      titleMono
      status={<StatusDot domain="stock" status={item.status} />}
      subtitle={`${item.sku} · ${L.location}: ${item.locationCode}`}
      meta={`${formatDateTime(item.requestedAt)} · ${adjustmentReasonLabel(item.reason)}`}
      metaRight={formatAdjustmentDelta(item)}
      onPress={onPress}
      accessibilityLabel={item.number}
    />
  );
}
