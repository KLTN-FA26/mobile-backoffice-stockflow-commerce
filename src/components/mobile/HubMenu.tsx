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

import type { MobileNavItem } from "./nav-config";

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

function HubSection({ title, items }: { title: string; items: MobileNavItem[] }) {
  return (
    <View className="gap-[16px]">
      <Text weight="semibold" accessibilityRole="header">
        {title}
      </Text>
      {rowsOf(items).map((row, rowIndex) => (
        <View key={rowIndex} testID={HUB_ROW_TEST_ID} className="flex-row gap-[8px]">
          {row.map((item, column) =>
            item === null ? (
              <View key={`spacer-${column}`} className="min-w-0 flex-1 basis-0" />
            ) : (
              <HubTile key={item.key} item={item} index={items.indexOf(item)} />
            ),
          )}
        </View>
      ))}
    </View>
  );
}

function HubBody({ query }: { query: string }) {
  const { status, groups, retry, retrying } = useNavVisibility();

  if (status === "pending") return <HubSkeleton />;
  // Not knowing the permissions is not "no permission": say so, offer a retry, hide nothing.
  if (status === "error") {
    return <LoadErrorState kind="permissions" onRetry={retry} retrying={retrying} />;
  }

  // Only reachable when the account holds no item at all.
  if (groups.length === 0) {
    return (
      <LoadErrorState
        kind="forbidden"
        title={PERMISSION_UI.deniedTitle}
        description={PERMISSION_UI.deniedDescription}
      />
    );
  }

  const wanted = normalizeSearchText(query);
  // One search over every item of every group; a section with no match is left out.
  const sections = groups
    .map(({ group, items }) => ({
      group,
      items: items.filter((item) => normalizeSearchText(item.label).includes(wanted)),
    }))
    .filter(({ items }) => items.length > 0);

  return (
    <View className={cn(CARD_MARGIN, "gap-[24px]")}>
      {sections.length === 0 ? (
        <Text tone="secondary">{MOBILE_LABELS.hub.noMatch}</Text>
      ) : (
        sections.map(({ group, items }) => (
          <HubSection key={group.key} title={group.title} items={items} />
        ))
      )}
    </View>
  );
}

/**
 * The Chức năng tab (owner MOB-TAB-0303, default tab): a brand header greeting the worker, one search
 * over every item, then the three groups (Nhập hàng · Kho · Thực hiện đơn) as sections of coloured
 * icon squares, four to a row — same items, order and permission hiding as before the merge.
 * UI-only gating — Backend phải re-check every screen an item opens.
 */
export function HubMenu() {
  const [query, setQuery] = useState("");

  return (
    <GlassBackground>
      <ScrollView
        className="flex-1"
        contentContainerClassName="pb-[24px]"
        keyboardShouldPersistTaps="handled"
      >
        <HubHero title={MOBILE_LABELS.tabs.functions} />
        <View className="-mt-[26px] px-[16px]">
          <SearchField
            value={query}
            onChangeText={setQuery}
            placeholder={MOBILE_LABELS.hub.searchPlaceholder}
          />
        </View>
        <HubBody query={query} />
      </ScrollView>
    </GlassBackground>
  );
}

export { HUB_COLUMNS, HUB_ROW_TEST_ID, HUB_TILE_TEST_ID } from "./HubTile";
