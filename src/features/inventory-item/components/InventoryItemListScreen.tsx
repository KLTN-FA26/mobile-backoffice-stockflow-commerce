import { router, useCanGoBack } from "expo-router";
import { View } from "react-native";

import { INVENTORY_ITEM_PERMISSIONS, UI_LABELS } from "@/constants";
import { INVENTORY_ITEM_UI_LABELS as L } from "@/constants/labels-inventory-item";
import { MOBILE_LABELS, MOBILE_ROUTES } from "@/constants/mobile";

import { useListParams } from "@/hooks/use-list-params";
import { useListScreenQuery } from "@/hooks/use-list-screen-query";
import { useCan } from "@/lib/auth";

import { ScreenHeader } from "@/components/mobile/ScreenHeader";
import { Card, ListScreen, RecordCard, SearchField } from "@/components/shared";
import { Text } from "@/components/ui";

import { useInventoryItemList } from "../queries";

import type { InventoryItemSummary } from "../types";

const itemId = (item: InventoryItemSummary) => item.id;

/**
 * `warehouse/inventory-items` — inventory item profiles (web `InventoryItemList`): search by SKU or barcode (`q`, the
 * BE's only filter), a card per SKU with its unit and barcode.
 */
export function InventoryItemListScreen() {
  // Backend phải re-check (inventory-inventory-items:READ)
  const canRead = useCan(INVENTORY_ITEM_PERMISSIONS.read);
  const list = useListParams({ q: "" });
  const canGoBack = useCanGoBack();
  const q = list.debouncedQ.trim();
  const query = useInventoryItemList({ q: q || undefined }, { enabled: canRead });
  const screen = useListScreenQuery(query, itemId);

  return (
    <View className="flex-1 bg-bg-base">
      <ScreenHeader title={L.title} onBack={canGoBack ? () => router.back() : undefined} />
      {!canRead ? (
        <Card className="mx-[16px] p-[16px]">
          <Text tone="secondary">{UI_LABELS.loadError.noReadTitle}</Text>
        </Card>
      ) : (
        <ListScreen<InventoryItemSummary>
          {...screen}
          header={
            <View className="px-[16px] pb-[8px] pt-[12px]">
              <SearchField
                value={list.params.q}
                onChangeText={(value) => list.setParam("q", value)}
                placeholder={L.searchPlaceholder}
                accessibilityLabel={`${MOBILE_LABELS.search}: ${L.searchPlaceholder}`}
              />
            </View>
          }
          caption={
            query.totalElements === null
              ? undefined
              : L.listCaption(screen.items.length, query.totalElements)
          }
          renderItem={(item) => (
            <RecordCard
              title={item.sku}
              titleMono
              subtitle={`${L.field.unitOfMeasure}: ${item.unitOfMeasure}`}
              meta={`${L.field.barcode}: ${item.barcode || L.notProvided}`}
              onPress={() => router.navigate(MOBILE_ROUTES.inventoryItems.detail(item.id))}
              accessibilityLabel={item.sku}
            />
          )}
          keyExtractor={itemId}
          hasActiveFilters={q !== ""}
          emptyNoData={{ title: L.empty.noItems, description: L.empty.noItemsHint }}
          onClearFilters={list.reset}
        />
      )}
    </View>
  );
}
