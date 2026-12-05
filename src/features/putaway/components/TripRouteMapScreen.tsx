import { router, useCanGoBack } from "expo-router";
import { View } from "react-native";

import { UI_LABELS } from "@/constants";

import { ApiError } from "@/lib/api/error";
import { classifyLoadError } from "@/lib/api/load-error";

import { ScreenHeader } from "@/components/mobile/ScreenHeader";
import { StationScroll } from "@/components/mobile/StationScroll";
import { DetailSkeleton, LoadErrorState } from "@/components/shared";

import { useTrip } from "../trip-queries";

import { TripRouteList } from "./TripRouteList";

import type { PutawayTrip } from "../types";
import type { ReactNode } from "react";

/**
 * `/trip-map?tripId=…` — the trip's whole route on the warehouse map (web: the map in `TripRouteSection`), over the
 * trip: numbered stops, the next one in blue, the done ones in green, the path between them, then the stop list (read
 * only — reassigning stays on the trip). The map comes from the route file (`routeMap`): this feature does not import
 * the warehouse-map feature, as on the web.
 */
export function TripRouteMapScreen({
  tripId,
  routeMap,
}: {
  tripId: string;
  routeMap: (trip: PutawayTrip) => ReactNode;
}) {
  const canGoBack = useCanGoBack();
  const query = useTrip(tripId);

  const body = () => {
    if (query.isError && query.data === undefined)
      return (
        <LoadErrorState
          kind={classifyLoadError(query.error)}
          traceId={query.error instanceof ApiError ? query.error.traceId : undefined}
          onRetry={() => void query.refetch()}
          retrying={query.isRefetching}
        />
      );
    if (query.data === undefined) return <DetailSkeleton />;
    return (
      <StationScroll contentContainerClassName="gap-[12px] px-[16px] pt-[8px]">
        {routeMap(query.data)}
        <TripRouteList trip={query.data} reassigning={null} />
      </StationScroll>
    );
  };

  return (
    <View className="flex-1">
      <ScreenHeader
        title={UI_LABELS.warehouseMap.route.label}
        onBack={canGoBack ? () => router.back() : undefined}
      />
      {body()}
    </View>
  );
}
