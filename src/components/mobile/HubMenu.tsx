import { useState } from "react";
import { ScrollView, View } from "react-native";

import { MOBILE_LABELS } from "@/constants/mobile";
import { PERMISSION_UI } from "@/constants/permissions";

import { normalizeSearchText } from "@/lib/search";
import { cn } from "@/lib/utils";

import { Card } from "@/components/shared/Card";
import { LoadErrorState } from "@/components/shared/LoadErrorState";
import { SearchField } from "@/components/shared/SearchField";
import { Skeleton, Text } from "@/components/ui";

import { GlassBackground } from "./GlassPane";
import { HubHero } from "./HubHero";
import { HUB_ROW_TEST_ID, HubTile, rowsOf } from "./HubTile";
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

function HubBody({ groupKey, query }: HubMenuProps & { query: string }) {
  const { status, groups, retry, retrying } = useNavVisibility();

  if (status === "pending") return <HubSkeleton />;
  // Not knowing the permissions is not "no permission": say so, offer a retry, hide nothing.
  if (status === "error") {
    return <LoadErrorState kind="permissions" onRetry={retry} retrying={retrying} />;
  }

  const all = groups.find(({ group }) => group.key === groupKey)?.items ?? [];
  // Only reachable for a moment: a tab left with no item is hidden and its open hub moves away.
  if (all.length === 0) {
    return (
      <LoadErrorState
        kind="forbidden"
        title={PERMISSION_UI.deniedTitle}
        description={PERMISSION_UI.deniedDescription}
      />
    );
  }

  const wanted = normalizeSearchText(query);
  const items = all.filter((item) => normalizeSearchText(item.label).includes(wanted));

  return (
    <View className={cn(CARD_MARGIN, "gap-[16px]")}>
      <Text weight="semibold">{MOBILE_LABELS.hub.section}</Text>
      {items.length === 0 ? (
        <Text tone="secondary">{MOBILE_LABELS.hub.noMatch}</Text>
      ) : (
        rowsOf(items).map((row, rowIndex) => (
          <View key={rowIndex} testID={HUB_ROW_TEST_ID} className="flex-row gap-[8px]">
            {row.map((item, column) =>
              item === null ? (
                <View key={`spacer-${column}`} className="min-w-0 flex-1 basis-0" />
              ) : (
                <HubTile key={item.key} item={item} index={all.indexOf(item)} />
              ),
            )}
          </View>
        ))
      )}
    </View>
  );
}

/**
 * A tab's home (owner, 2026-11-30, reference shot): a brand header greeting the worker, a search
 * over the hub's items on its lower edge, then the items as coloured icon squares, four to a row.
 * UI-only gating — Backend phải re-check every screen an item opens.
 */
export function HubMenu({ groupKey }: HubMenuProps) {
  const [query, setQuery] = useState("");

  return (
    <GlassBackground>
      <ScrollView
        className="flex-1"
        contentContainerClassName="pb-[24px]"
        keyboardShouldPersistTaps="handled"
      >
        <HubHero title={MOBILE_LABELS.tabs[groupKey]} />
        <View className="-mt-[26px] px-[16px]">
          <SearchField
            value={query}
            onChangeText={setQuery}
            placeholder={MOBILE_LABELS.hub.searchPlaceholder}
          />
        </View>
        <HubBody groupKey={groupKey} query={query} />
      </ScrollView>
    </GlassBackground>
  );
}

export { HUB_COLUMNS, HUB_ROW_TEST_ID, HUB_TILE_TEST_ID } from "./HubTile";
