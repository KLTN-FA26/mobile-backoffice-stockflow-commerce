import { MapPin } from "lucide-react-native";
import { View } from "react-native";

import { MOBILE_LABELS } from "@/constants/mobile";

import { useThemeColors } from "@/hooks/use-theme-colors";

import { Card } from "@/components/shared";
import { Button, Text } from "@/components/ui";

import type { LocatedCode } from "../focus";

const W = MOBILE_LABELS.warehouseMap;

/**
 * Mobile only: the location a putaway stop or a pick line opened the map for — its code, the shelf and level (or the
 * area) it is in, lit up on the plan below, and a way into that place's detail with the bin already open. A code this
 * warehouse's map does not have is said, not guessed.
 */
export function MapFocusCard({
  code,
  target,
  onOpen,
}: {
  code: string;
  target: LocatedCode | null;
  onOpen: () => void;
}) {
  const colors = useThemeColors();
  return (
    <Card className="gap-[8px] border-2 border-brand p-[16px]">
      <View className="flex-row items-center gap-[12px]">
        <View className="h-[40px] w-[40px] items-center justify-center rounded-full bg-brand/10">
          <MapPin size={18} color={colors.brand} />
        </View>
        <View className="min-w-0 flex-1">
          <Text variant="meta" tone="tertiary">
            {W.focusTitle}
          </Text>
          <Text weight="semibold" mono>
            {code.trim().toUpperCase()}
          </Text>
        </View>
      </View>
      {target ? (
        <>
          <Text tone="secondary">
            {target.levelIndex === null
              ? W.focusArea(target.placeCode)
              : W.focusShelf(target.placeCode, target.levelIndex)}
          </Text>
          <Button variant="secondary" label={W.openPlace} onPress={onOpen} />
        </>
      ) : (
        <Text tone="warning">{W.focusMissing(code.trim().toUpperCase())}</Text>
      )}
    </Card>
  );
}
