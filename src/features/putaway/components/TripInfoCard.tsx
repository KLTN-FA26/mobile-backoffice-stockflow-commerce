import { PUTAWAY_TRIP_LABELS as T } from "@/constants";

import { formatDateTime } from "@/lib/format";

import { Card, InfoRow, StatusDot } from "@/components/shared";

import { tripProgress } from "../trip-selectors";

import type { PutawayTrip } from "../types";

/** The trip (web `TripInfoSection`): status, cartons, progress, when it started and last moved. */
export function TripInfoCard({ trip }: { trip: PutawayTrip }) {
  const progress = tripProgress(trip);
  return (
    <Card className="gap-[8px] p-[16px]">
      <InfoRow label={T.status} value={<StatusDot domain="move" status={trip.status} />} />
      <InfoRow label={T.cartonCount} value={progress.total} mono />
      <InfoRow label={T.progress} value={T.progressValue(progress.placed, progress.total)} mono />
      <InfoRow
        label={T.startedAt}
        value={trip.startedAt ? formatDateTime(trip.startedAt) : T.notStarted}
      />
      <InfoRow label={T.lastActivity} value={formatDateTime(trip.lastActivityAt)} />
    </Card>
  );
}
