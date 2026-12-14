import { router } from "expo-router";

import { DELIVERY_LABELS as L, MOBILE_ROUTES } from "@/constants/mobile";

import { usePermissionChecker } from "@/lib/auth";

import { Button } from "@/components/ui";

import { canRecordAtStop } from "../lifecycle";

import { StopResultSummary } from "./StopResultSummary";

import type { DriverStop, DriverTripDetail } from "../types";

/**
 * The stop card's footer (P5): the recorded result, read only — or "Ghi kết quả" once the driver has arrived and the stop can
 * still be recorded (`canRecordAtStop`). Backend phải re-check (BR-50, BR-51).
 */
export function StopRecordFooter({ trip, stop }: { trip: DriverTripDetail; stop: DriverStop }) {
  const can = usePermissionChecker();
  if (stop.result != null) return <StopResultSummary stop={stop} />;
  if (!canRecordAtStop(trip, stop, { can })) return null;
  return (
    <Button
      label={L.recordAction}
      variant="secondary"
      className="rounded-full"
      onPress={() => router.push(MOBILE_ROUTES.driverTrips.stop(trip.loadId, stop.shipmentId))}
    />
  );
}
