import { router, useCanGoBack } from "expo-router";
import { useState } from "react";
import { View } from "react-native";

import {
  FULFILLMENT_PACKAGE_PERMISSIONS,
  UI_LABELS,
  cartonCheckHoldReasonLabel,
} from "@/constants";
import { MOBILE_ROUTES } from "@/constants/mobile";

import { useListParams } from "@/hooks/use-list-params";
import { useListScreenQuery } from "@/hooks/use-list-screen-query";
import { useWorkingWarehouse } from "@/hooks/use-working-warehouse";
import { useAuthStore, useCan } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";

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
// Web 05/12: the queue opens on Tất cả (BE `ALL`, finished checks too); `QUEUED` = still to check (pending + in progress)
const QUEUE_STATUSES = ["QUEUED", "PENDING", "IN_PROGRESS", "COMPLETED"] as const;
const STATUS_OPTIONS = [
  { value: "", label: C.filters.all },
  ...QUEUE_STATUSES.map((value) => ({ value, label: C.statusFilter[value] })),
];
const rowId = (row: CartonCheckQueueRow) => row.taskId;
const knownStatus = (value: string) => QUEUE_STATUSES.find((known) => known === value);

// Web 05/12: the checker is shown by account name, never "Bạn" — own rows fall back to the signed-in name.
function starterText(
  row: CartonCheckQueueRow,
  selfId: string | null,
  selfName: string | null,
): string {
  if (!row.startedBy) return C.noStarter;
  return row.startedByName ?? (row.startedBy === selfId ? selfName : null) ?? C.noStarter;
}

/**
 * `fulfillment/packing` — orders waiting for the carton check (web `CartonCheckQueue`): the working warehouse (N9) and
 * one status in the route; held orders say so.
 */
export function CartonCheckQueueScreen() {
  // Backend phải re-check (fulfillment-packages:READ, data scope)
  const canRead = useCan(FULFILLMENT_PACKAGE_PERMISSIONS.read);
  const selfId = useAuthStore((state) => state.user?.userId ?? null);
  const selfName = useAuthStore((state) => state.user?.fullName ?? null);
  const list = useListParams({ status: "" });
  // N9: the working warehouse, chosen after sign-in; not a filter here.
  const working = useWorkingWarehouse();
  const [filtering, setFiltering] = useState(false);
  const canGoBack = useCanGoBack();
  const status = knownStatus(list.params.status);
  const query = useCartonCheckQueueList(
    { warehouseId: working.warehouseId ?? undefined, status },
    { enabled: canRead && working.settled },
  );
  const screen = useListScreenQuery(query, rowId);
  const chips: FilterChip[] = [];
  if (status)
    chips.push({
      key: "status",
      label: C.statusFilter[status],
      onClear: () => list.setParam("status", ""),
    });

  return (
    <View className="flex-1">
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
                subtitle={`${COL.picker}: ${row.pickerName ?? "—"} · ${COL.starter}: ${starterText(row, selfId, selfName)}`}
                meta={[
                  row.pickedAt ? `${COL.pickedAt}: ${formatDateTime(row.pickedAt)}` : null,
                  row.holdReason
                    ? C.hold.queueBadge(cartonCheckHoldReasonLabel(row.holdReason))
                    : null,
                ]
                  .filter(Boolean)
                  .join(" · ")}
                metaRight={
                  row.cartonCount === 0 ? "—" : C.cartonsCell(row.labeledCount, row.cartonCount)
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
        value={{ status: list.params.status }}
        statusOptions={STATUS_OPTIONS}
        onApply={(next) => list.setParams(next)}
      />
    </View>
  );
}
