import { router, useCanGoBack } from "expo-router";
import { View } from "react-native";

import {
  DELIVERY_LABELS,
  DRIVER_TRIP_LABELS as L,
  DRIVER_TRIP_PERMISSIONS,
  MOBILE_ROUTES,
} from "@/constants/mobile";

import { ApiError } from "@/lib/api/error";
import { classifyLoadError } from "@/lib/api/load-error";
import { usePermissionChecker } from "@/lib/auth";

import { ScreenHeader } from "@/components/mobile/ScreenHeader";
import { StationScroll } from "@/components/mobile/StationScroll";
import { Card, DetailSkeleton, LoadErrorState } from "@/components/shared";
import { Button, Text } from "@/components/ui";

import { canArriveAtStop, canRecordIncident } from "../lifecycle";
import { useArriveAtDriverStop } from "../mutations";
import { useDriverTrip } from "../queries";

import { DriverStopCard } from "./DriverStopCard";
import { DriverTripActionBar } from "./DriverTripActionBar";
import { DriverTripSummaryCard } from "./DriverTripSummaryCard";
import { StopRecordFooter } from "./StopRecordFooter";

import type { DriverTripDetail } from "../types";

function Stops({ trip }: { trip: DriverTripDetail }) {
  const can = usePermissionChecker();
  const arrive = useArriveAtDriverStop();
  const sending = arrive.isPending ? arrive.variables?.shipmentId : undefined;
  if (trip.stops.length === 0) return <Text tone="secondary">{L.noStops}</Text>;
  return (
    <View className="gap-[12px]">
      {trip.stops.map((stop) => (
        <DriverStopCard
          key={stop.shipmentId}
          stop={stop}
          arrive={
            canArriveAtStop(trip, stop, { can })
              ? {
                  loading: sending === stop.shipmentId,
                  // One milestone at a time: the next one needs the version the last one returns.
                  disabled: sending !== undefined,
                  onPress: () =>
                    arrive.mutate({
                      loadId: trip.loadId,
                      shipmentId: stop.shipmentId,
                      version: trip.version,
                    }),
                }
              : undefined
          }
          footer={<StopRecordFooter trip={trip} stop={stop} />}
        />
      ))}
    </View>
  );
}

/**
 * `driver/[id]` — one of my trips (docs 09 §2, §4.5): the trip, its stops, and the journey milestones at the bottom — "Rời kho",
 * "Đã tới nơi" on each stop, "Về kho". An assigned trip is read only (the warehouse hands it over on the web first). A trip of
 * someone else is 404 `LOAD_NOT_FOUND`. Backend phải re-check (driver-trips:READ / UPDATE, BR-51, BR-55).
 */
export function DriverTripDetailScreen({ id }: { id: string }) {
  const can = usePermissionChecker();
  const canGoBack = useCanGoBack();
  const canRead = can(DRIVER_TRIP_PERMISSIONS.read);
  const query = useDriverTrip(id, { enabled: canRead });
  const trip = query.data;

  const body = () => {
    if (!canRead)
      return (
        <Card className="mx-[16px] p-[16px]">
          <Text weight="semibold">{L.noRead}</Text>
        </Card>
      );
    if (query.isError && trip === undefined)
      return (
        <LoadErrorState
          kind={classifyLoadError(query.error)}
          traceId={query.error instanceof ApiError ? query.error.traceId : undefined}
          onRetry={() => void query.refetch()}
          retrying={query.isRefetching}
        />
      );
    if (trip === undefined) return <DetailSkeleton />;
    return (
      <StationScroll contentContainerClassName="gap-[12px] px-[16px] pt-[8px]">
        <DriverTripSummaryCard trip={trip} />
        {/* Each stop is its own card under a plain section title (ui-style.md §5), not a card in a card. */}
        <Text accessibilityRole="header" weight="semibold" className="mt-[12px]">
          {L.stopsTitle}
        </Text>
        <Stops trip={trip} />
        {/* Backend phải re-check (BR-53): a loose transport incident on the road, outside a stop's record */}
        {canRecordIncident(trip, { can }) ? (
          <Button
            label={DELIVERY_LABELS.incidentAction}
            variant="secondary"
            className="mt-[12px] rounded-full"
            onPress={() => router.push(MOBILE_ROUTES.driverTrips.incident(trip.loadId))}
          />
        ) : null}
      </StationScroll>
    );
  };

  return (
    <View className="flex-1">
      <ScreenHeader
        title={trip?.code ?? L.detailTitle}
        titleMono={trip !== undefined}
        onBack={() => (canGoBack ? router.back() : router.replace(MOBILE_ROUTES.hubs.driver))}
      />
      {body()}
      {trip ? <DriverTripActionBar trip={trip} /> : null}
    </View>
  );
}
