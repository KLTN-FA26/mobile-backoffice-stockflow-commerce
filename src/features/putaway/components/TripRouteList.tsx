import { View } from "react-native";

import { PUTAWAY_TRIP_ITEM_STATUS as I, PUTAWAY_TRIP_LABELS as T } from "@/constants";
import { PUTAWAY_TRIP_MOBILE_LABELS as PT } from "@/constants/mobile/putaway";

import { MapLinkButton } from "@/components/mobile/MapLinkButton";
import { Card, StatusDot } from "@/components/shared";
import { Button, Text } from "@/components/ui";

import { holdExpired, stopsWithCartons } from "../trip-selectors";

import type { PutawayTrip } from "../types";

export type TripRouteListProps = {
  trip: PutawayTrip;
  /** Absent = read only. */
  onReassign?: (lpn: string) => void;
  reassigning: string | null;
};

/**
 * The route of a trip on its way (docs 05 §4.5 step 14, web `TripRouteSection`): stops in order, each a bin with the
 * cartons to place there; the order is a guide (BR-17). Cartons on the cart with no stop still show, to reassign.
 */
export function TripRouteList({ trip, onReassign, reassigning }: TripRouteListProps) {
  const stops = stopsWithCartons(trip);
  const routed = new Set(stops.flatMap((stop) => stop.cartons.map((c) => c.lpn.toUpperCase())));
  const unrouted = trip.cartons.filter(
    (c) => c.status === I.ON_CART && !routed.has(c.lpn.toUpperCase()),
  );
  const groups = [
    ...stops.map((stop) => ({ key: `stop-${stop.sequence}`, ...stop })),
    ...(unrouted.length > 0
      ? [{ key: "no-bin", sequence: null, locationCode: T.route.noBin, cartons: unrouted }]
      : []),
  ];

  return (
    <View className="gap-[8px]">
      <Text weight="semibold" className="pt-[12px]">
        {T.route.title}
      </Text>
      <Text variant="meta" tone="tertiary">
        {T.route.note}
      </Text>
      {groups.map((stop) => (
        <Card key={stop.key} className="gap-[8px] p-[16px]">
          <Text variant="meta" tone="tertiary">
            {stop.sequence === null ? T.route.noBin : T.route.stop(stop.sequence)}
          </Text>
          <View className="flex-row items-center justify-between gap-[8px]">
            <Text weight="semibold" mono className="min-w-0 flex-1">
              {stop.locationCode}
            </Text>
            {stop.sequence === null ? null : (
              <MapLinkButton locationCode={stop.locationCode} warehouseId={trip.warehouseId} />
            )}
          </View>
          {stop.cartons.map((carton) => (
            <View key={carton.lpn} className="flex-row items-center gap-[8px]">
              <View className="min-w-0 flex-1 gap-[2px]">
                <View className="flex-row items-center gap-[8px]">
                  <Text mono>{carton.lpn}</Text>
                  <StatusDot domain="move" status={carton.status} />
                </View>
                {holdExpired(carton) ? (
                  <Text variant="meta" tone="warning">
                    {T.cart.holdExpired}
                  </Text>
                ) : null}
              </View>
              {onReassign && carton.status === I.ON_CART ? (
                <Button
                  size="sm"
                  variant="secondary"
                  label={PT.reassignShort}
                  accessibilityLabel={PT.reassign(carton.lpn)}
                  disabled={reassigning === carton.lpn}
                  onPress={() => onReassign(carton.lpn)}
                />
              ) : null}
            </View>
          ))}
        </Card>
      ))}
    </View>
  );
}
