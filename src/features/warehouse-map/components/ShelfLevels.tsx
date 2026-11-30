import { View } from "react-native";

import { UI_LABELS } from "@/constants";
import { MOBILE_LABELS } from "@/constants/mobile";

import { statusLabelVi } from "@/lib/status-map";

import { Button, Text } from "@/components/ui";

import type { LayoutShelf } from "../types";

const P = UI_LABELS.warehouseMap.panel;

/**
 * The shelf's elevation (web `ShelfLevelsGrid`): top level first, level 1 last; each bin is a button with its full
 * location code (BR-10) that opens what the bin holds. A bin that cannot be used (`usable` false) reads so; stock by
 * location stays the source of truth (BR-05).
 */
export function ShelfLevels({
  shelf,
  selectedBin,
  onSelectBin,
}: {
  shelf: LayoutShelf;
  selectedBin: string | null;
  onSelectBin: (locationCode: string) => void;
}) {
  const levels = [...shelf.levels].sort((a, b) => b.levelIndex - a.levelIndex);
  if (levels.length === 0)
    return (
      <Text variant="meta" tone="tertiary">
        {P.noLevels}
      </Text>
    );
  return (
    <View className="gap-[8px]">
      {levels.map((level) => (
        <View key={level.id} className="gap-[8px] rounded-[8px] bg-bg-subtle p-[8px]">
          <Text variant="meta" weight="semibold" tone="secondary">
            {P.level(level.levelIndex)}
          </Text>
          {level.bins.length === 0 ? (
            <Text variant="meta" tone="tertiary">
              {P.noBins}
            </Text>
          ) : (
            <View className="flex-row flex-wrap gap-[8px]">
              {level.bins.map((bin) => {
                const status =
                  statusLabelVi(bin.effectiveStatus, "location") ?? bin.effectiveStatus;
                return (
                  <Button
                    key={bin.id}
                    size="sm"
                    variant={selectedBin === bin.locationCode ? "primary" : "secondary"}
                    label={bin.locationCode}
                    accessibilityLabel={`${MOBILE_LABELS.warehouseMap.viewBin(bin.locationCode)} — ${status} · ${bin.usable ? P.usable : P.notUsable}`}
                    onPress={() => onSelectBin(bin.locationCode)}
                  />
                );
              })}
            </View>
          )}
        </View>
      ))}
    </View>
  );
}
