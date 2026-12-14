import { router, useCanGoBack } from "expo-router";

import {
  DELIVERY_LABELS as L,
  DRIVER_TRIP_PERMISSIONS,
  DRIVER_TRIP_LABELS,
  MOBILE_ROUTES,
} from "@/constants/mobile";

import { ApiError } from "@/lib/api/error";
import { classifyLoadError } from "@/lib/api/load-error";
import { usePermissionChecker } from "@/lib/auth";

import { KeyboardScreen } from "@/components/mobile/KeyboardScreen";
import { ScreenHeader } from "@/components/mobile/ScreenHeader";
import { StationScroll } from "@/components/mobile/StationScroll";
import { useHideTabBar } from "@/components/mobile/use-hide-tab-bar";
import { Card, DetailSkeleton, LoadErrorState } from "@/components/shared";
import { Text } from "@/components/ui";

import { stopRecordGate } from "../lifecycle";
import { useDriverTrip, useShipmentCartons } from "../queries";

import { DeliveryForm } from "./DeliveryForm";
import { StopResultSummary } from "./StopResultSummary";

import type { ReactNode } from "react";

function errorState(query: { error: unknown; refetch: () => unknown; isRefetching: boolean }) {
  return (
    <LoadErrorState
      kind={classifyLoadError(query.error)}
      traceId={query.error instanceof ApiError ? query.error.traceId : undefined}
      onRetry={() => void query.refetch()}
      retrying={query.isRefetching}
    />
  );
}

const note = (children: ReactNode) => (
  <StationScroll contentContainerClassName="gap-[12px] px-[16px] pt-[8px]">
    <Card className="gap-[8px] p-[16px]">{children}</Card>
  </StationScroll>
);

/**
 * `driver/[id]/stops/[shipmentId]` — record the result of one stop (docs 09 §4.3, BR-50): the form once the driver has arrived
 * and the stop has no result; the recorded result, read only, after that (one record per shipment); otherwise the reason the
 * form is closed. The cartons load with it (the exception and refusal paths record each one). Backend phải re-check (BR-50).
 */
export function DeliveryRecordScreen({ loadId, shipmentId }: { loadId: string; shipmentId: string }) {
  useHideTabBar();
  const can = usePermissionChecker();
  const canGoBack = useCanGoBack();
  const canRead = can(DRIVER_TRIP_PERMISSIONS.read);
  const tripQuery = useDriverTrip(loadId, { enabled: canRead });
  const trip = tripQuery.data;
  const stop = trip?.stops.find((s) => s.shipmentId === shipmentId);
  const gate = trip && stop ? stopRecordGate(trip, stop, { can }) : undefined;
  const cartonsQuery = useShipmentCartons(loadId, shipmentId, { enabled: gate?.mode === "record" });
  const leave = () => (canGoBack ? router.back() : router.replace(MOBILE_ROUTES.driverTrips.detail(loadId)));

  const body = () => {
    if (!canRead) return note(<Text weight="semibold">{DRIVER_TRIP_LABELS.noRead}</Text>);
    if (tripQuery.isError && trip === undefined) return errorState(tripQuery);
    if (trip === undefined) return <DetailSkeleton />;
    if (stop === undefined || gate === undefined) return note(<Text>{L.notes.stopNotFound}</Text>);
    if (gate.mode === "result") return note(<StopResultSummary stop={stop} withNote />);
    if (gate.mode === "note") return note(<Text>{gate.note}</Text>);
    if (cartonsQuery.isError && cartonsQuery.data === undefined) return errorState(cartonsQuery);
    if (cartonsQuery.data === undefined) return <DetailSkeleton />;
    return <DeliveryForm trip={trip} stop={stop} cartons={cartonsQuery.data} onLeave={leave} />;
  };

  return (
    <KeyboardScreen>
      <ScreenHeader title={stop?.shipmentCode ?? L.recordTitle} titleMono={stop !== undefined} onBack={leave} />
      {body()}
    </KeyboardScreen>
  );
}
