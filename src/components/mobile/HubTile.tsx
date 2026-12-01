import { router } from "expo-router";
import { Pressable, View } from "react-native";
import Animated from "react-native-reanimated";

import { MOBILE_LABELS } from "@/constants/mobile";

import { useThemeColors } from "@/hooks/use-theme-colors";
import { cn } from "@/lib/utils";

import { Text } from "@/components/ui";

import { usePressScale } from "./use-press-scale";

import type { MobileNavItem } from "./nav-config";

export const HUB_COLUMNS = 4;
export const HUB_TILE_TEST_ID = "hub-tile";
export const HUB_ROW_TEST_ID = "hub-row";
export const HUB_TILE_LABEL_TEST_ID = "hub-tile-label";
/** Two lines of the 12 px small text (line height 16). */
export const HUB_TILE_LABEL_MIN_HEIGHT = 32;
const ICON_SIZE = 26;
const SQUARE_SIZE = 60;

/**
 * The icon squares cycle through the bright `dot-*` tones (owner, 2026-11-30: brighter colours, one per
 * item as in the reference shot). Whole class names, so NativeWind can read them; no pink, no gradient.
 */
const SQUARE_CLASSES = [
  "bg-dot-info",
  "bg-dot-positive",
  "bg-dot-warning",
  "bg-dot-special",
  "bg-accent",
  "bg-dot-danger",
] as const;
export const HUB_SQUARE_TEST_ID = "hub-square";

type HubTileProps = { item: MobileNavItem; index: number };

/**
 * One hub item: a solid coloured rounded square with a white icon, the name under it, no card.
 * A screen still in development is grey. The tooltip and the tag are the hint, not text.
 */
export function HubTile({ item, index }: HubTileProps) {
  const colors = useThemeColors();
  const Icon = item.icon;
  const press = usePressScale();

  return (
    <Pressable
      testID={HUB_TILE_TEST_ID}
      accessibilityRole="button"
      accessibilityLabel={item.label}
      accessibilityHint={[item.comingSoon ? MOBILE_LABELS.comingSoonTag : null, item.tooltip]
        .filter(Boolean)
        .join(". ")}
      // `navigate`, not `push`: a second tap before the screen is up does not stack it twice.
      onPress={() => router.navigate(item.href)}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      className="min-w-0 flex-1 basis-0 items-center justify-start gap-[8px]"
    >
      <Animated.View
        testID={HUB_SQUARE_TEST_ID}
        style={[{ width: SQUARE_SIZE, height: SQUARE_SIZE }, press.style]}
        className={cn(
          "items-center justify-center rounded-lg",
          item.comingSoon ? "bg-bg-muted" : SQUARE_CLASSES[index % SQUARE_CLASSES.length],
        )}
      >
        <Icon size={ICON_SIZE} color={colors[item.comingSoon ? "ink-tertiary" : "ink-inverse"]} />
      </Animated.View>
      {/* Two lines tall whatever the name, so squares and names line up across a row. */}
      <View
        testID={HUB_TILE_LABEL_TEST_ID}
        style={{ minHeight: HUB_TILE_LABEL_MIN_HEIGHT }}
        className="w-full items-center"
      >
        <Text variant="small" weight="semibold" numberOfLines={2} className="text-center">
          {item.label}
        </Text>
      </View>
    </Pressable>
  );
}

/** Items in rows of HUB_COLUMNS; the last row is padded with spacers so every tile keeps one width. */
export function rowsOf<T>(items: readonly T[]): (T | null)[][] {
  const rows: (T | null)[][] = [];
  for (let start = 0; start < items.length; start += HUB_COLUMNS) {
    const row: (T | null)[] = items.slice(start, start + HUB_COLUMNS);
    while (row.length < HUB_COLUMNS) row.push(null);
    rows.push(row);
  }
  return rows;
}
