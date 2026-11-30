import { X } from "lucide-react-native";
import { View } from "react-native";

import { MOVE_LABELS as L } from "@/constants/move";

import { Card } from "@/components/shared";
import { IconButton, Text } from "@/components/ui";

import type { ScannedCarton } from "../types";

export type MoveCartonListProps = {
  cartons: readonly ScannedCarton[];
  /** Cartons the BE refused or already at the destination: shown in red. */
  flagged: ReadonlySet<string>;
  disabled: boolean;
  onRemove: (lpn: string) => void;
};

/** Cartons to move, one card each (web `ScannedCartons` table → cards, N2). */
export function MoveCartonList({ cartons, flagged, disabled, onRemove }: MoveCartonListProps) {
  return (
    <View className="gap-[8px]">
      <Text weight="semibold" className="pt-[12px]">
        {cartons.length > 0
          ? `${L.cartonsTitle} · ${L.cartonsCount(cartons.length)}`
          : L.cartonsTitle}
      </Text>
      {cartons.length === 0 ? (
        <Text variant="meta" tone="tertiary">
          {L.cartonsEmpty}
        </Text>
      ) : (
        cartons.map((carton) => (
          <Card key={carton.lpn} className="flex-row items-center gap-[12px] p-[16px]">
            <View className="min-w-0 flex-1 gap-[2px]">
              <Text weight="semibold" mono tone={flagged.has(carton.lpn) ? "danger" : undefined}>
                {carton.lpn}
              </Text>
              <Text variant="meta" tone="secondary">
                {carton.sku === null
                  ? L.unverified
                  : [carton.sku, carton.lotNumber, `${L.onHand}: ${carton.onHand ?? L.missing}`]
                      .filter(Boolean)
                      .join(" · ")}
              </Text>
              <Text variant="meta" tone="tertiary">
                {`${L.currentLocation}: ${carton.locationCode ?? L.missing}`}
              </Text>
            </View>
            <IconButton
              icon={X}
              accessibilityLabel={L.remove(carton.lpn)}
              disabled={disabled}
              onPress={() => onRemove(carton.lpn)}
            />
          </Card>
        ))
      )}
    </View>
  );
}
