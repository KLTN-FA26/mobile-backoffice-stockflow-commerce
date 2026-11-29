import { router, useCanGoBack } from "expo-router";
import { useState } from "react";
import { View } from "react-native";

import {
  FULFILLMENT_PACKAGE_PERMISSIONS,
  UI_LABELS,
  WAREHOUSE_PERMISSIONS,
  cartonCheckHoldReasonLabel,
} from "@/constants";
import { MOBILE_ROUTES } from "@/constants/mobile";

import { useDefaultWarehouseId } from "@/hooks/use-default-warehouse-id";
import { useListParams } from "@/hooks/use-list-params";
import { useListScreenQuery } from "@/hooks/use-list-screen-query";
import { useAuthStore, useCan } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";
import { useWarehouseOptions } from "@/lib/references/warehouse-options";

import { ScreenHeader } from "@/components/mobile/ScreenHeader";
import { Card, FilterChips, ListScreen, RecordCard, StatusDot } from "@/components/shared";
import { Text } from "@/components/ui";

import { useCartonCheckQueueList } from "../carton-check-queries";

import { PickingFilterSheet } from "./PickingFilterSheet";
import { orderLabel } from "./task-labels";

import type { CartonCheckQueueRow } from "../carton-check-types";
import type { FilterChip } from "@/components/shared";

const C = UI_LABELS.cartonCheck;
const COL = C.queueColumns;
const QUEUE_STATUSES = ["PENDING", "IN_PROGRESS"] as const;
const STATUS_OPTIONS = [
  { value: "", label: C.filters.allWaiting },
  ...QUEUE_STATUSES.map((value) => ({ value, label: C.statusFilter[value] })),
];
const rowId = (row: CartonCheckQueueRow) => row.taskId;
const knownStatus = (value: string) => QUEUE_STATUSES.find((known) => known === value);

function starterText(row: CartonCheckQueueRow, selfId: string | null): string {
  if (!row.startedBy) return C.noStarter;
  return row.startedBy === selfId ? C.status.you : (row.startedByName ?? C.noStarter);
}

/**
 * `fulfillment/packing` — orders waiting for the carton check (web `CartonCheckQueue`): the default warehouse (N9) and
 * one status in the route; held orders say so.
 */
export function CartonCheckQueueScreen() {
  // Backend phải re-check (fulfillment-packages:READ, data scope)
  const canRead = useCan(FULFILLMENT_PACKAGE_PERMISSIONS.read);
  const selfId = useAuthStore((state) => state.user?.userId ?? null);
  const list = useListParams({ warehouseId: "", status: "" });
  const fallback = useDefaultWarehouseId();
  const warehouses = useWarehouseOptions(useCan(WAREHOUSE_PERMISSIONS.read));
  const [filtering, setFiltering] = useState(false);
  const canGoBack = useCanGoBack();
  const warehouseId = list.params.warehouseId || fallback || "";
  const status = knownStatus(list.params.status);
  const query = useCartonCheckQueueList(
    { warehouseId: warehouseId || undefined, status },
    { enabled: canRead },
  );
  const screen = useListScreenQuery(query, rowId);
  const options = (warehouses.data ?? []).map((w) => ({ value: w.warehouseId, label: w.name }));
  const chips: FilterChip[] = [];
  const warehouseName = options.find((o) => o.value === warehouseId)?.label;
  if (warehouseName)
    chips.push({
      key: "warehouse",
      label: warehouseName,
      onClear: () => list.setParam("warehouseId", ""),
    });
  if (status)
    chips.push({
      key: "status",
      label: C.statusFilter[status],
      onClear: () => list.setParam("status", ""),
    });

  return (
    <View className="flex-1 bg-bg-base">
      <ScreenHeader title={C.queueTitle} onBack={canGoBack ? () => router.back() : undefined} />
      {!canRead ? (
        <Card className="mx-[16px] p-[16px]">
          <Text tone="secondary">{UI_LABELS.loadError.noReadTitle}</Text>
        </Card>
      ) : (
        <ListScreen<CartonCheckQueueRow>
          {...screen}
          header={
            <View className="px-[16px] pb-[8px] pt-[12px]">
              <FilterChips
                chips={chips}
                onOpenFilters={() => setFiltering(true)}
                activeCount={status ? 1 : 0}
              />
            </View>
          }
          renderItem={(row) => {
            const order = row.orderNumber ?? orderLabel(row.orderId, undefined);
            return (
              <RecordCard
                title={order}
                titleMono
                status={<StatusDot domain="pack" status={row.status} />}
                subtitle={`${COL.picker}: ${row.pickerName ?? "—"} · ${COL.starter}: ${starterText(row, selfId)}`}
                meta={[
                  row.pickedAt ? `${COL.pickedAt}: ${formatDateTime(row.pickedAt)}` : null,
                  row.holdReason
                    ? C.hold.queueBadge(cartonCheckHoldReasonLabel(row.holdReason))
                    : null,
                ]
                  .filter(Boolean)
                  .join(" · ")}
                metaRight={
                  row.cartonCount === 0
                    ? "—"
                    : C.cartonsCell(row.checkedCount, row.labeledCount, row.cartonCount)
                }
                onPress={() => router.navigate(MOBILE_ROUTES.packing.task(row.taskId))}
                accessibilityLabel={`${C.openStation} ${order}`}
              />
            );
          }}
          keyExtractor={rowId}
          hasActiveFilters={status !== undefined}
          emptyNoData={{ title: C.emptyTitle, description: C.emptyDescription }}
          onClearFilters={() => list.setParam("status", "")}
        />
      )}
      <PickingFilterSheet
        open={filtering}
        onOpenChange={setFiltering}
        value={{ warehouseId, status: list.params.status }}
        warehouses={options}
        statusOptions={STATUS_OPTIONS}
        onApply={(next) => list.setParams(next)}
      />
    </View>
  );
}
