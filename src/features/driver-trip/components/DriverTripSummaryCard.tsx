import { View } from "react-native";

import { DRIVER_TRIP_LABELS as L } from "@/constants/mobile/driver-trip";

import { formatDateTime } from "@/lib/format";

import { Card, InfoRow, StatusDot } from "@/components/shared";
import { Text } from "@/components/ui";

import { arrivedCount, vehicleLine } from "../selectors";

import type { DriverTripDetail } from "../types";

/**
 * The top of my trip (detail screen): trip code + status, how many stops I have reached, then the vehicle, the warehouse it
 * leaves from, and when it left / came back. Read only.
 */
export function DriverTripSummaryCard({ trip }: { trip: DriverTripDetail }) {
  const vehicle = vehicleLine(trip);
  const warehouse = [trip.warehouseName, trip.warehouseAddress].filter(Boolean).join(" · ");
  return (
    <Card className="gap-[12px] p-[16px]">
      <View className="flex-row items-center justify-between gap-[8px]">
        <Text variant="title" weight="semibold" mono className="flex-1">
          {trip.code}
        </Text>
        <StatusDot domain="trip" status={trip.status} />
      </View>
      <Text variant="meta" tone="secondary">
        {`${L.stops(trip.stops.length)} · ${L.arrivedProgress(arrivedCount(trip), trip.stops.length)}`}
      </Text>
      <View className="gap-[4px]">
        {vehicle ? <InfoRow label={L.vehicle} value={vehicle} /> : null}
        {warehouse ? <InfoRow label={L.warehouse} value={warehouse} /> : null}
        {trip.departedAt ? (
          <InfoRow label={L.departedAt} value={formatDateTime(trip.departedAt)} />
        ) : null}
        {trip.completedAt ? (
          <InfoRow label={L.completedAt} value={formatDateTime(trip.completedAt)} />
        ) : null}
      </View>
    </Card>
  );
}
