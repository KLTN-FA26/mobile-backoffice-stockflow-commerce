import { router, useCanGoBack } from "expo-router";
import { useState } from "react";
import { View } from "react-native";

import { INVENTORY_PERMISSIONS, UI_LABELS } from "@/constants";
import { INVENTORY_LABELS as L, STOCK_MOVEMENT_TYPES } from "@/constants/inventory";
import { MOBILE_LABELS } from "@/constants/mobile";

import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useListParams } from "@/hooks/use-list-params";
import { useListScreenQuery } from "@/hooks/use-list-screen-query";
import { useCan } from "@/lib/auth";

import { ScreenHeader } from "@/components/mobile/ScreenHeader";
import { Card, FilterChips, ListScreen, SearchField } from "@/components/shared";
import { Text } from "@/components/ui";

import { useMovementList } from "../queries";
import { movementTypeLabel } from "../selectors";

import { MovementCard } from "./MovementCard";
import { MovementFilterSheet } from "./MovementFilterSheet";

import type { StockMovement } from "../types";
import type { FilterChip } from "@/components/shared";

const movementId = (movement: StockMovement) => movement.movementId;
const knownType = (type: string) => STOCK_MOVEMENT_TYPES.find((value) => value === type);

/**
 * `warehouse/inventory/movements` — the stock ledger (web `MovementHistory`): filter by SKU, location and type
 * (route params, the web's keys), newest first as the BE sorts. Needs the ledger's view and read codes.
 */
export function MovementListScreen() {
  // Backend phải re-check (inventory-stock-movements:READ)
  const canView = useCan(INVENTORY_PERMISSIONS.movementViewPage);
  const canReadLedger = useCan(INVENTORY_PERMISSIONS.movementRead);
  const canRead = canView && canReadLedger;
  const list = useListParams({ sku: "", location: "", type: "" });
  const [filtering, setFiltering] = useState(false);
  const canGoBack = useCanGoBack();
  const sku = useDebouncedValue(list.params.sku.trim(), 300);
  const location = list.params.location.trim();
  const type = knownType(list.params.type);
  const query = useMovementList(
    { sku: sku || undefined, location: location || undefined, type },
    { enabled: canRead },
  );
  const screen = useListScreenQuery(query, movementId);

  const chips: FilterChip[] = [];
  if (location)
    chips.push({
      key: "location",
      label: `${L.location}: ${location}`,
      onClear: () => list.setParam("location", ""),
    });
  if (type)
    chips.push({
      key: "type",
      label: movementTypeLabel(type),
      onClear: () => list.setParam("type", ""),
    });

  return (
    <View className="flex-1 bg-bg-base">
      <ScreenHeader title={L.movementTitle} onBack={canGoBack ? () => router.back() : undefined} />
      {!canRead ? (
        <Card className="mx-[16px] gap-[4px] p-[16px]">
          <Text weight="semibold">{L.denied}</Text>
          <Text tone="secondary">{L.deniedDescription}</Text>
        </Card>
      ) : (
        <ListScreen<StockMovement>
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
          renderItem={(movement) => <MovementCard movement={movement} />}
          keyExtractor={movementId}
          hasActiveFilters={sku !== "" || location !== "" || type !== undefined}
          emptyNoData={{ title: L.noMovements, description: L.noMovementsDescription }}
          onClearFilters={list.reset}
        />
      )}
      <MovementFilterSheet
        open={filtering}
        onOpenChange={setFiltering}
        value={{ location: list.params.location, type: list.params.type }}
        onApply={(next) => list.setParams(next)}
      />
    </View>
  );
}
