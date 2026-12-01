import { MOBILE_LABELS } from "@/constants/mobile";

import { RecordCard, StatusDot } from "@/components/shared";

import type { LoadRow } from "../types";

const L = MOBILE_LABELS.loads;

/** One load in the list (web `load-columns` → card, N2): code + status, carrier · plate · driver, plan, progress. */
export function LoadCard({ item, onPress }: { item: LoadRow; onPress: () => void }) {
  const subtitle = [item.carrierName, item.vehiclePlate, item.driverName]
    .filter(Boolean)
    .join(" · ");
  return (
    <RecordCard
      title={item.code}
      titleMono
      status={<StatusDot domain="shipment" status={item.status} />}
      subtitle={subtitle || undefined}
      meta={item.loadPlanCode ? L.planLine(item.loadPlanCode, item.vehicleSeq ?? null) : undefined}
      metaRight={`${L.shipments(item.shipmentCount)} · ${L.progress(item.packageCount)}`}
      onPress={onPress}
    />
  );
}
