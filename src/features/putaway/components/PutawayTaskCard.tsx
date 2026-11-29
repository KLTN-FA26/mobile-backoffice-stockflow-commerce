import { PUTAWAY_DETAIL_LABELS as D, PUTAWAY_LABELS as L } from "@/constants";

import { RecordCard, StatusDot } from "@/components/shared";

import type { PutawayTask } from "../types";

export type PutawayTaskCardProps = { task: PutawayTask; onPress: () => void };

/** One carton waiting to be put away (web `putaway-columns` → a card, N2): LPN, status, item, where it stands. */
export function PutawayTaskCard({ task, onPress }: PutawayTaskCardProps) {
  const title = task.lpn ?? task.sku;
  return (
    <RecordCard
      title={title}
      titleMono
      status={<StatusDot domain="putaway" status={task.status} />}
      subtitle={[task.sku, task.lotNumber].filter(Boolean).join(" · ")}
      meta={`${D.sourceLocation}: ${task.sourceLocationCode} · ${L.source[task.source]}`}
      metaRight={`${D.quantity}: ${task.quantity}`}
      onPress={onPress}
      accessibilityLabel={L.putAway(title)}
    />
  );
}
