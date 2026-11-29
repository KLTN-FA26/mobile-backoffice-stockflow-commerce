import { PUTAWAY_DETAIL_LABELS as D, PUTAWAY_LABELS as L } from "@/constants";

import { Card, InfoRow, StatusDot } from "@/components/shared";

import type { PutawayTask } from "../types";

/** The carton (web `PutawayInfoSection`): item, lot, quantity, where it stands now and where it comes from. */
export function PutawayInfoCard({ task }: { task: PutawayTask }) {
  return (
    <Card className="gap-[8px] p-[16px]">
      <InfoRow label={D.status} value={<StatusDot domain="putaway" status={task.status} />} />
      <InfoRow label={D.sku} value={task.sku} mono />
      {task.lotNumber ? <InfoRow label={D.lot} value={task.lotNumber} mono /> : null}
      <InfoRow label={D.quantity} value={D.units(String(task.quantity))} mono />
      <InfoRow label={D.sourceLocation} value={task.sourceLocationCode} mono />
      <InfoRow label={D.source} value={L.source[task.source]} />
      {task.targetLocationCode ? (
        <InfoRow label={D.target} value={task.targetLocationCode} mono />
      ) : null}
    </Card>
  );
}
