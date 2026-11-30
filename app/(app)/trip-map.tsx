import { useLocalSearchParams } from "expo-router";

import { tripRoutePath } from "@/features/putaway";
import { TripRouteMapScreen } from "@/features/putaway/components/TripRouteMapScreen";
import { WarehouseRouteMap } from "@/features/warehouse-map/components/WarehouseRouteMap";

import type { PutawayTrip } from "@/features/putaway";

/**
 * `/trip-map?tripId=…` — puts the two features together, as the web's `TripRoutePages`: putaway works out the stops,
 * the warehouse map draws them (a feature does not import another). A modal over the trip.
 */
const routeMap = (trip: PutawayTrip) => (
  <WarehouseRouteMap warehouseId={trip.warehouseId} path={tripRoutePath(trip)} />
);

export default function TripMapRoute() {
  const { tripId } = useLocalSearchParams<{ tripId?: string }>();
  return (
    <TripRouteMapScreen tripId={typeof tripId === "string" ? tripId : ""} routeMap={routeMap} />
  );
}
