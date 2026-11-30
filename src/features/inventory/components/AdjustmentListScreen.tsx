import { router, useCanGoBack } from "expo-router";
import { useState } from "react";
import { View } from "react-native";

import { INVENTORY_PERMISSIONS, UI_LABELS } from "@/constants";
import { INVENTORY_LABELS as L } from "@/constants/inventory";
import { MOBILE_LABELS, MOBILE_ROUTES } from "@/constants/mobile";
import { STOCK_ADJUSTMENT_STATUSES } from "@/constants/statuses";

import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useListParams } from "@/hooks/use-list-params";
import { useListScreenQuery } from "@/hooks/use-list-screen-query";
import { useCan } from "@/lib/auth";
import { statusLabelVi } from "@/lib/status-map";

import { ScreenHeader } from "@/components/mobile/ScreenHeader";
import { Card, FilterChips, ListScreen, SearchField } from "@/components/shared";
import { Text } from "@/components/ui";

import { useAdjustmentList } from "../queries";

import { AdjustmentCard } from "./AdjustmentCard";
import { AdjustmentFilterSheet } from "./AdjustmentFilterSheet";

import type { StockAdjustment } from "../types";
import type { FilterChip } from "@/components/shared";

const adjustmentId = (item: StockAdjustment) => item.adjustmentId;
const knownStatus = (status: string) => STOCK_ADJUSTMENT_STATUSES.find((value) => value === status);

/**
 * `warehouse/inventory/adjustments` — stock adjustments (web `AdjustmentList`): SKU search, location and one status
 * (route params, the web's keys), "Tạo điều chỉnh" for who may request one.
 */
export function AdjustmentListScreen() {
  const canView = useCan(INVENTORY_PERMISSIONS.adjustmentViewPage);
  const canReadAll = useCan(INVENTORY_PERMISSIONS.adjustmentRead);
  // Backend phải re-check (inventory-stock-items:UPDATE requests an adjustment, docs 20 §4.3)
  const canCreate = useCan(INVENTORY_PERMISSIONS.stockUpdate);
  const canRead = canView && canReadAll;
  const list = useListParams({ sku: "", location: "", status: "" });
  const [filtering, setFiltering] = useState(false);
  const canGoBack = useCanGoBack();
  const sku = useDebouncedValue(list.params.sku.trim(), 300);
  const location = list.params.location.trim();
  const status = knownStatus(list.params.status);
  const query = useAdjustmentList(
    { sku: sku || undefined, location: location || undefined, status },
    { enabled: canRead },
  );
  const screen = useListScreenQuery(query, adjustmentId);

  const chips: FilterChip[] = [];
  if (location) {
    chips.push({
      key: "location",
      label: `${L.location}: ${location}`,
      onClear: () => list.setParam("location", ""),
    });
  }
  if (status) {
    chips.push({
      key: "status",
      label: statusLabelVi(status, "stock") ?? status,
      onClear: () => list.setParam("status", ""),
    });
  }

  return (
    <View className="flex-1 bg-bg-base">
      <ScreenHeader
        title={L.adjustmentTitle}
        onBack={canGoBack ? () => router.back() : undefined}
      />
      {!canRead ? (
        <Card className="mx-[16px] gap-[4px] p-[16px]">
          <Text weight="semibold">{L.denied}</Text>
          <Text tone="secondary">{L.deniedDescription}</Text>
        </Card>
      ) : (
        <ListScreen<StockAdjustment>
          {...screen}
          header={
            <View className="gap-[8px] px-[16px] pb-[8px] pt-[12px]">
              <SearchField
                value={list.params.sku}
                onChangeText={(value) => list.setParam("sku", value)}
                placeholder={L.sku}
                accessibilityLabel={`${MOBILE_LABELS.search}: ${L.sku}`}
                onOpenFilters={() => setFiltering(true)}
                activeFilterCount={chips.length}
              />
              <FilterChips
                showButton={false}
                chips={chips}
                onOpenFilters={() => setFiltering(true)}
                activeCount={chips.length}
              />
            </View>
          }
          caption={
            query.totalElements === null
              ? undefined
              : `${UI_LABELS.common.showing} ${screen.items.length} / ${query.totalElements}`
          }
          renderItem={(item) => (
            <AdjustmentCard
              item={item}
              onPress={() => router.navigate(MOBILE_ROUTES.inventory.adjustment(item.adjustmentId))}
            />
          )}
          keyExtractor={adjustmentId}
          hasActiveFilters={sku !== "" || location !== "" || status !== undefined}
          emptyNoData={{ title: L.noAdjustments, description: L.noAdjustmentsDescription }}
          onClearFilters={list.reset}
          fab={
            canCreate
              ? {
                  label: L.createAdjustment,
                  onPress: () => router.navigate(MOBILE_ROUTES.inventory.createAdjustment),
                }
              : undefined
          }
        />
      )}
      <AdjustmentFilterSheet
        open={filtering}
        onOpenChange={setFiltering}
        value={{ location: list.params.location, status: list.params.status }}
        onApply={(next) => list.setParams(next)}
      />
    </View>
  );
}
