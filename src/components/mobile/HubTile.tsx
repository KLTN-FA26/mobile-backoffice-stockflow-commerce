import { router } from "expo-router";
import { Pressable, View } from "react-native";

import { MOBILE_LABELS } from "@/constants/mobile";

import { useThemeColors } from "@/hooks/use-theme-colors";
import { SHADOW_SM } from "@/lib/tokens";
import { cn } from "@/lib/utils";

import { Badge, Text } from "@/components/ui";

import { ZONE_CHIP_CLASS, ZONE_TOKEN } from "./zone";

import type { MobileNavGroup, MobileNavItem } from "./nav-config";

export const HUB_COLUMNS = 3;
export const HUB_TILE_TEST_ID = "hub-tile";
export const HUB_ROW_TEST_ID = "hub-row";
const ICON_SIZE = 22;
const CHIP_SIZE = 48;
const TILE_MIN_HEIGHT = 112;
export const HUB_TILE_LABEL_TEST_ID = "hub-tile-label";
/** Two lines of the 13 px meta text (line height 18). */
export const HUB_TILE_LABEL_MIN_HEIGHT = 36;

type HubTileProps = { item: MobileNavItem; zone: MobileNavGroup["key"] };

/**
 * One hub tile (owner, 2026-11-30, reference shot): a white card with the zone's icon chip and the
 * item's name under it. Blue only while pressed — a hub has no selection, and a screen keeps at most
 * one blue block (`ui-style.md`).
 */
export function HubTile({ item, zone }: HubTileProps) {
  const colors = useThemeColors();
  const Icon = item.icon;

  return (
    <Pressable
      testID={HUB_TILE_TEST_ID}
      accessibilityRole="button"
      // The item alone as the name; the tag and the web tooltip as the hint (the tile shows no tooltip line).
      accessibilityLabel={item.label}
      accessibilityHint={[item.comingSoon ? MOBILE_LABELS.comingSoonTag : null, item.tooltip]
        .filter(Boolean)
        .join(". ")}
      // `navigate`, not `push`: a second tap before the screen is up does not stack it twice.
      onPress={() => router.navigate(item.href)}
      style={[{ minHeight: TILE_MIN_HEIGHT }, SHADOW_SM]}
      className="flex-1 items-center justify-start gap-[8px] rounded-lg bg-bg-surface px-[8px] py-[16px]"
    >
      {({ pressed }) => (
        <>
          {pressed ? <View className="absolute inset-0 rounded-lg bg-brand" /> : null}
          <View
            style={{ width: CHIP_SIZE, height: CHIP_SIZE }}
            className={cn(
              "items-center justify-center rounded-full",
              pressed
                ? "bg-bg-surface/20"
                : item.comingSoon
                  ? "bg-bg-muted"
                  : ZONE_CHIP_CLASS[zone],
            )}
          >
            <Icon
              size={ICON_SIZE}
              color={
                pressed
                  ? colors["ink-inverse"]
                  : colors[item.comingSoon ? "ink-tertiary" : ZONE_TOKEN[zone]]
              }
            />
          </View>
          {/* Two lines tall whatever the name, so chips and names line up across a row. */}
          <View
            testID={HUB_TILE_LABEL_TEST_ID}
            style={{ minHeight: HUB_TILE_LABEL_MIN_HEIGHT }}
            className="w-full items-center"
          >
            <Text
              variant="meta"
              weight="semibold"
              tone={pressed ? "inverse" : "primary"}
              numberOfLines={2}
              className="text-center"
            >
              {item.label}
            </Text>
          </View>
          {item.comingSoon ? <Badge label={MOBILE_LABELS.comingSoonTag} /> : null}
        </>
      )}
    </Pressable>
  );
}

/**
 * Columns for a hub of `count` items (owner, 2026-11-30): four sit two by two, one or two take two
 * columns, any other count goes three to a row (HUB_COLUMNS).
 */
export function hubColumnsFor(count: number): number {
  return count === 4 || count <= 2 ? 2 : HUB_COLUMNS;
}

/** Items in rows of `hubColumnsFor`; the last row is padded with spacers so every tile keeps one width. */
export function rowsOf<T>(items: readonly T[]): (T | null)[][] {
  const columns = hubColumnsFor(items.length);
  const rows: (T | null)[][] = [];
  for (let start = 0; start < items.length; start += columns) {
    const row: (T | null)[] = items.slice(start, start + columns);
    while (row.length < columns) row.push(null);
    rows.push(row);
  }
  return rows;
}
