import { View } from "react-native";

import { AREA_TYPE_LABELS, UI_LABELS } from "@/constants";

import { RecordCard, StatusDot } from "@/components/shared";

import type { PlaceRow } from "../place-list";

const P = UI_LABELS.warehouseMap.panel;

/** One shelf or area in the list under the plan: code, status in use, kind and name; tap to open it. */
export function PlaceRowCard({ item, onPress }: { item: PlaceRow; onPress: () => void }) {
  return (
    <View className="pb-[12px]">
      <RecordCard
        title={item.code}
        titleMono
        status={
          <StatusDot
            domain="location"
            status={item.kind === "shelf" ? item.shelf.effectiveStatus : item.area.effectiveStatus}
          />
        }
        subtitle={`${item.kind === "shelf" ? P.shelf : AREA_TYPE_LABELS[item.area.type]} · ${item.name}`}
        onPress={onPress}
      />
    </View>
  );
}
