import { CYCLE_COUNT_LABELS as L } from "@/constants/cycle-count";
import { MOBILE_LABELS } from "@/constants/mobile";

import { formatDate } from "@/lib/format";

import { RecordCard, StatusDot } from "@/components/shared";

import { triggerLabel } from "./cycle-count-format";

import type { CycleCountSummary } from "../cycle-count-types";

const C = MOBILE_LABELS.cycleCount;

/** One sheet in the list (web `cycle-count-columns` → card, N2): number + status, source · warehouse, day, progress. */
export function CycleCountCard({
  item,
  onPress,
}: {
  item: CycleCountSummary;
  onPress: () => void;
}) {
  const subtitle = C.triggerLine(
    triggerLabel(item.triggerType),
    item.warehouseName ?? item.warehouseCode ?? null,
  );
  return (
    <RecordCard
      title={item.countNumber}
      titleMono
      status={<StatusDot domain="stock" status={item.status} />}
      subtitle={item.blind ? `${subtitle} · ${L.blindBadge}` : subtitle}
      meta={item.plannedDate ? `${L.plannedDate}: ${formatDate(item.plannedDate)}` : undefined}
      metaRight={C.lineCount(item.countedCount, item.lineCount)}
      onPress={onPress}
    />
  );
}
