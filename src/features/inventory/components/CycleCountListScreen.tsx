import { router, useCanGoBack } from "expo-router";
import { useState } from "react";
import { View } from "react-native";

import { UI_LABELS } from "@/constants";
import { CYCLE_COUNT_LABELS as L, CYCLE_COUNT_STATUSES } from "@/constants/cycle-count";
import { INVENTORY_LABELS } from "@/constants/inventory";
import { MOBILE_ROUTES } from "@/constants/mobile";
import { CYCLE_COUNT_PERMISSIONS } from "@/constants/permissions";

import { useListParams } from "@/hooks/use-list-params";
import { useListScreenQuery } from "@/hooks/use-list-screen-query";
import { useWorkingWarehouse } from "@/hooks/use-working-warehouse";
import { useCan } from "@/lib/auth";
import { statusLabelVi } from "@/lib/status-map";

import { ScreenHeader } from "@/components/mobile/ScreenHeader";
import { Card, FilterChips, ListScreen } from "@/components/shared";
import { Text } from "@/components/ui";

import { useCycleCountList } from "../cycle-count-queries";

import { CycleCountCard } from "./CycleCountCard";
import { CycleCountFilterSheet } from "./CycleCountFilterSheet";

import type { CycleCountSummary } from "../cycle-count-types";
import type { FilterChip } from "@/components/shared";

const countId = (item: CycleCountSummary) => item.id;
const knownStatus = (status: string) => CYCLE_COUNT_STATUSES.find((value) => value === status);

/**
 * `warehouse/inventory/cycle-counts` — cycle count sheets (web `CycleCountList`): planned by the warehouse manager or
 * opened by the system on a short pick; the BE scopes what the user may read. The working warehouse (N9) and one status
 * in the route. Planning a sheet is the manager's, on the web.
 */
export function CycleCountListScreen() {
  // Backend phải re-check (CycleCountController: inventory-cycle-counts:VIEW_PAGE + READ)
  const canView = useCan(CYCLE_COUNT_PERMISSIONS.viewPage);
  const canReadSheets = useCan(CYCLE_COUNT_PERMISSIONS.read);
  const canRead = canView && canReadSheets;
  const list = useListParams({ status: "" });
  // N9: the working warehouse chosen after sign-in; there is no warehouse filter (no "Mọi kho" either).
  const working = useWorkingWarehouse();
  const [filtering, setFiltering] = useState(false);
  const canGoBack = useCanGoBack();
  const status = knownStatus(list.params.status);
  const query = useCycleCountList(
    { warehouseId: working.warehouseId ?? undefined, status },
    { enabled: canRead && working.status !== "pending" },
  );
  const screen = useListScreenQuery(query, countId);
  const chips: FilterChip[] = [];
  if (status)
    chips.push({
      key: "status",
      label: statusLabelVi(status, "stock") ?? status,
      onClear: () => list.setParam("status", ""),
    });

  return (
    <View className="flex-1 bg-bg-base">
      <ScreenHeader title={L.title} onBack={canGoBack ? () => router.back() : undefined} />
      {!canRead ? (
        <Card className="mx-[16px] gap-[4px] p-[16px]">
          <Text weight="semibold">{INVENTORY_LABELS.denied}</Text>
          <Text tone="secondary">{INVENTORY_LABELS.deniedDescription}</Text>
        </Card>
      ) : (
        <ListScreen<CycleCountSummary>
          {...screen}
          header={
            <View className="gap-[8px] px-[16px] pb-[8px] pt-[12px]">
              <FilterChips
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
            <CycleCountCard
              item={item}
              onPress={() => router.navigate(MOBILE_ROUTES.inventory.cycleCount(item.id))}
            />
          )}
          keyExtractor={countId}
          hasActiveFilters={chips.length > 0}
          emptyNoData={{ title: L.noCounts, description: L.noCountsDescription }}
          onClearFilters={() => list.setParam("status", "")}
        />
      )}
      <CycleCountFilterSheet
        open={filtering}
        onOpenChange={setFiltering}
        value={{ status: list.params.status }}
        onApply={(next) => list.setParams(next)}
      />
    </View>
  );
}
