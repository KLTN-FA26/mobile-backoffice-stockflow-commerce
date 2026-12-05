import { router } from "expo-router";
import { Map as MapIcon } from "lucide-react-native";
import { useState } from "react";

import {
  PUTAWAY_TRIP_LABELS as T,
  PUTAWAY_TRIP_STATUS,
  WAREHOUSE_LOCATION_PERMISSIONS,
} from "@/constants";
import { MOBILE_LABELS, MOBILE_ROUTES } from "@/constants/mobile";

import { useAuthStore, usePermissionChecker } from "@/lib/auth";

import { StationScroll } from "@/components/mobile/StationScroll";
import { Card } from "@/components/shared";
import { Button, Text } from "@/components/ui";

import { tripActions } from "../trip-lifecycle";
import { useAssignTripBin, useUnloadTripCarton } from "../trip-mutations";

import { TripActionBar } from "./TripActionBar";
import { TripBinSheet } from "./TripBinSheet";
import { TripCartList } from "./TripCartList";
import { TripInfoCard } from "./TripInfoCard";
import { TripLoadCard } from "./TripLoadCard";
import { TripPlaceCard } from "./TripPlaceCard";
import { TripRouteList } from "./TripRouteList";
import { tripCallbacks } from "./trip-callbacks";

import type { PutawayTrip, PutawayTripCarton } from "../types";

const SCROLL = "gap-[12px] px-[16px] pt-[8px]";

function noteFor(trip: PutawayTrip, me: string | undefined): string {
  if (trip.status === PUTAWAY_TRIP_STATUS.COMPLETED) return T.ended.COMPLETED;
  if (trip.status === PUTAWAY_TRIP_STATUS.CLOSED) return T.ended.CLOSED;
  return trip.operatorId !== me ? T.notMine : T.readOnly;
}

/** One trip (web `TripView`): the card for its state on top, the trip, then the cart or the route; actions below. */
export function TripBody({ trip, onStale }: { trip: PutawayTrip; onStale: () => void }) {
  const can = usePermissionChecker();
  const me = useAuthStore((state) => state.user?.userId);
  // UI-only — Backend phải re-check (BR-15 docs 05 §6, warehouse-putaway-trips, phạm vi kho)
  const actions = tripActions(trip, me, can);
  const unload = useUnloadTripCarton();
  const assign = useAssignTripBin();
  const [reassigning, setReassigning] = useState<string | null>(null);
  const [choosing, setChoosing] = useState<PutawayTripCarton | null>(null);
  const choose = (carton: PutawayTripCarton, locationCode: string) => {
    setReassigning(carton.lpn);
    assign.mutate(
      { tripId: trip.id, lpn: carton.lpn, locationCode },
      tripCallbacks(onStale, () => setReassigning(null)),
    );
  };

  return (
    <>
      <StationScroll contentContainerClassName={SCROLL} keyboardShouldPersistTaps="handled">
        {/* Backend phải re-check (GET /warehouses/{id}/layout needs warehouse-locations:READ) */}
        {trip.status === PUTAWAY_TRIP_STATUS.IN_PROGRESS &&
        trip.stops.length > 0 &&
        can(WAREHOUSE_LOCATION_PERMISSIONS.read) ? (
          <Button
            size="lg"
            variant="secondary"
            icon={MapIcon}
            label={MOBILE_LABELS.putaway.routeOnMap}
            onPress={() => router.push(MOBILE_ROUTES.tripMap(trip.id))}
          />
        ) : null}
        {actions.load ? (
          <TripLoadCard tripId={trip.id} onStale={onStale} />
        ) : actions.place ? (
          <TripPlaceCard
            tripId={trip.id}
            tripLpns={trip.cartons.map((carton) => carton.lpn)}
            onStale={onStale}
          />
        ) : (
          <Card className="p-[16px]">
            <Text tone="secondary">{noteFor(trip, me)}</Text>
          </Card>
        )}
        <TripInfoCard trip={trip} />
        {trip.status === PUTAWAY_TRIP_STATUS.IN_PROGRESS ? (
          <TripRouteList
            trip={trip}
            reassigning={reassigning}
            onReassign={
              actions.place
                ? (lpn) => setChoosing(trip.cartons.find((c) => c.lpn === lpn) ?? null)
                : undefined
            }
          />
        ) : (
          <TripCartList
            cartons={trip.cartons}
            unloading={unload.isPending}
            onUnload={
              actions.load
                ? (lpn) => {
                    // A second tap would say "thùng không có trên xe"
                    if (!unload.isPending)
                      unload.mutate({ tripId: trip.id, lpn }, tripCallbacks(onStale));
                  }
                : undefined
            }
          />
        )}
      </StationScroll>
      <TripActionBar trip={trip} actions={actions} onStale={onStale} />
      <TripBinSheet
        tripId={trip.id}
        carton={choosing}
        onClose={() => setChoosing(null)}
        onChoose={choose}
      />
    </>
  );
}
