import { ScrollView, View } from "react-native";

import { MOBILE_LABELS } from "@/constants/mobile";
import { PERMISSION_UI } from "@/constants/permissions";

import { cn } from "@/lib/utils";

import { Card } from "@/components/shared/Card";
import { LoadErrorState } from "@/components/shared/LoadErrorState";
import { Skeleton } from "@/components/ui";

import { HUB_ROW_TEST_ID, HubTile, rowsOf } from "./HubTile";
import { ScreenHeader } from "./ScreenHeader";
import { WarehouseSwitcher } from "./WarehouseSwitcher";
import { useNavVisibility } from "./use-nav-visibility";

import type { MobileNavGroup } from "./nav-config";

export type HubMenuProps = { groupKey: MobileNavGroup["key"] };

const SKELETON_ROWS = 3;
const CARD_MARGIN = "mx-[16px] mt-[16px]";

/** Menu-row placeholders; screen readers hear "loading" once, not each row. */
function HubSkeleton() {
  return (
    <Card
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={MOBILE_LABELS.loading}
      accessibilityState={{ busy: true }}
      className={CARD_MARGIN}
    >
      {Array.from({ length: SKELETON_ROWS }, (_, index) => (
        <View key={index} className="flex-row items-center gap-[12px] px-[16px] py-[14px]">
          <Skeleton className="h-[36px] w-[36px]" />
          <View className="flex-1 gap-[6px]">
            <Skeleton className="h-[14px] w-1/2" />
            <Skeleton className="h-[12px] w-1/3" />
          </View>
        </View>
      ))}
    </Card>
  );
}

function HubBody({ groupKey }: HubMenuProps) {
  const { status, groups, retry, retrying } = useNavVisibility();

  if (status === "pending") return <HubSkeleton />;
  // Not knowing the permissions is not "no permission": say so, offer a retry, hide nothing.
  if (status === "error") {
    return <LoadErrorState kind="permissions" onRetry={retry} retrying={retrying} />;
  }

  const items = groups.find(({ group }) => group.key === groupKey)?.items ?? [];
  // Only reachable for a moment: a tab left with no item is hidden and its open hub moves away.
  if (items.length === 0) {
    return (
      <LoadErrorState
        kind="forbidden"
        title={PERMISSION_UI.deniedTitle}
        description={PERMISSION_UI.deniedDescription}
      />
    );
  }

  return (
    <ScrollView contentContainerClassName="gap-[12px] pb-[16px]">
      <View className={cn(CARD_MARGIN, "gap-[12px]")}>
        {rowsOf(items).map((row, index) => (
          <View key={index} testID={HUB_ROW_TEST_ID} className="flex-row gap-[12px]">
            {row.map((item, column) =>
              item === null ? (
                // Same side padding as a tile: with a zero basis the padding adds to the width.
                <View key={`spacer-${column}`} className="min-w-0 flex-1 basis-0 px-[8px]" />
              ) : (
                <HubTile key={item.key} item={item} zone={groupKey} />
              ),
            )}
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

/**
 * A tab's home (the web sidebar group, drilled into): the items this user may open, each with its
 * English web tooltip as a second line and "Đang phát triển" on screens still in development.
 * UI-only gating — Backend phải re-check every screen an item opens.
 */
export function HubMenu({ groupKey }: HubMenuProps) {
  return (
    <View className="flex-1 bg-bg-base">
      <ScreenHeader title={MOBILE_LABELS.tabs[groupKey]} large right={<WarehouseSwitcher />} />
      <HubBody groupKey={groupKey} />
    </View>
  );
}

export { HUB_COLUMNS, HUB_ROW_TEST_ID, HUB_TILE_TEST_ID } from "./HubTile";
