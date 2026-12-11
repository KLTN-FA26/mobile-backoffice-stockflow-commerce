import { DRIVER_TRIP_LABELS as L } from "@/constants/mobile/driver-trip";

import { formatDateTime } from "@/lib/format";

import { RecordCard, StatusDot } from "@/components/shared";

import { tripSizeLine, vehicleLine } from "../selectors";

import type { DriverTripRow } from "../types";

/** When the trip is shown under its group: back at the warehouse, left it, or assigned. */
function when(trip: DriverTripRow): string | undefined {
  if (trip.completedAt) return `${L.completedAt} ${formatDateTime(trip.completedAt)}`;
  if (trip.departedAt) return `${L.departedAt} ${formatDateTime(trip.departedAt)}`;
  return trip.assignedAt ? formatDateTime(trip.assignedAt) : undefined;
}

/** One of my trips (N2: card): trip code + status, plate · vehicle type, warehouse, stops and cartons. */
export function DriverTripCard({ trip, onPress }: { trip: DriverTripRow; onPress: () => void }) {
  return (
    <RecordCard
      title={trip.code}
      titleMono
      status={<StatusDot domain="trip" status={trip.status} />}
      subtitle={vehicleLine(trip)}
      meta={[trip.warehouseName, when(trip)].filter(Boolean).join(" · ") || undefined}
      metaRight={tripSizeLine(trip)}
      onPress={onPress}
    />
  );
}
