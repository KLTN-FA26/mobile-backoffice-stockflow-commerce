import { X } from "lucide-react-native";
import { View } from "react-native";

import { PUTAWAY_TRIP_LABELS as T } from "@/constants";

import { Card, StatusDot } from "@/components/shared";
import { IconButton, Text } from "@/components/ui";

import type { PutawayTripCarton } from "../types";

export type TripCartListProps = {
  cartons: readonly PutawayTripCarton[];
  /** Set = LOADING and the trip is mine (web `TripCartTable`). */
  onUnload?: (lpn: string) => void;
  unloading: boolean;
};

/** Cartons on the cart, one card each (web table → cards, N2). */
export function TripCartList({ cartons, onUnload, unloading }: TripCartListProps) {
  return (
    <View className="gap-[8px]">
      <Text weight="semibold" className="pt-[12px]">
        {T.cart.title}
      </Text>
      {cartons.length === 0 ? (
        <Text variant="meta" tone="tertiary">
          {T.cart.empty}
        </Text>
      ) : (
        cartons.map((carton) => (
          <Card key={carton.lpn} className="flex-row items-center gap-[12px] p-[16px]">
            <View className="min-w-0 flex-1 gap-[2px]">
              <View className="flex-row items-center justify-between gap-[8px]">
                <Text weight="semibold" mono>
                  {carton.lpn}
                </Text>
                <StatusDot domain="move" status={carton.status} />
              </View>
              <Text variant="meta" tone="secondary">
                {[carton.sku, carton.lotNumber].filter(Boolean).join(" · ")}
              </Text>
              {carton.assignedLocationCode ? (
                <Text variant="meta" tone="tertiary">
                  {`${T.cart.bin}: ${carton.assignedLocationCode}`}
                </Text>
              ) : null}
            </View>
            {onUnload ? (
              <IconButton
                icon={X}
                accessibilityLabel={T.cart.unload(carton.lpn)}
                disabled={unloading}
                onPress={() => onUnload(carton.lpn)}
              />
            ) : null}
          </Card>
        ))
      )}
    </View>
  );
}
